import {spout} from './services'
import { doors, parkedShift, projector, scanner, stations, type XZ } from '../world/layout'
import { plan, innerDock, outerDock } from '../world/plan'
import type { Journey } from './journey'
import { historicalLoss, type Timeline } from './timeline'
import type { Chamber, Cue, Surface } from './audio-samples'

const { min, max, cos, sin, hypot, abs, floor } = Math
const unit = (v:number) => max(0,min(1,v))
const smooth = (a:number,b:number,x:number) => {
  const t=unit((x-a)/(b-a))
  return t*t*(3-2*t)
}

export type Listener = Pick<Journey,'pos'|'eye'|'viewYaw'|'orbitYaw'|'third'|'area'|'time'|'gaitPhase'|
 'turn'|'speed'|'strafe'|'seated'|'pod'|'open'|'unlocked'|'scans'|'services'|'transfer'|'tap'>

export function panorama(x:number,z:number,yaw:number,width=1){
  return .89*(x*cos(yaw)-z*sin(yaw))/hypot(x,z,width)
}

export function space(j:Listener){
  const {x,z}=j.transfer?.eye??j.eye, yaw=j.transfer?.face??j.viewYaw+(j.third&&!j.seated?j.orbitYaw:0)
  const inside=j.pod.inside(j.pos)
  const area=j.area, screen=area==='PROJECTOR'
  const gap=area==='POD' && !inside
  const entry=plan.entry.door, face=plan.bunker.face
  const door=j.open.get('DOOR-ENTRY')??0
  const path=smooth(entry-.12,face+5,z)
  const trees=gap||inside?0:path+.19*door*(1-path)*smooth(entry-3,entry,z)
  const rug=screen&&abs(x-projector.x)<3.14&&abs(z+6.505)<3.08
  const surface:Surface = inside?'vinyl':z>=face?'earth':rug?'carpet':
    (z>=outerDock-.15 && z<entry || abs(z-innerDock)<.14)?'metal':'slab'
  const chamber:Chamber = inside?'small':screen?'lined':area==='THRESHOLD'?'tunnel':z>face?'overlook':'hard'
  const distance=(p:XZ)=>hypot(p.x-x,p.z-z)
  const anchor=(p:XZ,w=1)=>panorama(p.x-x,p.z-z,yaw,w)
  const coreRadius=hypot(x,z)
  const glass=max(j.open.get('DOOR-CORE-E')??0,j.open.get('DOOR-CORE-W')??0)
  const windows=area==='WELL'?1:.36+.32*glass
  const nearLab=!inside&&!gap&&z<=innerDock
  const lab=nearLab&&!screen
  const machine=lab ? windows*(1-smooth(1.6,9.3,coreRadius)) : 0
  const room=gap?0:inside?.037*j.pod.aperture:
    (screen?.077:.158)*(1-smooth(entry-.49,face+1.6,z))
  const drive=inside && j.pod.phase==='travelling'?sin(Math.PI*j.pod.fraction):0
  const mount=inside ? .077+.061*(1-j.pod.aperture)+.36*drive : 0
  // At travel speed, the strongest structure-borne component passes from
  // the departure sill to the opposite frame. Both emitters are onboard.
  const rail=inside ? anchor({x:1.16,z:j.pod.z+(j.pod.from===0?1:-1)*(1-2*j.pod.progress)},1.1) : 0
  // One continuous sound bed, positioned between the desks in earshot.
  // Weighting by distance avoids an audible jump across the centre aisle.
  let sum=0,weighted=0,nearest=Infinity
  if(lab)for(const station of stations){
    const d=distance(station),w=1/(1.3+d*d)
    nearest=min(nearest,d)
    sum+=w;weighted+=w*station.z
  }
  const desks={x:plan.lab.desks.x,z:sum?weighted/sum:0}
  const rack=lab?.089*(1-smooth(1.5,7.3,nearest)):0
  const imager=lab?.079*(1-smooth(.65,4.1,distance(scanner))):0
  const stream=area==='WASHROOM'?j.services.flow*(1-smooth(.53,2.76,distance(spout))):0
  return {x,z,yaw,stream,inside,gap,screen,trees,surface,chamber,anchor,distance,machine,
    room,drive,mount,rail,rack,imager,desks}
}

