/**
 * INSTRUMENT · the practical column, authored in metres from the foot up.
 * See research/instrument.json for image rows, uncertainty and component IDs.
 * The station map and cable routings are interpretations of the photographs.
 */
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh,
  LOD, Matrix4, Mesh, MeshStandardMaterial, Quaternion, ShapeUtils, Vector2, Vector3,
} from 'three'
import {applyInstrumentOptics} from './instrument-optics'

const tau = Math.PI * 2
const { sin, cos } = Math
const up = new Vector3(0, 1, 0)
const down = new Vector3(0, -1, 0)
const origin = new Vector3()
const plateGauge = 0.015

// Positive azimuth rotates +Z toward +X. The last dimension is the
// tangent offset, which keeps the small boards and their sockets planar.
const at = (a: number, r: number, y: number, t = 0) =>
  new Vector3(r * sin(a) + t * cos(a), y, r * cos(a) - t * sin(a))
const around = (count: number, f: (angle: number, i: number) => void) => {
  for (let i = 0; i < count; ++i) f(i * tau / count, i)
}
const gold = new Color(0xffcb75)
const shell = new Color(0xe6ad69)
const brass = new Color(0xad6942)
const rose = new Color(0xe39067)
const Cu = new Color(0x9e4932)
const tin = new Color(0xe4ded6)
const nickel = new Color(0xab9f96)
const iron = new Color(0x69534c)
const polymer = new Color(0x1e1714)
const white = new Color(0xfff4db)

// The envelope was fitted jointly to ART13 and ART15. Hubs inside the waist
// are turned metal fittings, so they are not counted as extra large plates.
const stations = [
  [0.380, 0.457], [0.640, 0.454], [0.950, 0.413], [1.325, 0.414],
  [1.835, 0.361], [2.790, 0.403], [3.130, 0.435], [3.505, 0.462],
  [3.860, 0.527], [4.175, 0.526], [4.470, 0.506],
] as const
const beds = [5, 6, 5, 6, 5]
// Identical drilling pattern for the sockets and formed-wire endpoints.
function seat(a: number, r: number, y: number, row: number, col: number) {
  return at(a, r * (.716 + (row - 2)*.053), y, (col - (beds[row] - 1)/2) * r * .047)
}
const teeth = 72
const rows = 15
export const instrumentSpec = {
  height: 4.5, nominalDiameter: 1.52, plateGauge,
  stations: stations.map(([y, radius], i) => ({
    id: 'INSTRUMENT.P' + String(i + 1).padStart(2, '0'), y, radius,
    inserts: i < 10 ? 4 : 0, connectorBeds: i < 10 ? 8 : 0,
    connectors: i < 10 ? 8 * beds.reduce((a, b) => a + b, 0) : 0,
  })),
  socketsPerBedRow: beds, racks: 8, rowsPerRack: rows, socketsPerRackRow: 7,
  arms: teeth, finsPerArm: 5, petalFrames: 8, archesPerPetal: 17, upperSectors:8, upperLevels:4,
  levelDistances: [0, 4.8, 11.5],
}
type Quality = 0 | 1 | 2  // far / middle / near
type V = Vector3

/** Indexed material batch. All points are already in local instrument space.
 * A ring shares its normals around the circumference but not across a crease.
 * All cables of a finish are part of one draw, irrespective of bend count. */
class Batch {
  private xyz: number[] = []
  private normals: number[] = []
  private rgb: number[] = []
  private index: number[] = []

  private get count() { return this.xyz.length / 3 }
  private vertex(p: V, n: V, c: Color) {
    this.xyz.push(p.x, p.y, p.z)
    this.normals.push(n.x, n.y, n.z)
    this.rgb.push(c.r, c.g, c.b)
  }
  private quad(a: number, b: number, c: number, d: number) {
    this.index.push(a, b, c, a, c, d)
  }
  face(a: V, b: V, c: V, d: V, tint: Color) {
    const n = b.clone().sub(a).cross(c.clone().sub(a)).normalize()
    const k = this.count
    this.vertex(a, n, tint)
    this.vertex(b, n, tint)
    this.vertex(c, n, tint)
    this.vertex(d, n, tint)
    this.quad(k, k + 1, k + 2, k + 3)
  }
  box(a: number, r: number, y: number, t: number, w: number, h: number, d: number, tint: Color) {
    const p = (x: number, b: number, z: number) => at(a, r + d * z / 2, y + h * b / 2, t + w * x / 2)
    const A = p(-1, -1, -1), B = p(1, -1, -1), C = p(1, 1, -1), D = p(-1, 1, -1)
    const E = p(-1, -1, 1), F = p(1, -1, 1), G = p(1, 1, 1), H = p(-1, 1, 1)
    this.face(E, F, G, H, tint)
    this.face(B, A, D, C, tint)
    this.face(F, B, C, G, tint)
    this.face(A, E, H, D, tint)
    this.face(H, G, C, D, tint)
    this.face(A, B, F, E, tint)
  }

  // Revolve a section from its lower inside edge outwards, then up.
  turn(center: V, profile: [number, number][], n: number, tint: Color) {
    for (let j = 1; j < profile.length; j++) {
      const [r0, y0] = profile[j - 1], [r1, y1] = profile[j]
      const k = this.count, dr = r1 - r0, dy = y1 - y0
      // A flat cap needs one shared center, irrespective of side count.
      if(dy===0&&(r0===0||r1===0)){
        const normal=r0===0?down:up
        this.vertex(center.clone().addScaledVector(up,y0),normal,tint)
        around(n,(a,i)=>{
          this.vertex(at(a,r0||r1,y0).add(center),normal,tint)
          const s=k+i+1,e=k+(i+1)%n+1
          if(r0===0)this.index.push(k,e,s)
          else this.index.push(k,s,e)
        })
        continue
      }
      around(n, (a, i) => {
        const normal = at(a, dy, -dr).normalize()
        this.vertex(at(a, r0, y0).add(center), normal, tint)
        this.vertex(at(a, r1, y1).add(center), normal, tint)
        const s = k + 2 * i, e = k + 2 * ((i + 1) % n)
        if (r0 !== 0) this.index.push(s, e, e + 1)
        if (r1 !== 0) this.index.push(s, e + 1, s + 1)
      })
    }
  }
  cylinder(center: V, r: number, h: number, n: number, tint: Color, caps = true) {
    const b = h / 2
    this.turn(center, caps ? [[0,-b],[r,-b],[r,b],[0,b]] : [[r,-b],[r,b]], n, tint)
  }

