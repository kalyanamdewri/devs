import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Journey,still} from '../src/systems/journey'
import {SeatMotion,approach} from '../src/systems/seating'
import {initRapier} from '../src/player/physics'
import {seats} from '../src/world/layout'

await initRapier()

test('all offered seats have clear approaches from the surrounding floor sample',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 let total=0
 for(const seat of seats){
  let n=0
  for(let z=-1.55;z<=1.55;z+=.22)for(let x=-1.55;x<=1.55;x+=.22){
   const start={x:seat.x+x,z:seat.z+z,y:0}
   if(!j.walker.safe(start))continue
   j.walker.place(start)
   if(j.prompt()?.target!==seat.id)continue
   const route=approach(seat,start,p=>j.walker.safe(p))
   assert.ok(route,seat.id+' blocked from '+JSON.stringify(start))
   assert.ok(route.length<4.3)
   n++
  }
  assert.ok(n>30)
  total+=n
 }
 assert.ok(total>=750)
 t.diagnostic(total+' sampled approaches to '+seats.length+' seats')
})

for(const [id,x,z,yaw] of [
 ['SEAT-L',5.11,-5.12,0],['SEAT-R',7.64,-5.12,0],
 ['BENCH-L',6.28,5.48,0],['BENCH-R',8.02,5.48,0],['STOOL-DESK-L1',-8.37,-2.44,-Math.PI/2],
 ['STOOL-DESK-R2',-4.56,5.08,Math.PI/2]
] as const)test('walk, turn, sit and reverse from '+id,t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 j.walker.place({x,y:0,z});j.yaw=yaw
 j.step()
 assert.equal(j.prompt()?.target,id)
 const start={...j.pos}
 j.interact()
 const left=j.seated!
 assert.ok(j.transfer)
 let previous={...start,y:1.58}
 let samples=0,planted=0,swivel=0
 const trace=()=>{
  for(let i=0;i<285;i++){
   j.step()
   const m=j.transfer
   if(!m)break
   assert.ok(Object.values(m.eye).every(Number.isFinite))
   const delta=Math.hypot(m.eye.x-previous.x,m.eye.y-previous.y,m.eye.z-previous.z)
   assert.ok(delta<.082,'eye skipped '+delta+' m')
   assert.ok(Math.hypot(j.pos.x-start.x,j.pos.z-start.z)<.002)
   previous=m.eye
   if(m.sit!==null)planted++
   swivel=Math.max(swivel,Math.abs(m.swivel))
   samples++
  }
 }
 trace()
 assert.ok(samples>=84&&samples<272)
 assert.ok(planted>=60)
 assert.ok(Math.hypot(previous.x-left.x,previous.y-1.22,previous.z-left.z)<.005)
 assert.equal(!!swivel,left.kind==='office')
 assert.equal(j.transfer,undefined)
 j.panel=null;j.interact()
 assert.equal(j.seated,null)
 const was=samples
 trace()
 assert.ok(samples-was>was*.8)
 assert.ok(Math.hypot(previous.x-start.x,previous.y-1.58,previous.z-start.z)<.005)
 assert.deepEqual([j.yaw,j.pitch],[yaw,0])
 assert.equal(j.rescues,0)
 j.step({...still,forward:1})
 assert.ok(j.speed>.1)
})

test('a weight shift can reverse twice, reset or respect reduced motion',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 j.walker.place({x:5.1,y:0,z:-5.12});j.step()
 j.interact()
 for(let i=0;i<104;i++)j.step()
 assert.ok(j.transfer)
 j.panel=null;j.interact();j.step()
 const p={...j.transfer.eye}
 j.interact();j.step()
 assert.ok(j.transfer)
 assert.ok(Math.hypot(j.transfer.eye.x-p.x,j.transfer.eye.z-p.z)<.08)
 const v=j.save()
 j.reset()
 assert.equal(j.transfer,undefined)
 assert.equal(j.restore(v),true)
 assert.equal(j.seated,null)
 j.reduced=true
 j.interact()
 assert.equal(j.transfer,undefined)
 assert.ok(j.seated)
})

test('seat camera uses a continuous branch entering and leaving from either side at a full turn of headings',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 const delta=(a:number,b:number)=>Math.abs(Math.atan2(Math.sin(a-b),Math.cos(a-b)))*180/Math.PI
 let count=0,ticks=0,desk=0,forward=0,reverse=0,maxBody=0,maxPitch=0
 for(const seat of seats)for(const side of [-1,1])for(const offset of [0,.31,.83,1.18]){
  const p={x:seat.x+offset*Math.sign(seat.yaw),z:seat.z+side*.73,y:0}
  const path=approach(seat,p,a=>j.walker.safe(a))
  if(!path||!j.walker.safe(p))continue
  for(let degrees=-180;degrees<180;degrees+=7){
   const yaw=degrees*Math.PI/180
   const m=new SeatMotion(seat,path,yaw,0,seat.yaw,-.16,.57)
   count++
   if(seat.kind==='office')desk++
   for(const back of [false,true]){
    m.returning=back
    m.elapsed=back?m.duration:0
    const sample=()=>m.sample(back?yaw:seat.yaw,back?0:-.16)
    let prev=sample(),done=false
    while(!done){
     done=m.step(1/60)
     const now=sample()
     const d=delta(now.face,prev.face)
     if(back)reverse=Math.max(reverse,d)
     else forward=Math.max(forward,d)
     maxPitch=Math.max(maxPitch,delta(now.pitch,prev.pitch))
     maxBody=Math.max(maxBody,delta(now.yaw,prev.yaw))
     prev=now
     ticks++
    }
    assert.ok(delta(prev.face,back?yaw:seat.yaw)<1e-7)
   }
  }
 }
 t.diagnostic(JSON.stringify({count,desk,ticks,forward,reverse,maxPitch,maxBody}))
 assert.ok(desk>=2496&&ticks>1_200_000)
 // An earlier approach from 65 degrees reversed the chosen arc in one
 // frame on the way to L1. The faster reverse clock needs its own bound.
 assert.ok(forward<6.3&&reverse<7.5)
 assert.ok(maxBody<6.5&&maxPitch<3)
})
