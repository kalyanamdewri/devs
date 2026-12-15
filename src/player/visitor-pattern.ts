import { silhouette, occlusion } from './visitor-ao'
import {
  Bone, BufferGeometry, Color, DataTexture, Float32BufferAttribute, Group, LinearFilter,
  LinearMipmapLinearFilter, MeshStandardMaterial, RepeatWrapping,
  Skeleton, SkinnedMesh, Sphere, Uint8BufferAttribute, Uint16BufferAttribute, Vector3, Vector4,
} from 'three'

const { sin, cos, max, min, PI, abs, exp } = Math
export const tau = 2 * PI
export const clamp = (v: number, a = 0, b = 1) => min(b, max(a, v))
export function ramp(a: number, b: number, x: number) {
  const u = clamp((x - a) / (b - a))
  return u * u * (3 - 2 * u)
}
export const sides = [-1, 1] as const
export type Point = [number, number, number]
export type Section = [y: number, horizontal: number, depth: number, z?: number, x?: number, shade?: number]
export type Joint = { node: Bone, index: number, rest: Point }
export type Influence = Joint | [Joint, Joint, number]
export type Binding = Joint | ((y: number, x: number, z: number) => Influence)
export type Vertex = { x: number, y: number, z: number, tone: number, color: number,
  pin?: Influence, guide?: [number, number, number, number], warmth?: number, grainU?: number, grainV?: number }
export type Sculpt = (v: Vertex, angle: number, row: number) => void

/** The same crease adds cloth volume along one edge and darkens the turned-under edge. */
export function crease(v: Vertex, a: number, distance: number, width: number, depth: number) {
  const u = distance / width
  if (abs(u) > 4) return
  const trough = exp(-u*u)
  const facing = exp(-((u - 1.32) ** 2))
  const offset = depth * (.85*facing - trough)
  v.x += offset * sin(a)
  v.z -= offset * cos(a)
  v.tone *= 1 + (abs(depth) / 5) * (.095*facing - .32*trough)
}

// R, G, B, A hold relief, roughness, metalness and albedo modulation. A skinned
// atlas keeps all materials in a single draw. The garment uses a fine diagonal
// twill, skin has an irregular pore pattern and the hair follows the groom UV.
const atlasWidth = 256, atlasHeight = 2048
function surfaceMap() {
  const w = atlasWidth, h = atlasHeight
  const texels = new Uint8ClampedArray(w*h*4)
  let seed = 743
  const noise = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 0xffffffff - .5
  }
  const locks = Array.from({ length: w }, noise)
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n = noise()
    const i = (y*w + x)*4
    if (y < 1176) {
      const warp = cos((2*x + y)*PI/3) * cos((x+y)*PI/4)
      const weft = cos(x*PI/2) * sin(y*PI/2)
      const grain = 44*weft + 61*warp + 87*n
      const twill = cos((x*2+y+.6*sin(y/19))*PI/4)
      texels[i] = 126 + grain
      texels[i+1] = 202 + 31*n + 12*weft - 13*twill
      texels[i+3] = 128 + .39*grain + 8*twill
    } else if (y < 1480) {
      const pore = 48*n - (n < -.42 ? 28 : 0)
      texels[i] = 129 + pore
      texels[i+1] = 146 + 26*n
      texels[i+3] = 128 + .37*pore + 4*cos(.42*x + .79*y) * sin(y*.2)
    } else if (y < 1824) {
      const strand = locks[(x + Math.round(1.4*sin(y*.023))) & 255]
      const fiber = 106*strand + 25*cos(x*PI*.5 + 2.2*sin(y*.035)) + 27*n
      texels[i] = 128 + fiber
      texels[i+1] = 159 - .31*fiber
      texels[i+3] = 128 + .74*fiber
    } else {
      const metal = y < 1940
      texels[i] = 128 + (metal ? 19*n : 0)
      texels[i+1] = metal ? 95 + 18*n : 54
      texels[i+2] = metal ? 225 : 0
      texels[i+3] = 128
    }
  }
  const t = new DataTexture(new Uint8Array(texels.buffer), w, h)
  t.name = 'VISITOR.surface'
  t.wrapS = RepeatWrapping
  t.minFilter = LinearMipmapLinearFilter
  t.magFilter = LinearFilter
  t.anisotropy = 2
  t.generateMipmaps = t.needsUpdate = true
  return t
}