  // Parallel transport around a polyline. Endpoints terminate inside hardware.
  wire(points: V[], r: number, tint: Color, sides = 4) {
    let axis: V | undefined
    for (let j = 0; j < points.length; ++j) {
      const p = points[j], k = this.count
      const tangent = points[Math.min(j + 1, points.length - 1)].clone()
        .sub(points[Math.max(j - 1, 0)]).normalize()
      if (!axis) axis = Math.abs(tangent.y) > 0.88 ? new Vector3(1,0,0) : up.clone()
      axis.addScaledVector(tangent, -axis.dot(tangent)).normalize()
      const other = tangent.clone().cross(axis)
      const first = axis
      around(sides, (a, i) => {
        const normal = first.clone().multiplyScalar(cos(a)).addScaledVector(other, sin(a))
        this.vertex(p.clone().addScaledVector(normal, r), normal, tint)
        if (j) {
          const next = (i + 1) % sides
          this.quad(k - sides + i, k - sides + next, k + next, k + i)
        }
      })
    }
  }

  /** Punch rounded ports all the way through the plate, including returns.
   * In XZ a clockwise contour faces up. Hole walls face the opposite way. */
  slab(boundary: V[], holes: V[][], h: number, tint: Color) {
    const flatten = (ring: V[]) => ring.map(v => new Vector2(v.x, v.z))
    const tris = ShapeUtils.triangulateShape(flatten(boundary), holes.map(flatten))
    const rings = [boundary, ...holes], k = this.count
    for (const ring of rings) {
      for (const p of ring) {
        this.vertex(p.clone().addScaledVector(up, h / 2), up, tint)
        this.vertex(p.clone().addScaledVector(down, h / 2), down, tint)
      }
    }
    for (const [a,b,c] of tris) {
      this.index.push(k+2*c, k+2*b, k+2*a, k+2*a+1, k+2*b+1, k+2*c+1)
    }
    rings.forEach((ring, i) => {
      for (let j = 0; j < ring.length; j++) {
        const a = ring[j], b = ring[(j+1) % ring.length]
        const l = i ? b : a, r = i ? a : b
        this.face(l.clone().addScaledVector(down,h/2), r.clone().addScaledVector(down,h/2),
          r.clone().addScaledVector(up,h/2), l.clone().addScaledVector(up,h/2), tint)
      }
    })
  }
  geometry() {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.xyz, 3))
    g.setAttribute('normal', new Float32BufferAttribute(this.normals, 3))
    g.setAttribute('color', new Float32BufferAttribute(this.rgb, 3))
    g.setIndex(this.index)
    g.computeBoundingBox()
    g.computeBoundingSphere()
    return g
  }
  addTo(group: Group, name: string, material: MeshStandardMaterial) {
    if (!this.index.length) return
    const mesh = new Mesh(this.geometry(), material)
    mesh.name = group.name + '.' + name
    mesh.matrixAutoUpdate = false
    group.add(mesh)
  }
}

const circle = (r: number, y: number, count: number) =>
  Array.from({length: count}, (_, i) => at(i * tau / count, r, y))

function port(a: number, r: number, y: number, w: number, d: number) {
  // Local clockwise chamfered rectangle, long axis tangent.
  const x = w / 2, z = d / 2, c = Math.min(x,z) * .29
  return [[-x+c,z],[x-c,z],[x,z-c],[x,-z+c],[x-c,-z],[-x+c,-z],[-x,-z+c],[-x,z-c]]
    .map(([t,s]) => at(a,r+s,y,t))
}

const arc = (count: number, f: (u: number) => V) =>
  Array.from({length: count+1}, (_, i) => f(i / count))

/** Fillet a formed conductor at each of its fixture bends. */
function bends(points: V[], radius: number) {
  const result = [points[0]]
  for (let i = 1; i < points.length - 1; ++i) {
    const p = points[i], last = points[i-1], next = points[i+1]
    const a = p.clone().lerp(last, Math.min(.42, radius / p.distanceTo(last)))
    const b = p.clone().lerp(next, Math.min(.42, radius / p.distanceTo(next)))
    result.push(a, p.clone().lerp(a.clone().lerp(b,.5),.5), b)
  }
  result.push(points.at(-1)!)
  return result
}

function finishes() {
  const metal = new MeshStandardMaterial({
    name:'INSTRUMENT · burnished metals', vertexColors:true, metalness:.92,
    roughness:.147, envMapIntensity:1.13, emissive:0x070300,
  })
  const brushed = new MeshStandardMaterial({
    name:'INSTRUMENT · formed stock', vertexColors:true, metalness:.78,
    roughness:.231, envMapIntensity:.83, emissive:0x090201,
  })
  const inserts = new MeshStandardMaterial({
    name:'INSTRUMENT · illuminated acrylic', vertexColors:true, color:0xffefdc,
    emissive:0xffb399, emissiveIntensity:5.12, roughness:.19, metalness:.05,
  })
  const fins = new MeshStandardMaterial({
    name:'INSTRUMENT · smoked vanes', vertexColors:true, metalness:.38,
    color:0x7e6b55, roughness:.194, opacity:.36, transparent:true, depthWrite:false,
    side:DoubleSide, forceSinglePass:true,
  })
  applyInstrumentOptics([metal,brushed],fins,stations)
  return { metal, brushed, inserts, fins }
}
type Finishes = ReturnType<typeof finishes>

class Workshop {
  m = new Batch()
  b = new Batch()
  lights = new Batch()
  glass = new Batch()
  sockets: Matrix4[] = []
  q: Quality
  fine: boolean
  far: boolean
  n: number
  constructor(quality: Quality) {
    this.q = quality
    this.fine = quality === 2
    this.far = quality === 0
    this.n = [16,32,64][quality]
  }
  socket(point: V, normal: V) {
    this.sockets.push(new Matrix4().makeRotationFromQuaternion(
      new Quaternion().setFromUnitVectors(up, normal)
    ).setPosition(point))
  }
  attachTerminals(target: Group, finish: MeshStandardMaterial) {
    if (this.far) return
    const unit = new Batch()
    if (this.fine) {
      // Hex collar, top shoulder and protruding steel tube. The lower end
      // seats in the mounting plate. Its buried face is intentionally absent.
      unit.turn(origin, [[.00445,0],[.00445,.0075],[0,.0075]], 6, gold)
      unit.turn(origin, [[.00235,.0075],[.00235,.014]], 4, tin)
      if (this.sockets.length !== 3000) throw new Error('Instrument connector count changed')
    } else {
      unit.turn(origin, [[.0057,0],[.004,.013]], 4, gold)
    }
    const pins = new InstancedMesh(unit.geometry(), finish, this.sockets.length)
    pins.name = target.name + '.TERMINALS'
    this.sockets.forEach((matrix, i) => pins.setMatrixAt(i, matrix))
    pins.instanceMatrix.needsUpdate = true
    pins.computeBoundingBox()
    pins.computeBoundingSphere()
    target.add(pins)
  }

