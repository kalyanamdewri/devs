import {Euler,Matrix4,Quaternion,Vector3,type Bone} from 'three'
import {plan} from '../world/plan'

/** Right hand on the capacitive pad, in the chair frame (-Z forward).
 * Keep the two bone lengths from the bound mesh. The left hand keeps
 * its lap position even as the chest turns and leans over the desktop. */
export type Handhold={side:number,weight:number,yaw:number,x:number,y:number,z:number}
export class DeskReach {
 readonly rest=new Quaternion()
 readonly chest=new Quaternion()
 readonly origin=new Vector3()
 private oldUpper=new Quaternion()
 private oldLower=new Quaternion()
 private hand=new Quaternion()
 private upper=new Quaternion()
 private lower=new Quaternion()
 private inv=new Quaternion()
 private shoulder=new Vector3()
 private target=new Vector3()
 private line=new Vector3()
 private hinge=new Vector3()
 private axis=new Vector3()
 private old=new Vector3()
 private wrist=new Vector3()
 private elbow=new Vector3()
 private palm=new Quaternion()
 private orientation=new Euler(0,0,0,'YXZ')
 private grasp=new Quaternion()
 constructor(){
  const a=.205,c=Math.cos(a),s=Math.sin(a)
  this.palm.setFromRotationMatrix(new Matrix4().set(0,0,1,0,c,s,0,0,-s,c,0,0,0,0,0,1))
 }
 start(pelvis:Bone,spine:Bone,lean:number,twist:number,rock:number,amount:number,grip?:Handhold){
  this.rest.copy(spine.quaternion)
  this.origin.copy(spine.position).applyQuaternion(pelvis.quaternion).add(pelvis.position)
  if(grip){
   const {z,weight:w,side}=grip
   spine.rotation.set(lean+z*.64*w,twist-z*.61*side*w,rock-side*.217*w,'YXZ')
  }else spine.rotation.set(lean-.238*amount,twist+.232*amount,rock,'YXZ')
  this.chest.copy(spine.quaternion)
 }
 solve(a:Bone,b:Bone,h:Bone,side:number,amount:number,grip?:Handhold){
  const {oldUpper,oldLower,hand,rest,origin,target,chest,upper,lower,inv,
   line,hinge,axis,old,wrist,elbow,shoulder}=this
  // Forward kinematics of the undisturbed, breathing pose.
  oldUpper.multiplyQuaternions(rest,a.quaternion)
  oldLower.multiplyQuaternions(oldUpper,b.quaternion)
  hand.multiplyQuaternions(oldLower,h.quaternion)
  hinge.copy(b.position).applyQuaternion(oldUpper)
  wrist.copy(h.position).applyQuaternion(oldLower).add(hinge)
   .add(old.copy(a.position).applyQuaternion(rest)).add(origin)
  shoulder.copy(a.position).applyQuaternion(chest).add(origin)
  if(grip){
   const {x,y,z,weight:w,yaw}=grip
   const arc=Math.sin(Math.PI*w)
   wrist.lerp(target.set(x,y,z),w)
   wrist.y+=(.161+.095*w)*arc
   wrist.x-=side*.076*arc
   hand.slerp(this.grasp.setFromEuler(this.orientation.set(0,yaw,side*1.508)),w)
   hinge.z+=.092*w
   hinge.x+=side*.016*w
  }else if(side===1){
   const {seatOffset,pad}=plan.lab
   target.set(pad.across+.028,pad.height+.05846,-(seatOffset+pad.along-.019-.151))
   wrist.lerp(target,amount)
   const arc=Math.sin(Math.PI*amount)
   wrist.y+=.138*arc
   wrist.x+=.022*arc
   hand.slerp(this.palm,amount)
   hinge.x+=.186*amount*amount
   hinge.z+=.047*amount
  }else hinge.x+=.026*amount
  // Project the old elbow into the new bending plane, with a gentle
  // outward bias for the rising forearm. The hinge stays on the sphere.
  const A=b.position.length(),B=h.position.length()
  const d=Math.max(Math.abs(A-B)+.00001,Math.min(A+B-.00001,line.subVectors(wrist,shoulder).length()))
  line.normalize()
  const along=(A*A+d*d-B*B)/(2*d)
  hinge.addScaledVector(line,-line.dot(hinge)).normalize()
  elbow.copy(line).multiplyScalar(along).addScaledVector(hinge,Math.sqrt(Math.max(0,A*A-along*along)))
  upper.setFromUnitVectors(old.copy(b.position).applyQuaternion(oldUpper).normalize(),
   axis.copy(elbow).normalize()).multiply(oldUpper)
  lower.setFromUnitVectors(old.copy(h.position).applyQuaternion(oldLower).normalize(),
   axis.copy(line).multiplyScalar(d).sub(elbow).normalize()).multiply(oldLower)
  a.quaternion.multiplyQuaternions(inv.copy(chest).invert(),upper)
  b.quaternion.multiplyQuaternions(inv.copy(upper).invert(),lower)
  h.quaternion.multiplyQuaternions(inv.copy(lower).invert(),hand)
 }
}