function surfaceRow(v: Vertex) {
  const { color, y, z } = v
  if (color === dye.brass || color === dye.frame) return 1882
  // The raised corneal surfaces follow the gaze joint, the sclera the lids.
  if (color === dye.sclera) return 1962
  if (color === dye.iris || color === dye.pupil || color === dye.glint) return 2014
  if (color === dye.skin || color === dye.shadow || color === dye.lip || color === dye.nail ||
    color === dye.cheek || color === dye.temple || color === dye.lipLight)
    return (y > 1280 ? 1285 + .79*(y-1500) : 1240 + .98*(y-659)) + .11*z
  if (color === dye.brow) return 1080
  if (color === dye.hair || color === dye.copper || color === dye.root || color === dye.chestnut)
    return 1512 + 267*(v.grainV ?? ramp(1440, 1775, y))
  return 65 + .72*y + .21*z
}

function selfOcclusion(geometry: BufferGeometry) {
  const pos = geometry.getAttribute('position').array
  let hash = 2166136261
  for (const v of pos) hash = Math.imul(hash ^ Math.round(v*10000),16777619)
  for (const v of geometry.index!.array) hash = Math.imul(hash ^ v,16777619)
  const signature = geometry.userData.signature = (hash>>>0).toString(16)
  // A changed tailoring pattern still runs under HMR. Rebuild the field
  // before release. The geometry test rejects stale or missing data.
  const packed = signature === silhouette ? atob(occlusion) : ''
  const count = pos.length/3
  const map = new Uint8Array(count*2)
  geometry.userData.occlusion = packed.length === count
  if (geometry.userData.occlusion) for (let i=0; i<count; i++) {
    const pair = packed.charCodeAt(i)
    map[2*i] = (pair & 15)*17
    map[2*i+1] = (pair >> 4)*17
  }
  geometry.setAttribute('ambientPair', new Uint8BufferAttribute(map, 2, true))
}