  /** ART03, ART04, ART07. A bed is flush with the carrier. Its terminals
   * face whichever subassembly is actually wired to that plate. */
  plates() {
    const { n, fine, far, m, b, lights } = this
    stations.forEach(([y,r], i) => {
      const half = plateGauge / 2, hub = .19 * r, crown = i >= 7
      const sign = [2,4,5,7,9].includes(i) ? -1 : 1
      const holes = [circle(hub, y, n / 2)]
      if (i < 10) {
        around(4, a => {
          const center = .394 * r, w = .225 * r, d = .189 * r
          if (fine) {
            holes.push(port(a,center,y,w,d))
            lights.slab(port(a,center,y,w-.001,d-.001), [], plateGauge+.0007, white)
          } else {
            lights.box(a, center, y, 0, w, plateGauge+.001, d, white)
          }
        })
        around(8, a => {
          const center = r * .716
          if (fine) {
            holes.push(port(a,center,y,.316*r,.317*r))
            b.slab(port(a,center,y,.315*r,.316*r), [], plateGauge-.001, tin)
          } else if (!far) {
            b.box(a,center,y,0,.315*r,plateGauge+.001,.316*r,tin)
          }
          if (far) return
          for (let l = 0; l < beds.length; l += fine ? 1 : 2) {
            const count = beds[l]
            for (let col = 0; col < count; col += fine ? 1 : 2) {
              this.socket(seat(a, r, y+sign*(half-.0005), l, col), sign > 0 ? up : down)
            }
          }
        })
      }
      // The radial slots in ART03 leave material between the socket beds.
      // Their chamfer and the repetition on the upper plates are inferred.
      if (fine && i>=5 && i<10) around(8,a=>{
        holes.push(port(a+tau/16,.69*r,y,.101*r,.321*r))
      })
      if (fine) m.slab(circle(r,y,n), holes, plateGauge, gold)
      else m.turn(origin, [[hub,y-half],[r,y-half],[r,y+half],[hub,y+half]], n, gold)

      // Folded outer band with narrow bevels, black seams and a concealed
      // luminous strip facing the axis. Taller casings on the four top rims.
      const h = crown ? (i===7?.017:.023) : .011
      if (fine) {
        m.turn(origin, [[r-.005,y-h],[r+.002,y-h],[r+.004,y-h+.002],
          [r+.004,y+h-.002],[r+.002,y+h],[r-.005,y+h]], n, crown ? tin : shell)
        b.turn(origin, [[r+.001,y-h-.002],[r+.001,y-h]], n, polymer)
      } else {
        m.turn(origin, [[r-.006,y-h],[r+.004,y-h],[r+.004,y+h],[r-.006,y+h]], n, crown ? tin : shell)
      }
      if (!far) {
        // A blackened reveal encloses the light. Only the inner lip
        // remains visible at grazing angles beneath the plate.
        const recess=Math.min(.0017,(h-half)*.68)
        lights.turn(origin, [[r-.005,y+half+recess],[r-.005,y+half]], n, white)
        lights.turn(origin, [[r-.005,y-half],[r-.005,y-half-recess]], n, white)
        if(crown)b.turn(origin,[[r-.005,y+h],[r-.005,y+half+recess]],n,iron)
        if(crown)b.turn(origin,[[r-.005,y-half-recess],[r-.005,y-h]],n,iron)
      }
      if (fine) {
        // Short fasteners around the outer flange. Under-head shadows and
        // an engraved line provide scale at a grazing angle through the glass.
        around(36, a => {
          const yb = y + (i < 5 ? half : -half)
          b.cylinder(at(a,r*.93,yb), .0048, .0041, 6, iron, false)
          m.cylinder(at(a,r*.93,yb + (i < 5 ? .0021 : -.0021)), .0034,.0015,5,tin)
        })
        b.turn(origin, [[r*.891,y+half+.0002],[r*.887,y+half+.0002]], n, brass)
      }
      // No full-length bars across the open waist.
      if (i+1 < stations.length && i !== 4) {
        const [y1,r1] = stations[i+1]
        around(far ? 4 : 8, a => {
          a += tau/16
          const r0 = r*.825, rt = r1*.825
          const bottom = at(a,r0,y+half), top = at(a,rt,y1-half)
          m.wire([bottom,top], far ? .014 : .0085, i%2 ? tin : gold, fine ? 9 : 5)
          if (fine) {
            for (const u of [.04,.96]) {
              const center = bottom.clone().lerp(top, u)
              b.cylinder(center,.014,.018,9,nickel)
              b.cylinder(center,.0142,.0018,9,iron,false)
            }
          }
        })
      }
    })
  }

