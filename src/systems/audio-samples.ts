import { outerDock, plan } from '../world/plan'

/** Original sample-level synthesis. Short deterministic sources are shared by
 * all plays of a cue. No media element, recorder, worklet or fetch is involved. */
export const sourceRate = 24000
const tau = 2*Math.PI
const {sin, cos, exp, min, max, floor, abs} = Math
const frames = (seconds:number) => Math.round(seconds*sourceRate)
const slope = (hz:number) => 1-exp(-tau*hz/sourceRate)
export function sequence(seed:number) {
  return () => {
    seed = (Math.imul(seed,1664525)+1013904223)>>>0
    return seed / 4294967296
  }
}

export type Surface = 'earth'|'slab'|'metal'|'vinyl'|'carpet'
export type Cue = Surface|'cloth'|'warble'|'pip'|'chirp'|'track'|'latch'|'release'|'dock'|
  'glass'|'cooler'|'valve'|'flush'|'reader'|'scanner'|'single'|'double'|'pad'|'rollers'
export type Bed = 'canopy'|'needle'|'room'|'machine'|'cabin'|'rack'|'print'|'water'|'static'
export type Chamber = 'overlook'|'hard'|'tunnel'|'small'|'lined'

function seedFor(key:string, variation:number) {
  let v = 719*(1+variation)
  for (let i=0;i<key.length;i++) v = Math.imul(v^key.charCodeAt(i),16777619)
  return v
}

/** Band-limited noise with independent attack, hold and release. */
function noise(out:Float32Array, random:()=>number, begin:number, span:number,
  low:number, high:number, gain:number, attack=.14, release=1.7) {
  const a=slope(low), b=slope(high), n=frames(span), start=frames(begin)
  let slow=0, fast=0
  for(let i=0; i<n && i+start<out.length; i++){
    const white = 2*random()-1
    slow += a*(white-slow)
    fast += b*(white-fast)
    const u=i/n
    const envelope = u<attack ? u/attack : ((1-u)/(1-attack))**release
    out[i+start] += gain*(fast-slow)*envelope
  }
}

/** A short struck mode with a linearly changing frequency. */
function partial(out:Float32Array, start:number, hz:number, gain:number, decay:number, end=hz, attack=.001) {
  const offset=frames(start), n=min(frames(decay*8),out.length-offset)
  for(let i=0;i<n;i++){
    const t=i/sourceRate
    out[offset+i] += gain*min(1,t/attack)*exp(-t/decay)*sin(tau*t*(hz+.5*(end-hz)*i/n))
  }
}

const length:Record<Cue,number> = {
  earth:.42,slab:.32,metal:.43,vinyl:.33,carpet:.34,cloth:.43,warble:.89,pip:.73,chirp:1.18,
  track:.96,latch:.33,release:.46,dock:.54,glass:.45,cooler:.765,valve:.19,reader:.185,scanner:.61,single:.21,double:.25,pad:.092,rollers:.514,
  flush:2.61,
}
const sole:Record<Surface,[number,number,number,number]> = {
  // Heel resonance, sole friction cutoff, grain count and scuff onset.
  earth: [102,3520,79,.082], slab:[146,4920,14,.072], metal:[171,7310,9,.073],
  vinyl:[135,2890,13,.078], carpet:[91,1440,42,.065],
}

