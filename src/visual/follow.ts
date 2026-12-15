import * as T from 'three'
import type {Journey} from '../systems/journey'

/** Exponential follow only in the third-person boom. The Rapier sphere is
 * swept from the current eye to the damped offset every frame, including on
 * a moving floor. A collision contracts the boom without interpolation. */
export class Follow {
 private direction=new T.Vector3()
 private aim=new T.Vector3()
 private orient=new T.Euler(0,0,0,'YXZ')
 private distance=0
 private yaw=0
 private pitch=0
 private lateral=0
 private stride=0
 private initialized=false
 private sitting=false
 private brisk=0
 get lens(){return this.brisk*2.6}
 reset(){this.initialized=false;this.brisk=0}
 place(j:Journey,camera:T.PerspectiveCamera,delta:number,reduced:boolean){
  const seat=!!j.seated||!!j.transfer
  const seated=j.transfer?.progress??Number(seat)
  const targetYaw=j.transfer?.face??j.viewYaw+(seat?0:j.orbitYaw),tilt=j.transfer?.pitch??j.pitch+(seat?0:j.orbitPitch)
  const reset=!this.initialized||this.sitting!==seat&&!j.transfer||reduced||delta>.18
  const focus=Math.max(0,Math.min(delta,.12))
  const speed=Math.hypot(j.speed,j.strafe)
  const damp=(k:number)=>reset?1:-Math.expm1(-k*focus)
  const diff=targetYaw-this.yaw
  this.yaw+=Math.atan2(Math.sin(diff),Math.cos(diff))*damp(19)
  this.pitch+=(tilt-this.pitch)*damp(22)
  this.lateral+=((seat?0:T.MathUtils.clamp(j.strafe*.048,-.19,.19))-this.lateral)*damp(7)
  this.stride+=(T.MathUtils.smoothstep(speed,.3,2.1)-this.stride)*damp(10)
  const fast=seat||reduced?0:T.MathUtils.smoothstep(speed,2.3,4)
  this.brisk+=(fast-this.brisk)*damp(4.7)
  const eye=j.transfer?.eye??j.eye
  const shoulder=(1-seated)*(.16+this.lateral)
  this.orient.set(this.pitch,this.yaw,0)
  const dir=this.direction.set(shoulder,.145+seated*.175,1).normalize().applyEuler(this.orient)
  const limit=2.71-seated*1.05+.27*this.brisk
  const stop=j.walker.cameraTravel(eye,dir,limit)
  this.distance=Math.min(stop,this.distance+(stop-this.distance)*damp(6.4))
  this.sitting=seat
  this.initialized=true
  if(this.distance<.53)return false
  camera.position.addScaledVector(dir,this.distance)
  // Offset the sightline just enough to keep the walking route visible.
  // The body stays centred near doorways and while sitting.
  const w=T.MathUtils.smoothstep(this.distance,.72,2.4)
  const phase=j.gaitPhase*Math.PI*2
  const lift=seat||reduced?0:.009*Math.cos(phase*2)*this.stride*w
  const aim=this.aim.set(.39*w*(1-seated),-.505+.64*seated+lift,-.24).applyEuler(this.orient).add(eye)
  camera.lookAt(aim)
  return true
 }
}