  /** ART05 and ART12. Each copper lamina carries three outward ports and
   * two return pairs. The upper harness turns up instead of down. */
  racks() {
    const { m,b,fine,far } = this
    for (const side of [-1, 1] as const) {
      const lower = side === -1
      const y0 = lower ? stations[4][0] : stations[5][0] - .396
      const [y1,r1] = lower ? stations[3] : stations[5]
      const length = lower ? .337 : .378
      const pitch = length / rows
      around(4, (a0,sector) => {
        const a = a0 + tau/8
        const point = (radial: number, height: number, t = 0) =>
          at(a, radial, y0 + side * height, t)
        const back = .113, front = .184, w = .110
        if(!far){
          const edge=lower?y0-length:y0
          m.box(a,.15,edge-.002,0,w,.006,.069,nickel)
          if(!lower)b.box(a,back,y0+length+.006,0,w+.006,.018,.013,brass)
          if(fine)for(const sign of [-1,1])
            b.cylinder(at(a,.149,edge-.006,.042*sign),.004,.005,6,iron)
        }
        b.box(a, back, y0 + side*length/2, 0, w+.006, length+.012, .013, brass)
        if (far) {
          b.box(a, .15, y0 + side*length/2, 0, w, length, .07, rose)
        }
        for (let j = 0; j < rows; ++j) {
          const dy = (j+.5) * pitch
          const y = y0 + side*dy
          if (!far){
            const plating=sector%2===0?brass:nickel
            b.box(a,.15,y,0,w,pitch-.0016,.068,j%4?plating:Cu)
          }
          if (fine) {
            const normal = at(a,1,0)
            for (const t of [-.035,0,.035]) this.socket(point(front,dy,t),normal)
            for (const s of [-1,1]) {
              for (const r of [.135,.166]) this.socket(point(r,dy,s*w/2),at(a,0,0,s))
              // Short, closed jumpers low on each side.
              m.wire(arc(6,u=>point(.1505+.0155*cos(Math.PI*u),dy,s*(.057+.046*sin(Math.PI*u)))),
                .00165, gold, 3)
            }
          } else if (!far) {
            this.socket(point(front,dy,0),at(a,1,0))
          }
          if ((far && j%3) || (!fine && !far && j%2)) continue
          for (const s of [-1,1]) {
            const t = s*.035
            // Map each group of three down to a staggered bank of seats.
            const row = 4 - Math.floor(j/3)
            const col = s < 0 ? j % 3 : beds[row] - 1 - j % 3
            const end = seat(a,r1,y1 - side*.007,row,col)
            const mid = end.clone().setY(y + (y1-y)*.36)
            const route = [point(front+.003,dy,t), point(front+.031,dy,t), mid, end]
            m.wire(fine ? bends(route,.012) : route, fine ? .00155 : far ? .0045 : .0025, tin, 3)
          }
          if (fine) {
            const r = r1 * .825, offset = .0038 * (j-7)
            m.wire([point(front,dy), point(.213,dy), point(r,dy+Math.min(.045,Math.abs(y1-y)*.38),offset),
              at(a,r,y1-side*.007,offset)],.00145,rose,3)
          }
        }
      })
    }
  }

  /** ART06 shows the broad heel, rounded toe and graded arches on a jig.
   * The orientation below the flare is inferred from ART13 and ART14.
   * The strip has an underside, a dark cut edge and a machined upper face. */
  wings() {
    const { fine,far,m,b } = this
    const y = stations[5][0]
    const ribs = [5,10,instrumentSpec.archesPerPetal][this.q]
    around(instrumentSpec.petalFrames,axis=>{
      const a=axis+tau/(2*instrumentSpec.petalFrames)
      // ART06 has two narrow drilled strips, converging before the small
      // return. Keep the same outside radius and mounting points at P06.
      const toe=.737,bend=.016,width=.005,depth=.009
      const edge=(u:number,s:number)=>at(a,.365+(toe-.365)*u,y-.005-.051*u,
        s*(.122*(1-u)+bend*u+.017*sin(u*Math.PI)))
      const rim=[
        ...arc(far?3:fine?8:4,u=>edge(u,1)),
        ...arc(far?4:fine?8:6,u=>at(a,toe+bend*sin(Math.PI*u),y-.056,bend*cos(Math.PI*u))).slice(1,-1),
        ...arc(far?3:fine?8:4,u=>edge(1-u,-1)),
      ]
      const strip=rim.map((p,i)=>{
        const dir=rim[Math.min(i+1,rim.length-1)].clone().sub(rim[Math.max(i-1,0)])
        const normal=new Vector3().crossVectors(up,dir).normalize()
        const outer=p.clone().addScaledVector(normal,width),inner=p.clone().addScaledVector(normal,-width)
        const bevel=fine?.0014:0
        return {outer,inner,bottom:outer.clone().addScaledVector(down,depth).addScaledVector(normal,-bevel),
          lining:inner.clone().addScaledVector(down,depth).addScaledVector(normal,bevel),
          outerLip:outer.clone().addScaledVector(down,depth-bevel),
          innerLip:inner.clone().addScaledVector(down,depth-bevel)}
      })
      for(let j=1;j<strip.length;j++){
        const s=strip[j-1],t=strip[j]
        m.face(s.outer,s.inner,t.inner,t.outer,gold)
        b.face(s.bottom,t.bottom,t.lining,s.lining,iron)
        m.face(s.outerLip,s.outer,t.outer,t.outerLip,brass)
        b.face(s.inner,s.innerLip,t.innerLip,t.inner,brass)
        if(fine){
          m.face(s.bottom,s.outerLip,t.outerLip,t.bottom,tin)
          m.face(s.innerLip,s.lining,t.lining,t.innerLip,shell)
        }
      }
      if(!far){
        b.box(a,.379,y-.018,0,.289,.017,.025,iron)
        for(const sign of [-1,1]){
          m.box(a,.38,y-.003,sign*.119,.034,.022,.075,shell)
          b.cylinder(at(a,.407,y+.008,sign*.119),.007,.008,6,tin)
        }
      }
      for(let j=0;j<ribs;j++){
        // Alternate holes are visible in ART06. Fit one return per two
        // pitches, staggering the opposite bed by half a wire spacing.
        const u=j/(ribs-1),pitch=1/(2*ribs-1)
        const p=edge(2*j*pitch,1),q=edge((2*j+1)*pitch,-1)
        const length=.346-.208*u**1.85
        // Long near-vertical legs, then a gentle return between the rails.
        const points=arc([6,8,12][this.q],t=>{
          const turn=Math.PI*t
          return p.clone().lerp(q,.5-.5*cos(turn))
            .addScaledVector(down,length*sin(turn)**.88)
            .addScaledVector(at(a,1,0),(.004-.039*u)*sin(turn)**1.6)
        })
        m.wire(points,fine?.00148:far?.0036:.0021,j%4?nickel:shell,3)
        if(fine){
          for(const pin of [p,q]){
            // Dark ferrules just proud of the underside. The short upper
            // end of the wire is buried inside the gold rail.
            m.cylinder(pin.clone().addScaledVector(down,depth),.0032,.004,5,iron,false)
          }
        }
      }
      // ART13/14 show a slim clamp with bowed returns in front of the
      // vertical bank. Its position on the outer flange is inferred.
      if(!far){
        const clamp=at(axis,.416,y+.134)
        m.wire([at(axis,.390,y+.006),at(axis,.416,y+.037),clamp],.0045,nickel,5)
        b.box(axis,.416,clamp.y,0,.048,.012,.014,brass)
        for(const s of [-1,1])for(let k=0;k<(fine?4:3);k++){
          m.wire(arc(fine?7:4,t=>at(axis,.416-.05*t+.014*sin(Math.PI*t),
            y+.006+.128*(1-t)**2,s*(.007+.004*k+t*(.053+.016*k)))),
            fine?.00162:.0025,k%2?iron:nickel,3)
        }
      }
    })
  }

