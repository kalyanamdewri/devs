import test from 'node:test'
import assert from 'node:assert/strict'
import {Euler,PerspectiveCamera,Vector3} from 'three'
import {dt,initRapier} from '../src/player/physics'
import {Journey} from '../src/systems/journey'
import {Follow} from '../src/visual/follow'
import {Stage} from '../src/visual/stage'
import {projector,seats,stations,type Seat} from '../src/world/layout'
import {plan} from '../src/world/plan'

await initRapier()

const viewports=[[1920,1080],[1440,900],[1280,720],[1024,768],[950,862],[1024,1024],
 [820,1180],[844,390],[690,320],[390,844],[360,800],[320,568],[320,740],[344,882]] as const

// The monitor's /pixels plane in furniture.ts faces the alternating seats.
// Both outer edges of the curved projector in interior.ts return toward the audience.
function corners(seat:Seat){
 const points:Vector3[]=[]
 const station=stations.find(s=>'STOOL-'+s.id===seat.id)
 for(const u of [-.5,.5])for(const v of [-.5,.5]){
  if(seat.kind==='projection'){
   const {width,height,edgeReturn}=plan.screen
   points.push(new Vector3(projector.x+u*width,projector.y+v*height,projector.z+.21+edgeReturn))
  }else{
   assert.ok(station)
   points.push(new Vector3(station.x-Math.sign(station.yaw)*(plan.lab.desks.offset-.065+.0137),1.223+v*.445,station.z+u*.795))
  }
 }
 return points
}

test('Seated workstation and theatre screens stay in frame when the controls open and close',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 // The open workstation panel offsets the live camera to leave space for the dialog.
 for(const key of ['innerWidth','innerHeight']){
  const previous=Object.getOwnPropertyDescriptor(globalThis,key)
  t.after(()=>{
   if(previous)Object.defineProperty(globalThis,key,previous)
   else Reflect.deleteProperty(globalThis,key)
  })
 }
 const camera=new PerspectiveCamera(61,1,.036,370)
 // Run the production first-person camera and skip GPU submission.
 const stage={journey:j,camera,orientation:new Euler(0,0,0,'YXZ'),follow:new Follow(),render(){camera.updateMatrixWorld()}}
 const chairs=seats.filter(s=>s.kind==='office'||s.kind==='projection')
 assert.equal(chairs.length,stations.length+2)
 for(const seat of chairs){
  j.reset()
  const offset=seat.kind==='office'?{x:.8*Math.sign(seat.yaw),z:0}:{x:0,z:1.16}
  j.walker.place({x:seat.x+offset.x,z:seat.z+offset.z,y:0})
  j.step()
  assert.equal(j.prompt()?.target,seat.id)
  j.interact()
  assert.ok(j.transfer)
  for(let tick=0;j.transfer&&tick<300;tick++)j.step()
  assert.equal(j.transfer,undefined)
  assert.equal(j.seated?.id,seat.id)
  assert.equal(j.panel,seat.kind==='office'?'terminal':'screen')
  const panel=j.panel
  const screen=corners(seat)
  for(const [width,height] of viewports){
   Object.assign(globalThis,{innerWidth:width,innerHeight:height})
   camera.aspect=width/height
   camera.updateProjectionMatrix()
   for(const active of [panel,null]){
    j.panel=active
    Stage.prototype.walk.call(stage,dt)
    if(!active)assert.ok(!camera.view?.enabled,'Closing controls left the camera offset')
    for(const corner of screen){
     const p=corner.clone().project(camera)
     assert.ok(Math.abs(p.x)<=1&&Math.abs(p.y)<=1&&Math.abs(p.z)<=1,
      `${seat.id} at ${width}×${height}, ${active??'closed'} clips a screen corner at NDC ${p.toArray().join(', ')}`)
     if(active==='terminal'){
      const beside=width>949&&height>480&&width>1.10*height
      const gap=beside?width*.96-455-width*(.5+.5*p.x):height*.51-12-height*(.5-.5*p.y)
      assert.ok(gap>2,`${seat.id} at ${width}×${height}, controls obscure ${-gap} px`)
     }
    }
   }
  }
 }
})

test('both hands remain visible in the monitor approach with wide, portrait and landscape panels',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 for(const key of ['innerWidth','innerHeight']){
  const previous=Object.getOwnPropertyDescriptor(globalThis,key)
  t.after(()=>{
   if(previous)Object.defineProperty(globalThis,key,previous)
   else Reflect.deleteProperty(globalThis,key)
  })
 }
 const camera=new PerspectiveCamera(61,1,.036,370)
 const stage={journey:j,camera,orientation:new Euler(0,0,0,'YXZ'),follow:new Follow(),render(){camera.updateMatrixWorld()}}
 let peak=0,frames=0,approaches=0,hands=0
 for(const [width,height] of [[1280,720],[390,844],[690,320]]){
  Object.assign(globalThis,{innerWidth:width,innerHeight:height})
  for(const s of seats.filter(s=>s.kind==='office'))for(const side of [-1,1]){
   j.reset()
   j.walker.place({x:s.x,y:0,z:s.z+side*.72})
   j.yaw=side>0?0:Math.PI
   j.step()
   assert.equal(j.prompt()?.target,s.id)
   j.interact()
   assert.equal(j.panel,'terminal')
   camera.aspect=width/height
   camera.updateProjectionMatrix()
   let visible=0
   for(let tick=0;j.transfer&&tick<325;tick++){
    const a=j.transfer,prev=camera.quaternion.clone()
    Stage.prototype.walk.call(stage,dt)
    if(tick>0)peak=Math.max(peak,prev.angleTo(camera.quaternion)*180/Math.PI)
    if(a.grip&&a.pull>0&&a.pull<1){
     const {x,y,z}=a.grip,c=Math.cos(a.yaw),d=Math.sin(a.yaw)
     const hand=new Vector3(a.root.x+c*x+d*z,y,a.root.z+c*z-d*x).project(camera)
     const u=.5+.5*hand.x,v=.5-.5*hand.y
     if(Math.abs(hand.z)<1&&u>0&&v>0&&u<(width>949?.59:1)&&v<(width>949?1:.48))visible++
    }
    frames++
    j.step()
   }
   assert.ok(!j.transfer)
   assert.ok(visible>=4,s.id+' side '+side+' '+width+' only '+visible+' visible contact ticks')
   approaches++
   hands+=visible
  }
 }
 t.diagnostic(JSON.stringify({frames,approaches,hands,peak}))
 assert.ok(peak<7)
})
