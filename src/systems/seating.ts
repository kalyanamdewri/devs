import {benchDatum,parkedShift,parkedYaw,type Seat,type XYZ,type XZ} from '../world/layout'
import type {Handhold} from '../player/visitor-reach'
import {seatAdvance,seatedEyeHeight} from '../player/visitor'
import {visitorStride} from '../player/visitor-motion'

type Safe=(p:XYZ)=>boolean
const clamp=(n:number)=>Math.max(0,Math.min(1,n))
const smooth=(n:number)=>{const x=clamp(n);return x*x*(3-2*x)}
const distance=(a:XZ,b:XZ)=>Math.hypot(a.x-b.x,a.z-b.z)
const angle=(a:number)=>Math.atan2(Math.sin(a),Math.cos(a))
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const line=(a:XZ,b:XZ,t:number)=>({x:mix(a.x,b.x,t),z:mix(a.z,b.z,t)})
const shifted=(origin:XZ,yaw:number,front:number,side=0)=>({
 x:origin.x-front*Math.sin(yaw)+side*Math.cos(yaw),
 z:origin.z-front*Math.cos(yaw)-side*Math.sin(yaw)
})
function clear(a:XZ,b:XZ,safe:Safe){
 const n=Math.ceil(distance(a,b)/.055)
 for(let i=1;i<=n;i++)if(!safe({...line(a,b,i/n),y:0}))return false
 return true
}

/** Find a short clear walk around the selected piece. The last 15–30 cm
 * back onto its cushion is a planted interaction, not a walk through the
 * armrest. Test that approach separately from the foot and seat sweep. */
export function approach(seat:Seat,origin:XZ,safe:Safe){
 const projection=seat.kind==='projection',office=seat.kind==='office'
 const side=projection?.946:.714
 const front=projection?.755:office?.69:.604
 const rear=projection?-1.016:-.69
 const where=office?(origin.z>seat.z?Math.PI:0):seat.yaw
 const offsets=office?[angle(where-seat.yaw),angle(where+Math.PI-seat.yaw)]:[0]
 let best:{path:XZ[],length:number,yaw:number,offset:number}|undefined
 for(const offset of offsets){
  const yaw=seat.yaw+offset
  const point=(z:number,x=0)=>shifted(seat,yaw,z,x)
  const start={x:origin.x,z:origin.z},end=point(front)
  const consider=(...corners:XZ[])=>{
   const path=[start,...corners,end]
   let length=0
   for(let i=1;i<path.length;i++){
    length+=distance(path[i-1],path[i])
    if(best&&length>=best.length)return
    if(!clear(path[i-1],path[i],safe))return
   }
   path.push(point(seatAdvance(0,seat.kind)))
   length+=distance(end,path[path.length-1])
   if(best&&length>=best.length)return
   best={path,length,yaw,offset}
  }
  consider()
  if(seat.kind==='bench'){
   const end=benchDatum.x+Math.sign(seat.x-benchDatum.x)*2.244
   const beyond={x:end,z:seat.z-front}
   consider(beyond)
   consider({x:end,z:start.z},beyond)
  }
  for(const s of [-1,1]){
   const x=s*side
   const a=point(rear,x),b=point(front,x)
   consider(b)
   consider(a,b)
   if(projection){
    // Tangents at 45° around both outside corners avoid a square detour
    // from the centre rear. Check the swept visitor at every segment.
    const r=.318,k=r*(Math.SQRT2-1),w=.575,back=.655,lip=.365
    consider(point(-back-r,s*(w+k)),point(-back-k,s*(w+r)),
     point(lip+k,s*(w+r)),point(lip+r,s*(w+k)))
   }
   // A person already in the side aisle can first clear the armrest.
   const z=Math.max(rear,Math.min(front,-(start.x-seat.x)*Math.sin(yaw)-(start.z-seat.z)*Math.cos(yaw)))
   consider(point(z,x),b)
  }
 }
 return best
}
type Course=NonNullable<ReturnType<typeof approach>>
export interface TransferPose{
 seat:Seat
 root:XZ
 eye:XYZ
 yaw:number
 face:number
 pitch:number
 sit:number|null
 progress:number
 velocity:number
 strafe:number
 phase:number
 swivel:number
 pull:number
 grip?:Handhold
 pad:number
}

/** The Rapier body reserves the original safe standing location. A
 * reversible approach, weight transfer and swivel drive the visible body
 * and the two cameras. The clock is advanced only by simulation ticks. */