  /** ART03 and ART08. Folded cantilevers carry five individual smoked
   * blades. The blades slope outwards, with a clear interval above the
   * arched racks in ART13. Their small pale catches carry no lettering. */
  comb() {
    const { fine,far,glass,b,m } = this
    const y=stations[6][0]
    const count=far?36:teeth
    const bladeCount=[1,3,instrumentSpec.finsPerArm][this.q]
    const step=tau/count
    around(count,(a,i)=>{
      const root=at(a,.416,y+.013)
      const shoulder=at(a,.455,y+.081)
      // Use the same curve for the folded steel and the blade seats.
      // Its outer end levels out as in the loose brackets in ART03.
      const arm=(u:number)=>at(a,.492+.218*u,y+.082-.099*u*(1.55-.55*u))
      const end=arm(1)
      if(far)b.wire([root,shoulder,end],.009,nickel,3)
      else{
        const side=at(a,0,0,.0043)
        // Leave a short steel nose through the final slot, so the outer
        // blade seats over the width of the tang rather than its end line.
        const p=[root,shoulder,...arc(bladeCount,u=>arm(u===1?1.028:u))]
        const low=(v:V)=>v.clone().addScaledVector(down,.008)
        for(let k=1;k<p.length;k++){
          const s=p[k-1],e=p[k],l=s.clone().sub(side),r=s.clone().add(side)
          const l1=e.clone().sub(side),r1=e.clone().add(side)
          m.face(l,l1,r1,r,nickel)
          b.face(l,low(l),low(l1),l1,iron)
          b.face(r1,low(r1),low(r),r,nickel)
          b.face(low(l),low(r),low(r1),low(l1),iron)
          if(k===p.length-1)b.face(l1,low(l1),low(r1),r1,nickel)
        }
      }
      if(fine){
        m.cylinder(at(a,.418,y+.015),.006,.012,6,tin)
        b.box(a,.441,y+.010,0,.016,.004,.06,nickel)
      }
      for(let j=0;j<bladeCount;j++){
        const u=far?1:(j+1)/bladeCount
        const p=arm(u)
        const front=p.y+.061,r=Math.hypot(p.x,p.z)
        // Inferred opposed slots let the inner sheets overlap in oblique
        // views. Every sheet passes through its seat. The end tab faces out.
        const outer=j===bladeCount-1
        const dr=outer?.063:.043,h=.155+.046*u,seat=.061/h
        const cant=outer?0:j%2?.016:-.016
        const v=(x:number,t:number,d=0)=>at(a,r+dr*(t-seat)+x*cant+d,front-h*t,x*r*step*.477)
        if(far){
          glass.face(at(a,.512,y+.077,-.037),v(-1,1),v(1,1),at(a,.512,y+.077,.037),iron)
          continue
        }
        glass.face(v(-1,0),v(-1,1),v(1,1),v(1,0),iron)
        const ink=(x0:number,y0:number,x1:number,y1:number,col:Color)=>{
          b.face(v(x0,y0,.00065),v(x0,y1,.00065),v(x1,y1,.00065),v(x1,y0,.00065),col)
        }
        ink(-1,.989,1,1,polymer)
        if(!fine)ink(-1,0,-.95,.989,polymer)
        if(fine){
          ink(-.95,0,.95,.011,iron)
          // Dark cut edges remain visible edge-on through the adjacent
          // smoked blades. The two narrow returns face opposite ways.
          for(const side of [-1,1]){
            const d=side*.00145
            b.face(v(side,0,d),v(side,1,d),v(side,1,-d),v(side,0,-d),polymer)
          }
        }
        if(outer){
          const mark=(x:number,t:number)=>v(x,t,.0011)
          m.face(mark(-.29,.252),mark(-.29,.408),mark(.29,.408),mark(.29,.252),i%3?shell:gold)
          if(fine)for(const t of [.302,.339])
            b.face(v(-.17,t,.0016),v(-.17,t+.013,.0016),v(.17,t+.013,.0016),v(.17,t,.0016),iron)
        }
      }
      if(fine){
        b.wire([at(a,.416,y+.023),at(a,.475,y+.111),at(a,.591,y+.108),
          at(a,.676,y+.073),end],.00173,polymer,3)
      }
    })
    if(!far)for(let j=0;j<3;j++)
      b.wire(arc(count,t=>at(t*tau,.413+j*.004,y+.023)),.002,polymer,3)
  }

