import {formerScannerClear,refitCabin,refitFloor} from './legacy-floor'
import {Capsule, docking, type Side,type Transit} from './capsule'
import {blocks,doors,projector,room,scanner,seats,spawn,stations,type XZ,type XYZ,type Seat} from '../world/layout'
import {cabinHalf,plan,outerDock,innerDock} from '../world/plan'
import {coolers,basin,Services} from './services'
import {dt, radius, Walker} from '../player/physics'
import {visitorStride} from '../player/visitor-motion'
import {approach,SeatMotion,type TransferPose} from './seating'
export type Motion={forward:number,right:number,turn:number,look:number,brisk:boolean,orbit?:boolean}
export const still:Motion={forward:0,right:0,turn:0,look:0,brisk:false}
export type Action={kind:'unlock'|'ride'|'call'|'send'|'instrument'|'terminal'|'seat'|'tap'|'flush'|'cooler'|'screen'|'scan'|'stand'|'notice',label:string,target?:string}
export type Panel='instrument'|'terminal'|'screen'|'scan'|null
export interface SavePoint{version:1|2;pos:XYZ;yaw:number;pitch:number;pod:Transit;entrance:boolean;view:boolean}
const dist=(a:XZ,b:XZ)=>Math.hypot(a.x-b.x,a.z-b.z)
export const clamp=(n:number,a:number,b:number)=>Math.max(a,Math.min(n,b))
export class Journey{
 walker=new Walker()
 pod=new Capsule()
 services=new Services()
 open=new Map(doors.map(d=>[d.id,0]))
 yaw=0;pitch=0;third=false
 speed=0;strafe=0;distance=0;gaitPhase=0;turn=0;time=0;reach=0
 orbitYaw=0;orbitPitch=0
 private angular=0
 private lastHeading=0
 unlocked=false
 private permitTime=0
 private drive=0
 private slide=0
 seated:Seat|null=null
 private motion?:SeatMotion
 transfer?:TransferPose
 private queuedTap=false
 private touchTick=0
 get pad(){return this.transfer?.pad??Number(this.seated?.kind==='office')}
 get tap(){
  const f=clamp(Math.min(this.touchTick/6,(18-this.touchTick)/8),0,1)
  return f*f*(3-2*f)
 }
 touch(){if(!this.reduced&&this.seated?.kind==='office')this.queuedTap=true}
 private touchStep(){
  if(this.reduced||(!this.seated&&!this.transfer)){
   this.queuedTap=false
   this.touchTick=0
  }else if(this.touchTick){
   this.touchTick=(this.touchTick+1)%18
  }else if(this.queuedTap&&!this.transfer){
   this.queuedTap=false
   this.touchTick=1
  }
 }
 reduced=false
 private previousAim=[0,0]
 panel:Panel=null
 target=''
 scans=0
 rescues=0
 get pos(){return this.walker.position}
 get area(){return room(this.pos)}
 get eye(){return this.seated?{x:this.seated.x,z:this.seated.z,y:1.22}:{x:this.pos.x,z:this.pos.z,y:this.pos.y+1.58}}
 get viewYaw(){return this.seated?this.seated.yaw+this.yaw:this.yaw}
 constructor(){this.walker.sync(this.pod,this.open)}
 aim(side:number,up:number,orbit=false){
  if(orbit&&this.third&&!this.seated&&!this.panel){
   this.orbitYaw+=side
   this.orbitPitch=clamp(this.orbitPitch+up,-1.29-this.pitch,1.28-this.pitch)
   return
  }
  this.yaw+=side
  if(this.seated)this.yaw=clamp(this.yaw,-1.18,1.18)
  this.pitch=clamp(this.pitch+up,-1.29,1.28)
 }
 prompt():Action|null{
  if(this.panel)return null
  if(this.motion?.returning)return {kind:'seat',label:'Sit back down',target:this.motion.seat.id}
  if(this.seated)return {kind:'stand',label:'Stand up'}
  const p=this.pos,pod=this.pod,z=p.z,area=this.area
  if(Math.abs(z-plan.entry.door)<2.45&&Math.abs(p.x)<2.14&&(!this.unlocked||(this.open.get('DOOR-ENTRY')??0)<.9))
   return {kind:'unlock',label:this.unlocked?'Opening entrance':'Open entrance'}
  if(pod.inside(p)){
   if(!pod.idle)return {kind:'notice',label:pod.phase==='travelling'?(pod.from===0?'Crossing to laboratory':'Crossing to entrance'):pod.phase==='recovery'?'Door obstructed · step clear':pod.phase[0].toUpperCase()+pod.phase.slice(1)}
   if(!pod.inside(p,.34)||pod.obstructed(p))return {kind:'notice',label:'Step clear of the doorway'}
   return {kind:'ride',label:pod.from===0?'Cross to laboratory':'Return to entrance'}
  }
  for(const i of [0,1] as Side[]){
   const dz=Math.abs(z-docking[i])
   if(dz<2.35&&Math.abs(p.x)<1.98){
    if(!pod.idle)return {kind:'notice',label:pod.phase==='recovery'?'Door obstructed · step clear':'Transport in motion'}
    if(pod.dock!==i)return {kind:'call',label:'Call capsule'}
    if(Math.abs(p.x)>1.03&&dz<1.65&&!pod.obstructed(p))return {kind:'send',label:'Send empty capsule'}
    return {kind:'notice',label:'Board the glass capsule'}
   }
  }
  const byCore=Math.max(Math.abs(p.x),Math.abs(z))<4.82&&Math.min(Math.abs(p.x),Math.abs(z))<2.6
  if(area==='WELL'||(byCore&&area!=='DESKS'))
    return {kind:'instrument',label:'Inspect computer'}
  if(area==='SCANNER'&&p.z>plan.lab.bench.z&&dist(p,scanner)<2.36)return {kind:'scan',label:'Inspect scanning table'}
  if(area==='WASHROOM'){
   const f=this.services.flushPoint
   // At the basin the tap wins, but a quarter turn can reach the side fixture.
   const ahead=(q:XZ)=>((p.x-q.x)*Math.sin(this.yaw)+(p.z-q.z)*Math.cos(this.yaw))/Math.max(.01,dist(q,p))
   if(dist(p,f)<1.68&&(dist(p,basin)>1.69||ahead(f)>ahead(basin)+.15))
    return this.services.flushing?{kind:'notice',label:'Refilling'}:{kind:'flush',label:'Flush',target:'WC-KEY'}
   if(dist(p,basin)<1.69)return {kind:'tap',label:this.services.water?'Turn off water':'Run water',target:'TAP'}
  }
  if(area==='PANTRY'){
   const bay=coolers.reduce((a,b)=>dist(a,p)<dist(b,p)?a:b)
   if(dist(p,bay)<1.64)return {kind:'cooler',label:(this.services.intended===bay.id?'Close':'Open')+' cooler',target:bay.id}
  }
  const nearest=seats.filter(s=>s.kind==='projection'?area==='PROJECTOR':
    s.kind==='bench'?area==='SCANNER'&&p.z<=plan.lab.bench.z:area==='DESKS')
     .sort((a,b)=>dist(a,p)-dist(b,p))[0]
  if(area==='DESKS'){
   const st=[...stations].sort((a,b)=>dist(a,p)-dist(b,p))[0]
   if(dist(st,p)<1.72&&(!nearest||dist(nearest,p)>dist(st,p)))return {kind:'terminal',label:'View station signal',target:st.id}
  }
  if(nearest&&dist(nearest,p)<1.66)return {kind:'seat',label:nearest.kind==='projection'?'Sit and watch':nearest.kind==='bench'?'Sit on bench':'Sit at workstation',target:nearest.id}
  if(byCore)return {kind:'instrument',label:'Inspect computer'}
  if(area==='PROJECTOR')return {kind:'screen',label:'Projection controls'}
  return null
 }
 interact(){
  const a=this.prompt()
  if(!a||a.kind==='notice')return
  this.reach=1
  this.drive=this.slide=this.speed=this.strafe=0
  this.target=a.target??''
  switch(a.kind){
   case 'unlock':this.unlocked=true;this.permitTime=6;break
   case 'ride': case 'send': case 'call':this.pod.request(this.pos);break
   case 'stand':this.stand();break
   case 'cooler':this.services.cooler(this.target);break
   case 'tap':this.services.tap();break
   case 'flush':this.services.flush();break
   case 'seat':{
    this.previousAim=[this.yaw,this.pitch]
    this.seated=seats.find(s=>s.id===a.target)!
    this.yaw=0;this.pitch=-.16
    if(this.seated.kind==='projection'){
     const w=plan.screen.width*.5,dx=this.seated.x-projector.x,d=this.seated.z-(projector.z+.21)
     this.yaw=(Math.atan2(dx-w,d)+Math.atan2(dx+w,d))*.5
     this.pitch=.12
    }
    if(this.seated.kind==='projection')this.panel='screen'
    if(this.seated.kind==='office'){this.target=this.seated.id.slice(6);this.panel='terminal'}
    if(this.motion?.returning){
     this.motion.returning=false
     this.yaw=this.motion.endYaw-this.seated.yaw
     this.pitch=this.motion.endPitch
    }else if(!this.reduced){
     const course=approach(this.seated,this.pos,p=>this.walker.safe(p))
     if(course){
      this.motion=new SeatMotion(this.seated,course,this.previousAim[0],this.previousAim[1],this.viewYaw,this.pitch,this.gaitPhase)
      this.transfer=this.motion.sample(this.viewYaw,this.pitch)
     }
    }
    break
   }
   default:this.panel=a.kind
  }
 }
 stand(){
  if(!this.seated)return
  this.queuedTap=false
  if(this.motion){
   this.motion.endYaw=this.viewYaw
   this.motion.endPitch=this.pitch
   this.motion.returning=true
   if(!this.transfer)this.transfer=this.motion.sample(this.yaw,this.pitch)
  }
  this.panel=null;this.seated=null
  ;[this.yaw,this.pitch]=this.previousAim
  this.lastHeading=this.yaw;this.angular=0
 }
 controlScreen(){
  if(this.area==='PROJECTOR')this.panel=this.panel==='screen'?null:'screen'
  else if(this.seated?.kind==='office')this.panel=this.panel==='terminal'?null:'terminal'
 }
 private doorStep(immediate=false){
  const at=this.transfer?.root??this.seated??this.pos
  for(const door of doors){
   const d=Math.abs(door.axis==='x'?at.z-door.z:at.x-door.x)
   const offset=Math.abs(door.axis==='x'?at.x-door.x:at.z-door.z)
   const held=d<.58&&offset<door.width/2+.25
   const desired=door.auto?d<1.7&&offset<door.width/2+.50:this.unlocked
   const v=this.open.get(door.id)??0
   this.open.set(door.id,immediate?(desired?1:0):clamp(v+((desired||held&&v>.8)?1:-1)*dt*1.72,0,1))
  }
 }
 step(input:Motion=still){
  this.time+=dt
  this.services.step(dt,this.pos)
  this.reach=Math.max(0,this.reach-dt*1.75)
  if(!input.orbit||!this.third||this.seated||this.panel)this.orbitYaw=this.orbitPitch=0
  this.aim(input.turn*1.85*dt,input.look*1.38*dt,input.orbit)
  if(this.motion){
   if(this.reduced||this.motion.step(dt)){
    this.transfer=undefined
    if(this.motion.returning||this.reduced)this.motion=undefined
   }else this.transfer=this.motion.sample(this.viewYaw,this.pitch)
  }
  this.touchStep()
  // Include pointer turns even when they arrive between simulation ticks.
  // The short filter only drives shoulders, hips and feet, never the mouse.
  const delta=this.yaw-this.lastHeading
  this.lastHeading=this.yaw
  this.angular+=clamp(Math.atan2(Math.sin(delta),Math.cos(delta)),-.86,.86)
  const bend=clamp(this.angular*(1-Math.exp(-dt*22))/dt,-5,5)
  this.angular=(this.seated||this.panel)?0:clamp(this.angular-bend*dt,-.36,.36)
  this.turn=this.seated||this.panel?0:bend
  this.permitTime=Math.max(0,this.permitTime-dt)
  if(!this.permitTime&&Math.abs(this.pos.z-plan.entry.door)>1.35)this.unlocked=false
  this.doorStep()
  const z=this.pod.z,was=this.pod.riding
  this.pod.step(dt,this.pos)
  const scale=this.seated||this.panel||this.transfer?0:(input.brisk?4.05:2.22)/Math.max(1,Math.hypot(input.forward,input.right))
  // Ramp to pace over several simulation ticks. Braking at an obstacle or
  // interacting brings the controller to rest without any residual drift.
  // Keep the input ramp separate from measured movement. Brief losses of
  // ground contact at thresholds must not reset the acceleration envelope.
  const df=input.forward*scale-this.drive,dr=input.right*scale-this.slide
  const accel=this.drive*df+this.slide*dr<0?54:34
  const blend=!scale?1:Math.min(1,dt*accel/(Math.hypot(df,dr)||1))
  this.drive+=blend*df;this.slide+=blend*dr
  const f=this.drive,r=this.slide,c=Math.cos(this.yaw),s=Math.sin(this.yaw)
  const dx=r*c-f*s,dz=-f*c-r*s
  const len=this.walker.step(dt*dx,dt*dz,was?this.pod.z-z:0,this.pod,this.open)
  const ratio=clamp(len/(dt*Math.hypot(dx,dz)||1),0,1)
  this.distance+=len
  this.speed=f*ratio;this.strafe=r*ratio
  this.gaitPhase+=len/visitorStride(Math.hypot(this.speed,this.strafe))
  if(!Number.isFinite(this.pos.z)||this.pos.y<-.6){this.rescues++;this.reset()}
 }
 save():SavePoint{
  const [yaw,pitch]=this.seated?this.previousAim:[this.yaw,this.pitch]
  return {version:2,pos:{...this.pos},yaw,pitch,pod:this.pod.save(),entrance:this.unlocked,view:this.third}
 }
 restore(v:SavePoint){
  if(!v||!(v.version===1||v.version===2)||!Number.isFinite(v.yaw)||!Number.isFinite(v.pitch)||Math.abs(v.pitch)>1.3||Math.abs(v.yaw)>1e6
    ||typeof v.entrance!=='boolean'||typeof v.view!=='boolean'||!v.pos||![v.pos.x,v.pos.y,v.pos.z].every(n=>Number.isFinite(n)&&Math.abs(n)<150)||!this.pod.restore(v.pod)){this.reset();return false}
  // A v1 checkpoint may include a moving capsule. Preserve local position
  // using the eased travel fraction, including return trips and open docks.
  if(v.version===1){
   const oldOuter=18.28,dz=oldOuter-outerDock
   const weight=this.pod.from===0?1-this.pod.progress:this.pod.progress
   const {x,z}=v.pos
   const inCabin=Math.abs(z-this.pod.z-dz*weight)<cabinHalf&&Math.abs(x)<cabinHalf
   // V1 started 54 m out, with the planted trail starting at 28.62.
   // Preserve positions relative to the halo trees, including the 14 m
   // behind the start. The post field stays relative to the entrance.
   if(z>=plan.bunker.face+28.62){
    v={...v,pos:{...v.pos,z:z+plan.path.spawn-54}}
   }
   else if(inCabin)v={...v,pos:{...v.pos,z:z-dz*weight}}
   else if(z>=oldOuter&&z<plan.entry.door&&Math.abs(x)<plan.entry.width/2){
    const u=clamp((z-oldOuter-2)/(plan.entry.door-oldOuter-2),0,1)
    v={...v,pos:{...v.pos,z:z-dz*(1-u)}}
   }
  }
  this.stand();this.motion=this.transfer=undefined;this.panel=null
  this.touchStep()
  this.unlocked=v.entrance;this.permitTime=v.entrance?5:0
  this.walker.place(v.pos);this.doorStep(true);this.walker.sync(this.pod,this.open)
  let valid=this.walker.safe(v.pos)
  if(!valid&&v.version===1&&this.pod.inside(v.pos)){
   const repaired=refitCabin(v.pos,this.pod.z,this.pod.door(0)<.92)
   if(repaired&&this.walker.safe(repaired)){this.walker.place(repaired);valid=true}
  }
  if(!valid&&v.version===1&&!this.pod.riding){
   const restored=refitFloor(v.pos,q=>this.walker.safe(q))
   if(restored){
    this.walker.place(restored);this.doorStep(true);this.walker.sync(this.pod,this.open)
    valid=this.walker.safe(restored)
   }
  }
  // Older saves can touch the new fixed pane in the outer gallery. Only
  // back up within that same gallery. The inner side has always had a wall.
  if(!valid&&!this.pod.riding&&Math.abs(v.pos.x)>plan.pod.aperture/2&&Math.abs(v.pos.x)<1.68&&
    v.pos.z>=outerDock&&v.pos.z<outerDock+.41){
   const back={...v.pos,z:outerDock+.44}
   if(this.walker.safe(back)){this.walker.place(back);valid=true}
  }
  // Repair only previously empty floor, never a desk, wall or doorway.
  // All collision shapes remain enabled while the new point is checked.
  if(!valid&&!this.pod.riding&&Math.abs(v.pos.y)<.05&&Math.abs(v.pos.x)<plan.lab.wall-radius&&
   Math.abs(v.pos.z)<plan.lab.wall-radius){
   const {x,z}=v.pos
   const item=blocks.find(b=>/^(STANDS-|BENCH-BASE)/.test(b.id)
    &&Math.abs(x-b.x)<b.w/2+radius&&Math.abs(z-b.z)<b.d/2+radius)
   if(item&&(v.version!==1||formerScannerClear(v.pos))&&this.walker.beforeFurnishing(v.pos)){
    const target={x,y:0,z}
    if(item.id==='BENCH-BASE'||item.id.startsWith('STANDS-LOW-'))
     target.z=item.z-Math.sign(item.z)*(item.d/2+radius+.097)
    else{
     const side=Math.sign(x-item.x)||-1
     target.x=item.x+side*(item.w/2+radius+.086)
    }
    if(this.walker.safe(target)){
     this.walker.place(target);valid=true
    }
   }
  }
  const riding=this.pod.inside(this.pos)
  if(!valid||(!this.pod.idle&&this.pod.phase!=='recovery'&&this.pod.phase!=='opening'&&riding!==this.pod.riding)||
     (this.pos.z>innerDock+.25&&this.pos.z<outerDock-.25&&!riding)){
    this.reset();return false
  }
  this.services.reset()
  this.yaw=v.yaw;this.pitch=v.pitch;this.third=v.view
  this.lastHeading=this.yaw;this.angular=this.turn=this.orbitYaw=this.orbitPitch=0
  this.drive=this.slide=this.gaitPhase=this.speed=this.strafe=0
  return true
 }
 reset(){
  this.stand();this.motion=this.transfer=undefined;this.panel=null;this.unlocked=false;this.permitTime=0
  this.touchStep()
  this.services.reset()
  this.pod.reset();this.yaw=this.pitch=this.reach=this.speed=this.strafe=this.gaitPhase=this.drive=this.slide=0
  this.lastHeading=this.angular=this.turn=this.orbitYaw=this.orbitPitch=0
  this.walker.place(spawn);this.doorStep(true);this.walker.sync(this.pod,this.open)
 }
 dispose(){this.walker.dispose()}
}