function step(out:Float32Array, kind:Surface, random:()=>number, side:number){
  const [hz,cutoff,grains,roll]=sole[kind]
  const earth=kind==='earth', soft=kind==='carpet', deck=kind==='metal'
  const impact=soft ? .19 : earth ? .29 : .46
  const tone=hz*(.951+.094*random()+side*.011)
  // Heel impulse, shoe body and the delayed transference onto the ball.
  partial(out,.001,tone,impact,.022,tone*.48,.004)
  partial(out,.004,tone*.53,.32,.037,53,.005)
  partial(out,roll,tone*1.06,.14,.027,tone*.57,.012)
  noise(out,random,0,.145,51,600,soft ? 1.44 : 2.2,.055,2.9)
  noise(out,random,.003,.104,520,cutoff,earth ? .35 : soft ? .09 : .64,.074,3.5)
  noise(out,random,roll-.023,soft ? .236 : .186,180,cutoff*.83,soft ? .56 : .29,.26,2)
  // Separate sub-millisecond grains make small stones and dry litter crackle.
  // A fabric pile spreads the same energy over longer, duller fibres.
  for(let i=0;i<grains;i++){
    const u=random(), where=.005+u*u*(earth ? .29 : .174)
    const opening=soft ? .017 : .003
    const lo=soft ? 190 : 320+980*random()
    const hi=cutoff*(.72+.32*random())
    const g=(earth ? .43 : soft ? .13 : .18)*(1-.57*u)*(.4+.95*random())
    noise(out,random,where,opening*(.82+3.35*random()),lo,hi,g,.085,2.4)
    if(earth && i%11===0) partial(out,where,1120+2450*random(),g*.26,.0037)
  }
  if(deck || kind==='vinyl'){
    const cover=deck ? 1 : .34
    partial(out,.004,315+side*4,.127*cover,.074)
    partial(out,.014,587,.054*cover,.053)
    partial(out,roll,1327,.039*cover,.045)
  } else if(kind==='slab') partial(out,.005,496,.068,.023)
}

function bird(out:Float32Array, random:()=>number, calling:boolean){
  const count=calling ? 3 : 2
  const root=(calling?1470:2470)+550*random()
  for(let j=0;j<count;j++){
    const span=(calling?.164:.090)*(.83+.34*random())
    const n=frames(span), start=frames(.012+j*(calling?.221:.15)+.032*random())
    const base=root*(1+.125*j-.061*random())
    let phase=0
    for(let i=0; i<n && start+i<out.length; i++){
      const u=i/n
      const contour=calling ? .34*sin(Math.PI*(u+.13*j))-.23*u : .24*u-.067*sin(tau*u)
      const wobble=.021*sin(tau*u*3.61)+.008*sin(tau*u*8.1)
      const fundamental=base*(1+contour+wobble)
      phase+=tau*fundamental/sourceRate
      const env=sin(Math.PI*u)**1.5*(1-.12*j)
      const upper=.04*max(0,min(1,(3850-fundamental)/340))
      out[start+i]+=env*(sin(phase)+.19*sin(2*phase+.43)+upper*sin(3*phase))
    }
    noise(out,random,start/sourceRate,span,base*.9,base*1.89,.095,.38)
  }
}

function strike(out:Float32Array, second:boolean){
  // Narrow, damped non-harmonic modes. Two incoming bobs produce a lower,
  // slightly wider impact, with a short rebound at the neighbouring sphere.
  const pitch=second?.913:1
  for(const [frequency,gain,decay] of [[1164,.38,.033],[2593,.64,.023],[4157,.46,.046],
    [6280,.29,.021],[8333,.14,.013]]){
    partial(out,.0006,pitch*frequency,gain,decay,frequency*pitch*.995,.00039)
    if(second)partial(out,.0085,pitch*frequency*1.043,gain*.46,decay*.83)
  }
}

// Re-use the intact contact as the source. Successively narrower low-pass
// filters and a short dropout obscure its bright, closely spaced modes.
function damage(out:Float32Array, variant:number){
  const k=slope(variant===1?2120:variant===2?1440:910)
  const gap=frames(.011+.003*variant),end=gap+frames(.004+.002*variant)
  let a=0,b=0
  for(let i=0;i<out.length;i++){
    a+=k*(out[i]-a)
    b+=k*(a-b)
    out[i]=b*min(1,max(0,gap-i,i-end)/24)
  }
}

/** Mono, peak-normalised one-shot. The gain and image are set at the source's
 * current world position by the playback graph. */