  /** A continuous silver spindle with smaller turned collars and a base
   * frame. The two main tier groups meet through an open spring cage. */
  spindle() {
    const { m,b,fine,far,n } = this
    const steel = (r: number, y: number, h: number, c: Color = tin) =>
      m.cylinder(at(0,0,y),r,h,r>.1?n:fine?40:far?12:16,c)
    // Base and cap establish the documented overall height.
    steel(.268,.018,.036,iron)
    steel(.149,.066,.061,nickel)
    steel(.048,2.26,4.41,nickel)
    steel(.135,4.486,.028,iron)
    around(4, a => {
      b.box(a,.173,.055,0,.064,.046,.285,iron)
      m.cylinder(at(a,.296,.225),.018,.306,far ? 5 : 10,tin)
      if (!far) {
        b.cylinder(at(a,.296,.092),.028,.022,8,brass)
        m.cylinder(at(a,.232,.082),.011,.017,6,gold)
      }
    })
    for (const [y,r] of stations) {
      const radius = r*.224
      m.turn(origin, [[.047,y-.02],[radius,y-.02],[radius,y+.02],[.047,y+.02]], n/2, nickel)
      if (fine) {
        around(8,a=>b.cylinder(at(a,radius*.86,y+.023),.005,.007,6,iron))
      }
    }
    // Four spokes and central weights between the two lower wire bouquets.
    for (const y of [.51,.79,1.10,3.32,3.64,4.01]) {
      steel(.098,y,.024)
      if (!far) {
        steel(.097,y-.047,.020,iron)
        steel(.097,y+.047,.020,iron)
        around(4, a => m.wire([at(a,.094,y-.082),at(a,.094,y+.082)],.0044,tin,5))
      }
    }
    // ART04. Four robust spokes let light through the hub. These small
    // collars clamp the existing shaft, separate from the eleven plates.
    if(!far)for(const [y,depth] of [[1.325,.077],[1.835,.064],[2.79,-.075]]){
      const center=y+depth,R=.106
      m.turn(origin,[[R-.015,center-.008],[R,center-.008],[R,center+.008],
        [R-.015,center+.008],[R-.015,center-.008]],fine?32:16,tin)
      around(4,a=>{
        const axis=a+tau/8
        m.box(axis,.071,center,0,.014,.012,.056,nickel)
        m.cylinder(at(axis,.092,center-depth/2),.0045,Math.abs(depth),fine?7:4,tin,false)
        if(fine)b.cylinder(at(axis,.098,center+Math.sign(depth)*.011),.005,.008,6,iron)
      })
    }
    // The central spring is an open sleeve around a stepped silver barrel.
    // It is flanked by fine rods with short tension collars at both ends.
    steel(.069,2.175,.118,nickel)
    steel(.122,2.108,.014)
    steel(.125,2.234,.018,nickel)
    steel(.112,2.438,.036,gold)
    steel(.096,2.513,.045,nickel)
    steel(.111,2.668,.028,shell)
    if(!far){
      b.turn(origin,[[.047,2.94],[.117,2.94],[.117,2.963],[.047,2.963]],n/2,nickel)
      b.turn(origin,[[.068,1.909],[.068,1.925],[.05,1.925]],fine?24:12,iron)
      b.turn(origin,[[.068,2.076],[.068,2.093],[.051,2.093]],fine?24:12,iron)
      b.turn(origin,[[.112,2.220],[.112,2.225]],fine?32:16,iron)
      m.turn(origin,[[.076,2.254],[.076,2.356],[.071,2.364],[.048,2.364]],fine?32:16,nickel)
      around(fine?16:8,a=>{
        m.wire([at(a,.063,1.919),at(a,.063,2.091)],.00235,nickel,4)
      })
    }
    around(4,a=>{
      m.wire([at(a,.096,1.84),at(a,.096,2.235)],.006,tin,6)
      m.wire([at(a,.109,2.232),at(a,.109,2.785)],.005,gold,6)
      if (!far) {
        const c=at(a,.224,1.889)
        b.cylinder(c,.039,.092,10,Cu)
        m.cylinder(c.clone().addScaledVector(up,.044),.041,.012,12,gold)
        b.box(a,.101,2.145,0,.038,.074,.021,nickel)
        if(fine){
          b.turn(c,[[.042,-.043],[.042,-.035],[.039,-.035]],12,iron)
          for(const y of [-.031,.026])m.cylinder(c.clone().addScaledVector(up,y),.040,.004,12,nickel,false)
          for(const j of [-1,1]){
            const collar=at(a,.109,2.242+j*.007)
            b.cylinder(collar,.012,.007,6,iron,false)
          }
        }
        // Interleaved inverted U manifolds over four copper blocks.
        for (let j=-2;j<=2;++j) {
          const path=[at(a,.189,1.85,j*.014),at(a,.189,1.941,j*.014)]
          for(let k=1;k<10;k++){
            const u=k*Math.PI/10
            path.push(at(a,.241-.052*cos(u),1.941+.069*sin(u),j*.014))
          }
          path.push(at(a,.293,1.941,j*.014),at(a,.293,1.85,j*.014))
          m.wire(path,fine?.00275:.0039,j%2?nickel:shell,4)
          if(fine)m.wire([at(a,.11,2.147+j*.012),at(a,.122,2.147+j*.012)],.0044,shell,6)
          const route=[at(a,.095,2.147+j*.012),at(a,.174,2.147+j*.012),
            at(a,.282+j*.01,1.978),at(a,.282+j*.01,1.842)]
          m.wire(fine?bends(route,.016):route,fine?.00215:.003,iron,3)
        }
      }
    })
    m.wire(arc(far?32:fine?126:70,u=>
      at(u*tau*7,.087,1.86+.241*u)),far?.006:.0041,iron,far?3:5)
  }

  /** ART12 shows the rod and spring from the front. The open sides are
   * important: a solid cylindrical housing would lose the central gap. */
  actuators() {
    const { m,b,fine,far } = this
    for (const [r,base,scale,lo] of [[.184,1.402,1,3],[.225,3.54,.75,7],[.249,3.93,.51,8]]) {
      around(4, a => {
        const p = (h: number, off=0, side=0) => at(a,r+off*scale,base+h*scale,side*scale)
        const n = fine ? 16 : far ? 6 : 9
        const post = (h: number, rad: number, l: number, c: Color) =>
          m.cylinder(p(h),rad*scale,l*scale,n,c)
        // Tie the piston to the carrier above. The low assembly lands
        // on the open wheel, keeping the nearby acrylic window clear.
        const top=at(a,r+(lo===3?0:.023),stations[lo+1][0]-.005)
        m.wire([p(.356),top],.009*scale,nickel,far?4:7)
        if(lo===3&&!far)b.box(a,.144,1.406,0,.027,.016,.095,iron)
        else m.wire([p(.012),at(a,r+.024,stations[lo][0]+.006)],.009*scale,tin,far?4:6)
        if(fine)b.cylinder(top.clone().addScaledVector(down,.008),.014,.015,6,iron)
        post(.186,.013,.362,iron)
        post(.019,.054,.022,brass)
        post(.340,.055,.019,tin)
        post(.144,.055,.012,iron)
        if (far) {
          post(.244,.038,.142,nickel)
          return
        }
        for (let k=0;k<3;k++) post(.18+k*.056,.041,.025,k%2 ? iron : nickel)
        around(4,theta=>{
          const off=.048*sin(theta), t=.048*cos(theta)
          m.wire([p(.144,off,t),p(.34,off,t)],.003*scale,tin,4)
          if (fine) b.cylinder(p(.137,off,t),.005*scale,.009*scale,6,iron)
        })
        const helix = arc(fine ? 88 : 36, t =>
          p(.032+t*.099,.043*cos(t*tau*6),.043*sin(t*tau*6)))
        m.wire(helix,.0063*scale,iron,fine ? 4 : 3)
      })
    }
  }

