import test from 'node:test'
import assert from 'node:assert/strict'
import {Matrix4,SkinnedMesh,Vector3} from 'three'
import {support,chairTop} from '../scripts/visitor-contact'
import {createVisitor} from '../src/player/visitor'
import {initRapier} from '../src/player/physics'
import {Journey} from '../src/systems/journey'
import {space,Thresholds} from '../src/systems/audio-space'
import {parkedShift,seats} from '../src/world/layout'
import {SeatMotion,approach} from '../src/systems/seating'
import {plan} from '../src/world/plan'

await initRapier()

test('either hand follows the actual moving backrest while withdrawing and returning the chair',t=>{
 const actor=createVisitor(),mesh=actor.root.getObjectByName('VISITOR.mesh') as SkinnedMesh
 t.after(()=>actor.dispose())
 const p=new Vector3(),m=new Matrix4(),n=new Matrix4()
 const names=mesh.skeleton.bones.map(b=>b.name.slice(8))
 const g=mesh.geometry.attributes,hand=new Vector3()
 let minimum=1,maximum=0,wrist=0,held=0,frames=0
 for(const seat of seats.filter(s=>s.kind==='office'))for(const side of [-1,1]){
  const path=approach(seat,{x:seat.x,z:seat.z+.85*side},()=>true)!
  const motion=new SeatMotion(seat,path,seat.yaw,0,seat.yaw,0,0)
  const suffix=path.offset>0?'.r':'.l'
  const indices=Array.from({length:g.position.count},(_,i)=>i).filter(i=>{
   const b=names[g.skinIndex.getX(i)]
   return /^(knuckle|middle|wrist|base|tip)/.test(b)&&b.endsWith(suffix)
  })
  const landmark=mesh.skeleton.getBoneByName('VISITOR.wrist'+suffix)!
  for(const direction of [1,-1]){
   motion.returning=direction<0
   const from=direction>0?-.29:1.17
   for(let f=0;f<=90;f++){
    motion.elapsed=motion.arrival+from+direction*f*(direction>0?1:1.18)/60
    const a=motion.sample(seat.yaw,0),{grip}=a
    if(!grip)continue
    actor.pose({time:f/60,speed:a.velocity,strafe:a.strafe,distance:0,phase:a.phase,turn:0,
     reach:0,seated:false,live:true,grip})
    actor.root.updateMatrixWorld(true)
    const x=seat.x+parkedShift(seat)*(1-a.pull)
    m.makeRotationY(seat.yaw+a.swivel).setPosition(x,0,seat.z).invert()
     .multiply(n.makeRotationY(a.yaw).setPosition(a.root.x,0,a.root.z))
    let low=Infinity
    for(const i of indices){
     mesh.getVertexPosition(i,p).applyMatrix4(m)
     if(p.z<.048||p.z>.41||Math.abs(p.x)>.25)continue
     low=Math.min(low,p.y-chairTop.top(p.x,p.z))
    }
    minimum=Math.min(minimum,low)
    frames++
    if(a.pull>0&&a.pull<1){
     held++
     maximum=Math.max(maximum,low)
     assert.equal(grip.weight,1)
     wrist=Math.max(wrist,landmark.getWorldPosition(hand).distanceTo(p.set(grip.x,grip.y,grip.z)))
    }
   }
  }
 }
 t.diagnostic(JSON.stringify({frames,held,minimum,maximum,wrist}))
 assert.ok(held>620&&minimum>0&&maximum<.0001&&wrist<.0001)
})