export function transient(kind:Cue, variation=0){
  const random=sequence(seedFor(kind,kind==='single'||kind==='double'?0:variation))
  const out=new Float32Array(frames(length[kind]))
  if(kind in sole) step(out,kind as Surface,random,variation%2 ? 1 : -1)
  else switch(kind){
    case 'cloth':
      noise(out,random,.002,.20,601,4380,.43,.34)
      noise(out,random,.118,.269,319,2480,.72,.29)
      for(let i=0;i<29;i++)noise(out,random,.04+.23*random(),.007+.017*random(),930,4720,.12)
      break
    case 'warble': case 'pip': bird(out,random,kind==='warble'); break
    case 'chirp':{
      // A short night insect phrase, with individual, slightly mistuned pulses.
      const note=3710+random()*240
      for(let i=0;i<3;i++){
        const at=.014+i*.334+.017*random()
        for(let p=0;p<5;p++){
          const start=at+.0226*p
          const weight=.55+.44*sin(Math.PI*(p+.4)/5)
          partial(out,start,note+random()*39,.31*weight,.0059,note*.972,.0016)
          partial(out,start,note*1.021,.14*weight,.0042,note*1.058,.002)
        }
      }
      break
    }
    case 'pad':
      partial(out,.001,314,.55,.015,236)
      partial(out,.002,1472,.17,.006,1138)
      noise(out,random,.001,.021,485,2740,.47,.24)
      break
    case 'valve':
      partial(out,.001,690,.58,.016,424)
      partial(out,.008,1827,.34,.007,1620)
      noise(out,random,.002,.141,616,4520,.54,.05,1.12)
      break
    case 'flush':
      // Short spring return, turbulent rush, then larger air pockets as
      // the level falls. This one-shot is separate from the basin loop.
      partial(out,.003,441,.45,.025,382)
      partial(out,.031,1214,.17,.012)
      noise(out,random,.001,.087,442,2154,.62,.056,2.1)
      noise(out,random,.067,1.83,73,570,2.65,.26,1.1)
      noise(out,random,.123,1.55,525,4430,.66,.18,1.21)
      noise(out,random,.713,1.85,67,284,1.89,.32,2.17)
      for(let i=0;i<94;i++){
        const u=random(),t=.293+1.98*u
        const f=(182+589*random()**2)*(1-.52*u)
        partial(out,t,f,.028+.17*u,.009+.022*u,f*1.61,.003)
        noise(out,random,t,.044+.094*random(),115,2234,.16,.26)
      }
      break
    case 'rollers':
      // Low urethane roll over a small joint. The paired wheels and two
      // axles touch a few milliseconds apart as the chassis speeds up.
      noise(out,random,.002,.489,68,262,.97,.35,.88)
      noise(out,random,.027,.431,438,1214,.19,.31,1.12)
      for(const t of [.089,.108,.256,.27,.374,.399]){
        noise(out,random,t,.041,192,821,.68,.12,2.4)
        partial(out,t+.001,164,.19,.023,121)
      }
      break
    case 'cooler':
      noise(out,random,.005,.187,430,2310,.73,.22,.98)
      partial(out,.024,228,.29,.032,190)
      noise(out,random,.147,.589,176,870,1.03,.39,.87)
      for(let i=0;i<8;i++)partial(out,.142+i*.073,372+7*i,.052,.012)
      break
    case 'track': case 'glass': {
      const run=kind==='track'?.935:.421
      noise(out,random,.012,run,123,510,1.24,.33,.87)
      noise(out,random,0,run,675,2040,.31,.36,.72)
      for(let i=0;i<6;i++){
        const t=run*(.14+i*.131)
        partial(out,t,251+5*i,.046,.024)
      }
      break
    }
    case 'latch': case 'release': case 'dock': {
      const dock=kind==='dock', open=kind==='release'
      const second=dock?.154:open?.102:.067
      partial(out,.001,dock ? 91 : 152,.62,.042,dock?47:92,.003)
      partial(out,second,263,.24,.059)
      partial(out,second+.001,778,.115,.038)
      partial(out,second+.003,1533,.05,.034)
      noise(out,random,.002,.113,66,1475,.78,.026,2.84)
      noise(out,random,second,.072,680,3870,.37,.039,3)
      if(open)noise(out,random,.069,.34,401,2750,.22,.16)
      break
    }
    case 'reader':
      partial(out,.001,782,.52,.031,766,.008)
      partial(out,.044,1175,.32,.025,1170,.007)
      break
    case 'scanner':
      noise(out,random,0,.52,120,960,.21,.48,1.16)
      partial(out,.003,321,.22,.121,730,.081)
      partial(out,.261,593,.16,.067,295,.041)
      break
    case 'single': case 'double':
      strike(out,kind==='double')
      noise(out,random,0,.009,1380,8350,.36,.074,3)
      if(variation>0)damage(out,variation)
      break
  }
  let peak=.0001
  for(let i=0;i<out.length;i++){
    out[i]*=min(1,i/5,(out.length-i-1)/100)
    peak=max(peak,abs(out[i]))
  }
  for(let i=0;i<out.length;i++)out[i]/=peak
  return out
}

