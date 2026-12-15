import {
  BufferGeometry, Float32BufferAttribute, Mesh, MeshStandardMaterial,
} from 'three'
import { Tailor, dye, ramp, clamp, sides, subdivide, tau } from './visitor-pattern'
import type { Joint, Point, Section, Vertex } from './visitor-pattern'
import { hair } from './visitor-hair'

const { sin, cos, max, PI, abs, hypot, exp, sqrt } = Math
const bell = (d: number, radius: number) => exp(-(d*d)/(radius*radius))
const spike = (x: number, y: number, rx: number, ry: number) => bell(x, rx)*bell(y, ry)
const ease = (a: number, b: number, u: number) => a + (b-a)*u
const face = subdivide([
  [1473, 13, 15, -72, 0, .69], [1477, 26, 27, -67, 0, .82],
  [1484, 36, 38, -56], [1492, 44, 48, -47], [1501, 52, 57, -38],
  [1512, 58, 65, -30], [1525, 63, 72, -23], [1533, 67, 77, -18],
  [1537, 68, 79, -16], [1540, 68.5, 80, -15], [1543, 69, 81, -14],
  [1546, 70, 82, -13], [1549, 71, 83, -12], [1556, 73, 85, -10],
  [1571, 74.5, 88, -9], [1581, 75, 88.5, -9], [1595, 75, 90, -9],
  [1607, 75, 91, -9], [1620, 76, 92, -8], [1633, 75, 92, -7],
  [1647, 71, 88, -6], [1663, 65, 79, -5], [1677, 53, 65, -4],
  [1688, 34, 43, -3], [1694, 13, 15, -3],
] as Section[], 4)

/** Original facial topography. Keep the contour function shared with the
 * attached brow, vermilion border, lids and alar creases. Negative Z is front. */
function contour(x: number, y: number) {
  const a = abs(x), cheek = spike(a-42, y-1559, 22, 18)
  const nose = (14.2*bell(y-1563, 31) + 12.2*bell(y-1548, 10))*bell(a, 10.5)
  const ala = 10.4*spike(a-11.6, y-1542, 6.3, 6.2)
  const bridge = ramp(1533 + a*.16, 1543, y)
  const brow = 6.4*spike(a-32, y-1598, 25, 9)
  const socket = 4.2*spike(a-32, y-1582, 15, 8)
  const tear = 3.1*spike(a-18, y-1571, 5, 6)
  const chin = 1.2*spike(a, y-1489, 21, 11)
  const muzzle = 6.2*spike(a, y-1518, 23, 20)
  const philtrum = (1.6*bell(a-4.4, 2.9) - .85*bell(a, 3.1))*bell(y-1529, 7.5)
  const fold = 1.7*spike(a-17+.42*(y-1540), y-1531, 2.4, 13)
  const forehead = 2.8*spike(a-27, y-1615, 27, 15)
  const lid = 2.2*spike(a-34, y-1572, 16, 4)
  const flat = 5.7*spike(a-48, y-1573, 17, 27)
  const dimple = 2*spike(a-23, y-1514, 4, 5)
  const labial = 1.7*spike(a, y-1504, 14, 4)
  return (nose*bridge + ala + brow + chin + muzzle + philtrum + forehead + lid +
    10.1*cheek + flat - socket - tear - fold - dimple - labial) * ramp(75, 51, a)
}

function front(x: number, y: number) {
  const i = max(1, face.findIndex(r => r[0] >= y))
  const a = face[i-1], b = face[i]
  const t = clamp((y-a[0])/(b[0]-a[0]))
  const crown = 1 - .057*ramp(1611,1656,y)
  const rx = crown*ease(a[1], b[1], t), rz = crown*ease(a[2], b[2], t)
  return ease(a[3]!, b[3]!, t) - rz*sqrt(max(0, 1-(x/rx)**2)) - contour(x, y)
}

function guide(x: number, y: number, strength: number): [number,number,number,number] {
  return [front(x+.5,y) - front(x-.5,y), front(x,y+.5) - front(x,y-.5), -1, strength]
}

