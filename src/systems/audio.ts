import {spout} from './services'
import { projector, scanner, type XZ } from '../world/layout'
import type { Journey } from './journey'
import type { Timeline } from './timeline'
import { ambience, impulse, sequence, sourceRate, transient, type Bed, type Chamber, type Cue } from './audio-samples'
import { PendulumClock, Thresholds, projectedSound, space, type Listener, type SoundEvent } from './audio-space'

type Profile = ReturnType<typeof space>
type Lane = {source:AudioBufferSourceNode, level:GainNode, image:StereoPannerNode}
type Layer = Lane & {gain:number,pan:number,pitch:number,retire:number}
type Voice = Lane & {kind:Cue,ending:boolean,place?:XZ,pan:number}
type Returns = {input:ConvolverNode,wet:GainNode}
const {min,max,floor,abs,hypot,cos}=Math
const echo:Record<Chamber,number>={hard:.226,tunnel:.314,small:.157,lined:.088,overlook:.084}
const impact = { earth:.39, slab:.34, metal:.327, vinyl:.291, carpet:.212 }
const origin={x:0,z:0}
const isClick=(kind:Cue)=>kind==='single'||kind==='double'

function disconnect(lane:Lane){
  lane.source.disconnect()
  lane.level.disconnect()
  lane.image.disconnect()
}

/** One context-local mix. OfflineAudioContext can exercise the exact same
 * nodes and automation as the browser without connecting a sound device. */
export class SpatialMix {
  private master:GainNode
  private layers=new Map<string,Layer>()
  private samples=new Map<string,AudioBuffer>()
  private returns=new Map<Chamber,Returns>()
  private voices=new Set<Voice>()
  private random=sequence(3791)
  private projection=new PendulumClock()
  private thresholds=new Thresholds()
  private previous=0
  private stepped=0
  private nextBird=0
  private nextCloth=0
  private lastPosition={x:0,z:0}
  private muted=true
  private disposed=false
  private gain=0
  private ceiling=0
  private peakLayers=0
  private played=0
  constructor(private context:BaseAudioContext,
    private observe?:(event:SoundEvent,at:number)=>void){
    this.master=context.createGain()
    this.master.gain.value=0
    this.master.connect(context.destination)
  }

  /** Counts only. No recorded media, waveform or journey data is retained. */
  stats(){
    let bytes=0
    for(const b of this.samples.values())bytes+=b.length*b.numberOfChannels*4
    for(const {input} of this.returns.values())if(input.buffer)
      bytes+=input.buffer.length*input.buffer.numberOfChannels*4
    return {layers:this.layers.size,samples:this.samples.size,voices:this.voices.size,bytes,
      spaces:this.returns.size,peakLayers:this.peakLayers,peakVoices:this.ceiling,played:this.played,muted:this.muted}
  }

  private room(name:Chamber){
    let send=this.returns.get(name)
    if(!send){
      const c=this.context
      const l=impulse(name,c.sampleRate,0),r=impulse(name,c.sampleRate,1)
      const buffer=c.createBuffer(2,l.length,c.sampleRate)
      buffer.getChannelData(0).set(l)
      buffer.getChannelData(1).set(r)
      const input=c.createConvolver(),wet=c.createGain()
      input.normalize=false
      input.buffer=buffer
      wet.gain.value=echo[name]
      input.connect(wet).connect(this.master)
      this.returns.set(name,send={input,wet})
    }
    return send.input
  }

  private lane(id:string,make:()=>Float32Array): Lane {
    const c=this.context
    let buffer=this.samples.get(id)
    if(!buffer){
      const samples=make()
      buffer=c.createBuffer(1,samples.length,sourceRate)
      buffer.getChannelData(0).set(samples)
      this.samples.set(id,buffer)
    }
    const source=c.createBufferSource(),level=c.createGain(),image=c.createStereoPanner()
    source.buffer=buffer
    source.connect(level).connect(image).connect(this.master)
    return {source,level,image}
  }

  // Keep the reusable PCM data but retire silent oscillating sources once
  // the fade is below audibility. No per-voice or per-layer timer is needed.
  private retire(now:number){
    for(const [name,layer] of this.layers)if(layer.retire<=now){
      layer.source.stop()
      disconnect(layer)
      this.layers.delete(name)
    }
  }

