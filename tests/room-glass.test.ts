import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {ChamberMaterials} from '../src/visual/materials'
import {Batch,disposeTree} from '../src/visual/kit'
import {partitionFrames} from '../src/world/laboratory'
import {architectureDoors} from '../src/world/transport'
import {doors} from '../src/world/layout'
import {plan} from '../src/world/plan'
import {lineWell,recess,lattice} from '../src/world/well'
import type {Journey} from '../src/systems/journey'

/** These frames and panes are axis-aligned after a possible quarter turn.
 * Check the visible meshes themselves, in addition to the controller slab. */
function boxes(root:T.Object3D){
 const boxes=new Map<string,T.Box3>()
 const world=new T.Matrix4()
 root.updateMatrixWorld(true)
 root.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  o.geometry.computeBoundingBox()
  const batched=o instanceof T.InstancedMesh
  for(let i=0;i<(batched?o.count:1);i++){
   if(batched){o.getMatrixAt(i,world);world.premultiply(o.matrixWorld)}
   else world.copy(o.matrixWorld)
   const key:string=batched?o.userData.ids[i]:o.name
   assert.equal(boxes.has(key),false,key)
   boxes.set(key,o.geometry.boundingBox.clone().applyMatrix4(world))
  }
 })
 return boxes
}
test('the upper and lower slots meet their reveals on four sides without fouling the shaft',t=>{
 const m=new ChamberMaterials(),root=new T.Group()
 t.after(()=>disposeTree(root))
 const b=new Batch(root)
 lineWell(b,m)
 b.finish()
 const all=boxes(root),{ceiling,well,grid}=plan.lab
 assert.equal([...all.keys()].filter(id=>id.startsWith('LIGHT-')).length,8)
 for(let i=0;i<4;i++){
  const axis=i%2?'x':'z',s=i<2?1:-1
  for(const [name,direction,datum] of [['BASE',-1,0],['HEAD',1,ceiling]] as const){
   const lamp=all.get('LIGHT-'+name+'-'+i)!
   const centre=lamp.getCenter(new T.Vector3())
   const face=all.get('RETURN-'+name+'-FACE-'+i)!,throat=all.get('RETURN-'+name+'-THROAT-'+i)!
   const inner=direction===1?'min':'max',outer=direction===1?'max':'min'
   assert.ok(Math.abs(centre.y-datum-direction*recess.setback)<1e-6)
   assert.ok(Math.abs(lamp[inner].y-face[outer].y)<1e-6)
   assert.ok(Math.abs(lamp[outer].y-throat[inner].y)<1e-6)
   const edge=s===1?'min':'max'
   assert.ok(s*lamp[edge][axis]>s*face[edge][axis]+.0039)
   assert.ok(s*face[edge][axis]>well&&well>.78)
  }
 }
 assert.ok(lattice.bar<grid/lattice.cells&&lattice.frame>lattice.bar)
})

test('interior glass runs on its own guide through every stage of opening',t=>{
 const m=new ChamberMaterials(),root=new T.Group()
 t.after(()=>disposeTree(root))
 const b=new Batch(root)
 partitionFrames(b,m,m.wall);b.finish()
 const place=architectureDoors(root,m)
 const floor=new Map<string,number>()
 const j={open:floor} as Journey
 const walls=boxes(root)
 const layers=doors.filter(d=>walls.has(d.id+'-TRACK1'))
 assert.equal(layers.length,5)
 let total=0
 for(const {id,axis,width,x,z} of layers){
  const fixed=[...walls].filter(([name])=>name.startsWith(id+'-')||name.startsWith(id.slice(5)+'-'))
  assert.ok(fixed.length>21)
  const normal=axis==='x'?'z':'x'
  const at=axis==='x'?z:x
  for(let step=0;step<=60;step++){
   floor.set(id,step/60)
   place(j)
   const all=boxes(root)
   for(const edge of ['E','W']){
    const leaf=all.get(id+'/'+edge+'/laminate')!
    const shift=leaf.min[normal]-at
    assert.ok(Math.abs(Math.abs(shift)-plan.lab.glassTrack)<.00001)
    const contact=all.get(id+'/'+edge+'/meeting')!
    const start=axis==='x'?x:z
    assert.ok(Math.abs((edge==='W'?contact.max:contact.min)[axis]-start-(edge==='W'?-1:1)*width*step/120)<.00001)
    for(const box of [leaf,contact,all.get(id+'/'+edge+'/shoe')!]){
     assert.ok(box.min[normal]>=at-.05&&box.max[normal]<=at+.05)
     for(const [key,f] of fixed){
      assert.ok(!box.intersectsBox(f),key+' struck by '+edge+' at '+step+' '+JSON.stringify({box,f}))
      total++
     }
    }
   }
  }
 }
 t.diagnostic(total+' checks against the actual jambs, sills, tracks and fixed panes')
})
