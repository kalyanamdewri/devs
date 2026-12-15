/**
 * Bake short-range ambient visibility onto the authored skinned meshes.
 * Run with node --import tsx scripts/visitor-bake.mjs. All inputs are local.
 * The two pose fields occupy one byte per vertex. The build uses their small
 * generated source module and has no network, compiler or storage dependency.
 */
import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { performance } from 'node:perf_hooks'
import { Vector3 } from 'three'
import { createVisitor } from '../src/player/visitor.ts'

const { sqrt, sin, cos, min, max, abs } = Math
const draft = process.argv.includes('--draft')
const samples = draft ? 16 : 96
const radius = .058
const visitor = createVisitor()
const mesh = visitor.root.children[0]
const g = mesh.geometry
const indices = g.index.array
const count = g.attributes.position.count
const triplets = new Float64Array(indices.length*3)
const low = new Float64Array(indices.length)
const high = new Float64Array(indices.length)
const centre = new Float64Array(indices.length)
const triangles = Array.from({length:indices.length/3}, (_,i) => i)
const start = performance.now()

function collectVertices(seated) {
  visitor.pose({ time:0, distance:0, speed:0, turn:0, reach:0, seated })
  visitor.root.updateMatrixWorld(true)
  mesh.skeleton.update()
  const { skinIndex, skinWeight, normal } = g.attributes
  const bones = mesh.skeleton.boneMatrices
  const positions = new Float64Array(3*count)
  const normals = new Float64Array(3*count)
  const p = new Vector3()
  for (let i=0; i<count; i++) {
    mesh.getVertexPosition(i,p).toArray(positions,3*i)
    const x = normal.getX(i), y = normal.getY(i), z = normal.getZ(i)
    p.setScalar(0)
    for (let j=0; j<4; j++) {
      const w = skinWeight.getComponent(i,j)
      if (w===0) continue
      const k = 16*skinIndex.getComponent(i,j)
      p.x += w*(bones[k]*x+bones[k+4]*y+bones[k+8]*z)
      p.y += w*(bones[k+1]*x+bones[k+5]*y+bones[k+9]*z)
      p.z += w*(bones[k+2]*x+bones[k+6]*y+bones[k+10]*z)
    }
    p.normalize().toArray(normals,3*i)
  }
  for (let i=0; i<indices.length; i+=3) {
    for (let k=0; k<3; k++) {
      const a = positions[indices[i]*3+k]
      const b = positions[indices[i+1]*3+k]
      const c = positions[indices[i+2]*3+k]
      low[i+k] = min(a,b,c)
      high[i+k] = max(a,b,c)
      centre[i+k] = (a+b+c)/3
      triplets[3*i+k] = a
      triplets[3*i+k+3] = b-a
      triplets[3*i+k+6] = c-a
    }
  }
  return { positions, normals }
}

function partition(ids) {
  const l = [Infinity,Infinity,Infinity], h = [-Infinity,-Infinity,-Infinity]
  for (const id of ids) for (let i=0; i<3; i++) {
    l[i] = min(l[i],low[id*3+i])
    h[i] = max(h[i],high[id*3+i])
  }
  const node = { lx:l[0], ly:l[1], lz:l[2], hx:h[0], hy:h[1], hz:h[2],
    left:null, right:null, first:0, last:0 }
  if (ids.length<=8) {
    node.first = order.length
    order.push(...ids)
    node.last = order.length
  } else {
    const extent = l.map((v,i) => h[i]-v)
    const axis = extent.indexOf(max(...extent))
    ids.sort((a,b) => centre[a*3+axis]-centre[b*3+axis] || a-b)
    const half = ids.length>>1
    node.left = partition(ids.slice(0,half))
    node.right = partition(ids.slice(half))
  }
  return node
}