function skin(t: Tailor, skull: Joint) {
  t.loft(face, dye.skin, skull, 84, (v, alpha, i) => {
    // Denser topology around the nose and lips, sparser under the groom.
    const a = alpha - .51*sin(alpha)
    const [, rx, rz, z] = face[i]
    const crown = 1 - .057*ramp(1611,1656,v.y)
    v.x = rx*sin(a)*crown
    v.z = z! - rz*cos(a)*crown
    if (cos(a) < 0) {
      v.tone *= .76
      return
    }
    v.z -= contour(v.x, v.y)
    const x = abs(v.x), y = v.y
    const hollow = spike(x-32, y-1583, 21, 11)
    const cheek = spike(x-44, y-1556, 18, 16)
    const tear = spike(x-29, y-1570, 15, 6)
    const wing = spike(x-12, y-1539, 7, 5)
    const furrow = spike(x-16+.44*(y-1541), y-1530, 3, 13)
    const falloff = ramp(1611-.004*x*x, 1636-.004*x*x, y)
    v.tone *= 1 - .26*hollow - .13*tear - .22*wing - .12*furrow -
      .21*spike(x, y-1504, 16, 4) - .31*falloff - .24*ramp(52, 76, x)
    v.warmth = .88*cheek + .46*spike(x, y-1544, 17, 12)
      + .29*spike(x, y-1516, 29, 16) - .32*tear
  })
  // A small asymmetrical scatter follows the cheeks, separate from pore relief.
  for (let i=0; i<42; i++) {
    const s = i%2 ? 1 : -1
    const x = s*(19 + 36*(.5 + .5*sin(i*8.231)))
    const y = 1559 + 6*cos(i*9.21) + 4*sin(i*.78) - 3*s
    const r = .22 + .30*(.5 + .5*sin(i*6.914))
    const z = front(x, y) - .31
    t.patch(2, 2, skull, (u, v) => {
      const dx = (u-.5)*r*2, dy = (v-.5)*r*2
      return { x:x+dx, y:y+dy, z:z+.47*dx*s, color:dye.skin,
        tone: .60 + .31*hypot(u-.5, v-.5)*1.42, warmth:.1 }
    })
  }
  for (const s of sides) {
    t.patch(12, 4, skull, (u, v) => {
      const x = s*(5.2 + u*9.3)
      const y = 1538.6 + .86*sin(PI*u) + 1.2*u + (v-.5)*2.6*sin(PI*u)
      const z = front(x, y) - .74
      return { x, y, z, color:dye.shadow, tone:.86 - .57*sin(PI*v)*sin(PI*u) }
    }, s<0)
    t.seam(Array.from({ length: 9 }, (_, i) => {
      const a = i*PI/10 - .5
      const x = s*(11.9 + 4.8*sin(a)), y = 1542.3 - 3.55*cos(a)
      return [x, y, front(x,y)-.18]
    }), [.14, .21, .39, .42, .49, .48, .33, .25, .12], dye.skin, skull, 4)
  }
}

function lips(t: Tailor, skull: Joint) {
  function point(q: number, v: number, upper: boolean): Vertex {
    const x = 23.8*q + .22
    const w = max(0,1 - q*q)
    const centre = 1515.2 + 1.18*q*q + .38*sin(q*3.9) + .45*bell(x, 4)
    const edge = upper ? 4.6 + 1.9*bell(abs(x)-6.3,4)-.8*bell(x,4) : -6.3
    const y = centre + edge*w**.72*v
    const full = upper ? 1.01 : 1.42
    const depth = (.27 + 2.8*(1-v) + full*1.88*sin(v*PI)) * w**.74
    const z = front(x, y) - depth - .18
    const tone = (.54 + .46*ramp(0,.45,v))*(.76 + .23*w + .043*sin(13*x))
    return { x, y, z, color: upper ? dye.lip : dye.lipLight, tone }
  }
  t.patch(32, 6, skull, (u,v) => point(2*u-1, v, true))
  t.patch(32, 6, skull, (u,v) => point(2*u-1, v, false), true)
  t.seam(Array.from({length:23}, (_, i) => {
    const {x,y,z} = point(i/11-1, 0, true)
    return [x,y,z-.22]
  }), Array.from({length:23}, (_, i) => .24+.65*sin(i*PI/22)), dye.shadow, skull, 4)
}