function clothMaterial(surface: DataTexture, seat: {value: number}, focus: Vector4, bones: Bone[]) {
  const eyeJoints = ['eyelids', 'gaze'].map(name => bones.findIndex(b => b.name === 'VISITOR.' + name))
  const material = new MeshStandardMaterial({
    roughness: 1, metalness: 1, vertexColors: true,
    bumpMap: surface, bumpScale: .33, roughnessMap: surface, metalnessMap: surface,
  })
  material.name = 'VISITOR.woven'
  // Reuse Three's existing packed lookup. A thin grazing sheen remains tied
  // to direct and indirect lighting. No independent emission or baked light.
  material.onBeforeCompile = shader => {
    shader.uniforms.seatedWeight = seat
    shader.uniforms.eyeFocus = {value: focus}
    shader.uniforms.eyeJoints = {value: eyeJoints}
    shader.vertexShader = `
      attribute vec2 ambientPair;
      uniform float seatedWeight;
      uniform vec4 eyeFocus;
      uniform vec2 eyeJoints;
      varying float vLocalOcclusion;
      varying vec3 vCornea;
    ` + shader.vertexShader.replace('#include <color_vertex>', `
      #include <color_vertex>
      vLocalOcclusion = mix(ambientPair.x, ambientPair.y, seatedWeight);
      // Curl the closing edge around the eye. The inner and outer corners
      // barely travel while the upper lid moves over the front of the globe.
      float lidBow = .0;
      float lidPin = .0;
      if (eyeFocus.z < 1.) {
        if (skinIndex.x == eyeJoints.x || skinIndex.x == eyeJoints.y) lidPin += skinWeight.x;
        if (skinIndex.y == eyeJoints.x) lidPin += skinWeight.y;
        float t = clamp((abs(position.x)-.0315)/.015,-1.,1.);
        lidBow = (2.76*t*t+.53*t-.52)*lidPin*(1.-eyeFocus.z);
      }
      vCornea = vec3(0.);
      if (uv.y > 1940.0/2048.0) {
        // Evaluate iris pigment in millimetres below the moving aperture.
        // A half blink occludes a round pupil instead of flattening it.
        float raised = step(1990.0/2048.0, uv.y);
        float side = sign(position.x);
        vec2 xy = position.xy*1000.0 - vec2(side*30.94, 1581.0);
        xy += raised*eyeFocus.xy;
        xy.y = xy.y*eyeFocus.z + eyeFocus.w - side*.30 + lidBow;
        vCornea.xy = xy-eyeFocus.xy;
      }
    `).replace('#include <begin_vertex>', `
      #include <begin_vertex>
      if (lidPin>.0) transformed.y += .001*lidBow/(1.-lidPin*(1.-eyeFocus.z));
    `).replace('#include <project_vertex>', `
      #include <project_vertex>
      if (uv.y > 1940.0/2048.0) {
        // Lateral view direction relative to the cornea. The glints drift
        // over the iris as the viewer orbits a stationary head.
        vec4 across = bindMatrix * vec4(1.,0.,0.,0.);
        across = modelViewMatrix * (bindMatrixInverse * (boneMatX * across));
        vCornea.z = dot(normalize(across.xyz),normalize(-mvPosition.xyz));
      }
    `)
    shader.fragmentShader = `
      varying float vLocalOcclusion;
      varying vec3 vCornea;
      uniform vec4 eyeFocus;
    ` + shader.fragmentShader
    shader.fragmentShader = shader.fragmentShader.replace('#include <aomap_fragment>', `
      #include <aomap_fragment>
      reflectedLight.indirectDiffuse *= 1.0 - .76*vLocalOcclusion;
      reflectedLight.indirectSpecular *= 1.0 - .72*vLocalOcclusion;
      reflectedLight.directDiffuse *= 1.0 - .28*vLocalOcclusion;
      reflectedLight.directSpecular *= 1.0 - .33*vLocalOcclusion;
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      float zone = vRoughnessMapUv.y;
      float textile = 1.0 - step(1176.0/2048.0, zone);
      float skin = (1.0-textile) * (1.0-step(1480.0/2048.0,zone));
      float hair = step(1480.0/2048.0,zone) * (1.0-step(1824.0/2048.0,zone));
      diffuseColor.rgb *= 1.0 + (texelRoughness.a-.502) * (.87 + .63*hair);
      if (zone > 1940.0/2048.0) {
        vec2 iris = vCornea.xy / 5.85;
        float radius = length(iris);
        float angle = atan(iris.y, iris.x + .00001);
        float fibers = .52 + .28*sin(17.*angle + 2.8*radius) + .20*sin(33.*angle - 4.*radius);
        float rim = 1.0 - .72*smoothstep(.77,.98,radius);
        vec3 brown = vec3(.077,.038,.017)*rim*(.74+.83*fibers);
        vec3 irisColor = mix(vec3(.005,.0035,.003), brown, smoothstep(.37,.46,radius));
        vec2 socket = vCornea.xy + eyeFocus.xy;
        float corner = smoothstep(6.,15.,abs(socket.x));
        vec3 white = mix(vec3(.43,.354,.307),vec3(.146,.074,.060),corner);
        vec3 pigment = mix(irisColor,white,smoothstep(.95,1.035,radius));
        // The lid shades the upper iris. Two differently sized catchlights
        // borrow the surface illumination so both fade in a dark room.
        float shade = 1.0 - .58*smoothstep(-.3,4.3,socket.y);
        vec2 reflection = iris-vec2(.34*vCornea.z,0.);
        float spot = 1.0 - smoothstep(.035,.183,length(reflection-vec2(.276,.309)));
        float fleck = 1.0 - smoothstep(.0,.099,length(reflection-vec2(-.36,-.27)));
        vec3 wet = pigment*shade + vec3(.94,.965,1.)*(.89*spot + .17*fleck);
        float open = smoothstep(.07,.4,eyeFocus.z);
        diffuseColor.rgb = mix(vec3(.027,.013,.009),wet,open);
        roughnessFactor = mix(.62,.265,open);
      }
    `).replace('#include <opaque_fragment>', `
      vec3 facing = normalize(vViewPosition);
      float incidence = saturate(dot(normal,facing));
      float rim = (1.0-incidence)*(1.0-incidence);
      // Recover the local diffuse irradiance for a grazing cloth sheen.
      // It follows the room lighting and fades into the baked creases.
      vec3 indirect = reflectedLight.indirectDiffuse / max(diffuseColor.rgb, vec3(.015));
      outgoingLight += totalDiffuse * rim * (.38*textile + .87*hair);
      outgoingLight += indirect * textile * rim * (.017 + .025*texelRoughness.a);
      outgoingLight += totalDiffuse * vec3(.24,.122,.081)*skin*(1.0-incidence);
      // The artist's flow U crosses each lock. Its constant-U derivative
      // follows that lock through head turns, tied loops and flyaways.
      vec3 strand = dFdx(vViewPosition)*dFdy(vRoughnessMapUv.x)
                  - dFdy(vViewPosition)*dFdx(vRoughnessMapUv.x);
      if (hair > .5) {
        vec3 flow = strand * inversesqrt(max(1e-25,dot(strand,strand)));
        vec3 sky = viewMatrix[1].xyz;
        vec3 halfSky = normalize(facing + .88*sky);
        float d = dot(flow,halfSky);
        float band = exp2(-28.0*d*d)*smoothstep(-.25,.8,dot(normal,halfSky));
        float strands = .32 + 1.36*texelRoughness.a;
        outgoingLight += indirect * strands * (vec3(.043,.034,.029)*band + vec3(.028,.022,.019)*rim);
        outgoingLight += totalDiffuse * .10;
      }
      #include <opaque_fragment>
    `)
  }
  return material
}

