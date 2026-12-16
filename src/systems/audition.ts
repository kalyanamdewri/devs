import { Timeline } from './timeline'
import { missingContact, pendulumContact } from './audio-space'

const depth=.72,seconds=5,beats=5
const damaged=Object.freeze(Array.from({length:beats},(_,i)=>!missingContact(i,depth)))
const intact=Object.freeze(Array.from({length:beats},()=>true))

/** An independent, finite excerpt of the original pendulum signal. A natural
 * finish leaves the five indicators visible until the next command. */
export class Audition {
  readonly timeline=new Timeline()
  constructor(){
    this.start('early')
    this.timeline.playing=false
  }
  get active(){return this.timeline.playing}
  get hits():readonly boolean[]{return this.timeline.signal==='early'?damaged:intact}
  get sample(){return Math.min(beats-1,pendulumContact(this.timeline.sampleTime))}
  get progress(){return this.timeline.time/seconds}
  start(mode:'early'|'sound'){
    this.timeline.select('past',seconds)
    this.timeline.setLookback(depth)
    this.timeline.setSignal(mode)
  }
  stop(){
    if(!this.active&&!this.timeline.time)return
    this.timeline.playing=false
    this.timeline.seek(0)
  }
  advance(deltaSeconds:number){
    if(!this.active||!Number.isFinite(deltaSeconds)||deltaSeconds<=0)return
    if(this.timeline.time+deltaSeconds>=seconds-1e-9){
      this.timeline.seek(seconds)
      this.timeline.playing=false
    }else this.timeline.advance(deltaSeconds,true)
  }
}