export class SeatMotion{
 elapsed=0
 returning=false
 readonly duration:number
 readonly through:number
 readonly settle=1.05
 readonly reach=.69
 readonly arrival:number
 readonly roll=.496
 readonly bearing:number
 private readonly orient:number
 private segments:number[]=[0]
 constructor(readonly seat:Seat,readonly walk:Course,readonly startYaw:number,
  readonly startPitch:number,public endYaw:number,public endPitch:number,private gait:number){
  for(let i=1;i<walk.path.length;i++)this.segments.push(this.segments[i-1]+distance(walk.path[i-1],walk.path[i]))
  const station=seat.kind==='office'
  // Choose the branch of the turn once. Repeatedly taking the shortest
  // arc from an interpolated heading can reverse at the angle wrap.
  const bend=angle(seat.yaw-startYaw)
  this.bearing=startYaw+bend
  this.orient=Math.max(.38,Math.abs(bend)/3.75)
  this.arrival=Math.max(this.orient,this.lastWaypoint/2.08+.14)
  this.through=station?this.arrival+1.28:Math.max(.49,this.orient,walk.length/2.08+.16)
  this.duration=this.through+this.settle+(walk.offset?.65:0)+(station?this.reach:0)
 }
 step(dt:number){
  this.elapsed=Math.max(0,Math.min(this.duration,this.elapsed+dt*(this.returning?-1.18:1)))
  return this.returning?this.elapsed===0:this.elapsed===this.duration
 }
 private onPath(s:number){
  const path=this.walk.path,marks=this.segments
  let i=1
  while(i<marks.length-1&&s>marks[i])i++
  const local=clamp((s-marks[i-1])/Math.max(1e-6,marks[i]-marks[i-1]))
  return line(path[i-1],path[i],local)
 }
 private get lastWaypoint(){return this.segments[this.segments.length-2]}
 private distanceAt(t:number){
  if(this.seat.kind==='office'){
   // Walk beyond the caster sweep before the chair comes out. A short
   // backwards step then puts the ankles just ahead of the cushion.
   if(t>=this.arrival)return mix(this.lastWaypoint,this.walk.length,
    smooth((t-this.arrival-.89)/.39))
   const u=clamp(t/this.arrival),edge=Math.min(.46,.14/this.arrival)
   const v=u<edge?.5*u*u/edge:u>1-edge?1-edge-.5*(1-u)**2/edge:u-.5*edge
   return this.lastWaypoint*v/(1-edge)
  }
  // Constant walking rate between the two 160 ms acceleration ramps.
  const u=clamp(t/this.through),edge=.16/this.through
  const v=u<edge?.5*u*u/edge:u>1-edge?1-edge-.5*(1-u)**2/edge:u-.5*edge
  return this.walk.length*v/(1-edge)
 }
 sample(lookYaw:number,lookPitch:number):TransferPose{
  const {elapsed:t,walk,seat,through}=this
  const progress=smooth(t/through)
  const weight=clamp((t-through)/this.settle)
  const sit=t>=through?weight:null
  const turn=smooth((t-through-this.settle)/.65)
  const station=seat.kind==='office',u=t-this.arrival
  const pull=station?smooth((u-.183)/this.roll):0
  const parked=parkedYaw(seat)
  const swivel=mix(parked,walk.offset,smooth((u-.737)/.54))*(1-turn)
  const yaw=mix(this.startYaw,this.bearing,smooth(t/Math.min(Math.max(.62,this.orient),this.arrival)))
   +walk.offset*(smooth((u-.77)/.51)-turn)
  const front=seatAdvance(weight,seat.kind)
  const s=this.distanceAt(t)
  const root=sit===null?this.onPath(s):shifted(seat,yaw,front)
  const head=shifted(root,yaw,.12*Math.sin(Math.PI*weight)**2)
  const rise=seat.kind==='projection'?.0115:0
  const y=sit===null?1.58+rise*progress:seatedEyeHeight(weight,seat.kind)
  const eye={...head,y}
  const a=this.onPath(this.distanceAt(t-.068)),b=this.onPath(this.distanceAt(t+.068))
  const rate=(this.returning?-1.18:1)/.136
  const vx=(b.x-a.x)*rate,vz=(b.z-a.z)*rate
  const velocity=-Math.sin(yaw)*vx-Math.cos(yaw)*vz
  const strafe=Math.cos(yaw)*vx-Math.sin(yaw)*vz
  const phase=this.gait+s/visitorStride(walk.length/this.through)
  // Interpolate in a single unwrapped frame. Looking around while seated
  // changes only the last segment. The reverse move retraces this path.
  const gaze=this.returning?this.endYaw:lookYaw
  const origin=this.returning?lookYaw:this.startYaw
  const look=angle(gaze-seat.yaw)
  let face=mix(origin,this.bearing+look,progress)
  const fromPitch=this.returning?lookPitch:this.startPitch,toPitch=this.returning?this.endPitch:lookPitch
  let pitch=mix(fromPitch,toPitch,progress)
  let grip:Handhold|undefined
  if(station){
   const side=Math.sign(walk.offset)
   const weight=smooth((u+.202)/.381)*(1-smooth((u-.68)/.273))
   // During the straight pull, look toward the desk and use the nearest
   // hand. The fingers leave the crest before it swings across the aisle.
   const align=smooth(t/(this.arrival+.168)),leave=smooth((u-.59)/.69)
   const glance=-side*.924
   face=mix(origin,this.bearing+glance,align)
    +(walk.offset-glance)*leave+(look-walk.offset)*turn
   pitch=mix(mix(fromPitch,-.784-.134*pull,align),toPitch,leave)
   if(weight>0){
    const c=Math.cos(parked),s=Math.sin(parked),run=Math.abs(parkedShift(seat))*(1-pull)
    const forward=(root.x-seat.x)*Math.sin(seat.yaw)+(root.z-seat.z)*Math.cos(seat.yaw)
    const lateral=(root.x-seat.x)*Math.cos(seat.yaw)-(root.z-seat.z)*Math.sin(seat.yaw)
    grip={side,weight,yaw:parked,
     x:-side*.269*c+.243*s-lateral,y:1.107055,z:side*.269*s+.243*c-run-forward}
   }
  }
  // Reach only once the chair faces forward. Reversing the transfer
  // withdraws the arm over the edge before any turn or lift.
  const pad=seat.kind==='office'?smooth(1+(t-this.duration)/this.reach):0
  return {seat,root,eye,yaw,face,pitch,sit,progress,velocity,strafe,phase,swivel,pad,pull,grip}
 }
}
