import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {createVisitor} from '../src/player/visitor'
import {initRapier} from '../src/player/physics'
import {Journey} from '../src/systems/journey'
import {cabinHalf,plan} from '../src/world/plan'
import {seats,stations,scanner} from '../src/world/layout'
import {eyeOffset,wearer,wearerLayer,inspectionObject,standingYaw} from '../src/visual/body-view'

await initRapier()

test('standing focus turns the eye and torso together on either side, keeping the return pose',t=>{
 const j=new Journey(),cam=new T.PerspectiveCamera()
 t.after(()=>j.dispose())
 const stops=[
  ...stations.map(st=>({x:st.x-Math.sign(st.yaw)*1.05,z:st.z,object:st})),
  ...[[3.81,8.45],[4.65,7.5],[5.49,7.59],[7.45,8.72],[7.39,7.64]].map(([x,z])=>({x,z,object:scanner})),
  ...[[0,3.78],[2,0],[-2,0],[0,-2],[1.82,-1.88]].map(([x,z])=>({x,z,object:{x:0,z:0}}))
 ]
 for(const {x,z,object} of stops){
  j.walker.place({x,y:0,z})
  assert.ok(j.walker.safe(j.pos))
  for(const yaw of [-6.27,-Math.PI,-1.57,0,1.57,3.64])for(const pitch of [-1.29,-.4,.05,1.24]){
   j.yaw=yaw;j.pitch=pitch
   const before=j.save()
   j.interact()
   assert.equal(j.seated,null)
   assert.deepEqual(inspectionObject(j),object)
   const angle=standingYaw(j)
   const dx=object.x-j.pos.x,dz=object.z-j.pos.z,d=Math.hypot(dx,dz)
   assert.ok(Math.abs(Math.sin(angle)+dx/d)<1e-7)
   assert.ok(Math.abs(Math.cos(angle)+dz/d)<1e-7)
   cam.position.copy(j.eye)
   eyeOffset(cam,j)
   assert.ok(Math.abs(cam.position.x-j.pos.x-.129*dx/d)<1e-6)
   assert.ok(Math.abs(cam.position.z-j.pos.z-.129*dz/d)<1e-6)
   j.panel=null
   assert.equal(inspectionObject(j),undefined)
   assert.equal(standingYaw(j),yaw)
   assert.deepEqual(j.save(),before)
  }
 }
})

test('the first-person draw shares feet, cloth and hands with its reflection but excludes the head',t=>{
 const visitor=createVisitor(),body=wearer(visitor)
 const full=visitor.root.getObjectByName('VISITOR.mesh') as T.SkinnedMesh
 const scene=new T.Scene()
 scene.add(visitor.root,body.mesh)
 t.after(()=>{body.dispose();visitor.dispose()})
 assert.equal(body.mesh.skeleton,full.skeleton)
 assert.equal(body.mesh.material,full.material)
 for(const [name,attribute] of Object.entries(full.geometry.attributes))
  assert.equal(body.mesh.geometry.getAttribute(name),attribute)
 assert.ok(!body.mesh.layers.test(new T.Layers()))
 assert.equal(body.mesh.layers.mask,1<<wearerLayer)
 const complete=full.geometry.getIndex()!.array,cut=body.mesh.geometry.getIndex()!.array
 const {lo,hi}=visitor.headIndices
 assert.ok(lo>0&&lo<hi&&hi<complete.length&&lo%3===0&&hi%3===0)
 assert.deepEqual(cut.slice(0,lo),complete.slice(0,lo))
 assert.deepEqual(cut.slice(lo),complete.slice(hi))
 const used=new Set(cut)
 for(const index of complete.subarray(lo,hi))assert.ok(!used.has(index))
 const point=(mesh:T.SkinnedMesh,i:number)=>mesh.getVertexPosition(i,new T.Vector3()).applyMatrix4(mesh.matrixWorld)
 for(const [time,speed,turn,reach,yaw] of [[0,0,0,1,0],[1.24,2.22,-.7,0,.81],[2,4.05,.3,0,-.63],[3,0,0,0,1.57]]){
  visitor.root.position.set(1.2,.065,3.18)
  visitor.root.rotation.y=yaw
  visitor.pose({time,distance:time*1.8,speed,turn,reach,seated:time===3,seatKind:'office'})
  visitor.root.visible=false
  body.update(true)
  scene.updateMatrixWorld(true)
  assert.ok(body.mesh.visible)
  for(let i=0;i<cut.length;i+=271)
   assert.ok(point(full,cut[i]).distanceTo(point(body.mesh,cut[i]))<1e-7)
  body.update(false)
  assert.ok(!body.mesh.visible)
 }
})

test('first-person eye sweep respects closed glass, the cabin and the seated frame',t=>{
 const j=new Journey(),cam=new T.PerspectiveCamera()
 t.after(()=>j.dispose())
 const eye=(x:number,z:number,yaw:number,pitch:number)=>{
  j.walker.place({x,z,y:0})
  j.yaw=yaw
  j.pitch=pitch
  cam.position.copy(j.eye)
  eyeOffset(cam,j)
  return cam.position
 }
 const a=plan.lab.cell+.0575
 for(const p of [0,-.65,-1.29]){
  const gap=eye(0,a+.295,0,p).z-a
  assert.ok(gap>.155&&gap<.18,String(gap))
  for(const side of [-1,1]){
   const pane=cabinHalf-.045-.075
   const d=pane-side*eye(side*(pane-.295),j.pod.z,-side*Math.PI/2,p).x
   assert.ok(d>.155&&d<.18,String(d))
  }
  assert.ok(Math.abs(eye(0,73,0,p).z-(73-.129-.07*T.MathUtils.smoothstep(-p,.19,1.17)))<1e-6)
 }
 for(const chair of seats){
  j.seated=chair
  j.pitch=0
  for(const look of [-1,0,1]){
   j.yaw=look
   cam.position.copy(j.eye)
   eyeOffset(cam,j)
   const lead=chair.kind==='office'?.215:.129
   assert.ok(Math.abs(cam.position.x-chair.x+lead*Math.sin(chair.yaw))<.0001)
   assert.ok(Math.abs(cam.position.z-chair.z+lead*Math.cos(chair.yaw))<.0001)
  }
 }
})
