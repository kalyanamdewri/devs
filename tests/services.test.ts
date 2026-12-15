import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {coolers,casework,Services,spout} from '../src/systems/services'
import {surface,tapWater} from '../src/world/water'
import {disposeTree} from '../src/visual/kit'
import {vanitySize} from '../src/visual/reflection'

test('a reversal and a neighbour request return the moving cooler to its jamb before changing track',()=>{
 const s=new Services(),p={x:1.63,z:-8}
 const [a,b,c]=coolers
 const tick=(n:number)=>{
  for(let i=0;i<n;i++){
   s.step(1/60,p)
   if(s.dx)assert.equal(s.dz,casework.lift)
   if(s.dz<casework.lift)assert.equal(Math.abs(s.dx),0)
   assert.ok(s.dz>=0&&s.dz<=casework.lift)
  }
 }
 s.cooler(b.id);tick(32)
 const dx=s.dx
 assert.ok(dx>0&&dx<casework.pitch)
 s.cooler(b.id);tick(5)
 assert.ok(s.dx<dx&&s.dx>0)
 s.cooler(c.id);tick(15)
 assert.equal(s.active,b.id)
 assert.equal(s.intended,c.id)
 tick(12)
 assert.equal(s.amount,0)
 assert.equal(s.active,'')
 tick(52)
 assert.equal(s.active,c.id)
 assert.equal(s.dx,-casework.pitch)
 s.cooler(a.id);tick(102)
 assert.equal(s.active,a.id)
 assert.equal(s.dx,casework.pitch)
 tick(840)
 assert.equal(s.active,'')
 s.cooler(b.id);tick(48)
 p.z=-6
 tick(50)
 assert.equal(s.amount,0)
 assert.equal(s.active,'')
})

test('the water column follows its outlet, contracts, drains, and stops rendering after automatic shutoff',()=>{
 const root=new T.Group(),water=tapWater(root),s=new Services()
 const jet=water.root.getObjectByName('TAP-STREAM') as T.Mesh
 const pos=jet.geometry.getAttribute('position')
 const ring=11
 const last=pos.count-ring
 const radius=(i:number)=>Math.hypot(pos.getX(i),pos.getZ(i))
 const tick=(i:number)=>{
  s.step(1/60,spout)
  water.update(s,i/60)
  assert.equal(water.root.visible,s.flow>0)
 }
 assert.equal(water.root.visible,false)
 s.tap()
 let prev=0
 for(let i=0;i<8;i++){
  tick(i)
  assert.equal(Math.abs(pos.getY(0)),0)
  assert.ok(pos.getY(last)<prev)
  prev=pos.getY(last)
 }
 assert.ok(Math.abs(jet.position.y+prev-surface(spout.x,spout.z)-.001)<1e-6)
 assert.ok(radius(0)>radius(last))
 assert.equal(jet.position.x,spout.x)
 assert.equal(jet.position.z,spout.z)
 for(let i=8;i<359;i++)tick(i)
 assert.equal(s.flow,1)
 for(let i=359;i<363;i++)tick(i)
 assert.equal(s.water,false)
 assert.ok(s.flow>0&&s.flow<1&&pos.getY(0)<0)
 for(let i=363;i<371;i++)tick(i)
 assert.equal(s.flow,0)
 s.tap();tick(371);s.reset();tick(372)
 assert.equal(water.root.visible,false)
 disposeTree(root)
})

test('mirror covers both orientations, scales with resolution and remains within its render target allowance',()=>{
 for(const [w,h] of [[1280,720],[389,844],[1080,1920],[3840,2160],[5120,1440],[2160,4096]]){
  for(const preset of ['High','Cinematic'] as const){
   const [a,b]=vanitySize(w,h,preset)
   assert.ok(a*b<=(preset==='High'?2_100_000:3_550_000))
   assert.ok(Math.max(a,b)<=4096)
   assert.ok(Math.abs(a*h-b*w)<Math.max(w,h))
   if(w*h<2e6)assert.ok(a>=w&&b>=h)
  }
  assert.deepEqual(vanitySize(w,h,'Low'),[1,1])
 }
})
