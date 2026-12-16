import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {InstancedMesh,PerspectiveCamera,Raycaster,Vector2} from 'three'
import {buildCube} from '../src/world/chamber'
import {ChamberMaterials} from '../src/visual/materials'
import {cameras,placeCamera} from '../src/visual/cameras'
import {disposeTree} from '../src/visual/kit'
import {plan} from '../src/world/plan'

test('C08 projects through two real perpendicular panes on each side of the berth',t=>{
 const study=JSON.parse(readFileSync('research/through-window.json','utf8'))
 const shot=cameras.find(c=>c.id==='registration')!
 const camera=new PerspectiveCamera(),m=new ChamberMaterials(),root=buildCube(m).root
 t.after(()=>disposeTree(root))
 placeCamera(camera,shot,shot.aspect)
 root.updateMatrixWorld()
 const [width]=study.resolution
 const ray=new Raycaster()
 // Trace the actual meshes through their apertures. Stepping one pixel
 // inside and outside both limits makes the independent pinhole estimate
 // sensitive to regressions in the physical reveals.
 const panes=(x:number)=>{
  ray.setFromCamera(new Vector2(x*2/width-1,0),camera)
  const ids=new Set<string>()
  for(const h of ray.intersectObject(root,true)){
   if(!(h.object instanceof InstancedMesh)||h.instanceId===undefined)continue
   if(h.object.material!==m.outerGlass)break
   ids.add(h.object.userData.ids[h.instanceId])
  }
  return Array.from(ids)
 }
 for(let i=0;i<2;i++){
  const [a,b]=study.active.intervalsPx[i]
  const next=i===0?'F3/':'F1/'
  for(const x of [a+1,(a+b)*.5,b-1]){
   const names=panes(x)
   assert.equal(names.length,2,JSON.stringify({x,names}))
   assert.ok(names[0].startsWith('F0/')&&names[1].startsWith(next))
  }
  for(const x of [a-1,b+1])assert.ok(panes(x).length<2)
 }
 const extent=plan.pod.side/2
 assert.ok(shot.pos[2]<shot.pod!-extent)
 assert.ok(Math.abs(study.free.z-shot.pod!)<extent)
 assert.ok(study.active.rmsPx>study.free.rmsPx)
})