test('desk reach clears the keyboard, near edge, armrests and lap and lands on the inlay',t=>{
 const actor=createVisitor()
 t.after(()=>actor.dispose())
 const m=actor.root.getObjectByName('VISITOR.mesh') as SkinnedMesh
 const g=m.geometry,names=m.skeleton.bones.map(b=>b.name.slice(8))
 const ids=Array.from({length:g.attributes.position.count},(_,i)=>({i,b:names[g.attributes.skinIndex.getX(i)]}))
  .filter(v=>/^(shoulder|elbow|knuckle|middle|wrist|base|tip|spine)/.test(v.b))
 const {seatOffset:a,pad}=plan.lab,cz=-(a+pad.along),p=new Vector3()
 let arm=1,edge=1,top=1,keys=1,lap=1,peak=0,clear=1,samples=0
 for(const start of [0,.714,2.142,3.813]){
  for(let f=0;f<=60;f++){
   const u=Math.min(1,f/46),fraction=u*u*(3-2*u),tap=Math.max(0,(f-46)/14)
   const time=start+f/60
   if(f%10===0){
    const result=support(actor,'office',time,fraction,tap)
    lap=Math.min(lap,result.lap)
    assert.ok(result.back>.005&&result.wheel>.003)
   }else{
    actor.pose({time,distance:0,speed:0,turn:0,reach:0,seated:true,seatKind:'office',pad:fraction,tap})
    actor.root.updateMatrixWorld(true)
   }
   let low=1
   for(const {i,b} of ids){
    const {x,y,z}=m.getVertexPosition(i,p)
    const gap=(cx:number,cy:number,cz:number,w:number,h:number,d:number)=>
     Math.max(Math.abs(Math.abs(x)-cx)-w/2,Math.abs(y-cy)-h/2,Math.abs(z-cz)-d/2)
    arm=Math.min(arm,gap(.247,.657,-.027,.051,.035,.231),gap(.236,.542,.036,.025,.217,.034))
    edge=Math.min(edge,gap(0,.772,.477-a,1.629,.011,.011))
    top=Math.min(top,gap(0,.744,-a,1.635,.059,.944))
    keys=Math.min(keys,gap(0,.775,cz,.43,.016,.148))
    const within=Math.abs(x-pad.across)<.049&&Math.abs(z-cz+.001)<.062
    if(!within)continue
    const delta=y-pad.height
    if(b.includes('index.r'))low=Math.min(low,delta)
    else clear=Math.min(clear,delta)
   }
   if(tap===1)peak=Math.max(peak,low)
   assert.ok(low>=-1e-6)
   if(f===46)assert.ok(low>.005&&low<.02)
   samples++
  }
 }
 const measure={arm,edge,top,keys,lap,clear,peak}
 t.diagnostic(samples+' poses, clearances in mm '+JSON.stringify(Object.fromEntries(
  Object.entries(measure).map(([name,d])=>[name,+(1000*d).toFixed(3)]))))
 // The touch surface is 3.35 mm above the top. The pressing point must
 // match that gap while still clearing the raised metal trim at the front.
 assert.ok(Math.abs(top-(pad.height-.7735))<.0001)
 assert.ok(peak<.0001&&clear>.002)
 assert.ok(arm>.002&&edge>.005&&keys>.02&&lap>=0)
})

test('both desk orientations retract before swivelling and play a single soft tap after a queued selection',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 for(const chair of seats.filter(s=>s.kind==='office')){
  j.reset()
  j.walker.place({x:chair.x+.82*Math.sign(chair.yaw),z:chair.z,y:0})
  j.yaw=chair.yaw
  j.step()
  j.interact()
  assert.equal(j.panel,'terminal')
  assert.equal(j.seated?.id,chair.id)
  j.touch()
  const audio=new Thresholds(),taps:number[]=[],rollers:number[]=[]
  const sample=()=>audio.sample(j,space(j),false,e=>{
   if(e.kind==='rollers'){
    assert.ok(j.transfer&&j.transfer.pull>0&&j.transfer.pull<1)
    assert.ok(Number.isFinite(e.pan)&&Math.abs(e.pan)<1)
    rollers.push(e.rate!)
   }
   if(e.kind==='pad'){
    assert.ok(j.pad===1&&j.tap>=.97&&e.pan>.2)
    taps.push(j.time)
   }
  },()=>{})
  let reversed=false,resumed=false
  for(let i=0;i<350;i++){
   const old=j.pad
   j.step()
   assert.ok(Math.abs(j.pad-old)<.047)
   if(j.transfer&&j.pad>0){
    assert.equal(j.transfer.sit,1)
    assert.ok(Math.abs(j.transfer.swivel)<1e-6)
   }
   sample()
   if(!reversed&&j.pad>.77){
    j.stand()
    reversed=true
   }else if(reversed&&!resumed&&j.pad<.34){
    assert.equal(j.prompt()?.kind,'seat')
    j.interact()
    j.touch()
    resumed=true
   }
   if(resumed&&!j.transfer&&taps.length&&j.tap===0)break
  }
  assert.ok(resumed&&reversed)
  assert.equal(taps.length,1)
  j.touch()
  for(let step=0;step<24;step++){j.step();sample()}
  assert.equal(taps.length,2)
  assert.deepEqual(rollers,[1])
  j.stand()
  for(let i=0;i<330&&j.transfer;i++){
   const prev=j.pad
   j.step()
   sample()
   assert.ok(j.pad<=prev&&prev-j.pad<.047)
   if(j.transfer&&Math.abs(j.transfer.swivel)>1e-6)assert.equal(j.pad,0)
  }
  assert.equal(j.pad,0)
  assert.ok(!j.transfer)
  assert.deepEqual(rollers,[1,1.18])
 }
})