function eye(t: Tailor, skull: Joint, lids: Joint, gaze: Joint, side: number) {
  function globe(x: number, y: number) {
    const q = abs(x) - 31.5
    return -97.2 + .32*q + .023*q*q + .024*(y-1581)**2
  }
  function margin(u: number, upper: boolean): Point {
    const x = side*(16.6 + 29.8*u)
    const width = max(.001,sin(u*PI))**.82
    const arc = upper ? 4.49 + .83*cos(PI*u) : -4.03 + .74*cos(PI*u)
    const y = 1580.36 + 1.25*u + arc*width + side*.3 - .76*bell(u-.08,.13)
    return [x,y,globe(x,y)]
  }
  t.patch(24, 7, lids, (u,v) => {
    const [x,y] = margin(u,false), h = margin(u,true)[1]
    const py = ease(y,h,v)
    return { x, y:py, z:globe(x,py), color:dye.sclera,
      tone:(.49 + .37*sin(u*PI))*(1 - .41*v**2), warmth:.88*bell(u,.14) }
  }, side<0)
  // Limbal ring, radial iris and pupil, fitted inside the lid aperture.
  t.patch(28, 7, gaze, (u,v) => {
    const a = tau*u, r = .002 + v
    const x = side*(30.94 + 5.91*r*cos(a))
    const y = 1581 + side*.3 + clamp(5.68*r*sin(a), -3.91, 4.0)
    const z = globe(x, y) - .36 - .32*(1-r*r)
    const pigment = .63 + .40*sin(a*8 - v*2.3)**2 + .53*sin(a*15+v*.54)**2
    return { x, y, z, color:r < .39 ? dye.pupil : dye.iris,
      tone:r < .39 ? .74 : pigment*(1.34-.82*ramp(.68,1,r))*(1-.51*max(0,sin(a))) }
  }, side>0)
  const glint = side*31.3 + 1.61
  t.oval([glint,1583.1,globe(glint,1583)-1.1], [.72,.59,.32], dye.glint, gaze, 7, 4)
  for (const upper of [true,false]) {
    t.patch(26, 7, skull, (u,v) => {
      const [xx,yy,zz] = margin(u,upper)
      const x = xx + side*(u-.5)*9*v
      const y = yy + (upper ? 1 : -1)*(5.2 + 3.2*sin(u*PI))*v
      const z = ease(zz-.53, front(x,y)+.28, v) - sin(PI*v)*(upper ? 1.35 : 1)
      const fold = upper ? .8 - .19*bell(v-.57,.16) : .91 - .14*bell(v-.65,.14)
      const tone = fold * (1 - (upper ? .67 : .28)*bell(v,.105)*sin(u*PI)**.53)
      return { x,y,z,tone,color:dye.skin, warmth:.26,
        pin:[skull,lids,1-ramp(.06,.91,v)], guide:guide(x,y,ramp(.34,.96,v)) }
    }, upper ? side<0 : side>0)
    const edge: Point[] = [], radius: number[] = []
    for (let i=0; i<=20; i++) {
      const u = i/20
      const [x,y,z] = margin(u,upper)
      edge.push([x, y, z-.72])
      radius.push(.29 + (upper ? 1.23 : .36)*sin(PI*u)**.66)
    }
    t.seam(edge,radius,upper ? dye.root : dye.lip,lids,5)
  }
  for (let i=0; i<17; i++) {
    const u = .21 + .78*i/17
    const [x,y,z] = margin(u,true)
    const dy = .81 + .38*cos(i*21.32)
    t.seam([[x,y,z-.32], [x+side*u*.68,y+.35,z-1.5],
      [x+side*u*1.76,y+dy,z-2.41]], [.43,.37,.08], dye.root, lids, 3)
  }
  for (let i=0; i<10; i++) {
    const u = .47 + .49*i/10
    const [x,y,z] = margin(u,false)
    t.seam([[x,y,z-.34], [x+side*.59,y-.64,z-1.06],
      [x+side*1.11,y-1.22-.45*sin(2.17*i),z-1.44]], [.24,.18,.05], dye.brow, lids, 3)
  }
  const arch = (u: number) => 1597.7 + 5.8*sin(PI*u) + .52*side - 2.5*u
  t.patch(21, 4, skull, (u,v) => {
    const x = side*(11.5 + 44*u)
    const y = arch(u) + (v-.5)*5.29*(.47 + .53*sin(PI*u))*(1-ramp(.47,1,u))
    return { x,y,z:front(x,y)-.65, color:dye.brow, tone: 1.38 - .46*sin(v*PI) + .24*cos(38*u) }
  }, side<0)
  for (let i=0; i<42; i++) {
    const u = i/42
    const h = arch(u) + .76*cos(i*2.22) - .4*sin(i*6.39)
    const lift = 4.9 - 6.8*u
    const x0 = side*(10.8+u*42.4)
    t.patch(1, 3, skull, (v,w) => {
      const x = x0 + side*(w*(1.5 + u*2.85) + (v-.5)*(.63-.54*w))
      const y = h + lift*(w-.41) + .31*sin(PI*w)
      return { x,y,z:front(x,y)-1.05, color:dye.brow, tone:.92 + .21*sin(i*5.6) }
    }, side*lift<0)
  }
}