export const screenHalfPeriod=1.86/2
export const pendulumContact=(seconds:number)=>floor(seconds/screenHalfPeriod-.5+1e-8)

/** Shared by the workstation's five indicators and the two audio paths. */
export function missingContact(index:number,depth:number){
  const rank=(Math.imul(index+1,0x9e3779b1)>>>0)/4294967296
  return rank<.14+.38*historicalLoss(depth)
}

const silent={print:0,noise:0,hit:0,variation:0}
const lost={print:0,noise:.043,hit:0,variation:0}
const clean={print:.082,noise:0,hit:1,variation:0}

/** Reconstruction gains. Key gaps to source contacts so replay, scrubbing and
 * the one-second offset all expose the same interruptions. The continuous
 * motor and hiss beds can fade independently of the struck transients. */
export function projectedSound(t:Timeline){
  if(!t.playing||t.reel==='local')return silent
  if(t.staticLoss)return lost
  if(t.signal!=='early')return clean
  const depth=historicalLoss(t.lookback),time=t.sampleTime
  const index=floor(time/screenHalfPeriod)
  const missing=missingContact(index,t.lookback)
  const offset=abs(time-(index+.5)*screenHalfPeriod)
  const gate=missing ? .21+.79*smooth(.08+.07*depth,.24+.07*depth,offset) : 1
  return {print:.046*gate,noise:(.044+.031*depth)*gate,hit:missing?0:.8-.24*depth,
    variation:1+min(2,floor(depth*3))}
}

/** The rendered pendulum changes hands at each zero crossing of cos(phase).
 * Fire from continuous playback only. No queued lookahead survives a seek. */
export class PendulumClock {
  private reel=''
  private source?:Timeline
  private revision=-1
  private clarity=0
  private signal:Timeline['signal']='auto'
  private lookback=0
  private time=0
  private live=false
  discontinuity=false
  reset(){ this.live=false;this.source=undefined }
  sample(t:Timeline,audible:boolean){
    const play=audible&&t.playing&&!t.staticLoss&&(t.reel==='past'||t.reel==='future')
    const elapsed=t.sampleTime-this.time
    const edited=t.revision===this.revision+1&&
      (t.clarity!==this.clarity||t.signal!==this.signal||t.lookback!==this.lookback)
    const contiguous=this.live&&play&&this.source===t&&this.reel===t.reel&&(this.revision===t.revision||edited)
      &&elapsed>=0&&elapsed<=.16
    const index=pendulumContact(t.sampleTime)
    const strike=contiguous && index===pendulumContact(this.time)+1
    const changedSound=(t.signal==='early')!==(this.signal==='early')
    this.discontinuity=this.live&&(!contiguous||changedSound)
    this.live=play
    this.source=play?t:undefined
    this.reel=t.reel
    this.time=t.sampleTime
    this.revision=t.revision
    this.clarity=t.clarity
    this.signal=t.signal
    this.lookback=t.lookback
    return strike ? index : undefined
  }
}

export interface SoundEvent {
  kind:Cue
  level:number
  pan:number
  rate?:number
  variation?:number
  place?:XZ
  region?:Chamber
}

/** Physical cues at local thresholds only. The outer and inner airlocks
 * are separate sound fields. An empty travelling car cannot be heard at
 * either dock until the receiving mechanism couples. */