  private bed(id:string,kind:Bed,level:number,pan:number,rate=1,fade=.24,offset=0){
    let live=this.layers.get(id)
    const now=this.context.currentTime
    if(!live){
      if(level<=.0005)return
      const lane=this.lane('bed-'+kind,()=>ambience(kind))
      lane.source.loop=true
      lane.source.playbackRate.value=rate
      lane.level.gain.value=0
      lane.image.pan.value=pan
      lane.source.start(now,(offset+now*rate)%lane.source.buffer!.duration)
      live={...lane,gain:0,pan,pitch:rate,retire:Infinity}
      this.layers.set(id,live)
      this.peakLayers=max(this.peakLayers,this.layers.size)
    }
    if(abs(live.gain-level)>.00065 || (!level&&live.gain)){
      live.gain=level
      live.retire=level ? Infinity : now+.97
      live.level.gain.setTargetAtTime(level,now,level ? fade:min(.104,fade))
    }
    if(!live.gain)return
    if(abs(live.pan-pan)>.004){
      live.pan=pan
      live.image.pan.setTargetAtTime(pan,now,.048)
    }
    if(abs(live.pitch-rate)>.001){
      live.pitch=rate
      live.source.playbackRate.setTargetAtTime(rate,now,.054)
    }
  }

  private ambience(s:Profile,signal:ReturnType<typeof projectedSound>|undefined,headset:boolean){
    // Four independent offsets and rates give a diffuse exterior. Two nearby
    // streams of needles sit against distant, lower canopy movement.
    const wind=s.trees
    this.bed('ridge','canopy',.182*wind,s.anchor({x:-21,z:53},10),.971,.4)
    this.bed('valley','canopy',.151*wind,s.anchor({x:16,z:86},9),1.117,.37,3.6)
    this.bed('west','needle',.046*wind,s.anchor({x:-7,z:79},6),1.065,.28,.6)
    this.bed('east','needle',.036*wind,s.anchor({x:5,z:49},5),.918,.24,2.36)
    // Only the office audition reduces nearby room sound. The fixed centre
    // feed has no theatre motor, positional movement or convolution send.
    const outside=headset ? .36 : 1
    this.bed('room','room',s.room*outside,0,1,.18)
    this.bed('coil','machine',.391*s.machine*outside,s.anchor(origin,1.75))
    this.bed('desk','rack',s.rack*outside,s.anchor(s.desks,2.4),.971)
    this.bed('scan','rack',s.imager,s.anchor(scanner,1.8),1.16,.21,.89)
    this.bed('tap','water',.374*s.stream,s.anchor(spout,.56),1,.048)
    this.bed('drive','cabin',.956*s.mount,-.23*s.rail,.91+.22*s.drive,.125)
    this.bed('frame','cabin',.263*s.mount,s.rail,.932+.215*s.drive,.115,1.42)
    const pan=s.anchor(projector,1.6)
    this.bed('reel','print',headset?0:signal?.print??0,pan,1,signal?.noise ? .024 : .094)
    this.bed('hiss','static',headset?0:signal?.noise??0,pan,1,.024)
    this.bed('headset','static',headset?signal?.noise??0:0,0,1,.016)
  }

  private detach(v:Voice){
    v.source.onended=null
    disconnect(v)
    this.voices.delete(v)
  }
  private stop(v:Voice){
    if(v.ending)return
    v.ending=true
    const now=this.context.currentTime
    v.level.gain.setTargetAtTime(0,now,.0024)
    v.source.stop(now+.016)
  }
  private stopTrack=()=>{
    for(const v of this.voices)if(v.kind==='track')this.stop(v)
  }

  private play(event:SoundEvent,region:Chamber){
    if(event.level<.0005||this.voices.size>=16)return
    const now=this.context.currentTime
    const {kind,level,pan,rate=1,variation=0,place}=event
    if(kind==='flush')for(const voice of this.voices)if(voice.kind===kind)this.stop(voice)
    const lane=this.lane(kind+'-'+variation,()=>transient(kind,variation))
    const v:Voice={...lane,kind,place,ending:false,pan}
    // The screen impact already includes a damped shell response. Leaving
    // it out of the room send prevents a stale tail across media edits.
    if(!isClick(kind))v.image.connect(this.room(event.region??region))
    v.source.playbackRate.value=rate
    v.image.pan.value=pan
    v.level.gain.value=level
    v.source.onended=()=>this.detach(v)
    this.voices.add(v)
    this.ceiling=max(this.ceiling,this.voices.size)
    v.source.start(now)
    this.played++
    this.observe?.(event,now)
  }

