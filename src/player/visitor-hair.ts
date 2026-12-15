import { Tailor, clamp, dye, ramp, sides, tau } from './visitor-pattern'
import type { Joint, Point, Vertex } from './visitor-pattern'

const { sin, cos, max, PI, abs, exp, acos, sqrt } = Math
const bell = (x: number, r: number) => exp(-(x*x)/(r*r))

/** Paths run from a varying scalp margin to a gathering point above the
 * occiput. Great-circle interpolation keeps the fibres outside the cranium. */
function scalp(angle: number, t: number, lift = 0): Vertex {
  const a = angle + .156*sin(PI*t) + .092*t*sin(angle*3-.72) + .27*t*t
  const f = cos(a), x = sin(a)
  const front = ramp(-.03,.94,f)
  const recess = bell(f-.29,.17)
  const asymmetry = 2.2*sin(5*a-.3) + 1.4*sin(14*a+.41) + .8*sin(33*a)
  const edge = 1495 + 86*ramp(-1,-.13,f) + 48*front - 10*recess
    + 4*bell(f,.15) + asymmetry
  const latitude = clamp((edge-1585)/117,-1,1)
  const radius = sqrt(1 - latitude*latitude)
  const rx = radius*x, rz = -radius*f
  const theta = acos(clamp(rx*.043 + latitude*.794 + rz*.6064,-1,1))
  const from = sin((1-t)*theta)/sin(theta), to = sin(t*theta)/sin(theta)
  const dx = rx*from + .043*to, dy = latitude*from + .794*to, dz = rz*from + .6064*to
  const wave = .74*sin(8*angle + 3.3*t) + .53*sin(17*angle + t*1.7) + .36*sin(31*angle-.41)
  const base = 1-ramp(.0,.088,t)
  const crown = sin(t*PI)**.52
  const cover = 7.65*ramp(.0,.061,t) + 2.1*front*ramp(.0,.035,t)*(1-ramp(.23,.48,t))
  const pressure = cover + (2.2+2.4*wave)*crown - 6.4*base + lift
  const tone = (.63 + .37*ramp(.0,.19,t))*(1.01-.40*ramp(.55,.91,t))
    * (.99 + .096*wave + .074*sin(53*angle + t*2.1))
  return {
    x:(79.1+pressure)*dx,
    y:1585 + (117+pressure)*dy,
    z:-8.5 + (101.6+pressure)*dz - (17*base+7)*(1-ramp(-.91,-.3,f))*(1-t)**4,
    tone, color:dye.hair, grainU:angle*3/tau, grainV:t,
  }
}

type Forehead = (x: number, y: number) => number
const lockTone = (color: number) =>
  color === dye.root ? 1.57 : color === dye.copper ? .61 : color === dye.chestnut ? .8 : 1
function swept(t: Tailor, skull: Joint, forehead: Forehead) {
  t.patch(116, 18, skull, (u,v) => scalp(tau*u, .94*v*(.61+.39*v)))
  // The visible hairline starts on the forehead, where fine, short hairs
  // break up the edge of the heavy locks. Pin the roots to the same facial
  // surface used for the brows. Each tapered strand lies under the next layer.
  for (let k=0; k<181; k++) {
    const a = (k-90 + .52*sin(3.91*k))/83
    const arc = .053*sin(1.68*k) - .036
    const height = 2.27 + 1.53*sin(3.74*k) + 1.01*cos(k*.39)
    const radius = .51 + .19*sin(.64*k)
    t.patch(1, 7, skull, (u,v) => {
      const sweep = arc*(1-v)**2 + .019*sin(PI*v)*sin(k*2.4)
      const p = scalp(a+sweep,.013+.108*v,.23 + .51*sin(PI*v))
      const root = 1-ramp(.18,.59,v)
      p.x += (u-.5)*radius*(.04+.96*sin(PI*v)**.63)
      p.y -= height*root
      p.z = Math.min(p.z,forehead(p.x,p.y)-.37)
      p.color = k%6===0 ? dye.chestnut : k%3 ? dye.hair : dye.brow
      p.tone = .71 + .31*sin(v*PI)
      return p
    })
  }
  // Broad raised locks, narrow ridges and occasional detached flyaways share
  // the same flow field. Ribbons taper into the solid volume on both edges.
  for (let k=0; k<119; k++) {
    const a = tau*(k+.31*cos(9.2*k))/119
    const start = .006 + .062*(.5+.5*sin(12.32*k))
    const span = .84 + .063*sin(k*7.17)
    const width = .021 + .011*sin(k*.563)
    t.patch(2, 13, skull, (u, v) => {
      const f = start + span*v
      const angle = a + width*(2*u-1)*(1-.67*v) + .012*sin(7*f + .44*k)
      const lift = (.31+1.61*sin(PI*u)) * sin(v*PI)**.55
      const p = scalp(angle,f,lift)
      p.color = k%21===0 ? dye.copper : k%4===0 ? dye.chestnut : k%3===0 ? dye.root : dye.hair
      p.tone *= lockTone(p.color)*(.92 + .15*sin(PI*u))
      return p
    })
  }
  for (let k=0; k<23; k++) {
    const a = tau*(k+.42*sin(5.4*k))/23
    const path: Point[] = [], width: number[] = []
    for (let i=0; i<=14; i++) {
      const v = i/14
      const f = .025 + .65*v
      const w = .5+.5*sin(k*2.25)
      const p = scalp(a+.039*sin(8*v+k),f,(3+5*w)*sin(PI*v)**1.6)
      path.push([p.x,p.y,p.z])
      width.push(.16+.38*sin(PI*v))
    }
    t.seam(path,width,k%8 ? dye.chestnut : dye.copper,skull,3)
  }
}

