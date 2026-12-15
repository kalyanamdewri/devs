export type Reel='past'|'future'|'crossing'|'local'
export const names:Record<Reel,string>={past:'The pendulum',future:'A different release',crossing:'Your last crossing',local:'Local media'}
export class Timeline{
 time=0
 duration=16
 reel:Reel='past'
 playing=true
 clarity=.76
 automatic=true
 revision=0
 select(reel:Reel,duration=16){
  this.reel=reel
  this.duration=Number.isFinite(duration)&&duration>0?duration:16
  this.playing=true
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
  this.clarity=Math.max(0,Math.min(1,value));this.automatic=false;this.revision++
 }
 get resolution(){return this.automatic?Math.min(1,.46+.55*(this.time/this.duration)**.73):this.clarity}
}
export function pendulum(t:number,alternative:boolean){
 // The two strings of each bob rotate together about a fixed point.
 const phase=2*Math.PI*(t/1.86)
 const n=alternative?2:1
 const arc=.87*Math.exp(-.021*t)*Math.cos(phase+(alternative?Math.PI:0))
 return Array.from({length:5},(_,i)=>i<n?Math.min(0,arc):i>=5-n?Math.max(0,arc):0)
}
