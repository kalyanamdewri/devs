import test from 'node:test'
import assert from 'node:assert/strict'
import {initRapier,dt} from '../src/player/physics'
import {Journey,still} from '../src/systems/journey'
import {berth,outerDock,startZ} from '../src/world/plan'
import {Capsule} from '../src/systems/capsule'
import {block} from '../src/world/layout'
await initRapier()
const ticks=(j:Journey,n:number,f=0,r=0)=>{for(let i=0;i<n;i++)j.step({...still,forward:f,right:r,brisk:true})}
function walk(j:Journey,key:'x'|'z',to:number){
 const direction=Math.sign(to-j.pos[key])
 const max=100+Math.ceil(Math.abs(to-j.pos[key])/(4.05*dt))
 for(let i=0;i<max&&direction*(to-j.pos[key])>.045;i++)ticks(j,1,key==='z'?-direction:0,key==='x'?direction:0)
 assert.ok(Math.abs(j.pos[key]-to)<.08,'Blocked '+key+' to '+to+' at '+JSON.stringify(j.pos)+' in '+j.area)
}
function board(j:Journey){
 walk(j,'z',27.2);assert.equal(j.prompt()?.kind,'unlock')
 ticks(j,40,1);assert.ok(j.pos.z>26)
 j.interact();ticks(j,45)
 walk(j,'z',berth[0]);assert.equal(j.prompt()?.kind,'ride')
}
function travel(j:Journey){
 const side=j.pod.from,phases=new Set<string>()
 const origin=j.pos.z
 j.interact()
 for(let t=0;t<760&&!j.pod.idle;t++){
  const before=j.pos.z
  ticks(j,1)
  assert.ok(Math.abs(before-j.pos.z)<.035,'Discontinuous transit')
  assert.ok(Math.abs(j.pos.z-origin-j.pod.z+berth[side])<.02,'Carrier slip')
  phases.add(j.pod.phase)
  if(j.pod.phase==='travelling')assert.equal(j.pod.aperture,0)
 }
 assert.deepEqual([...phases],['closing','sealed','travelling','arriving','opening','docked/open'])
 assert.equal(j.pod.from,1-side)
}
test('closed threshold, bore, seated viewing, return trip and a second circuit',t=>{
 const j=new Journey();t.after(()=>j.dispose())
 board(j);travel(j)
 walk(j,'z',4.16)
 assert.equal(j.prompt()?.kind,'instrument');j.interact();assert.equal(j.panel,'instrument');j.panel=null
 ticks(j,55,1);assert.ok(j.pos.z>3.6,'Glass protects well')
 walk(j,'z',5.55)
 walk(j,'x',5.1);walk(j,'z',-5.12)
 assert.equal(j.prompt()?.kind,'seat')
 j.interact();assert.equal(j.panel,'screen');assert.ok(j.seated)
 j.panel=null;j.interact()
 walk(j,'z',5.55);walk(j,'x',0.04);walk(j,'z',berth[1])
 travel(j);travel(j);travel(j)
 walk(j,'z',24.35);j.interact();ticks(j,40)
 walk(j,'z',startZ)
 assert.equal(j.area,'GROVE');assert.equal(j.rescues,0)
})
test('anti-crush recovers, both docks can call empty and invalid transit is ignored',()=>{
 const c=new Capsule()
 assert.equal(c.request({x:0,z:outerDock}),false)
 const outside={x:1.31,z:outerDock+1.2}
 c.request(outside)
 for(let i=0;i<21;i++)c.step(dt,outside)
 const aperture=c.aperture
 c.step(dt,{x:0,z:outerDock+.06})
 assert.equal(c.phase,'recovery');assert.ok(Math.abs(c.aperture-aperture)<1e-6)
 for(let i=0;i<80;i++)c.step(dt,outside)
 for(const side of [0,1,0,1]){
  assert.equal(c.from,side);assert.equal(c.request(outside),true)
  assert.equal(c.riding,false);assert.equal(c.request(outside),false)
  for(let i=0;i<730;i++)c.step(dt,outside)
  assert.ok(c.idle)
 }
 assert.ok(!c.restore({...c.save(),t:Infinity}))
})
test('walk against sealed moving wall, save midspan, reload, invalid state returns to trail',t=>{
 const j=new Journey();t.after(()=>j.dispose());board(j);j.interact()
 ticks(j,180);ticks(j,60,1,1)
 const snap=j.save()
 assert.ok(Math.abs(snap.pos.x)<1.53&&Math.abs(j.pos.z-j.pod.z)<1.53)
 j.reset()
 assert.ok(j.restore(snap))
 assert.deepEqual(j.save(),snap)
 ticks(j,510)
 assert.equal(j.pod.from,1)
 assert.ok(!j.restore({...snap,pos:{x:12,y:0,z:1}}))
 assert.equal(j.pos.z,startZ)
})
test('small steps, a sloping path, an impassable block and camera collision',t=>{
 const j=new Journey();t.after(()=>j.dispose())
 const w=j.walker
 w.box(block('STEP',0,.066,startZ-1.3,3,.15,.8))
 w.box(block('SLOPE',0,.17,startZ-3,3,.10,2.05,0,.13))
 w.box(block('STOP',0,1.2,startZ-5,3,2.4,.1))
 let high=0
 for(let i=0;i<140;i++){ticks(j,1,1);high=Math.max(high,j.pos.y)}
 assert.ok(high>.25&&high<.5,'ramp apex '+high)
 assert.ok(j.pos.z>startZ-5&&j.pos.z<startZ-4)
 assert.ok(w.cameraTravel(j.eye,{x:0,y:0,z:-1},2.4)<.5)
})
