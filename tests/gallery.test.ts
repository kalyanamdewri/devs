import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {blocks,lowTables,stands,type Solid} from '../src/world/layout'
import {equipmentStands} from '../src/world/stands'
import {plan} from '../src/world/plan'
import {Batch,disposeTree} from '../src/visual/kit'
import {Materials} from '../src/visual/materials'
import {Journey,still} from '../src/systems/journey'
import {initRapier,radius} from '../src/player/physics'

await initRapier()
test('equipment stands have six separate enclosures, grounded feet and bounded projections',t=>{
 const root=new T.Group(),b=new Batch(root),m=new Materials()
 t.after(()=>disposeTree(root))
 equipmentStands(b,m)
 b.finish()
 const names=new Set<string>(),bounds=new Map<string,T.Box3>()
 const resources=new Set<T.Material>()
 let triangles=0
 root.traverse(node=>{
  if(!(node instanceof T.InstancedMesh))return
  resources.add(node.material)
  const geo=node.geometry
  geo.computeBoundingBox()
  triangles+=node.count*(geo.index?.count??geo.getAttribute('position').count)/3
  for(let i=0;i<node.count;i++){
   const id=node.userData.ids[i],trs=new T.Matrix4()
   assert.ok(!names.has(id),id)
   names.add(id)
   node.getMatrixAt(i,trs)
   const key=id.split('/')[0]
   if(!bounds.has(key))bounds.set(key,new T.Box3())
   bounds.get(key)!.union(geo.boundingBox!.clone().applyMatrix4(trs))
  }
 })
 for(const b of [...stands,...lowTables]){
  const box=bounds.get(b.id)!
  assert.ok(Math.abs(box.min.y)<.00001)
  assert.ok(Math.abs(box.max.y-b.h)<.0001)
  for(const axis of ['x','z'] as const){
   const d=axis==='x'?b.w:b.d
   assert.ok(Math.abs(box.min[axis]-b[axis]+d/2)<.015,b.id+' min '+axis)
   assert.ok(Math.abs(box.max[axis]-b[axis]-d/2)<.015,b.id+' max '+axis)
  }
 }
 assert.equal([...names].filter(s=>/\/CASE\d$/.test(s)).length,6)
 assert.equal([...names].filter(s=>/\/SLOT\d$/.test(s)).length,60)
 t.diagnostic(JSON.stringify({names:names.size,batches:root.children.length,materials:resources.size,triangles}))
 assert.ok(root.children.length<=15&&triangles<=18_000)
})
test('walk outside the housings and pass through the screening room door without crossing their supports',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 const a=stands[0],wall=plan.lab.wall
 for(const side of [-1,1]){
  const start={x:a.x+side*1.1,y:0,z:a.z}
  j.walker.place(start)
  j.yaw=side*Math.PI/2
  for(let i=0;i<50;i++)j.step({...still,forward:1,brisk:true})
  const d=side*(j.pos.x-a.x)-a.w/2
  assert.ok(d>=radius-.015&&d<radius+.04)
  assert.ok(j.walker.safe(j.pos)&&j.pos.x<wall)
  const cp=j.save()
  assert.equal(j.restore(cp),true)
  assert.deepEqual(j.pos,cp.pos)
 }
 j.walker.place({x:5.10,z:2.3,y:0})
 j.yaw=0
 for(let i=0;i<113;i++)j.step({...still,forward:1,brisk:true})
 assert.equal(j.area,'PROJECTOR')
 assert.equal(j.rescues,0)
})
test('older standing points inside new furniture move locally once, with the transit, view and aim intact',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 const sample=(s:Solid,side:number)=>{
  const pos={x:s.x+side*.187,y:0,z:s.z}
  const cp={...j.save(),pos,view:true,yaw:1.34,pitch:-.21}
  assert.ok(!j.walker.safe(pos))
  assert.ok(j.restore(cp),s.id)
  assert.ok(j.walker.safe(j.pos))
  assert.ok(Math.hypot(j.pos.x-pos.x,j.pos.z-pos.z)<1.05)
  assert.equal(j.area,s.id==='BENCH-BASE'?'SCANNER':s.x>0?'LAB':'DESKS')
  assert.deepEqual(j.save(),{...cp,pos:j.pos})
  const second=j.save()
  assert.ok(j.restore(second))
  assert.deepEqual(j.save(),second)
 }
 for(const s of [...stands,...lowTables,blocks.find(s=>s.id==='BENCH-BASE')!])
  for(const side of [-1,1])sample(s,side)
 assert.ok(!j.walker.beforeFurnishing({x:stands[0].x,y:0,z:-3.18}))
 for(const pos of [{x:stands[0].x,z:-3.18,y:0},{x:-6.4,z:9.73,y:0},{x:7.3,z:0,y:.4},{x:-6.51,z:3.12,y:0}]){
  assert.equal(j.restore({...j.save(),pos}),false,JSON.stringify(pos))
  assert.equal(j.area,'GROVE')
 }
})
