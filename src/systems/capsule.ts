import { berth, cabinHalf, innerDock,outerDock,plan } from '../world/plan'
import type { XZ } from '../world/layout'
export type Side=0|1
export type Phase='docked/open'|'closing'|'sealed'|'travelling'|'arriving'|'opening'|'recovery'
export interface Transit {phase:Phase; from:Side; t:number; riding:boolean}
const reverseTime=1.20,clearanceHold=.26
const durations={closing:1.1,sealed:.65,travelling:plan.pod.speedTime,arriving:1,opening:1.15,recovery:reverseTime+clearanceHold,'docked/open':0}
const clamp=(x:number)=>Math.min(1,Math.max(0,x))
const smooth=(x:number)=>x*x*(3-2*x)
export const other=(s:Side):Side=>s===0?1:0
export const docking=[outerDock,innerDock] as const
export class Capsule {
 phase:Phase='docked/open'
 from:Side=0
 riding=false
 t=0
 get fraction(){return this.phase==='docked/open'?1:clamp(this.t/durations[this.phase])}
 get progress(){
  if(this.phase==='travelling')return smooth(this.fraction)
  return this.phase==='arriving'||this.phase==='opening'?1:0
 }
 get z(){return berth[this.from]+(berth[other(this.from)]-berth[this.from])*this.progress}
 get dock():Side{return this.progress===1?other(this.from):this.from}
 get idle(){return this.phase==='docked/open'}
 get aperture(){
  if(this.idle)return 1
  if(this.phase==='closing')return 1-smooth(this.fraction)
  if(this.phase==='opening')return smooth(this.fraction)
  if(this.phase==='recovery')return smooth(clamp(this.t/reverseTime))
  return 0
 }
 door(side:Side){return side===this.dock?this.aperture:0}
 inside(p:XZ,margin=0){return Math.abs(p.z-this.z)<cabinHalf-margin&&Math.abs(p.x)<cabinHalf-margin}
 obstructed(p:XZ){
  // Measure clearance to the strip between the fixed dock's gate and
  // the cabin seal. The seal is inset toward the cabin at both berths.
  const side=this.dock, outward=(side===0?1:-1)*(p.z-docking[side])
  const dx=Math.max(0,Math.abs(p.x)-plan.pod.aperture/2)
  const dz=Math.max(0,outward,-outward-plan.pod.sealInset[side])
  // Keep 36 cm clear for the body, controller offset and leaf thickness.
  return dx*dx+dz*dz<.36*.36
 }
 request(p:XZ){
  if(!this.idle||this.obstructed(p))return false
  const ride=this.inside(p)
  if(ride&&!this.inside(p,.34))return false
  this.riding=ride
  this.change('closing')
  return true
 }
 private change(phase:Phase){this.phase=phase;this.t=0}
 step(dt:number,p:XZ){
  if(this.idle)return
  if(this.phase==='closing' && (this.obstructed(p)||this.riding!==this.inside(p))){
   const old=this.fraction
   this.change('recovery')
   this.t=reverseTime*(1-old)
   this.riding=false
   return
  }
  this.t+=dt
  if(this.fraction<1)return
  switch(this.phase){
   case 'closing': this.change('sealed');break
   case 'sealed': if(this.aperture===0)this.change('travelling');break
   case 'travelling':this.change('arriving');break
   case 'arriving':this.change('opening');break
   case 'opening':this.from=other(this.from);this.riding=false;this.change('docked/open');break
   case 'recovery':this.change('docked/open');break
  }
 }
 save():Transit{return {phase:this.phase,from:this.from,t:this.t,riding:this.riding}}
 restore(v:Transit){
  if(!v || typeof v.phase!=='string'|| !Object.hasOwn(durations,v.phase)||!(v.from===0||v.from===1)||typeof v.riding!=='boolean'||
     !Number.isFinite(v.t)||v.t<0||v.t>durations[v.phase]||((v.phase==='docked/open'||v.phase==='recovery')&&v.riding))return false
  Object.assign(this,{phase:v.phase,from:v.from,t:v.t,riding:v.riding})
  return true
 }
 reset(){this.from=0;this.riding=false;this.change('docked/open')}
}