const periods:Record<Bed,number> = {
  canopy:7.37,needle:5.89,room:4.63,machine:5.71,cabin:3.23,rack:3.79,print:2.83,water:2.487,static:2.371,
}
const spectra:Record<Bed,[number,number,number,number]> = {
  // Two filtered noise bands and the mix of the brighter one.
  canopy:[75,360,2840,.101],needle:[325,1120,6740,.49],room:[64,401,1290,.106],
  machine:[151,565,2170,.16],cabin:[57,250,761,.091],rack:[210,581,2930,.29],print:[280,1240,3450,.27],water:[311,1416,7664,.33],
  static:[571,1715,5180,.46],
}

/** Precompute the slow textures once, with overlapping loop boundaries.
 * RMS is normalised to 0.1 before distance and room gains. */
export function ambience(kind:Bed){
  const random=sequence(seedFor(kind,1))
  const [lo,mid,hi,blend]=spectra[kind]
  const a=slope(lo),b=slope(mid),c=slope(hi)
  const n=frames(periods[kind]), tail=frames(.241)
  const raw=new Float32Array(n+tail)
  let low=0,body=0,high=0,gust=0
  const leaf=kind==='canopy'||kind==='needle'
  // Interpolate the slow envelope over 4 ms blocks. This keeps procedural
  // generation off the continuous audio callback and bounds startup work.
  const stride=96
  const envelope=(t:number)=>leaf ? .81+.18*sin(t*2.43)+.24*sin(t*1.13+.48) : .84+.068*sin(1.37*t)
  let level=envelope(0)
  for(let begin=0;begin<raw.length;begin+=stride){
    const target=envelope((begin+stride)/sourceRate)
    const delta=(target-level)/stride
    const end=min(begin+stride,raw.length)
    for(let i=begin;i<end;i++){
      const white=2*random()-1
      low+=a*(white-low)
      body+=b*(white-body)
      high+=c*(white-high)
      gust+=.00047*(white-gust)
      const motion=leaf ? level+5*gust : level
      raw[i]=(body-low+(high-body)*blend)*max(.27,motion)
      level+=delta
    }
  }
  // Advance each damped mode with a complex oscillator. Fractionally detuned
  // components and shallow phase drift distinguish the machine from room tone.
  function mode(hz:number,gain:number,lfo:number,drift=.23){
    let x=gain,y=0
    const angle=tau*hz/sourceRate
    for(let begin=0;begin<raw.length;begin+=stride){
      const w=angle+drift*tau*lfo/sourceRate*cos(tau*lfo*(begin+stride*.5)/sourceRate)
      const re=cos(w),im=sin(w),end=min(raw.length,begin+stride)
      for(let i=begin;i<end;i++){
        raw[i]+=y
        const next=x*re-y*im
        y=x*im+y*re
        x=next
      }
    }
  }
  if(kind==='room'){
    mode(58.68,.092,.49);mode(117.25,.044,.34)
  }else if(kind==='machine'){
    mode(81.38,.164,.46,.51);mode(82.1,.041,.19)
    mode(162.65,.096,.35);mode(243.84,.054,.61);mode(487.2,.024,.23)
  }else if(kind==='cabin'){
    mode(47.3,.17,.49);mode(94.53,.091,.42);mode(281.6,.038,.24)
  }else if(kind==='rack'){
    mode(189.2,.033,.34);mode(326.5,.023,.42)
  }else if(kind==='water'){
    // Small overlapping bubbles, scattered high impacts and bowl resonance.
    for(let i=0;i<198;i++){
      const t=random()*(periods.water+.21),f=458+2761*random()**2
      partial(raw,t,f,.017+.103*random(),.004+.017*random(),1.39*f)
      noise(raw,random,t,.035+random()*.051,1156,7800,.089,.06,.9)
    }
    mode(379,.021,.92,1.76)
  }else if(kind==='print')mode(97.23,.042,.57)
  const out=new Float32Array(n)
  let power=0
  for(let i=0;i<n;i++){
    const v=i<tail ? raw[i]*sin(Math.PI*i/(2*tail))+raw[i+n]*cos(Math.PI*i/(2*tail)) : raw[i]
    power+=v*v
    out[i]=v
  }
  const normal=.1/Math.sqrt(power/n)
  for(let i=0;i<n;i++)out[i]*=normal
  return out
}

