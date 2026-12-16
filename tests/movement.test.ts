import assert from 'node:assert/strict'
import test from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
import {dt,initRapier} from '../src/player/physics'
import {Journey,still} from '../src/systems/journey'
import {Follow} from '../src/visual/follow'
import {visitorStride} from '../src/player/visitor-motion'
import {block} from '../src/world/layout'
await initRapier()

for(const brisk of [false,true]){
 test('level path maintains stride and ramps to a stop at '+(brisk?'brisk':'walking')+' pace',t=>{
  const j=new Journey(),pace=brisk?4.05:2.22
  t.after(()=>j.dispose())
  const input={...still,forward:1,brisk}
  let ticks=0
  const limit=Math.ceil((j.pos.z-31)/(pace*dt))+16
  while(j.pos.z>31&&ticks<limit){
   const prev=j.gaitPhase
   j.step(input)
   ++ticks
   if(ticks===1)assert.ok(j.speed>0&&j.speed<1)
   if(ticks>10){
    assert.ok(Math.abs(j.pos.y+.01)<.0002,'Vertical step on level ground at '+j.pos.z)
    assert.ok(j.speed>pace-.04,'Lost stride at '+j.pos.z+' ('+j.speed+')')
    assert.ok(Math.abs((j.gaitPhase-prev)*visitorStride(pace)-dt*pace)<.0006)
   }
  }
  assert.ok(j.pos.z<=31&&Math.abs(j.pos.x)<.01)
  const start=j.pos.z
  for(let i=0;i<6;i++)j.step()
  const brake=start-j.pos.z
  assert.ok(brake>.01&&brake<.13)
  assert.equal(j.speed,0)
  assert.equal(j.rescues,0)
 })
}

test('free orbit preserves the walking direction and returns behind the visitor',t=>{
 const j=new Journey(),c=new PerspectiveCamera(61,16/9,.036,370),follow=new Follow()
 t.after(()=>j.dispose())
 j.third=true
 function render(){
  c.position.copy(j.eye)
  const visible=follow.place(j,c,dt,false)
  c.updateMatrixWorld()
  return visible
 }
 assert.ok(render())
 const start=c.position.clone()
 const heel=new Vector3(j.pos.x,0,j.pos.z).project(c)
 assert.ok(heel.y>-.95&&heel.y<-.35)
 j.aim(Math.PI,.09,true)
 for(let i=0;i<35;i++){j.step({...still,orbit:true});render()}
 assert.equal(j.yaw,0)
 assert.equal(j.pitch,0)
 assert.equal(j.turn,0)
 assert.ok(c.position.z<j.pos.z-2)
 for(let i=0;i<45;i++){j.step();render()}
 assert.ok(Math.abs(c.position.z-start.z)<.06)
 j.aim(.2,0)
 j.step()
 assert.ok(j.turn>.8)
 j.reset()
 assert.equal(j.turn,0)
 assert.equal(j.orbitYaw,0)
})

test('a closing distance to the camera immediately contracts the boom',t=>{
 const j=new Journey(),c=new PerspectiveCamera(61,16/9,.036,370),follow=new Follow()
 t.after(()=>j.dispose())
 j.third=true
 c.position.copy(j.eye)
 assert.ok(follow.place(j,c,dt,false))
 const stop=j.pos.z+.57
 j.walker.box(block('CAMERA-OBSTACLE',0,1.5,stop,6,3,.14))
 j.step()
 c.position.copy(j.eye)
 assert.equal(follow.place(j,c,dt,false),false)
 assert.ok(c.position.z<stop-.1)
})