function ear(t: Tailor, skull: Joint, side: number) {
  t.oval([side*73,1555,-7], [10.4,27.2,14.4], dye.skin, skull, 14, 10, (v,a) => {
    v.z += (v.y-1555)*.18
    v.x += side*(v.y-1555)*.095
    v.tone *= 1 - .32*ramp(.3,.96,side*sin(a))
    v.warmth = .47
  })
  t.oval([side*81.1,1556,-6], [2.5,15.4,9.6], dye.shadow, skull, 10, 7)
  const helix: Point[] = [], width: number[] = []
  for (let i=0; i<=19; i++) {
    const a = i/19*5.3-1.81
    const y = 1556 + 22.4*sin(a)
    helix.push([side*(81.1 + .13*(y-1556)+1.3*sin(a*2)),
      y, -6.7 + 12*cos(a) + .13*(y-1556)])
    width.push(2.3 + 2.9*sin(PI*i/19)**.6)
  }
  t.seam(helix,width,dye.skin,skull,6)
  t.seam([[81*side,1542,-5],[84*side,1549,-1],[84*side,1560,-.2],[83*side,1568,-5],
    [82*side,1570,-11]], [3.1,4.6,4.9,3.9,2.3],dye.skin,skull,6)
  t.oval([82*side,1553,-13], [2.9,6.1,4], dye.skin, skull, 8, 5)
  t.oval([80.8*side,1539,-10], [2.3,2.4,2.1], dye.brass, skull, 8, 5)
}

function glasses(t: Tailor, skull: Joint) {
  const positions: number[] = [], indices: number[] = []
  const power = (u: number, p: number) => Math.sign(u)*abs(u)**p
  const n = 40
  for (const s of sides) {
    const ring: Point[] = [], diameters: number[] = []
    const base = positions.length/3
    positions.push(.033*s, .094, -.0985)
    for (let k=0; k<=n; k++) {
      const a = tau*k/n
      const h = power(sin(a), .83)
      const x = (33.6 + (24.8 + h*1.86)*power(cos(a), .89))*s
      const y = 1579.9 + h*18.45 + 1.72*cos(a)
      const z = -111 + 6.15*cos(a) - .96*h
      ring.push([x,y,z])
      diameters.push(1.56 + .78*ramp(.68,.94,h))
      if (k===n) break
      positions.push(x*.001, (y-1486)*.001, (z+12)*.001)
      const i = base+1+k, j = base+1+(k+1)%n
      indices.push(base, s>0 ? j : i, s>0 ? i : j)
    }
    t.seam(ring,diameters,dye.frame,skull,6)
    t.seam([[9*s,1580,-117],[8*s,1578,-111],[10*s,1575,-107]],1.2,dye.brass,skull,5)
    t.oval([9.4*s,1575,-104.7], [1.36,3.76,2.94], dye.terracotta, skull, 8, 5)
    t.seam([[58*s,1584,-105],[62*s,1584,-104],[64*s,1584,-98],[70*s,1583,-67],
      [77*s,1580,-14]], [3.7,3.6,2.6,2.1,2.3],dye.brass,skull,6)
    t.seam([[75*s,1581,-32],[77*s,1580,-14],[78*s,1578,-4],[80*s,1571,5],[79*s,1561,9]],
      [2.5,3.4,3.7,4.1,2.9],dye.frame,skull,6)
    t.oval([64*s,1584,-100], [1.7,2.8,2.4],dye.frame,skull,7,4)
  }
  t.seam([[-9.2,1582,-117],[-6,1584,-118],[-3,1585,-119],[0,1585.3,-119],
    [3,1585,-119],[6,1584,-118],[9.2,1582,-117]], 1.98,dye.frame,skull,6)
  const geo = new BufferGeometry()
  geo.setAttribute('position', new Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const material = new MeshStandardMaterial({ color:0xb3c3c3, roughness:.22,
    metalness:.14, transparent:true, opacity:.11, depthWrite:false })
  const lenses = new Mesh(geo, material)
  lenses.name = 'VISITOR.spectacles'
  skull.node.add(lenses)
  return () => { geo.dispose(); material.dispose() }
}

export function head(t: Tailor, skull: Joint) {
  const lids = t.joint('eyelids', [0, 1581, -97], skull)
  const gaze = t.joint('gaze', [0, 1581, -97], lids)
  skin(t, skull)
  lips(t, skull)
  for (const s of sides) {
    eye(t, skull, lids, gaze, s)
    ear(t, skull, s)
  }
  const dispose = glasses(t, skull)
  const groom = hair(t, skull, front)
  return { lids, gaze, groom, dispose }
}