  private change(value:number){
    const now=this.context.currentTime, gain=this.master.gain
    if(value===this.gain)return
    this.gain=value
    gain.cancelScheduledValues(now)
    gain.setTargetAtTime(value,now,value?.029:.005)
    if(!value)gain.setValueAtTime(0,now+.037)
  }
  mute(){
    if(this.muted||this.disposed)return
    this.muted=true
    this.change(0)
    this.projection.reset()
    for(const voice of this.voices)this.stop(voice)
    for(const layer of this.layers.values()){
      layer.gain=0
      layer.retire=this.context.currentTime+.082
      layer.level.gain.setTargetAtTime(0,this.context.currentTime,.009)
    }
  }

  step(j:Listener,t:Timeline,volume:number,night=false,audition?:Timeline){
    if(this.disposed)return
    const now=this.context.currentTime
    this.retire(now)
    if(!(volume>0)||!Number.isFinite(volume)){this.mute();return}
    const s=space(j)
    const elapsed=j.time-this.previous
    const reset=this.muted || elapsed<0 || elapsed>.28 || s.distance(this.lastPosition)>1.84
    if(reset){
      this.projection.reset()
      for(const v of this.voices)this.stop(v)
      this.nextBird=now+2.83+this.random()*2.26
      this.nextCloth=now+.37
    }
    this.muted=false
    this.previous=j.time
    this.lastPosition.x=s.x
    this.lastPosition.z=s.z
    this.change(s.gap?0:.86*min(1,volume))
    const excerpt=j.area==='DESKS'&&audition?.playing&&audition.reel==='past'&&
      (audition.signal==='early'||audition.signal==='sound') ? audition : undefined
    const headset=!!excerpt,source=excerpt??t
    const signal=(s.screen||headset)?projectedSound(source):undefined
    this.ambience(s,signal,headset)
    const play=(e:SoundEvent)=>this.play(e,s.chamber)
    this.thresholds.sample(j,s,reset,play,this.stopTrack)

    // Chair motion can be cancelled part way through a pull.
    if(!j.transfer||j.transfer.pull===0||j.transfer.pull===1)
      for(const v of this.voices)if(v.kind==='rollers'&&!v.ending)this.stop(v)
    const speed=j.transfer?hypot(j.transfer.velocity,j.transfer.strafe):hypot(j.speed,j.strafe)
    const strike=floor((j.transfer?.phase??j.gaitPhase)*2)
    if(!reset&&!s.gap&&(!j.seated||j.transfer?.sit===null)&&speed>.21){
      if(strike===this.stepped+1||j.transfer&&strike===this.stepped-1){
        const side=(strike&1)?-1:1
        const power=min(1.19,.67+speed*.133)
        const rate=.946+.039*speed+.084*(this.random()-.5)
        const pan=side*(j.third?.12*cos(j.orbitYaw):.218)
        const variation=2*floor(this.random()*3)+(strike&1)
        play({kind:s.surface,variation,pan,rate,level:impact[s.surface]*power*(.92+.13*this.random())})
      }
    }
    this.stepped=strike
    if(!reset&&!s.gap&&!j.seated&&now>this.nextCloth&&(abs(j.turn)>1.05||speed>3.28)){
      play({kind:'cloth',level:.038+.019*this.random(),pan:j.turn>0?.238:-.182,
        variation:floor(this.random()*3),rate:.89+.46*this.random()})
      this.nextCloth=now+.88+2.12*this.random()
    }

    if(s.trees>.83&&now>=this.nextBird){
      const p={x:s.x+(this.random()>.5?1:-1)*(6+12*this.random()),z:s.z+26*this.random()-13}
      const rate=.84+.28*this.random()
      play({kind:night?'chirp':this.random()<.54?'warble':'pip',level:(night?.012:.033)+(night?.006:.021)*this.random(),
        variation:floor(this.random()*3),pan:s.anchor(p),place:p,rate})
      this.nextBird=now+(night?3.7+4.9*this.random():5.87+10.7*this.random())
    }
    for(const v of this.voices)if(v.place&&!v.ending){
      const fixture=v.kind==='flush'
      const outOfRange=fixture ? j.area!=='WASHROOM'||!j.services.flushes : s.trees<.08
      if(outOfRange){this.stop(v);continue}
      const pan=s.anchor(v.place,fixture ? .68 : 1)
      if(abs(v.pan-pan)>.009){
        v.pan=pan
        v.image.pan.setTargetAtTime(pan,now,.046)
      }
    }
    const tick=this.projection.sample(source,!!signal)
    if(this.projection.discontinuity)for(const v of this.voices)if(isClick(v.kind))this.stop(v)
    if(tick!==undefined&&signal?.hit){
      const pair=source.reel==='future'
      const side=(tick%2?-1:1)*(pair?-1:1)
      const pan=headset?0:s.anchor({x:projector.x+side*.43,z:projector.z},1.8)
      const distance=headset ? .86 : 1-.36*min(1,s.distance(projector)/7)
      play({kind:pair?'double':'single',pan,variation:signal.variation,
        level:.213*signal.hit*distance*Math.exp(-.021*source.sampleTime)})
    }
  }

