import * as T from 'three'
import type {createVisitor} from '../player/visitor'
import type {Journey} from '../systems/journey'
import {scanner,stations,type XZ} from '../world/layout'

/** The first-person draw has a separate index buffer but no extra skin,
 * materials, weights or rig. Every other eye keeps the complete visitor.
 * Leave this layer off the virtual eyes cloned by the planar reflectors. */
export const wearerLayer=4
export function wearer(visitor:ReturnType<typeof createVisitor>){
 const full=visitor.root.getObjectByName('VISITOR.mesh') as T.SkinnedMesh
 const {geometry:g,skeleton}=full
 const body=new T.BufferGeometry()
 for(const [name,attr] of Object.entries(g.attributes))body.setAttribute(name,attr)
 const {lo,hi}=visitor.headIndices
 const indices=g.getIndex()!.array
 const cut=indices.slice(0,indices.length-(hi-lo))
 cut.set(indices.subarray(hi),lo)
 body.setIndex(new T.BufferAttribute(cut,1))
 const mesh=new T.SkinnedMesh(body,full.material)
 mesh.name='VISITOR.eye'
 mesh.bind(skeleton,full.bindMatrix)
 mesh.boundingSphere=full.boundingSphere!.clone()
 mesh.receiveShadow=true
 mesh.frustumCulled=false
 mesh.layers.set(wearerLayer)
 mesh.visible=false
 function update(visible:boolean){
  mesh.visible=visible
  if(visible){
   mesh.position.copy(visitor.root.position)
   mesh.quaternion.copy(visitor.root.quaternion)
  }
 }
 return {mesh,update,dispose(){
  mesh.removeFromParent()
  body.dispose()
 }}
}

const instrument={x:0,z:0}
export function inspectionObject(j:Journey):XZ|undefined{
 switch(j.panel){
  case 'instrument':return instrument
  case 'scan':return scanner
  case 'terminal':return stations.find(s=>s.id===j.target)
 }
}

/** A standing inspection can start with the object directly behind
 * the visitor. Turn the model, reflected model and the eye together
 * without changing the controller heading used on return. */
export function standingYaw(j:Journey,target=inspectionObject(j)){
 if(!target||j.seated||j.transfer)return j.yaw
 return Math.atan2(j.pos.x-target.x,j.pos.z-target.z)
}
const toward=new T.Vector3()
export function eyeOffset(camera:T.PerspectiveCamera,j:Journey){
 const target=inspectionObject(j)
 const angle=j.transfer?.pitch??(target&&!j.seated?0:j.pitch)
 const grip=j.transfer?.grip
 const yaw=(j.transfer?.yaw??j.seated?.yaw??standingYaw(j,target))-(grip?.side??0)*(grip?.weight??0)*.45
 const lead=.129+.07*T.MathUtils.smoothstep(-angle,.19,1.17)+.086*j.pad
 camera.position.y-=.021*j.pad
 toward.set(-Math.sin(yaw),0,-Math.cos(yaw))
 camera.position.addScaledVector(toward,j.walker.cameraTravel(camera.position,toward,lead))
}
