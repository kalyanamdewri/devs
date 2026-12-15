import assert from 'node:assert/strict'
import test from 'node:test'
import {PerspectiveCamera,Vector3} from 'three'
import {Capsule,type Side} from '../src/systems/capsule'
import {crossingCamera,sideAvailable} from '../src/visual/crossing-camera'
import {berth,cabinHalf,innerDock,outerDock,plan} from '../src/world/plan'

test('exterior tracking is a rider-only view and releases at the door',()=>{
 for(const from of [0,1] as Side[])for(const ridden of [false,true]){
  const pod=new Capsule()
  pod.from=from
  const at={x:0,z:ridden?berth[from]:from?innerDock-1:outerDock+1}
  assert.equal(sideAvailable(pod),false)
  assert.equal(pod.request(at),true)
  for(let i=0;i<660;i++){
   assert.equal(sideAvailable(pod),ridden&&!pod.idle&&pod.phase!=='opening')
   pod.step(1/60,at)
   if(ridden)at.z=pod.z
  }
  assert.ok(pod.idle)
 }
 const pod=new Capsule()
 pod.request({x:0,z:berth[0]})
 pod.step(1/60,{x:0,z:outerDock})
 assert.equal(pod.phase,'recovery')
 assert.equal(sideAvailable(pod),false)
})

test('a constrained camera in the gap holds every cabin corner, including a narrow portrait',t=>{
 let sampled=0,farthest=0
 const p=new Vector3(),pod=new Capsule()
 for(const from of [0,1] as Side[])for(const reduced of [false,true])
 for(const aspect of [320/915,390/844,9/16,1,16/9,2,21/9]){
  const cam=new PerspectiveCamera(61,aspect,.036,370)
  let lock:number[]|undefined,last:Vector3|undefined
  for(let step=0;step<=64;step++){
   assert.ok(pod.restore({from,riding:true,phase:'travelling',t:step/64*plan.pod.speedTime}))
   const before=pod.save()
   crossingCamera(cam,pod,reduced)
   assert.deepEqual(pod.save(),before)
   cam.updateMatrixWorld()
   const view=cam.matrixWorld.toArray()
   if(reduced&&lock)assert.deepEqual(view,lock)
   lock=view
   if(last)assert.ok(last.distanceTo(cam.position)<.1)
   last=cam.position.clone()
   assert.ok(cam.position.z>innerDock+.25&&cam.position.z<outerDock-.25)
   assert.ok(Math.abs(cam.position.x)<plan.chamber.radius-.25&&Math.abs(cam.position.x)>cabinHalf+1)
   for(const x of [-cabinHalf,cabinHalf])for(const dz of [-cabinHalf,cabinHalf])for(const y of [-.211,plan.pod.height]){
    p.set(x,y,pod.z+dz).project(cam)
    farthest=Math.max(farthest,Math.abs(p.x),Math.abs(p.y))
    assert.ok(p.z>0&&p.z<1&&Math.abs(p.x)<.98&&Math.abs(p.y)<.98,
     JSON.stringify({from,reduced,step,aspect,p}))
    sampled++
   }
  }
 }
 t.diagnostic(sampled+' projected corners with maximum normalized extent '+farthest.toFixed(4))
})