  dispose(){
    if(this.disposed)return
    this.mute()
    this.disposed=true
    for(const v of this.voices){
      v.source.stop()
      this.detach(v)
    }
    for(const layer of this.layers.values()){
      layer.source.stop()
      disconnect(layer)
    }
    for(const {input,wet} of this.returns.values()){
      input.disconnect()
      wet.disconnect()
    }
    this.returns.clear()
    this.layers.clear()
    this.samples.clear()
    this.master.disconnect()
    this.observe=undefined
  }
}

/** The application calls start() from Enter or an explicit settings gesture.
 * Nothing creates an AudioContext during the cover or camera studies. */
export class Soundscape {
  private ctx?:AudioContext
  private mix?:SpatialMix
  private paused=false
  private disposed=false
  private timer?:ReturnType<typeof setTimeout>
  private suspending=false
  get status(){
    if(!this.ctx)return 'off'
    // Re-entering the walk during a pending fade must cancel its suspension.
    return this.paused || this.timer!==undefined ? 'suspended' : this.ctx.state
  }
  private clearTimer(){
    if(this.timer!==undefined)clearTimeout(this.timer)
    this.timer=undefined
  }
  async start(){
    if(this.disposed)return false
    this.paused=false
    this.clearTimer()
    try{
      if(!this.ctx||this.ctx.state==='closed'){
        this.mix?.dispose()
        const c=this.ctx=new AudioContext({latencyHint:'interactive'})
        if(!c.createStereoPanner || !c.createConvolver)throw new Error('Spatial audio is unavailable')
        this.mix=new SpatialMix(c)
        c.onstatechange=()=>{
          if(c===this.ctx && c.state!=='running')this.mix?.mute()
        }
      }
      const c=this.ctx
      if(c.state!=='running'||this.suspending)await c.resume()
      return this.ctx===c && c.state==='running'
    }catch{
      this.release()
      return false
    }
  }
  mute(stop=false){
    this.mix?.mute()
    if(!this.ctx || this.disposed)return
    if(stop)this.paused=true
    this.clearTimer()
    const c=this.ctx
    // The explicit tab suspension waits only for the short gain envelope.
    // A menu can reopen immediately, so allow it a longer grace period.
    this.timer=setTimeout(()=>{
      this.timer=undefined
      if(this.ctx!==c || c.state!=='running')return
      this.paused=true
      this.suspending=true
      void c.suspend().catch(()=>{}).finally(()=>{this.suspending=false})
    },stop ? 44 : 360)
  }
  step(j:Journey,t:Timeline,gain:number,night=false,audition?:Timeline){
    if(this.paused||this.ctx?.state!=='running')return
    if(gain>0)this.clearTimer()
    try{
      this.mix?.step(j,t,gain,night,audition)
    }catch{
      // A driver or node allocation failure must leave the walk interactive.
      // Release partial state so the next user gesture can retry.
      this.release()
    }
  }
  private release(){
    this.clearTimer()
    this.mix?.dispose()
    this.mix=undefined
    const c=this.ctx
    if(c){
      c.onstatechange=null
      if(c.state!=='closed')void c.close().catch(()=>{})
      this.ctx=undefined
    }
  }
  dispose(){
    if(this.disposed)return
    this.disposed=true
    this.release()
  }
}
