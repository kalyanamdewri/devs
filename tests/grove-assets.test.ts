import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import * as T from 'three'
import { buildGrove } from '../src/world/grove'
import { GroveMaterials, loadGrovePlates } from '../src/world/grove-materials'
import { disposeTree } from '../src/visual/kit'
import { plan } from '../src/world/plan'

test('all nine local scan channels match their inventory and payload ceiling',()=>{
  const inventory=JSON.parse(readFileSync('public/grove/credits.json','utf8'))
  assert.equal(inventory.license,'CC0-1.0')
  const names=new Set<string>()
  let bytes=0
  for(const group of inventory.materials) {
    assert.ok(group.creator && group.url.startsWith('https://polyhaven.com/a/'))
    assert.ok(group.metres>1 && group.metres<3)
    for(const item of group.files) {
      assert.match(item.filename,/^(bark|needles|trail)-(diff|nor_gl|arm)\.webp$/)
      assert.match(item.source,/^https:\/\/dl\.polyhaven\.org\//)
      const file=readFileSync('public/grove/'+item.filename)
      assert.equal(file.toString('ascii',8,12),'WEBP')
      assert.equal(file.length,item.bytes)
      assert.equal(createHash('sha256').update(file).digest('hex'),item.sha256)
      bytes+=file.length
      names.add(item.filename)
    }
  }
  assert.equal(names.size,9)
  assert.ok(bytes<=8*1024*1024)
})

const watch=(texture:T.Texture,tag:string,events:string[])=>{
  texture.addEventListener('dispose',()=>events.push(tag))
  return texture
}
test('a missing normal plate retains procedural soil and releases its unused maps',async()=>{
  const disposed:string[]=[]
  const materials=new GroveMaterials(new T.DataTexture())
  const fallback=new T.DataTexture()
  const base=materials.terrain(fallback)
  const {near,far}=materials.trunk(new T.DataTexture())
  const missing=await materials.load(async file=>{
    if(file==='trail-nor_gl.webp')throw new Error('simulated transfer failure')
    return watch(new T.Texture(),file,disposed)
  })
  assert.deepEqual(missing,['trail-nor_gl.webp'])
  assert.equal(base.map,fallback)
  assert.equal(base.bumpMap,fallback)
  assert.equal(base.normalMap,null)
  assert.equal(near.map,far.map)
  assert.equal(near.map?.colorSpace,T.SRGBColorSpace)
  assert.equal(near.normalMap?.colorSpace,T.NoColorSpace)
  assert.equal(near.roughnessMap?.colorSpace,T.NoColorSpace)
  assert.deepEqual(disposed.sort(),['needles-arm.webp','needles-diff.webp','needles-nor_gl.webp','trail-arm.webp','trail-diff.webp'])
  materials.dispose()
  const root=new T.Group()
  for(const mat of [base,near,far])root.add(new T.Mesh(new T.BufferGeometry(),mat))
  disposeTree(root)
  assert.equal(disposed.length,8)
  assert.equal(new Set(disposed).size,8)
})

test('late image completion after abort cannot reattach or leak detached textures',async()=>{
  const controller=new AbortController(),events:string[]=[]
  const task=loadGrovePlates(controller.signal,async file=>watch(new T.Texture(),file,events))
  controller.abort()
  const result=await task
  assert.deepEqual(result.loaded,{})
  assert.equal(events.length,9)
  assert.equal(new Set(events).size,9)
})

test('the synchronous grove keeps a clear centre, dry ground and fixed obstacles across motion and presets',async()=>{
  const site=buildGrove({start:plan.path.spawn,halfWidth:plan.bunker.width/2,depth:plan.bunker.depth})
  assert.deepEqual(await site.ready,[])
  assert.equal(site.root.userData.planting.lit,24)
  assert.equal(site.root.userData.planting.markers,27)
  assert.equal(site.obstacles.length,45)
  assert.ok(site.obstacles.every(o=>Math.abs(o.x)-o.r>1.4))
  const frozen=JSON.stringify(site.obstacles)
  const floor=site.root.getObjectByName('GROVE/FLOOR') as T.Mesh<T.BufferGeometry,T.MeshStandardMaterial>
  const grass=site.root.getObjectByName('GROVE/MEADOW/OATS') as T.InstancedMesh
  const leaves=site.root.getObjectByName('GROVE/FLOOR/HAZEL/0') as T.InstancedMesh
  assert.equal(floor.material.bumpMap,floor.material.map)
  assert.ok(leaves.material instanceof T.MeshLambertMaterial)
  assert.equal(leaves.material.side,T.DoubleSide)
  const ferns=site.root.getObjectByName('GROVE/FLOOR/FERNS') as T.InstancedMesh
  const litter=site.root.getObjectByName('GROVE/FLOOR/DUFF') as T.Mesh<T.BufferGeometry,T.MeshLambertMaterial>
  const skirt=site.root.getObjectByName('GROVE/FLOOR/SCATTER') as T.InstancedMesh
  assert.ok(ferns.material instanceof T.MeshLambertMaterial)
  assert.equal(ferns.material.map?.name,'GROVE/fern-pinna')
  assert.equal(leaves.material.map?.name,'GROVE/hazel-leaf')
  assert.ok(leaves.material.alphaTest>0 && ferns.material.alphaTest>0)
  assert.equal(skirt.material,litter.material)
  assert.equal(litter.geometry.index?.count,9321*4*3)
  // A fully opaque cell would expose the tilted rectangles. An empty
  // cell would leave holes in the footpath and the same gaps at roots.
  const atlas=litter.material.map
  assert.ok(atlas instanceof T.DataTexture && litter.material.alphaTest>0)
  assert.equal(atlas.name,'GROVE/needle-fall')
  const {width,height,data}=atlas.image
  assert.ok(data instanceof Uint8Array)
  assert.deepEqual([width,height],[896,224])
  const visible=Array<number>(8).fill(0)
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const cell=Math.floor(y/112)*4+Math.floor(x/224)
    if(data[(y*width+x)*4+3]>255*litter.material.alphaTest)visible[cell]++
  }
  for(const pixels of visible)assert.ok(pixels>224*112*.14 && pixels<224*112*.5)
  // The entire grove, including both optional close-up LOD groups,
  // must fit the ceiling even before Three culls the view.
  const triangles=()=>{
    let total=0
    site.root.traverseVisible(m=>{
      if(!(m instanceof T.Mesh))return
      const count=m instanceof T.InstancedMesh?m.count:1
      total+=count*(m.geometry.index?.count??m.geometry.attributes.position.count)/3
    })
    return total
  }
  const upperBound=triangles()
  assert.ok(upperBound<600000)
  const branches=site.root.getObjectByName('GROVE/CROWN/BRANCHES') as T.InstancedMesh
  const shafts=site.root.getObjectByName('GROVE/CROWN/LIMBS') as T.InstancedMesh
  const fork=branches.geometry.attributes.groveBaseFlex
  const root=shafts.geometry.attributes.groveBaseFlex
  assert.equal(fork.count,branches.count)
  assert.equal(root.count,shafts.count)
  assert.ok(fork.array.some(n=>n>0))
  assert.ok(fork.array.every(n=>Number.isFinite(n)&&n>=0))
  assert.ok(root.array.every(n=>n===0))
  const full=grass.count
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
  for(const z of [.25,4,10.8,27.8,49.1,54,67.9,plan.path.spawn,plan.path.end-.1]){
    for(const x of [-6,-3,0,3,6]){
      ray.ray.origin.set(x,1,z)
      const hits=ray.intersectObject(floor,false)
      assert.ok(hits.length && Math.abs(hits[0].point.y)<.014)
    }
  }
  for(const x of [-10,0,10]){
    ray.ray.origin.set(x,1,-plan.bunker.depth*.5)
    assert.deepEqual(ray.intersectObject(floor,false),[])
  }
  const transform=leaves.instanceMatrix.array.slice()
  site.setLow(true)
  assert.ok(grass.count<full)
  assert.ok(triangles()<upperBound*.6)
  assert.equal(site.root.getObjectByName('GROVE/FINE')?.visible,false)
  site.update(3.47,1.01,77.1,false)
  site.setLow(false)
  site.update(9.4,-4.31,70,true)
  assert.deepEqual(leaves.instanceMatrix.array,transform)
  assert.equal(grass.count,full)
  assert.equal(triangles(),upperBound)
  assert.equal(JSON.stringify(site.obstacles),frozen)
  site.dispose()
  disposeTree(site.root)
})