function knot(a: number, b: number, lift = 0): Vertex {
  // An off-centre rope twist turned twice around the tie. The local basis
  // inclines the knot to follow the slope of the skull.
  const theta = b + 2*a
  const coil = 2.6*sin(3*a+.43) + 2.8*sin(2*a-1.47)
  const ridge = 1.9*sin(8*b + 1.6*sin(a)) + 1.2*sin(13*b - 3*a)
  const r = 23.5 + 1.8*cos(a) + coil + ridge + lift
  const radius = 32.8 + 3.1*sin(a+1.72) + 2.2*cos(3*a) + r*cos(theta)
  const side = radius*cos(a), up = radius*sin(a)
  const depth = 4.8*sin(2*a-1.21) + r*sin(theta)
  return {
    x:7 + .99*side + .108*depth,
    y:1699 - .08*side + .617*up + .78*depth,
    z:79 - .067*side - .785*up + .598*depth,
    color:dye.hair, grainU: b*1.5/tau, grainV:a/tau,
    tone:(.9+.053*ridge)*(.66+.37*ramp(-23,16,depth)),
  }
}

function rolled(t: Tailor, skull: Joint) {
  const tie = t.joint('knot', [3,1675,55], skull)
  t.oval([3,1675,56], [40,36,36], dye.root, skull, 16, 10)
  t.oval([5,1690,72], [29,29,33], dye.hair, tie, 15, 9)
  t.patch(54, 26, tie, (u,v) => knot(tau*u, tau*v), true)
  for (let k=0; k<57; k++) {
    const a = tau*(.5+.5*cos(6.93*k))
    const b = tau*k/57
    const arc = .29 + .18*sin(1.26*k)
    t.patch(2, 12, tie, (u,v) => {
      const angle = a + v*arc*tau
      const cross = b + (u-.5)*.163 + .035*sin(11*v+k)
      const p = knot(angle,cross,(.5+2.3*sin(PI*u))*sin(PI*v)**.34)
      p.color = k%14===0 ? dye.copper : k%4===0 ? dye.chestnut : k%5===0 ? dye.root : dye.hair
      p.grainV = v
      p.tone *= lockTone(p.color)*(.99 + .13*sin(k*7.231))
      return p
    })
  }
  for (let k=0; k<21; k++) {
    const path: Point[] = [], taper: number[] = []
    for (let i=0; i<=11; i++) {
      const u = i/11
      const p = knot(k*2.6 + u*1.32, k*5.7 - .67*u, (4.8+2.4*cos(k))*sin(PI*u))
      path.push([p.x,p.y,p.z])
      taper.push(.14+.47*sin(PI*u))
    }
    t.seam(path,taper,k%5 ? dye.hair : dye.copper,tie,3)
  }
  return tie
}

function wisps(t: Tailor, skull: Joint, s: number) {
  const side = s < 0 ? '.l' : '.r'
  const temple = t.joint('temple'+side, [74*s,1608,-45], skull)
  const nape = t.joint('nape'+side, [43*s,1534,60], skull)
  // Sideburns stay against the temples. A loose curl and fine ends fall
  // outside the spectacle arms and move separately from the tied hair.
  t.seam([[67*s,1623,-48],[73*s,1607,-39],[76*s,1589,-31],
    [74*s,1574,-29],[72*s,1564,-26]], [10,8,4.8,2.3,.15],dye.hair,skull,7)
  for (let k=0; k<7; k++) {
    const path: Point[] = [], taper: number[] = []
    for (let j=0; j<=12; j++) {
      const u = j/12
      const bend = sin((8.6+.51*cos(4*k))*u+.14*k+.78*s)
      path.push([
        s*(57 + 21*ramp(.0,.5,u) + 3.8*bend + .94*k),
        1635 - (111 - 16*s - 5.3*k + 7*sin(k*4.2))*u,
        -51 + 13.5*sin((4.56+.14*sin(k))*u+.048*k) + 1.69*k - 4.3*bend,
      ])
      taper.push(.09 + (.32 + (k===3 ? 1.33 : .55))*(1-u)**.7)
    }
    t.seam(path,taper,k===4 ? dye.chestnut : dye.hair,temple,4)
  }
  for (let k=0; k<8; k++) {
    const path: Point[] = [], width: number[] = []
    for (let j=0; j<=10; j++) {
      const u = j/10
      path.push([s*(34+1.8*k + 4.8*sin(8*u+.52*k)),1549 - (63+9*cos(k)+6.1*s)*u,
        61 - 26*u + 5*cos((7+.41*k)*u + k*.51)])
      width.push(.1 + (k%4===0 ? 2.15 : .84)*(1-u))
    }
    t.seam(path,width,k%3 ? dye.hair : dye.chestnut,nape,3)
  }
  return { s, temple, nape }
}

export function hair(t: Tailor, skull: Joint, forehead: Forehead) {
  swept(t,skull,forehead)
  const tie = rolled(t,skull)
  const loose = sides.map(s => wisps(t,skull,s))
  return (time: number, cycle: number, gait: number, brisk: number, turn: number) => {
    // Phase-delayed secondary motion is deterministic when seeking a pose.
    const wave = tau*cycle
    const hop = gait*(.037+.051*brisk)*cos(2*wave - .86)
    const drift = .008*sin(.79*time) + .026*gait*sin(wave-.46) - .047*turn
    tie.node.rotation.set(hop, .63*drift, drift)
    for (const { s, temple, nape } of loose) {
      const free = .015*sin(1.61*time+s) + gait*(.047+.056*brisk)*sin(wave+s*.56)
      temple.node.rotation.set(free-.079*turn, -.1*turn, drift + s*abs(hop)*.36)
      nape.node.rotation.set(-.65*free, .17*turn, 1.27*drift+s*max(0,hop))
    }
  }
}
