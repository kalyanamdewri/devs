import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {PerspectiveCamera,Vector3} from 'three'
import {initRapier,radius} from '../src/player/physics'
import {seats,blocks,projector} from '../src/world/layout'
import {plan} from '../src/world/plan'
import {socketAt} from '../src/world/filigree'
import {Journey} from '../src/systems/journey'
import {approach} from '../src/systems/seating'
import {cameras,placeCamera} from '../src/visual/cameras'

await initRapier()
const row=seats.filter(s=>s.kind==='projection')
const close=(a:number,b:number,tolerance=.00001)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`)
test('the two projection axes use the measured lens and both 1.15 metre chairs have clearance',()=>{
 const report=JSON.parse(readFileSync('research/theatre-fit.json','utf8'))
 const {active,headCentresX}=report.audience
 const view=cameras.find(c=>c.id==='projection')!
 const camera=new PerspectiveCamera()
 placeCamera(camera,view,view.aspect)
 const seats=blocks.filter(b=>b.id.startsWith('SOFA-'))
 assert.equal(row.length,2)
 assert.equal(seats.length,2)
 close(Math.abs(seats[0].x-seats[1].x)-seats[0].w,.03)
 close(active.seatPitch,projector.seatPitch)
 close(active.seatZ,projector.seatZ)
 for(const [id,scene] of [['projection','PROJ07'],['oblique','PROJ00']]){
  const lens=cameras.find(c=>c.id===id)!,guide=report[scene].guide
  assert.deepEqual(lens.at,guide.at)
  assert.deepEqual(lens.pos,guide.pos)
  close(lens.fov,guide.fov)
  close(lens.aspect,guide.frame[0]/guide.frame[1])
  assert.ok(guide.checkRms<(id==='projection'?13:2))
 }
 const pixels=row.map(s=>new Vector3(s.x,1.22,s.z).project(camera).x*940+940)
 for(let i=0;i<row.length;i++){
  close(pixels[i],active.sightlineX[i],.7)
  close(pixels[i],headCentresX[i],12)
 }
})
test('old standing points in the former centre aisle migrate along the row normal, invalid saves remain rejected',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 const prior={...j.save(),version:1 as const}
 const tryAt=(x:number,z:number,version:1|2=1)=>j.restore({...prior,pos:{x,y:0,z},version})
 const cx=projector.x
 for(const x of [cx-.13,cx,cx+.13])for(const z of [-5.42,-5.7,-6.14,-6.35,-6.72]){
  assert.ok(!tryAt(x,z,2))
  assert.ok(tryAt(x,z))
  close(j.pos.x,x)
  assert.ok(j.walker.safe(j.pos)&&Math.abs(j.pos.z-z)<.84)
  assert.equal(j.area,'PROJECTOR')
  const next=j.save()
  assert.ok(j.restore(next))
  assert.deepEqual(j.save(),next)
 }
 for(const x of [cx-.67,cx+.67])assert.ok(!tryAt(x,-5.75))
 for(const x of [4.12,8.97]){
  assert.ok(tryAt(x,-6.12))
  close(j.pos.x,x);close(j.pos.z,-6.12)
 }
})
test('safe approaches around the compact pair from every offered 75 mm floor sample',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 let count=0,max=0
 for(let i=-32;i<=32;i++)for(let k=-23;k<=23;k++){
  const p={x:projector.x+i*.075,y:0,z:row[0].z+k*.075}
  if(!j.walker.safe(p))continue
  j.walker.place(p)
  const seat=row.find(s=>s.id===j.prompt()?.target)
  if(!seat)continue
  const path=approach(seat,p,q=>j.walker.safe(q))
  assert.ok(path,JSON.stringify(p));count++
  max=Math.max(max,path.length)
 }
 assert.ok(count>1300&&max<4.3)
 t.diagnostic(`${count} safe approaches, longest ${max.toFixed(3)} m`)
})
test('two staggered tracks of individually retained lenses on the tunnel relief',()=>{
 const {stations,outerTrack,innerTrack,opal}=plan.entry.dialFace
 assert.equal(stations,32)
 const lamps=Array.from({length:stations},(_,i)=>socketAt(i))
 for(const [i,a] of lamps.entries()){
  const r=Math.hypot(a.x,a.y)
  close(r,i%2?innerTrack:outerTrack)
  assert.ok(r+a.size<plan.entry.dialRadius&&r-a.size>opal)
  for(const b of lamps.slice(i+1))assert.ok(Math.hypot(a.x-b.x,a.y-b.y)>a.size+b.size+.01)
 }
 const relief=blocks.filter(b=>b.id.startsWith('LIGHT-RELIEF-'))
 assert.equal(relief.length,2)
 assert.ok(relief[1].x-relief[0].x-relief[0].w>2*radius+plan.entry.aperture)
})
test('the five stepped openings narrow evenly across the centre and match walkable collision',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 const base=j.save()
 for(const [i,{z,half,head}] of plan.entry.returns.entries()){
  const mid=(z+(plan.entry.returns[i+1]?.z??plan.entry.door))/2
  const lintel=blocks.find(b=>b.id==='HEAD-RIB-'+i)!
  close(lintel.y-lintel.h/2,head)
  close(lintel.w,2*half)
  close(lintel.z,mid)
  for(const s of [-1,1]){
   const wall=blocks.find(b=>b.id==='VEST-'+s+'-'+i)!
   close(Math.abs(wall.x)-wall.w/2,half)
   close(wall.z,mid)
   const test=(x:number)=>j.restore({...base,entrance:true,pos:{x:x*s,y:0,z:mid}})
   assert.ok(!test(half-radius+.055))
   // The penultimate step is less than a body radius from the
   // 2 m doorway. Its smaller jamb also bounds standing clearance.
   const clear=plan.entry.door-mid<radius+.16?plan.entry.aperture/2:half
   assert.ok(test(clear-radius-.035))
  }
 }
})
test('a valid old foyer save moves only to clear the new liner, never across the entrance',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 const checkpoint=j.save()
 const check=(x:number,z:number,version:1|2)=>j.restore({...checkpoint,version,pos:{x,y:0,z}})
 for(const sign of [-1,1]){
  for(const z of [23.1,24.23,25.1]){
   const x=sign*1.5
   assert.equal(check(x,z,2),false)
   assert.ok(check(x,z,1))
   assert.ok(j.walker.safe(j.pos))
   assert.ok(sign*j.pos.x>0&&Math.abs(j.pos.x)<Math.abs(x))
   assert.ok(j.pos.z>=z&&j.pos.z<z+.09&&j.pos.z<plan.entry.door)
   const current=j.save()
   assert.ok(j.restore(current))
   assert.deepEqual(j.save(),current)
  }
  for(const z of [22.9,24.36,25.19])assert.equal(check(sign*1.92,z,1),false)
 }
})

test('old scanner, doorway and marker saves refit on their own floor and stay put on the second load',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 const origin=j.save(),posts=plan.path.posts,F=plan.bunker.face
 j.walker.trees(posts.XZ.map(([x,z],i)=>({id:'post-'+i,x,z,r:posts.collision})))
 const load=(x:number,z:number,version:1|2=1)=>j.restore({...origin,version,pos:{x,y:0,z}})
 for(const [x,z,bound] of [[5.55,8.76,1.11],[5.8,9.38,1.45],[4.2,8.8,.49],[6.96,8.76,.30],
   [3.375,5.08,.19],[2,F+13.5,.53],[-4,F+28,.53],[3.75,F+8.5,.53]]){
  assert.equal(load(x,z,2),false,'new invalid checkpoint '+[x,z])
  assert.ok(load(x,z),'older checkpoint '+[x,z])
  assert.ok(j.walker.safe(j.pos)&&Math.hypot(j.pos.x-x,j.pos.z-z)<bound)
  if(z>F)assert.equal(Math.sign(j.pos.x),Math.sign(x))
  const next=j.save()
  assert.ok(j.restore(next))
  assert.deepEqual(j.save(),next)
 }
 for(const [x,z] of [[6.79,6.36],[6.88,6.81],[3.39,4.86],[7,9.79]])
  assert.equal(load(x,z),false,'old invalid position '+[x,z])
})
test('old crossing checkpoints move inward only under the newly recessed outer shutter',t=>{
 const j=new Journey(),origin=j.save()
 t.after(()=>j.dispose())
 for(const from of [0,1] as const)for(const [phase,time] of [['sealed',.12],['travelling',3.10],['arriving',.40]] as const){
  const pod={from,phase,t:time,riding:true}
  const p=phase==='sealed'?0:phase==='travelling'?.5:1
  const centre=from===0?16.4512-4.3774*p:12.0738+4.3774*p
  for(const [x,z] of [[0,1.261],[1.2,.987],[-1.275,1.03]]){
   const cp={...origin,version:1 as const,pos:{x,y:0,z:centre+z},pod}
   assert.ok(j.restore(cp),[x,z,from,phase].join(' '))
   const revised=j.pos.z-j.pod.z
   assert.ok(revised<z&&revised>z-.38&&j.walker.safe(j.pos))
   close(j.pos.x,x)
   const saved=j.save()
   assert.ok(j.restore(saved))
   assert.deepEqual(j.save(),saved)
   for(let i=0;i<610&&!j.pod.idle;i++)j.step()
   assert.ok(j.pod.idle&&j.rescues===0)
   close(j.pos.z-j.pod.z,revised,.004)
  }
  assert.equal(j.restore({...origin,version:1,pos:{x:0,y:0,z:centre+1.466},pod}),false)
 }
})
test('closed glass joins lie inside the leaves and remain attached throughout opening',async()=>{
 const {sliding}=await import('../src/world/transport')
 const {Group,MeshBasicMaterial}=await import('three')
 const mat=new MeshBasicMaterial()
 const mock={bronze:mat,dark:mat,podGlass:mat} as unknown as Parameters<typeof sliding>[1]
 for(const id of ['POD-0','POD-1','GATE-0','GATE-1']){
  const frame=new Group()
  const slide=sliding(frame,mock,id,plan.pod.aperture,plan.pod.clear,mat)
  for(const fraction of [0,.5,1,.5,0]){
   slide(fraction);frame.updateMatrixWorld(true)
   for(const s of [-1,1]){
    const key=id+(s<0?'/W/':'/E/')
    const location=(suffix:string)=>frame.getObjectByName(key+suffix)!.matrixWorld.elements[12]
    close(location('edge-bead'),s*(.75+.97*fraction))
    close(location('meeting'),s*((id==='POD-1'?.001:.00525)+.97*fraction))
    assert.ok(Math.abs(location('laminate')-location('edge-bead'))<.48)
   }
  }
 }
})
