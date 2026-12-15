import {
  BufferGeometry, DataTexture, Float32BufferAttribute, Group, LinearFilter,
  Mesh, MeshBasicMaterial, Quaternion, Vector3,
} from 'three'
import { Tailor, dye, ramp, clamp, sides, tau } from './visitor-pattern'
import { DeskReach, type Handhold } from './visitor-reach'
import { jacket } from './visitor-jacket'
import { arm, leg, legLength } from './visitor-garments'
import { head } from './visitor-head'
import { LiveStride, channel, referenceStride, runWeight, stance, visitorStride, walkStride } from './visitor-motion'

const { sin, cos, atan2, acos, sqrt, max, PI, min, abs, hypot } = Math

/** Local floor datum at the origin. The visitor looks down -Z. */
export interface VisitorPose {
  live?: boolean     // carry heading across adjacent playback ticks only
  phase?: number     // complete strides, integrated by the fixed-step controller
  time: number       // seconds
  distance: number   // cumulative planar travel in metres
  speed: number      // signed forward m/s
  strafe?: number    // signed rightward m/s
  turn: number       // radians/s
  reach: number      // 0..1
  pad?: number       // reach fraction when working at a desk
  tap?: number       // finger pressure on the pad
  grip?: Handhold
  seated: boolean
  sit?: number       // linear transfer progress, upright = 0, on cushion = 1
  seatKind?: 'projection' | 'office' | 'bench'
}

/** Sole centres in root-local metres. Loads are visual weights, not measured forces. */
export type VisitorFeet = {
  left: Vector3, right: Vector3, leftLoad: number, rightLoad: number
}


/** Two-link solve in the walking frame. The pelvis is free to roll and yaw
 * above the independently planted feet. All dimensions below are in metres. */
function flex(limb: ReturnType<typeof leg>, drop: number, forward: number, right: number,
  pitch: number, pivot: number, unroll: Quaternion) {
  const { upper: a, lower: b } = legLength
  const vertical = hypot(drop, right)
  const d = clamp(hypot(vertical, forward), abs(a - b) + 1e-6, a + b - 1e-6)
  const angle = atan2(forward, vertical) + acos(clamp((a*a + d*d - b*b) / (2*a*d), -1, 1))
  const bend = -acos(clamp((d*d - a*a - b*b) / (2*a*b), -1, 1))
  const lean = atan2(right, drop)
  limb.hip.node.rotation.set(angle, 0, lean, 'ZXY')
  limb.hip.node.quaternion.premultiply(unroll)
  limb.knee.node.rotation.x = bend
  limb.ankle.node.rotation.set(-angle - bend, 0, -lean, 'XYZ')
  limb.ankle.node.rotateY(pivot)
  limb.ankle.node.rotateX(pitch)
}

// These support samples follow the same raised toe, rollover pivot and blend
// weights as the authored outsole. Sample both sides of the flex point.
const sole = Array.from({length: 13}, (_, i) => {
  const z = -55 - 126 * cos(PI * i / 12)
  return { z: z * .001, drop: legLength.ankle - .009 * ramp(-130, -188, z),
    weight: ramp(-104, -145, z) }
})
function ankleY(pitch: number, toe: number) {
  const c = cos(pitch), s = sin(pitch), a = cos(toe), b = sin(toe)
  let h = 0
  for (const p of sole) {
    const drop = p.drop + p.weight * ((a-1)*(p.drop-.071) + b*(p.z+.122))
    const z = p.z + p.weight * ((a-1)*(p.z+.122) - b*(p.drop-.071))
    h = max(h, drop*c + z*s)
  }
  return h
}

// The support point rolls from heel to forefoot. Keep the shoe fixed in
// world space in the flat portion and rotate it about the bearing edge.
function planted(phase: number, stride: number, lead: number, pitch: number) {
  return lead - phase*stride - legLength.ankle*sin(pitch) -
    (pitch > 0 ? .071 : -.154)*(1 - cos(pitch))
}