const order = []
// Mutable scratch ray shared by the depth-first traversal.
let ox,oy,oz,dx,dy,dz,ix,iy,iz,hit
function intersect(node) {
  const xa=(node.lx-ox)*ix, xb=(node.hx-ox)*ix
  const ya=(node.ly-oy)*iy, yb=(node.hy-oy)*iy
  const za=(node.lz-oz)*iz, zb=(node.hz-oz)*iz
  if (max(0,min(xa,xb),min(ya,yb),min(za,zb)) > min(hit,max(xa,xb),max(ya,yb),max(za,zb))) return
  if (node.left) {
    intersect(node.left)
    intersect(node.right)
    return
  }
  const t = triplets
  for (let j=node.first; j<node.last; j++) {
    const a=order[j]*9
    const px=dy*t[a+8]-dz*t[a+7], py=dz*t[a+6]-dx*t[a+8], pz=dx*t[a+7]-dy*t[a+6]
    const det=t[a+3]*px+t[a+4]*py+t[a+5]*pz
    if (abs(det)<1e-13) continue
    const tx=ox-t[a], ty=oy-t[a+1], tz=oz-t[a+2]
    const u=(tx*px+ty*py+tz*pz)/det
    if (u<0 || u>1) continue
    const qx=ty*t[a+5]-tz*t[a+4], qy=tz*t[a+3]-tx*t[a+5], qz=tx*t[a+4]-ty*t[a+3]
    const v=(dx*qx+dy*qy+dz*qz)/det
    if (v<0 || u+v>1) continue
    const d=(t[a+6]*qx+t[a+7]*qy+t[a+8]*qz)/det
    if (d>.00014 && d<hit) hit=d
  }
}

function bake(seated) {
  const {positions, normals} = collectVertices(seated)
  order.length = 0
  const tree = partition(triangles)
  const field = new Uint8Array(count)
  const n = new Vector3(), tangent = new Vector3(), side = new Vector3()
  const rays = Array.from({length:samples}, (_,i) => {
    const u = (i+.5)/samples, angle = i*2.399963229728653
    return [sqrt(u)*cos(angle),sqrt(u)*sin(angle),sqrt(1-u)]
  })
  for (let i=0; i<count; i++) {
    n.fromArray(normals,i*3)
    if (n.lengthSq()<.99) continue
    ox=positions[i*3]+.00064*n.x
    oy=positions[i*3+1]+.00064*n.y
    oz=positions[i*3+2]+.00064*n.z
    tangent.set(abs(n.x)>.72 ? 0 : 1,abs(n.x)>.72 ? 1 : 0,0)
    tangent.addScaledVector(n,-n.dot(tangent)).normalize()
    side.crossVectors(n,tangent)
    let coverage = 0
    for (const [a,b,c] of rays) {
      dx=a*tangent.x+b*side.x+c*n.x
      dy=a*tangent.y+b*side.y+c*n.y
      dz=a*tangent.z+b*side.z+c*n.z
      ix=1/(dx || 1e-13)
      iy=1/(dy || 1e-13)
      iz=1/(dz || 1e-13)
      hit=radius
      intersect(tree)
      coverage += 1 - hit/radius
    }
    field[i] = Math.round(15*coverage/samples)
  }
  console.log(seated?'Seat':'Rest', samples*count, 'rays;', Math.round(performance.now()-start), 'ms cumulative')
  return field
}
try {
  const rest = bake(false), seat = bake(true)
  const encoded = Buffer.from(rest.map((x,i) => x + (seat[i]<<4))).toString('base64')
  const text = [
    '// Short-range self-occlusion for the original rig. Regenerate using scripts/visitor-bake.mjs.',
    '// Four bits each for the standing and seated poses. Body vertices only.',
    'export const silhouette = '+JSON.stringify(g.userData.signature),
    'export const occlusion = [',
    ...encoded.match(/.{1,128}/g).map(s=>"  '"+s+"',"),
    "].join('')",
    '',
  ].join('\n')
  if (draft) mkdirSync('output/playwright/scratch',{ recursive:true })
  const path = draft ? 'output/playwright/scratch/vis2-occlusion.ts' : 'src/player/visitor-ao.ts'
  if (!existsSync(path) || readFileSync(path,'utf8') !== text) writeFileSync(path,text)
} finally {
  visitor.dispose()
}