/** Resample staggered horizontal patterns without moving the original rows.
 * Smooth the cross section, preserving abrupt seams at close row spacing. */
export function subdivide(sections: Section[], spacing: number): Section[] {
  const out: Section[] = []
  for (let i=0; i<sections.length; i++) {
    const l = sections[i-1], a = sections[i], b = sections[i+1], r = sections[i+2]
    out.push(a)
    if (!b) break
    const distance = b[0] - a[0]
    const n = Math.ceil(distance / spacing)
    for (let k=1; k<n; k++) {
      const t = k/n
      const value = (j: number) => {
        const d = j === 5 ? 1 : 0
        const p = a[j] ?? d, q = b[j] ?? d
        const dl = (q-(l?.[j] ?? p)) * distance / (b[0]-(l?.[0] ?? a[0]))
        const dr = ((r?.[j] ?? q)-p) * distance / ((r?.[0] ?? b[0])-a[0])
        return p + t*(dl + t*(3*(q-p) - 2*dl - dr + t*(dl + dr - 2*(q-p))))
      }
      out.push([a[0] + distance*t, value(1), value(2), value(3), value(4), value(5)])
    }
  }
  return out
}

// Pattern pieces use millimetres in the bind pose. Only metres leave this module.
// Each surface shares the same indexed, vertex-coloured skinned draw call.
export class Tailor {
  readonly seatedWeight = {value:0}
  readonly focus = new Vector4(0,0,1,0)
  bones: Bone[] = []
  private positions: number[] = []
  private indices: number[] = []
  get indexCount(){return this.indices.length}
  private weights: number[] = []
  private bonesPerVertex: number[] = []
  private colors: number[] = []
  private uv: number[] = []
  private guides: number[] = []
  private dyes = new Map<number, Color>()

  joint(id: string, rest: Point, parent?: Joint): Joint {
    const node = new Bone()
    node.name = 'VISITOR.' + id
    node.position.fromArray(rest).multiplyScalar(.001)
    if (parent) {
      node.position.sub(new Vector3(...parent.rest).multiplyScalar(.001))
      parent.node.add(node)
    }
    return { node, index: this.bones.push(node) - 1, rest }
  }

  private stitch(v: Vertex, bind: Binding) {
    const { x, y, z, tone, color } = v
    const slot = this.positions.length / 3
    this.positions.push(x * .001, y * .001, z * .001)
    if (v.guide) this.guides.push(slot, ...v.guide)
    let dye = this.dyes.get(color)
    if (!dye) {
      dye = new Color(color)
      this.dyes.set(color, dye)
    }
    const tint = v.warmth ?? 0
    this.colors.push(dye.r*tone*(1+.12*tint), dye.g*tone*(1-.11*tint), dye.b*tone*(1-.09*tint))
    this.uv.push(v.grainU ?? ((x*.94 + z*.45 + y*.17)/atlasWidth), surfaceRow(v)/atlasHeight)
    const joints = v.pin ?? (typeof bind === 'function' ? bind(y, x, z) : bind)
    if (Array.isArray(joints)) {
      this.bonesPerVertex.push(joints[0].index, joints[1].index, 0, 0)
      this.weights.push(1 - joints[2], joints[2], 0, 0)
    } else {
      this.bonesPerVertex.push(joints.index, 0, 0, 0)
      this.weights.push(1, 0, 0, 0)
    }
    return slot
  }