const reach2 = (legLength.upper + legLength.lower - .0016) ** 2
const neutral = .919
const mix = (a: number, b: number, t: number) => a + (b-a)*t

type SeatKind = VisitorPose['seatKind']

/** The root travels back over the cushion, with the soles fixed in the chair
 * frame. Subtract this distance along local Z after orienting to the chair. */
export function seatAdvance(sit: number, kind?: SeatKind) {
  const start = kind === 'office' ? .428 : .425
  return start * (1 - mix(ramp(.025, .804, sit), ramp(.394, .895, sit), .116))
}

const seatRise = (kind?: SeatKind) =>
  kind === 'projection' ? .0115 : kind === 'office' ? .0028 : kind === 'bench' ? .0036 : 0
// The chest moves forward first, allowing the pelvis to drop behind the heels.
const descent = (sit: number) => ramp(.127, .886, sit)
const weightTransfer = (sit: number) => ramp(.012, .52, sit)*(1 - ramp(.47, .992, sit))
const seatLean = (sit: number) => -.07*descent(sit) - .488*weightTransfer(sit)
const settle = (start: number, finish: number, t: number) => t === 1 ? finish : mix(start, finish, t)

/** Match the game camera's 1.58/1.22 m endpoints, including the head's
 * vertical dip as the upper body leans forward before taking the weight. */
export function seatedEyeHeight(sit: number, kind?: SeatKind) {
  const tilt = seatLean(sit)
  const drop = descent(sit)
  return 1.22 + (.36 + (kind === 'projection' ? .0115 : 0))*(1-drop)
    + .456*(cos(tilt)-cos(.07*drop)) - .016*weightTransfer(sit)
}

/** Short-range occlusion on chair upholstery and at the feet. The stage handles standing contact. */
function seatedContact() {
  const size = 64
  const pixels = new Uint8Array(size*size*4)
  for (let y=0; y<size; y++) for (let x=0; x<size; x++) {
    const r = hypot((x+.5)/size*2-1, (y+.5)/size*2-1)
    const i = (y*size+x) * 4
    pixels[i] = pixels[i+1] = pixels[i+2] = 255
    pixels[i+3] = 181 * ramp(1, .36, r)
  }
  const texture = new DataTexture(pixels, size, size)
  texture.minFilter = texture.magFilter = LinearFilter
  texture.needsUpdate = true
  const positions: number[] = [], uv: number[] = [], index: number[] = []
  function ellipse(x: number, y: number, z: number, rx: number, rz: number) {
    const i = positions.length/3
    positions.push(x-rx,y,z-rz, x-rx,y,z+rz, x+rx,y,z+rz, x+rx,y,z-rz)
    uv.push(0,0, 0,1, 1,1, 1,0)
    index.push(i,i+1,i+2, i+2,i+3,i)
  }
  ellipse(0, legLength.seat+.001, -.015, .219, .183)
  for (const side of sides) ellipse(.107*side, .014, -.48 + side*.035, .105, .195)
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2))
  geo.setIndex(index)
  const material = new MeshBasicMaterial({map: texture, color: 0x160c07, transparent: true, depthWrite: false})
  const mesh = new Mesh(geo, material)
  mesh.name = 'VISITOR.seatedContact'
  return { mesh, dispose() { material.dispose(); texture.dispose(); geo.dispose() } }
}

