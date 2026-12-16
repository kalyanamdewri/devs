import * as T from 'three'
import {parkedShift,parkedYaw,seats,type Seat} from './layout'
import type {TransferPose} from '../systems/seating'

// The contact mesh defines the height of the handhold. Fit the outside
// rail below that crest and tuck its ends into the lower return. The
// high shoulders and shallow central dip are inferred from DESK22.
export function chairSurround(){
 const side=[
  [.123,.47,.169],[.154,.49,.163],[.159,.529,.156],
  [.159,.603,.141],[.174,.685,.164],[.198,.787,.207],
  [.219,.86,.217],[.232,.946,.226],[.239,1.008,.229],
  [.2395,1.024,.23],[.236,1.034,.232],[.226,1.039,.238],
  [.202,1.036,.252],[.145,1.017,.28],[.075,1.003,.298],
 ]
 const path=side.map(([x,y,z])=>new T.Vector3(x,y,z))
 const rail=[...path,new T.Vector3(0,.998,.305),
  ...path.reverse().map(({x,y,z})=>new T.Vector3(-x,y,z))]
 // Spend the same number of rings on each bend. Equal arc-length
 // spacing leaves the short curved returns faceted at walking distance.
 class TrimCurve extends T.CatmullRomCurve3{
  override getPointAt(t:number,out?:T.Vector3){return this.getPoint(t,out)}
  override getTangentAt(t:number,out?:T.Vector3){return this.getTangent(t,out)}
 }
 return new T.TubeGeometry(new TrimCurve(rail),2*(rail.length-1),.0092,8,false)
}

// A gently crowned casting sweeps from hub to spindle. Keep the fork
// centre, wheel travel, pitch and radial limits of the original base.
export function chairSpoke(){
 const pos:number[]=[],uv:number[]=[],index:number[]=[],color:number[]=[]
 // Section plane, half width, half thickness, camber in metres.
 const sections=[
  [-.151,.016,.0115,.000],[-.120,.016,.0115,.000],
  [-.084,.014,.0108,.002],[.056,.0105,.009,.0036],
  [.112,.010,.008,.002],[.132,.011,.0085,.000],
  [.146,.011,.0085,-.002],[.150,.009,.006,-.003],
 ]
 const ring=[
  [1,.44],[.88,.83],[.52,.96],[0,1],[-.52,.96],[-.88,.83],[-1,.44],
  [-1,-.63],[-.80,-1],[.80,-1],[1,-.63],
 ]
 const n=ring.length
 sections.forEach(([z,w,h,lift],j)=>{
  ring.forEach(([x,y],i)=>{
   pos.push(x*w,y*h+lift,z)
   uv.push(i/n,(z+.151)/.301)
   // The narrow crown is polished through. Darken the return into
   // the wheel socket and the sheltered underside of the extrusion.
   const tint=(.123+.85*((y+1)/2)**3.5)*(z>.143?.66:1)
   color.push(tint,tint,tint)
   if(j){
    const a=(j-1)*n+i,b=(j-1)*n+(i+1)%n
    index.push(a,b,b+n,a,b+n,a+n)
   }
  })
 })
 const last=(sections.length-1)*n
 for(let i=1;i<n-1;i++)index.push(0,i+1,i,last,last+i,last+i+1)
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setAttribute('color',new T.Float32BufferAttribute(color,3))
 g.setIndex(index)
 g.computeVertexNormals()
 return g
}

// Rotate only the parts bolted to the upper tilt plate. The five-spoke
// base and the lift keep their original orientation. Geometry and
// material batches stay shared by all eight deployed workstations.
const upper=/^(DESK-[LR][1-4])\/(?:tilt|pad|shell|backing|surround|backrest|back-bow|lever|strut|lift|(?:bow-pin|arm|arm-pad|pad-stay|post-tube)-?1)$/
const base=/^(DESK-[LR][1-4])\/(?:chair-shadow|gas|sleeve|collar|(?:spoke|cap|fork|caster|bearing|tread)[0-4])$/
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
