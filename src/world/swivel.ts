import * as T from 'three'
import {parkedShift,parkedYaw,seats,type Seat} from './layout'
import type {TransferPose} from '../systems/seating'

// Rotate only the parts bolted to the upper tilt plate. The five-spoke
// base and the lift keep their original orientation. Geometry and
// material batches stay shared by all six deployed workstations.
const upper=/^(DESK-[LR][123])\/(?:tilt|pad|shell|backing|backrest|back-bow|lever|strut|lift|(?:bow-pin|arm|arm-pad|pad-stay|post-tube)-?1)$/
const base=/^(DESK-[LR][123])\/(?:chair-shadow|gas|sleeve|collar|(?:spoke|cap|fork|caster|bearing|tread)[0-4])$/
export function chairSwivel(root:T.Object3D){
 const pieces=new Map<string,{mesh:T.InstancedMesh,index:number,rest:T.Matrix4,swivel:boolean}[]>()
 root.traverse(mesh=>{
  if(!(mesh instanceof T.InstancedMesh)||!mesh.userData.ids)return
  mesh.userData.ids.forEach((name:string,index:number)=>{
   const found=upper.exec(name)??base.exec(name)
   if(!found)return
   const rest=new T.Matrix4()
   mesh.getMatrixAt(index,rest)
   const key='STOOL-'+found[1]
   if(!pieces.has(key))pieces.set(key,[])
   pieces.get(key)!.push({mesh,index,rest,swivel:upper.test(name)})
  })
 })
 const m=new T.Matrix4(),rotate=new T.Matrix4(),toPivot=new T.Matrix4()
 const slide=new T.Matrix4()
 function place(seat:Seat,angle:number,pull=0){
  const {x,z}=seat
  const dx=parkedShift(seat)*(1-pull)
  rotate.makeRotationY(angle).setPosition(x+dx,0,z).multiply(toPivot.makeTranslation(-x,0,-z))
  slide.makeTranslation(dx,0,0)
  for(const part of pieces.get(seat.id)??[]){
   m.multiplyMatrices(part.swivel?rotate:slide,part.rest)
   part.mesh.setMatrixAt(part.index,m)
   part.mesh.instanceMatrix.needsUpdate=true
  }
 }
 // An empty chair rests a little turned. During either transfer the pose
 // supplies an absolute bearing, including its idle end point.
 for(const seat of seats)if(seat.kind==='office')place(seat,parkedYaw(seat))
 let which:Seat|undefined,last=0,extension=0
 return (pose?:TransferPose,held?:Seat|null)=>{
  const current=pose?.seat??held
  const seat=current?.kind==='office'?current:undefined,angle=pose?.swivel??0
  const pull=pose?.pull??Number(!!seat)
  if(which===seat&&last===angle&&extension===pull)return
  if(which&&which!==seat)place(which,parkedYaw(which))
  if(seat)place(seat,angle,pull)
  which=seat;last=angle;extension=pull
 }
}