export function createVisitor() {
  const root = new Group()
  root.name = 'VISITOR'
  const t = new Tailor()
  const pelvis = t.joint('pelvis', [0, 924, 0])
  const spine = t.joint('spine', [0, 1030, 0], pelvis)
  const skull = t.joint('neck', [0, 1486, -12], spine)
  const hem = t.joint('hem', [0, 924, 0], pelvis)
  const seat = t.joint('trouserSeat', [0, 924, 0], pelvis)
  // The back pattern spreads across the cushion, with a flat bearing surface.
  t.loft([[818, 103, 77, -16, 0, .42], [823, 128, 93, -14, 0, .46],
    [834, 144, 107, -11, 0, .64], [850, 156, 116, -9, 0, .85],
    [869, 163, 121, -8], [891, 167, 122, -5], [922, 162, 116], [975, 153, 107]],
    dye.twill, seat, 32)
  const cloth = jacket(t, hem, spine, skull)
  const lo = t.indexCount
  const face = head(t, skull)
  const headIndices = {lo, hi:t.indexCount}
  const limbs = sides.map(s => ({
    s, ...leg(t, pelvis, s), ...arm(t, spine, s), forward: 0, right: 0, height: 0, pitch: 0,
    floor: 0, off: 0, step: 0, hipY: 0, capture: 0, pivot: 0, x: 0, z: 0,
  }))
  const disposeRig = t.finish(root)
  const seatedWeight = t.seatedWeight
  const focus = t.focus
  const lidHeight = face.lids.node.position.y
  const contact = seatedContact()
  root.add(contact.mesh)
  const feet: VisitorFeet = {left: new Vector3(), right: new Vector3(), leftLoad: 1, rightLoad: 1}

  const unroll = new Quaternion(), unbend = new Quaternion()
  const axisY = new Vector3(0, 1, 0), along = new Quaternion()
  const strideState = new LiveStride()
  const desk = new DeskReach()
  // Inspection frames and replays sample absolute poses. Only neighbouring
  // live walking frames retain a short transition across changes of direction.
  function pose({ live = false, time, distance, phase, speed, strafe = 0, turn, reach, seated, seatKind, sit, pad = 0, tap = 0, grip }: VisitorPose) {
    const level = seated ? clamp(sit ?? 1) : 0
    const drop = seated ? descent(level) : 0
    const fold = seated ? ramp(.07, .80, level) : 0
    const shift = seated ? weightTransfer(level) : 0
    const hands = seated ? ramp(.08, .86, level) : 0
    const advance = seated ? seatAdvance(level, seatKind) : 0
    const bearingWeight = seated ? ramp(.68, .941, level) : 0
    contact.mesh.visible = bearingWeight > 0
    contact.mesh.material.opacity = seated ? bearingWeight : 1
    seatedWeight.value = drop
    // The screening chairs sit on a raised rug. Their pressed crowns and
    // the task/bench cushions are sampled by scripts/visitor-contact.ts.
    const screen = seated && seatKind === 'projection'
    const office = seated && seatKind === 'office'
    const working = office && level === 1 ? clamp(pad) : 0
    const rug = screen ? .0115 : 0
    const rise = seated ? seatRise(seatKind) : 0
    contact.mesh.position.set(0, rise, advance)
    const measured = seated ? 0 : hypot(speed, strafe)
    const sign = speed < -.0001 ? -1 : 1
    const bearing = -ramp(.10, .97, measured) * atan2(strafe*sign, abs(speed))
    const { velocity, direction, cycle, heading } = strideState.sample(live && !seated, time,
      distance, phase ?? distance/visitorStride(measured), measured, bearing, sign)
    const gait = ramp(.10, .97, velocity)
    const brisk = runWeight(velocity)
    const stride = visitorStride(velocity)
    const rotation = seated ? 0 : clamp(turn / 2.4, -1, 1)
    // A stationary pivot and a moving step have independent clocks.
    // Hand off the support foot before enabling the other swing animation.
    const rotateStep = abs(rotation) * (1 - ramp(0, .10, velocity))
    const yawRate = rotation*2.4
    const turnCycle = time*1.24
    const idle = seated ? 0 : 1-gait
    const still = idle*(1 - ramp(.0,.8,abs(rotation)))
    const weight = idle*sin(.77*time + .31*sin(1.19*time))
    const glance = time%18.73
    const check = (t: number) => .067*ramp(3.41,4.25,t)*ramp(6.13,5.28,t)
      - .079*ramp(11.22,12.04,t)*ramp(14.7,13.84,t)
    const breathe = sin(2.2*time)*.008
    const blinkTime = time % 11.2
    const blink = (at: number) => ramp(at-.079, at, blinkTime) * ramp(at+.156, at+.022, blinkTime)
    const shut = blink(2.7) + blink(6.82) + blink(9.53)
    // More of the closure comes from the upper lid. Leave a fine lash line.
    const aperture = 1 - .964*shut
    face.lids.node.scale.y = aperture
    face.lids.node.position.y = lidHeight - .00228*shut
    cloth(time, cycle, gait, brisk, rotation, shift)
    face.groom(time, cycle, gait, brisk, rotation)
    const extend = seated ? 0 : clamp(reach)
    // A short glance leads the neck, then the eyes settle as the head catches
    // up. Evaluate from the pose clock so a freeze or seek never drifts.
    const glanceAt = (from: number, to: number) =>
      ramp(from, from+.112, glance)*ramp(to, to-.138, glance)
    const a = glanceAt(3.25, 5.47), b = glanceAt(11.08, 13.98)
    const scan = glanceAt(1.51, 2.53) - .88*glanceAt(7.62, 8.41) + .71*glanceAt(15.47, 16.94)
    const attention = seated ? .21 : .26 + .74*idle
    const dx = .12*sin(.91*time) - 1.12*rotation + attention*(.64*scan - 1.54*a + 1.71*b - 1.8*extend)
      + 10*idle*check(glance)
    const dy = .24*cos(1.18*time) + attention*(.19*a - .34*b - .31*scan) - .46*extend
    face.gaze.node.position.set(.001*dx, .001*dy, 0)
    focus.set(dx, dy, aperture, -2.28*shut)
    const sway = .005*shift + .016*weight + .002*idle*sin(1.7*time)
      + gait*channel('lateral', cycle, brisk) - rotateStep*.017*sin(turnCycle*tau)
    const yaw = .017*shift + gait*channel('yaw', cycle, brisk) + .021*weight
    const roll = -.011*shift + gait*channel('roll', cycle, brisk) - .026*weight
    const measuredStance = stance(brisk)
    // Keep the ground-contact distance of the source when stretching the
    // run for the application's higher speed. The extra travel is airborne.
    const stanceEnd = measuredStance * min(1, referenceStride(brisk) / stride)
    const lead = mix(.398 + .307*min(0, stride - walkStride), .282, brisk)
      + .018*sin(PI*brisk)
    const cushion = legLength.seat + .106 + rise
    let y = seated ? cushion + (neutral+rug-cushion)*(1-drop) :
      mix(neutral-.004*weight*weight, mix(.881, .875, brisk) - .008*sin(PI*brisk) + channel('elevate', cycle, brisk), gait)
    for (const limb of limbs) {
      const s = limb.s
      const u = cycle + (s === 1 ? 0 : .5)
      const f = limb.step = u - Math.floor(u)
      const air = clamp((f - stanceEnd) / (1 - stanceEnd))
      const capture = f + (measuredStance - stanceEnd) * ramp(0, stanceEnd, f) * ramp(.81, stanceEnd, f)
      const turnPhase = (turnCycle + (s < 0 ? .5 : 0)) % 1
      const sweep = max(0, turnPhase*2-1)
      const pivotTime = turnPhase < .5 ? .25-turnPhase :
        -.25 - .5*sweep + sweep*sweep*(3-2*sweep)
      // Remove small fluctuations around the flat part of the sampled foot.
      limb.capture = capture
      const p = channel('pitch', capture, brisk)
      const pitch = limb.pitch = gait * .92 * Math.sign(p) * max(0, abs(p) - .045)
      const toe = limb.toe.node.rotation.x = max(0, -pitch * .53)
      const toeOff = planted(f, stride, lead, pitch)
      const heelStrike = toeOff + stride
      const measured = channel('drive', capture, brisk) * mix(1, 1.12, brisk)
      const swing = mix(mix(toeOff, measured, ramp(0, .31, air)),
        heelStrike, ramp(.71, 1, air))
      // Subtract the root's translation from the chair-frame ankle target.
      // The office caster radius calls for a small right-foot adjustment.
      const step = seated ? .425 - s*.035 + (office && s>0 ? .006 : 0) - advance
        : mix(s*.013, swing, gait) + s*.029*still
      const wide = s*(seated ? .107 : mix(.100, .082, gait) + .012*gait*sin(PI*air)**2)
      // While turning, transform planted points by the inverse of the root
      // motion. At a standstill each foot takes a half-cycle pivot in turn.
      const bend = clamp(yawRate*step*direction/max(.93,velocity),-.41,.41)
      const pivot = limb.pivot = mix(yawRate*pivotTime/1.24, bend, gait)
      const c = cos(pivot), e = sin(pivot), square = pivot*pivot
      // The two quotients (1-cos(a))/a and sin(a)/a are well behaved at zero.
      const x = limb.x = wide*c - step*mix(e,pivot*(.5-square/24),gait)
      const forward = wide*e + step*mix(c,1-square/6+square*square/120,gait)
      limb.z = -forward
      limb.right = x - sway - .088*s*cos(roll)*cos(yaw)
      limb.forward = forward - .088*s*cos(roll)*sin(yaw)
      limb.hipY = .088*s*sin(roll)
      limb.floor = ankleY(pitch, toe) + rug
      limb.off = ramp(0, .12, air)*ramp(1, .86, air)*gait
      limb.height = limb.floor + .034 * rotateStep * sin(PI*sweep)**2
        + limb.off * mix(.018, .041, brisk)*sin(PI*air)**2
      // The supporting leg bounds the hip height. The swing leg can flex.
      const available = sqrt(max(0, reach2 - limb.forward**2 - limb.right**2))
      y = min(y, limb.height - limb.hipY + available + limb.off*.34)
    }
    pelvis.node.position.set(sway*cos(heading), y, -sway*sin(heading))
    pelvis.node.rotation.set(0, yaw, roll, 'YXZ')
    unroll.copy(pelvis.node.quaternion).invert()
    pelvis.node.quaternion.premultiply(along.setFromAxisAngle(axisY, heading))
    // Spread the jacket over the leading thigh. The seated panel has its own
    // width and flattening, independent of the leg and shoe transforms.
    hem.node.position.set(0, seated ? .067*fold : .009*gait, -.008*gait)
    hem.node.scale.z = 1 + .113*gait + .063*shift
    hem.node.rotation.x = seated ? .41*fold : .096*gait
    seat.node.position.y = screen ? -.0044*drop : 0
    seat.node.scale.set(.48+.52*fold, .83+.17*fold, .62+.38*fold)
    const lean = seated ? seatLean(level) + breathe : gait*channel('lean', cycle, brisk)
      + breathe - extend*.071
    const twist = gait*channel('twist', cycle, brisk) + .087*rotation - .1*extend - .4*heading + idle*.19*check(glance) - .017*weight
    const rock = gait*channel('rock', cycle, brisk) - .032*weight - .042*rotation - .014*still
    spine.node.rotation.set(lean, twist, rock, 'YXZ')
    if (working || grip) desk.start(pelvis.node, spine.node, lean, twist, rock, working, grip)
    unbend.copy(spine.node.quaternion).invert()
    spine.node.quaternion.premultiply(unroll)
    skull.node.rotation.set(
      seated ? -.045*drop - .136*shift + 1.6*breathe - .045*working : .012 + .66*breathe - .072*extend +
        gait*channel('nod', cycle, brisk) + idle*(.013*sin(time*.71) - .18*abs(check(glance))),
      gait*channel('glance', cycle, brisk) - .89*heading + .19*rotation + .026*sin(time*.93) + idle*check(glance),
      .34*rock + idle*.008*cos(time*.72),
      'YXZ',
    )
    skull.node.quaternion.premultiply(unbend)
    if (grip) {
      skull.node.rotateY(-.73*grip.side*grip.weight)
      skull.node.rotateX(-.5*grip.weight)
    }

    for (const limb of limbs) {
      const { s, shoulder, elbow, wrist } = limb
      const f = limb.step
      // Convert the measured knee angle and fore-aft drive into a compatible
      // vertical target for this skeleton, then enforce sole clearance.
      const lateral = limb.forward**2 + limb.right**2
      const hipY = y + limb.hipY
      const bend = channel('knee', limb.capture, brisk)
      const { upper: a, lower: b } = legLength
      const airborne = hipY - sqrt(max(0, a*a + b*b + 2*a*b*cos(bend) - lateral))
      const height = max(mix(limb.height, max(limb.height, airborne), limb.off),
        hipY - sqrt(max(0, reach2 - lateral)))
      const facing = limb.pivot - s*still*(.118+.035*s)
      flex(limb, hipY - height, limb.forward, limb.right, limb.pitch, facing, unroll)
      const foot = s < 0 ? feet.left : feet.right
      const offset = -.055*cos(limb.pitch) - legLength.ankle*sin(limb.pitch)
      const cx = limb.x + offset*sin(facing)
      const cz = limb.z + offset*cos(facing)
      const cy = max(0, height - limb.floor)
      foot.set(cx*cos(heading) + cz*sin(heading), cy + rug, cz*cos(heading) - cx*sin(heading))
      const load = ramp(.108, .002, cy) * (1 - .29*abs(limb.pitch))
      if (s < 0) feet.leftLoad = load
      else feet.rightLoad = load
      limb.seatPanel.node.scale.z = .811 + .189*(1-fold)
      const r = s === 1 ? extend : 0
      const pulling = grip && grip.side === s ? grip : undefined
      limb.curl(time, f, gait, brisk, r, hands, s > 0 ? working : 0, tap, pulling?.weight)
      const swing = mix(-.091 - .016*sin(time*1.63 + s*.28) + s*(.048*weight - .023*still),
        .91*channel('arm', f, brisk) - lean, gait)
      const out = mix(.018 + s*.013*weight, channel('open', f, brisk)*.77 - .082, gait)
      // Counter chest movement to keep the hands resting on the lap.
      const rest = settle(swing, .009 + .029*s - breathe, hands) + .211*shift
      shoulder.node.rotation.set(
        mix(rest, 1.19, r), -s*.027 + twist*.08, s*(settle(out, -.145, hands) - .009*shift - .09*r),
      )
      const flexion = mix(.228 + .031*s*still + .029*s*weight, channel('elbow', f, brisk)*mix(.83, .85, brisk), gait)
      elbow.node.rotation.set(
        mix(settle(flexion, 1.3105 - .0375*s, hands) + .336*shift, .42, r),
        s*settle(.045 + gait*mix(.08, .24, brisk), .5, hands),
        s*settle(.014 - gait*.04, -.185, hands),
      )
      wrist.node.rotation.set(
        settle(-.115 + gait*.09*sin(tau*f+.3), .2125 + .0345*s, hands) + r*.13,
        s*settle(-.09 + .85*r, 1.12, hands), -.04*s,
      )
      if (working || pulling) desk.solve(shoulder.node, elbow.node, wrist.node, s, working, pulling)
    }
  }
  pose({ time: 0, distance: 0, speed: 0, turn: 0, reach: 0, seated: false })
  return { root, feet, pose, headIndices, dispose() { face.dispose(); contact.dispose(); disposeRig() } }
}
