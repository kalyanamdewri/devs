/** Slow, all-vertex motion sweep. The unit suite separately checks ankle
 * locking and furniture geometry on smaller, targeted vertex sets. */
import { Vector3 } from 'three'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { gzipSync } from 'node:zlib'
import { strict as assert } from 'node:assert'
import { createVisitor } from '../src/player/visitor.ts'
import { visitorStride } from '../src/player/visitor-motion.ts'

const visitor = createVisitor()
const { root, pose, feet } = visitor
const mesh = root.getObjectByName('VISITOR.mesh')
const geometry = mesh.geometry
const n = geometry.attributes.position.count
const vector = new Vector3()
const count = 64, folder = 'output/playwright/scratch'
mkdirSync(folder, {recursive:true})
const states = [
  ['idle', {}], ['reach', { reach:1 }], ['pivot', { turn:1.85 }],
  ['step', { speed:.38, turn:1.85 }], ['walk', { speed:2.22 }],
  ['reverse', { speed:-2.22, turn:-1.85 }], ['side', { strafe:2.22, turn:1.85 }],
  ['diagonal', { strafe:-1.57, speed:1.57, turn:-1.85, reach:1 }],
  ['accelerate', { speed:2.9 }], ['brisk', { speed:4.05, turn:1.85 }],
  ['sideBrisk', { strafe:4.05, turn:-1.85 }], ['fastReach', { speed:-4.05, reach:1 }],
  ['task', { seated:true, seatKind:'office' }], ['screen', { seated:true, seatKind:'projection' }],
  ['bench', { seated:true, seatKind:'bench' }],
]
const report = {
  frames: 0, vertices: n, triangles: geometry.index.count/3, bones: mesh.skeleton.bones.length,
  signature: geometry.userData.signature, occlusion: geometry.userData.occlusion,
  mesh: [], textures: [], data: [], samples: [], errors: [],
}
root.traverse(m => {
  if (!m.isMesh) return
  const g = m.geometry
  report.mesh.push({
    name:m.name, vertices:g.attributes.position.count, triangles:g.index.count/3,
    bytes:Object.values(g.attributes).reduce((sum,a)=>sum+a.array.byteLength,g.index.array.byteLength)
  })
  for (const texture of new Set(Object.values(m.material).filter(x=>x?.isTexture))) {
    const {width,height,data} = texture.image
    report.textures.push({name:texture.name, width,height, bytes:data.byteLength})
  }
})
for (const name of ['visitor-ao','visitor-gait']) {
  const file = readFileSync('src/player/' + name + '.ts')
  report.data.push({name, bytes:file.length, gzip:gzipSync(file).length})
}
for (const [mode, config] of states) {
  const base = { speed:0, strafe:0, turn:0, reach:0, seated:false, ...config }
  const velocity = Math.hypot(base.speed,base.strafe)
  const period = velocity ? visitorStride(velocity)/velocity : base.turn ? 1/1.24 : 18.73
  const sample = { mode, minY:Infinity, maxY:-Infinity, tallest:0, radius:0, maxContactError:0 }
  for (let i=0; i<=count; i++) {
    const phase = i/count, time = period*phase
    pose({...base, phase, time, distance:velocity*time})
    root.updateMatrixWorld(true)
    let floor=Infinity
    for (let j=0; j<n; j++) {
      mesh.getVertexPosition(j,vector)
      floor = Math.min(floor,vector.y)
      sample.tallest = Math.max(sample.tallest,vector.y)
      sample.radius = Math.max(sample.radius,mesh.boundingSphere.center.distanceToSquared(vector))
    }
    sample.minY = Math.min(sample.minY,floor)
    sample.maxY = Math.max(sample.maxY,floor)
    const support = Math.min(feet.left.y,feet.right.y)
    sample.maxContactError = Math.max(sample.maxContactError,Math.abs(support-floor))
    report.frames++
  }
  sample.radius = Math.sqrt(sample.radius)
  if (!(sample.minY>=-1e-6 && sample.radius<=mesh.boundingSphere.radius && sample.maxContactError<1e-6))
    report.errors.push(mode)
  if (!base.seated && velocity<=2.22 && sample.maxY>1e-6)
    report.errors.push(mode+' support')
  report.samples.push(sample)
}
visitor.dispose()
const path = folder+'/vis2-vertices.json'
writeFileSync(path, JSON.stringify(report,null,2)+'\n')
console.log(path,report.frames,'frames,',report.frames*n,'vertex samples')
assert.equal(report.occlusion,true)
assert.deepEqual(report.errors,[])