  /** A pair of smooth return curves in each lower sector and a smaller
   * staggered cable bank threaded through the upper cage. */
  looms() {
    const { fine,far,m,b } = this
    // The two skirts share the 27 positions under P03. Splitting that bed
    // into 13 and 14 runs avoids duplicate sockets and gives the larger
    // return clearance below the edge before it curls up around the rim.
    const cells=beds.flatMap((count,row)=>Array.from({length:count},(_,col)=>
      ({row,col,t:col-(count-1)/2})))
    const lower=[cells.slice(0,13),cells.slice(13)]
    for(const slots of lower)slots.sort((a,b)=>a.t-b.t||a.row-b.row)
    const cubic=(a:V,b:V,c:V,d:V,t:number)=>{
      const v=1-t
      return a.clone().multiplyScalar(v*v*v).addScaledVector(b,3*v*v*t)
        .addScaledVector(c,3*v*t*t).addScaledVector(d,t*t*t)
    }
    for(const [index,slots] of lower.entries()){
      const long=index===1,lo=index+1
      const [ya,ra]=stations[lo],[yb,rb]=stations[lo+1]
      const bands=fine?slots.length:far?3:7
      const samples=far?6:fine?16:10
      around(8,(a,j)=>{
        for(let i=0;i<bands;i++){
          const u=i/(bands-1)
          const {row,col}=slots[Math.round(u*(slots.length-1))]
          const p=seat(a,ra,ya+(long?-.019:.019),row,col)
          const q=seat(a,rb,yb-(long?.006:.019),row,col)
          const apex=at(a,(long?.61:.516)-.011*row,
            ya+(long?-.012:.125)+row*.006,(u-.5)*.165)
          const outgoing=p.clone().addScaledVector(up,long?-.112:.085)
          const incoming=q.clone().addScaledVector(down,long?.157:.094)
          const before=apex.clone().addScaledVector(down,long?.121:.108)
          const after=apex.clone().addScaledVector(up,long?.116:.082)
          const path=arc(samples,t=>t<=.5?cubic(p,outgoing,before,apex,t*2):
            cubic(apex,after,incoming,q,t*2-1))
          m.wire(path,far?.0049:fine?.00162:.00246,(i+j)%4===0?tin:i%3?rose:nickel,3)
        }
        // Narrow cable returns between the core and the outer bouquet.
        if(!far)for(let k=0;k<(fine?6:2);k++){
          const axis=a+tau/16,t=(k-(fine?2.5:.5))*(fine?.011:.041)
          const pt=(r:number,y:number)=>at(axis,r,y,t)
          const h=(ya+yb)/2
          m.wire([pt(.210,ya+.006),pt(.210,ya+.061),pt(.122,h-.041),
            pt(.122,h+.041),pt(.209,yb-.066),pt(.209,yb-.006)],fine?.00172:.0027,k%2?tin:rose,3)
        }
      })
    }
    for(const [lo,hi,reach] of [[6,7,.064],[7,8,.037]]){
      const [ya,ra]=stations[lo],[yb,rb]=stations[hi]
      const bands=[3,7,14][this.q]
      around(8,(a,j)=>{
        const risers:V[]=[]
        for(let i=0;i<bands;i++){
          const u=i/(bands-1)
          const row=i%(fine?3:2)
          const col=Math.round(u*(beds[row+1]-1))
          const p=seat(a,ra,ya+.007,row+1,col)
          const q=seat(a,rb,yb-.007,3-row,col)
          const path=arc(fine?6:4,t=>{
            const spread=sin(Math.PI*t)
            return p.clone().lerp(q,t).addScaledVector(at(a,1,0),(reach-.018*row)*spread**2)
              .addScaledVector(at(a,0,0,1),spread*(u-.5)*.046)
              .addScaledVector(up,.012*sin(t*tau))
          })
          m.wire(path,far?.0049:fine?.0015:.00245,(j+i)%4===0?tin:rose,3)
          risers.push(path[(path.length-1)/2])
        }
        if(!far)for(let k=1;k<=3;k++){
          const anchor=risers[Math.floor(k*bands/4)]
          m.wire(arc(fine?14:7,u=>anchor.clone().add(
            at(a,.023*(1-cos(u*tau)),.017*sin(u*tau),.018*(1-cos(u*tau))))),
            .00178,shell,3)
        }
      })
    }
    // The deep foot and crown stay structurally continuous in inspection mode.
    for(const i of [0,8,9]) {
      const [y0,r0] = stations[i], [y1,r1] = stations[i+1]
      around(8,(a,k)=>{
        if (i === 8 && k%2) {
          const c = at(a,.314,(y0+y1)*.5)
          b.cylinder(c,.066,.216,far?8:16,nickel)
          m.cylinder(c,.068,.034,far?8:16,tin)
          m.wire([at(a,.314,y0),at(a,.314,y1)],.021,iron,8)
        } else {
          for(let j=-(far?1:fine?4:2);j<=(far?1:fine?4:2);j++) {
            const t=j*(far ? .026 : fine ? .012 : .021)
            const path = [at(a,r0*.716,y0+.005,t),at(a,r0*.716,y0+.081,t),
              at(a,r1*.716,y1-.087,t),at(a,r1*.716,y1-.005,t)]
            m.wire(fine ? bends(path,.017) : path,far ? .004 : .0021,gold,3)
          }
        }
      })
    }
  }