  private join(start: number, count: number) {
    for (let k = 0; k < count; k++) {
      const i = start + k
      const n = start + (k + 1) % count
      this.indices.push(i, i + count, n, n, i + count, n + count)
    }
  }

  /** Open rectangular patch. Adjacent samples share a normal across the grid. */
  patch(nx: number, ny: number, bind: Binding, sample: (u: number, v: number) => Vertex, reverse = false) {
    const base = this.positions.length/3
    for (let j=0; j<=ny; j++) for (let k=0; k<=nx; k++) {
      this.stitch(sample(k/nx, j/ny), bind)
      if (j === ny || k === nx) continue
      const a = base + j*(nx+1) + k, b = a+nx+1
      if (reverse) this.indices.push(a,a+1,b, a+1,b+1,b)
      else this.indices.push(a,b,a+1, a+1,b,b+1)
    }
  }

  /** A pattern is a stack of cross sections from hem to collar, starting at the front. */
  loft(sections: Section[], dye: number, bind: Binding, n = 20, shape?: Sculpt, cap = true) {
    const base = this.positions.length / 3
    for (let row = 0; row < sections.length; row++) {
      const [y, rx, rz, z = 0, x = 0, tone = 1] = sections[row]
      for (let i = 0; i < n; i++) {
        const a = i * tau / n
        const v = { x: x + rx * sin(a), y, z: z - rz * cos(a), color: dye, tone }
        shape?.(v, a, row)
        this.stitch(v, bind)
      }
      if (row > 0) this.join(base + (row - 1) * n, n)
    }
    if (cap) {
      const top = base + (sections.length - 1) * n
      for (let k = 1; k < n - 1; k++) {
        this.indices.push(base, base + k, base + k + 1, top, top + k + 1, top + k)
      }
    }
  }

  oval([x, y, z]: Point, [rx, ry, rz]: Point, dye: number, bind: Binding, n = 12, rings = 8, shape?: Sculpt) {
    const sections: Section[] = []
    for (let j = 0; j <= rings; j++) {
      const t = (j / rings - .5) * (PI - .015)
      sections.push([y + ry * sin(t), rx * cos(t), rz * cos(t), z, x])
    }
    this.loft(sections, dye, bind, n, shape)
  }

  /** Parallel-transported taper for seams, cords, hair and fingers. */
  seam(path: Point[], diameter: number | number[], dye: number, bind: Binding, n = 5) {
    const base = this.positions.length / 3
    const t = new Vector3(), u = new Vector3(), v = new Vector3()
    for (let j = 0; j < path.length; j++) {
      const last = path[max(0, j - 1)], next = path[min(path.length - 1, j + 1)]
      t.set(next[0] - last[0], next[1] - last[1], next[2] - last[2]).normalize()
      if (j === 0) {
        if (abs(t.x) < .75) u.set(1, 0, 0)
        else u.set(0, 1, 0)
      }
      u.addScaledVector(t, -t.dot(u)).normalize()
      v.crossVectors(u, t)
      const r = (typeof diameter === 'number' ? diameter : diameter[j]) / 2
      const [x, y, z] = path[j]
      for (let k = 0; k < n; k++) {
        const a = tau * k / n, c = r * cos(a), s = r * sin(a)
        this.stitch({
          x: x + u.x * c + v.x * s, y: y + u.y * c + v.y * s,
          z: z + u.z * c + v.z * s, color: dye, tone: 1,
        }, bind)
      }
      if (j > 0) this.join(base + (j - 1) * n, n)
    }
    const top = base + (path.length - 1) * n
    for (let k = 1; k < n - 1; k++) {
      this.indices.push(base, base + k, base + k + 1, top, top + k + 1, top + k)
    }
  }