// Estimate the extra path from a shoe near the passage centreline to each
// ear, relative to the dry contact. The six images represent two sides, the
// ceiling, both ends and a two-side bounce. One fixed pair keeps the number
// of convolution nodes independent of the listener's speed and location.
function tunnelReturns(ear:number){
  const {door,width,height}=plan.entry
  const length=door-outerDock,head=1.58,sole=.03,dy=head-sole
  const direct=Math.hypot(dy,ear)
  return [
    Math.hypot(width+ear,dy),Math.hypot(width-ear,dy),
    Math.hypot(ear,2*height-head-sole),
    Math.hypot(ear,dy,2*.44*length),Math.hypot(ear,dy,2*.56*length),
    Math.hypot(2*width+ear,dy),
  ].map(path=>(path-direct)/343)
}
const tunnel=[tunnelReturns(-.087),tunnelReturns(.087)]
const spaces:Record<Chamber,[number,number,number,number]>={
  // Length, first return, air absorption and relative diffuse level.
  overlook:[.42,.059,1730,.37],hard:[.71,.018,5270,.64],
  tunnel:[.84,Math.min(...tunnel[0]),4120,.54],
  small:[.196,.0078,3220,.39],lined:[.29,.024,1240,.31],
}

/** Short stereo impulse at the context's own rate. A randomised late field
 * follows the first six off-axis reflections. The direct sound stays dry. */
export function impulse(kind:Chamber, rate:number, channel:0|1){
  const random=sequence(seedFor(kind,channel+7))
  const [duration,first,hz,diffuse]=spaces[kind]
  const out=new Float32Array(floor(rate*duration))
  const taps=kind==='tunnel'?[.76,.49,.43,-.37,.29,-.23]:[.77,-.52,.39,.34,-.29,.23]
  const arrivals=kind==='tunnel'?tunnel[channel].map(t=>floor(rate*t)):
    taps.map((_,i)=>floor(rate*first*(1+.57*i+.18*random())))
  const start=floor(first*1.39*rate)
  const k=1-exp(-tau*hz/rate)
  let filtered=0,power=0
  for(let i=start;i<out.length;i++){
    const age=(i-start)/(out.length-start)
    filtered+=k*((2*random()-1)-filtered)
    const v=filtered*exp(-6.1*age)
    power+=v*v
    out[i]=v
  }
  // Keep equal energy at every sample rate, retaining the sparse first taps.
  const diffuseGain=diffuse/Math.sqrt(power)
  for(let i=start;i<out.length;i++)out[i]*=diffuseGain
  arrivals.forEach((at,i)=>{out[at]+=taps[i]})
  let energy=0
  for(let i=0;i<out.length;i++)energy+=out[i]**2
  const amount=1/Math.sqrt(energy)
  for(let i=0;i<out.length;i++)out[i]*=amount
  return out
}
