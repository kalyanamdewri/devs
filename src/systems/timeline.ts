export type Reel='past'|'future'|'crossing'|'local'
export const names:Record<Reel,string>={past:'The pendulum',future:'A different release',crossing:'Your last crossing',local:'Local media'}
export const signals=['auto','early','sound','resolved','manual'] as const
export type Signal=typeof signals[number]
// This instant belongs only to the fictional 16 s alternative. E6 3481–3498
// supplies the idea of one fixed limit, not a time for this experiment.
export const horizonAt=12
export const angles=['track','fixed','high'] as const
export type Angle=typeof angles[number]
const unit=(v:number)=>Math.max(0,Math.min(1,v))
// E4 2186–2197 describes accelerating sound loss. The exponent and
// the use of this curve for both channels are artistic choices.
// Depth is the normalized control, not a count of years.
const exponent=1.65
export const historicalLoss=(depth:number)=>Math.expm1(exponent*unit(depth))/Math.expm1(exponent)
export class Timeline{
 time=0
 duration=16
 reel:Reel='past'
 private paused=false
 private blank=false
 get blanked(){return this.blank}
 get playing(){return !this.blank&&!this.paused}
 set playing(on:boolean){
  if(on&&this.blank)this.setBlank(false)
  this.paused=!on
 }
 // An explicit stop is different from holding a frame. A new source
 // cannot reveal itself behind a blanked screen. Show restores a still.
 setBlank(on:boolean){
  if(on===this.blank)return
  this.blank=on
  this.paused=true
  this.revision++
 }
 clarity=.76
 private mode:Signal='auto'
 private comparison:0|1=0
 private limit=true
 private angle:Angle='track'
 get view(){return this.reel==='local'?'track':this.angle}
 setView(view:Angle){
  if(this.reel==='local'||!angles.includes(view)||this.angle===view)return
  this.angle=view;this.revision++
 }
 private depth=.6
 // Time on the transport and sampled time stay distinct. A one-second
 // comparison never reads past a saved ride, wraps to frame 0 or seeks media.
 get signal():Signal{return this.reel==='local'&&this.mode!=='manual'?'auto':this.mode}
 get automatic(){return this.signal==='auto'}
 set automatic(value:boolean){this.setSignal(value?'auto':'manual')}
 get offset(){return this.reel==='local'?0:this.comparison}
 get sampleTime(){return Math.min(this.duration,this.time+this.offset)}
 get sampleFrame(){return Math.floor(this.sampleTime*24)}
 get horizon(){return this.reel==='future'&&this.limit}
 get staticLoss(){return this.horizon&&this.sampleTime>=horizonAt}
 get lookback(){return this.depth}
 setLookback(value:number){
  if(Number.isFinite(value)&&unit(value)!==this.depth){this.depth=unit(value);this.revision++}
 }
 setOffset(value:0|1){
  if(this.reel==='local'||(value!==0&&value!==1)||value===this.comparison)return
  this.comparison=value;this.revision++
 }
 setHorizon(on:boolean){
  if(this.reel==='local')return
  if(typeof on==='boolean'&&this.limit!==on){this.limit=on;this.revision++}
 }
 setSignal(value:Signal){
  if(!signals.includes(value)||this.mode===value)return
  if(this.reel==='local'&&value!=='auto'&&value!=='manual')return
  if(value==='manual')this.clarity=this.resolution
  this.mode=value
  this.revision++
 }
 revision=0
 select(reel:Reel,duration=16){
  this.comparison=0
  this.reel=reel
  this.duration=Number.isFinite(duration)&&duration>0?duration:16
  this.paused=this.blank
  this.seek(0)
 }
 seek(t:number){if(Number.isFinite(t)){this.time=Math.max(0,Math.min(t,this.duration));this.revision++}}
 advance(dt:number,visible:boolean){
  if(!visible||!this.playing||!Number.isFinite(dt)||dt<=0)return
  this.time=(this.time+dt)%this.duration
 }
 get frame(){return Math.floor(this.time*24)}
 setClarity(value:number){
  if(!Number.isFinite(value))return
  this.clarity=unit(value);this.mode='manual';this.revision++
 }
 get resolution(){
  switch(this.signal){
   case 'manual':return this.clarity
   case 'early':
   case 'sound':
    // A dimensionless artistic control. Changing sound recovery leaves
    // every visual sample unchanged. No date-to-quality law is known.
    return .87-.56*historicalLoss(this.depth)
   case 'resolved':return 1
   default:return Math.min(1,.46+.55*(this.sampleTime/this.duration)**.73)
  }
 }
}
export function pendulum(t:number,alternative:boolean){
 // The two strings of each bob rotate together about a fixed point.
 const phase=2*Math.PI*(t/1.86)
 const n=alternative?2:1
 const arc=.87*Math.exp(-.021*t)*Math.cos(phase+(alternative?Math.PI:0))
 return Array.from({length:5},(_,i)=>i<n?Math.min(0,arc):i>=5-n?Math.max(0,arc):0)
}