export class Thresholds {
  private phase=''
  private unlocked=false
  private scans=0
  private water=false
  private flushes=0
  private slide=0
  private tapping=false
  private rolling=false
  private previous=new Map<string,number>()
  sample(j:Listener,s:ReturnType<typeof space>,quiet:boolean,
    play:(event:SoundEvent)=>void,endTrack:()=>void){
    const pod=j.pod, stage=pod.phase
    if(this.phase!==stage){
      endTrack()
      const dock={x:0,z:pod.dock===0?outerDock:innerDock}
      const level=s.inside?.24:(1-smooth(.16,4,s.distance(dock)))*.168
      if(!quiet&&!s.gap&&level>.001){
        const pan=s.anchor(dock,1.8)
        const fire=(kind:Cue,amount:number,rate=1)=>play({kind,pan,level:level*amount,rate})
        if(stage==='closing')fire('track',.74,.93)
        if(stage==='sealed')fire('latch',1)
        if(stage==='arriving')fire('dock',.87)
        if(stage==='opening') {fire('release',.71);fire('track',.58,.95)}
        if(stage==='recovery') {fire('release',.51);fire('track',.43,1.12)}
        if(stage==='docked/open' && this.phase!=='recovery')fire('latch',.42,1.22)
      }
      this.phase=stage
    }
    if(!quiet && !s.inside && !s.gap){
      const reader={x:plan.entry.readerX,z:plan.entry.readerZ}
      if(!this.unlocked&&j.unlocked&&s.distance(reader)<3)
        play({kind:'reader',level:.068,pan:s.anchor(reader)})
      if(j.scans>this.scans&&s.distance(scanner)<3.6)
        play({kind:'scanner',level:.084,pan:s.anchor(scanner)})
    }
    const {water,slide,bay,flushes,flushPoint}=j.services
    const transfer=j.transfer
    const rolling=!!transfer && transfer.pull>0 && transfer.pull<1
    if(rolling&&!this.rolling&&!quiet){
      const {seat,pull}=transfer
      const pivot={x:seat.x+parkedShift(seat)*(1-pull),z:seat.z}
      play({kind:'rollers',level:.078,pan:s.anchor(pivot,.48),rate:pull>.5?1.18:1})
    }
    this.rolling=rolling
    if(!quiet&&j.seated?.kind==='office'&&!this.tapping&&j.tap>=.97){
      const {x,z,yaw}=j.seated,{across,along}=plan.lab.pad,d=plan.lab.seatOffset+along
      const pad={x:x+cos(yaw)*across-sin(yaw)*d,z:z-sin(yaw)*across-cos(yaw)*d}
      play({kind:'pad',level:.063,pan:s.anchor(pad,.42)})
    }
    this.tapping=j.tap>=.97
    if(!quiet&&j.area==='WASHROOM'&&water!==this.water){
      play({kind:'valve',level:.098*(1-smooth(.63,2.9,s.distance(spout))),pan:s.anchor(spout),rate:water?1:.79})
    }
    if(!quiet&&j.area==='WASHROOM'&&flushes>this.flushes){
      play({kind:'flush',place:flushPoint,level:.178*(1-smooth(.72,3.2,s.distance(flushPoint))),
        pan:s.anchor(flushPoint,.68)})
    }
    if(!quiet&&j.area==='PANTRY'&&bay&&slide&&slide!==this.slide){
      play({kind:'cooler',level:.118*(1-smooth(.6,2.94,s.distance(bay))),pan:s.anchor(bay,.63),rate:slide>0?1:.96})
    }
    this.water=water;this.slide=slide;this.flushes=flushes
    this.scans=j.scans
    this.unlocked=j.unlocked
    for(const door of doors){
      const before=this.previous.get(door.id)??0
      const now=j.open.get(door.id)??0
      this.previous.set(door.id,now)
      if(quiet||s.inside||s.gap||now===before||s.distance(door)>3.65)continue
      const pan=s.anchor(door,1.4)
      const level=(door.auto?.083:.123)*(1-smooth(1,3.8,s.distance(door)))
      if((before===0&&now>0)||(before===1&&now<1))play({kind:'glass',pan,level,rate:door.auto?.96:.84})
      if(before>0&&now===0)play({kind:'latch',pan,level:level*.56,rate:1.36})
    }
  }
}