  finish(root: Group) {
    const geometry = new BufferGeometry()
    geometry.setIndex(this.indices)
    geometry.setAttribute('position', new Float32BufferAttribute(this.positions, 3))
    geometry.setAttribute('color', new Float32BufferAttribute(this.colors, 3))
    geometry.setAttribute('uv', new Float32BufferAttribute(this.uv, 2))
    geometry.setAttribute('skinIndex', new Uint16BufferAttribute(this.bonesPerVertex, 4))
    geometry.setAttribute('skinWeight', new Float32BufferAttribute(this.weights, 4))
    geometry.computeVertexNormals()
    // The sleeve and body are separate patterned surfaces. Across the overlap
    // use a common shoulder slope, so flexion does not expose a hard sphere.
    const normal = geometry.getAttribute('normal')
    const direction = new Vector3(), slope = new Vector3()
    for (let i=0; i<normal.count; i++) {
      const x = this.positions[i*3], y = this.positions[i*3+1], z = this.positions[i*3+2]
      if (abs(x)<.115 || y<1.307 || y>1.426 || abs(z)>.09) continue
      const k = ramp(1.307, 1.368, y) * ramp(.115, .157, abs(x))
        * ramp(.231, .18, abs(x)) * ramp(.089, .064, abs(z))
      slope.set(Math.sign(x)*(.49 + 5*(abs(x)-.17)), .72 + 8*(y-1.374), z*17).normalize()
      direction.fromBufferAttribute(normal, i).lerp(slope, k).normalize()
      normal.setXYZ(i, direction.x, direction.y, direction.z)
    }
    for (let i=0; i<this.guides.length; i+=5) {
      const slot = this.guides[i]
      slope.fromArray(this.guides,i+1).normalize()
      direction.fromBufferAttribute(normal,slot).lerp(slope,this.guides[i+4]).normalize()
      normal.setXYZ(slot,direction.x,direction.y,direction.z)
    }
    selfOcclusion(geometry)
    const surface = surfaceMap()
    const material = clothMaterial(surface,this.seatedWeight,this.focus,this.bones)
    const mesh = new SkinnedMesh(geometry, material)
    mesh.name = 'VISITOR.mesh'
    mesh.add(this.bones[0])
    mesh.updateMatrixWorld(true)
    const skeleton = new Skeleton(this.bones)
    mesh.bind(skeleton)
    mesh.castShadow = true
    mesh.receiveShadow = true
    // Constant local bound encloses gait, reaching, and seated poses without a per-frame CPU skin.
    mesh.boundingSphere = new Sphere(new Vector3(0, .88, 0), 1.1)
    root.add(mesh)
    return () => {
      root.removeFromParent()
      skeleton.dispose()
      geometry.dispose()
      surface.dispose()
      material.dispose()
    }
  }
}

export const dye = {
  shell: 0x526b61, fold: 0x364e49, facing: 0x243833, thread: 0x889588,
  yoke: 0x603a33, terracotta: 0xb77952, cuff: 0x293d39, cotton: 0xdcd5bc,
  brass: 0xcaaa78, rubber: 0x353333, sole: 0xc3bba6, suede: 0x775c49,
  twill: 0x343c45, dart: 0x222831, seam: 0x525965,
  skin: 0xa06549, shadow: 0x6a3627, lip: 0x73362b, iris: 0x312622, nail: 0xba8269,
  cheek: 0xaa6049, temple: 0xa56149,
  hair: 0x41271e, root: 0x211612, copper: 0x74412a, frame: 0x695448,
  chestnut: 0x573629, brow: 0x39241b, lipLight: 0xad6051, pupil: 0x171210, sclera: 0xd1bdab, glint: 0xfff5ee,
}


/** Attach seam tape and raised pieces to the deformed pattern itself.
 * Interpolate in the exact lower or upper triangle used by the loft. */
export function panel(t: Tailor, sections: Section[], color: number, bind: Binding,
  count: number, sculpt: Sculpt) {
  const mesh: Point[] = []
  t.loft(sections, color, bind, count, (v, angle, row) => {
    sculpt(v,angle,row)
    mesh.push([v.x,v.y,v.z])
  })
  return (y: number, a: number, gap = 0): Point => {
    let i = 1
    while (i < sections.length - 1 && sections[i][0] < y) i++
    const f = clamp((y-sections[i-1][0])/(sections[i][0]-sections[i-1][0]))
    const scaled = (a/tau - Math.floor(a/tau))*count
    const j = Math.floor(scaled)%count, h = scaled - Math.floor(scaled)
    const next = (j+1)%count
    const A = mesh[(i-1)*count + j], B = mesh[(i-1)*count + next]
    const C = mesh[i*count + j], D = mesh[i*count + next]
    const component = (k: number) => f+h < 1 ?
      (1-f-h)*A[k] + f*C[k] + h*B[k] :
      (f+h-1)*D[k] + (1-f)*B[k] + (1-h)*C[k]
    return [component(0)+gap*sin(a), component(1), component(2)-gap*cos(a)]
  }
}

export function trim([x,y,z]: Point, color: number, tone=1): Vertex {
  return {x,y,z,color,tone}
}