  /** Short rolled cable returns and insulated mounting bands behind the large
   * flanges visible looking upward in ART11. Attachment points are inferred.
   * These connect to the existing carrier beds and do not add new sockets. */
  crownReturns(){
    const {fine,far,m,b}=this
    if(far)return
    for(const index of [6,7,8,9]){
      const [bottom,r]=stations[index], [top,q]=stations[index+1]
      const mid=(bottom+top)/2
      const n=fine?48:24
      for(const sign of [-1,1]){
        const ring=sign===1?q:r, y=sign===1?top-.010:bottom+.010
        b.turn(origin,[[ring-.031,y-.005],[ring-.012,y-.005],[ring-.012,y+.006],[ring-.031,y+.006]],n,iron)
        m.turn(origin,[[ring-.011,y-.004],[ring-.011,y+.001]],n,shell)
      }
      around(8,(a,k)=>{
        const shift=(k+index)%2?1:-1
        const radius=.42*(r+q),tone=k%2?rose:brass
        const roc=new Vector3(0,mid,0)
        b.box(a,r*.813,bottom+.072,.056*shift,.054,.111,.028,Cu)
        b.box(a,q*.803,top-.063,.056*shift,.057,.063,.028,nickel)
        // Inclined internal leads bow toward an outer retaining saddle.
        const runs=fine?9:3
        for(let j=0;j<runs;j++){
          const t=j/(runs-1),d=(t-.5)*.096
          const path=arc(fine?8:4,u=>{
            const s=sin(u*Math.PI)
            const rr=(r+(q-r)*u)*.714+(.022+.027*t)*s
            return at(a,rr,bottom+.005+u*(top-bottom-.010),
              d+.015*shift*sin(u*tau))
          })
          m.wire(path,fine?.0028:.0049,j%3===1?tin:tone,3)
        }
        if(!fine)return
        // Set the spindle into the flat ends of the saddles. A long
        // diagonal tie would break through their visible side faces.
        const sleeve=at(a,(r*.813+q*.803)*.5,0,.056*shift).add(roc)
        m.wire([at(a,r*.813,bottom+.118,.056*shift),sleeve,
          at(a,q*.803,top-.086,.056*shift)],.006,nickel,5)
        m.turn(sleeve,[[.021,-.076],[.023,-.063],[.023,.071],[.018,.077]],8,rose)
        for(const y of [-.048,.045])b.cylinder(sleeve.clone().addScaledVector(up,y),.026,.019,9,polymer,false)
        // Pair of rolled copper loops beside the return with narrow crimp ends.
        for(const d of [-.011,.011]){
          const path=arc(12,u=>at(a,radius+d*.64+.023*cos(u*tau),mid+.065*sin(u*tau),-.061*shift+d+.028*cos(u*tau)))
          m.wire(path,.0031,shell,4)
          const crimp=at(a,radius+d*.64,mid+.063,-.061*shift+d)
          b.cylinder(crimp,.009,.013,6,nickel)
          m.wire([crimp,at(a,.837*q,top-.005,-.061*shift+d)],.0024,tin,3)
        }
      })
    }
  }

  /** Inferred interior stays, heat shields and cable carriers. The conductor
   * banks terminate at the existing plate beds. No additional terminals. */
  innerCarriers(){
    const {fine,far,b,m}=this
    if(far)return
    for(let i=5;i<10;i++){
      const [y,r]=stations[i], [z,q]=stations[i+1]
      const mid=(y+z)/2
      const hot=i===5
      const radius=hot?.31:.276
      const band=(atY:number,R:number,shade:Color)=>{
        b.turn(origin,[[R-.013,atY-.005],[R,atY-.005],[R,atY+.005],[R-.013,atY+.005]],fine?48:24,shade)
      }
      band(y+.055,r*.62,brass)
      band(z-.066,q*.604,iron)
      if(hot)band(y+.063,.304,Cu)
      around(8,(a,k)=>{
        const angle=a+tau/16
        const v=at(angle,radius,mid)
        // Paired supports and asymmetrical dark bobbins.
        b.cylinder(v,hot?.0095:.014,z-y-.014,fine?8:5,nickel,false)
        b.cylinder(v,hot?.021:.034,.085,fine?9:5,k%2?Cu:iron,false)
        if(fine){
          m.cylinder(v.clone().addScaledVector(down,.045),hot?.024:.036,.012,10,tin,false)
          m.cylinder(v.clone().addScaledVector(up,.042),hot?.024:.036,.012,10,shell,false)
          b.box(angle,radius-.047,z-.04,-.037,.084,.039,.048,polymer)
          for(const sign of [-1,1]){
            const hook=arc(8,t=>at(angle,radius-.03+.042*cos(Math.PI*t),
              z-.043-.078*sin(Math.PI*t),.045*sign))
            m.wire(hook,.0036,sign===1?rose:tin,3)
          }
          b.box(a,.2,y+.029,.008,.085,.043,.033,k%2?brass:iron)
          b.box(a,.2,y+.07,.008,.021,.073,.018,nickel)
        }
        if(!hot)return
        // ART13 and ART14 show a bank of straight risers with circular
        // returns. Each starts inside a bed and climbs to the next plate.
        const n=fine?16:7
        const lead=(u:number)=>.321+.017*(u%3)
        for(let t=0;t<n;t++){
          const u=t/(n-1),s=(u-.5)*.119
          const row=(t%3)+2,col=Math.round(u*(beds[row]-1))
          const p=seat(a,r,y+.008,row,col)
          const end=seat(a,q,z-.008,row,col)
          const path=[p,at(a,lead(t),y+.036,s),at(a,lead(t),z-.028,s),end]
          m.wire(path,fine?.00192:.0039,t%4?tin:rose,3)
        }
        for(const t of fine?[2,5,8,11,14]:[1,4]){
          const rad=lead(t),s=(t/(n-1)-.5)*.119
          const loop=arc(fine?11:7,u=>at(a,rad+.026*(1-cos(tau*u)),
            y+.097+.017*sin(tau*u),s+.011*(1-cos(tau*u))))
          m.wire(loop,fine?.00167:.00235,shell,3)
        }
        b.box(a,.315,z-.042,0,.145,.012,.014,brass)
      })
    }
  }

  create(materials: Finishes) {
    const group = new Group()
    group.name = ['INSTRUMENT.distant','INSTRUMENT.room','INSTRUMENT.close'][this.q]
    this.plates()
    this.spindle()
    this.racks()
    this.comb()
    this.wings()
    this.actuators()
    this.looms()
    this.crownReturns()
    this.innerCarriers()
    this.m.addTo(group,'POLISHED',materials.metal)
    this.b.addTo(group,'BRUSHED',materials.brushed)
    this.lights.addTo(group,'ACRYLIC',materials.inserts)
    this.glass.addTo(group,'VANES',materials.fins)
    this.attachTerminals(group,materials.metal)
    return group
  }
}

/** Origin at the foot of the support frame, fixed shaft +Y. Set group.position.y
 * to plan.lab.base in the caller. Distance switches use the floor-end origin. */
export function buildInstrument(): LOD {
  const lod = new LOD()
  lod.name = 'INSTRUMENT'
  lod.userData.inventory = instrumentSpec
  const materials = finishes()
  for (const quality of [2,1,0] as const) {
    const level = new Workshop(quality).create(materials)
    level.visible = quality === 2
    lod.addLevel(level,instrumentSpec.levelDistances[2-quality],.06)
  }
  return lod
}
