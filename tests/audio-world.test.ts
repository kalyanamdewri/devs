import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Soundscape } from '../src/systems/audio'
import { ambience, impulse, sourceRate, transient, type Cue } from '../src/systems/audio-samples'
import { panorama, PendulumClock, projectedSound, space, Thresholds, type Listener, type SoundEvent } from '../src/systems/audio-space'
import { flushKey, flushTime, Services } from '../src/systems/services'
import { Capsule } from '../src/systems/capsule'
import { Timeline, pendulum, horizonAt, historicalLoss } from '../src/systems/timeline'
import { berth, cabinHalf, innerDock, outerDock, plan, startZ } from '../src/world/plan'
import { room } from '../src/world/layout'

function listener(x=0,z=startZ):Listener{
  const pos={x,y:0,z}
  return {pos,eye:pos,viewYaw:0,orbitYaw:0,third:false,time:0,gaitPhase:0,
    speed:0,strafe:0,turn:0,seated:null,tap:0,pod:new Capsule(),open:new Map(),unlocked:false,scans:0,services:new Services(),
    get area(){return room(pos)}}
}

function energy(a:Float32Array){
  let total=0,diff=0,peak=0
  for(let i=0;i<a.length;i++){
    total+=a[i]**2
    diff+=(a[i]-a[(i+1)%a.length])**2
    peak=Math.max(peak,Math.abs(a[i]))
  }
  return {total,peak,rms:Math.sqrt(total/a.length),slope:Math.sqrt(diff/total)}
}

test('original impact buffers have finite bounded samples, quiet edges and distinct soles',()=>{
  for(const kind of ['earth','vinyl','carpet','slab','metal','glass','cooler','valve','track','cloth','warble',
    'pip','chirp','latch','release','dock','reader','scanner','single','double','pad','rollers','flush'] as Cue[]){
    const a=transient(kind)
    const {peak,rms}=energy(a)
    assert.ok(Math.abs(peak-1)<1e-6&&rms>.03&&rms<.47,kind+' RMS '+rms)
    assert.ok(a[0]===0&&a[a.length-1]===0)
    assert.deepEqual(a,transient(kind))
  }
  for(let i=0;i<6;i++){
    const earth=transient('earth',i), metal=transient('metal',i), rug=transient('carpet',i)
    const soil=energy(earth).slope, deck=energy(metal).slope, pile=energy(rug).slope
    assert.ok(deck>soil && soil>pile)
    assert.notDeepEqual(earth,transient('earth',(i+1)%6))
  }
})

test('ambient loops close within two derivative RMS values and stereo returns retain unit energy',()=>{
  for(const kind of ['canopy','needle','room','machine','cabin','rack','print','water','static'] as const){
    const a=ambience(kind)
    const {peak,rms,slope}=energy(a)
    assert.ok(peak<.65&&Math.abs(rms-.1)<1e-5,kind)
    assert.ok(Math.abs(a[0]-a[a.length-1])<2*slope*rms,kind)
  }
  for(const kind of ['hard','small','lined','overlook','tunnel'] as const){
    for(const rate of [44100,48000,96000]){
      const left=impulse(kind,rate,0), right=impulse(kind,rate,1)
      assert.equal(left.length,right.length)
      assert.notDeepEqual(left,right)
      for(const a of [left,right]){
        assert.ok(Math.abs(energy(a).total-1)<1e-5)
        assert.ok(a.findIndex(v=>v!==0)>.005*rate)
      }
    }
  }
})

test('screen impacts follow the actual pendulum zero crossings with no catch-up on edits',()=>{
  const t=new Timeline(),clock=new PendulumClock()
  assert.equal(clock.sample(t,true),undefined)
  for(let k=0;k<17;k++){
    const target=.465+k*.93
    const before=pendulum(target-.0001,false), after=pendulum(target+.0001,false)
    const side=k%2===0?4:0
    assert.ok(Math.abs(before[side])>0&&after[side]===0)
    while(t.time+.045<target){
      t.advance(.045,true)
      assert.equal(clock.sample(t,true),undefined)
    }
    t.advance(target-t.time+.0001,true)
    assert.equal(clock.sample(t,true),k)
    assert.equal(clock.sample(t,true),undefined)
  }
  for(let i=0;i<9;i++){
    t.advance(.1,true)
    assert.equal(clock.sample(t,true),undefined)
  }
  while(t.time+.04<.46){t.advance(.04,true);assert.equal(clock.sample(t,true),undefined)}
  t.advance(.469-t.time,true)
  assert.equal(clock.sample(t,true),0)
  t.seek(1.398)
  assert.equal(clock.sample(t,true),undefined)
  assert.ok(clock.discontinuity)
  t.seek(.449);clock.sample(t,true)
  t.playing=false
  assert.equal(clock.sample(t,true),undefined)
  t.playing=true;t.advance(.03,true)
  assert.equal(clock.sample(t,true),undefined)
  t.select('future')
  assert.equal(clock.sample(t,true),undefined)
  for(let i=0;i<4;i++){t.advance(.11,true);clock.sample(t,true)}
  t.setClarity(.42);t.advance(.04,true)
  assert.equal(clock.sample(t,true),0)
  for(const reel of ['local','crossing'] as const){
    t.select(reel)
    for(let i=0;i<32;i++){t.advance(.11,true);assert.equal(clock.sample(t,true),undefined)}
  }
  t.select('past');clock.sample(t,true)
  t.seek(.459);clock.sample(t,false)
  t.advance(.04,true)
  assert.equal(clock.sample(t,true),undefined)
})

test('surface materials, closed entry and vacuum separation follow the built thresholds',()=>{
  assert.equal(space(listener()).surface,'earth')
  const door=plan.entry.door
  assert.equal(space(listener(0,(door+plan.bunker.face)/2)).surface,'slab')
  assert.equal(space(listener(0,(outerDock+door)/2)).surface,'metal')
  assert.equal(space(listener(0,berth[0])).surface,'vinyl')
  assert.equal(space(listener(6.4,-5.3)).surface,'carpet')
  const j=listener(0,door-.48)
  assert.equal(space(j).trees,0)
  j.open.set('DOOR-ENTRY',1)
  assert.ok(space(j).trees>.1)
  const s=space(listener(0,(innerDock+berth[0]-cabinHalf)/2))
  assert.ok(s.gap)
  assert.equal(s.mount+s.trees+s.room+s.machine+s.imager+s.rack,0)
  assert.ok(space(listener(1.5,0)).machine>.98)
  assert.ok(space(listener(6.4,-5.4)).machine===0)
  assert.ok(panorama(2,0,0)>.7 && panorama(2,0,Math.PI)<-.7)
  assert.ok(panorama(0,-2,Math.PI/2)>.7)
})

test('the same dry footstep receives an early side and end response inside the passage',()=>{
  const {width,door}=plan.entry
  const route=[
    [door+.08,'hard'],[door-.08,'tunnel'],[outerDock+.08,'tunnel'],[berth[0],'small'],
  ] as const
  for(const [z,room] of [...route,...route.slice().reverse()])assert.equal(space(listener(0,z)).chamber,room)
  const dry=transient('metal',2)
  const count=Math.floor(.017*sourceRate)
  const initialReturn=(ir:Float32Array)=>{
    const out=new Float32Array(count)
    for(let i=0;i<count;i++)if(ir[i])for(let k=0;k<count-i;k++)out[i+k]+=dry[k]*ir[i]
    return energy(out).rms
  }
  const dy=1.58-.03,direct=Math.hypot(dy,.087)
  const side=(Math.hypot(dy,width-.087)-direct)/343
  const end=(Math.hypot(direct,.88*(door-outerDock))-direct)/343
  for(const channel of [0,1] as const){
    const tunnel=impulse('tunnel',sourceRate,channel)
    assert.equal(tunnel.findIndex(v=>v!==0),Math.floor(side*sourceRate))
    assert.ok(tunnel[Math.floor(end*sourceRate)]<-.16)
    assert.ok(initialReturn(tunnel)>.04)
    assert.equal(initialReturn(impulse('hard',sourceRate,channel)),0)
  }
})

test('the position of audible workstations moves continuously between the two banks',()=>{
 const d=plan.lab.desks
 const left=space(listener(d.x,-5.08)),right=space(listener(d.x,5.08))
 const mid=space(listener(d.x,0))
 assert.equal(left.desks.x,d.x)
 assert.ok(left.desks.z< -3.8&&right.desks.z>3.8)
 assert.ok(Math.abs(left.desks.z+right.desks.z)<1e-8)
 assert.ok(Math.abs(mid.desks.z)<1e-8)
 assert.ok(left.rack>mid.rack&&mid.rack>0&&right.rack===left.rack)
 assert.ok(Math.abs(space(listener(d.x,.001)).desks.z)<.01)
})
test('the early audio loses more detail per increment of lookback toward the far end',()=>{
 const t=new Timeline()
 t.setSignal('early');t.seek(.465)
 const levels=[0,.25,.5,.75,1].map(v=>{
  t.setLookback(v)
  const {noise,hit}=projectedSound(t)
  return [historicalLoss(v),noise,1-hit,1-t.resolution]
 })
 assert.equal(levels[0][0],0)
 assert.equal(levels[4][0],1)
 for(let i=2;i<levels.length;i++)for(let k=0;k<4;k++)
  assert.ok(levels[i][k]-levels[i-1][k]>levels[i-1][k]-levels[i-2][k])
})
test('source-time signal loss repeats and sound recovery restores the original impacts',()=>{
  const t=new Timeline()
  const clean=projectedSound(t)
  assert.equal(clean.variation,0)
  assert.ok(clean.hit===1&&clean.print>0&&!clean.noise)
  const gaps=(distance:number)=>{
    t.setSignal('early');t.setLookback(distance)
    const dropped=[]
    for(let index=0;index<17;index++){
      t.seek(.465+.93*index)
      const level=projectedSound(t)
      assert.ok(level.variation>0&&level.hit<1&&level.noise>0)
      if(!level.hit)dropped.push(index)
    }
    return dropped
  }
  const near=gaps(0),middle=gaps(.6),far=gaps(1)
  assert.ok(near.length>0&&near.length<middle.length&&middle.length<far.length)
  assert.ok(near.every(n=>middle.includes(n))&&middle.every(n=>far.includes(n)))
  assert.deepEqual(middle,[1,4,9,12,14])
  assert.deepEqual(gaps(.72),[1,4,6,9,12,14])
  assert.deepEqual(gaps(.6),middle)
  t.seek(1.395)
  const dropped=projectedSound(t)
  t.seek(.395);t.setOffset(1)
  assert.deepEqual(projectedSound(t),dropped)
  const resolution=t.resolution
  t.setSignal('sound')
  assert.equal(t.resolution,resolution)
  for(const signal of ['sound','resolved','manual','auto'] as const){
    t.setSignal(signal)
    assert.deepEqual(projectedSound(t),clean)
  }
  for(const kind of ['single','double'] as const){
    const intact=transient(kind)
    let upper=energy(intact).slope
    for(const variant of [1,2,3]){
      const sample=transient(kind,variant)
      const {slope,peak}=energy(sample)
      assert.ok(slope<upper*.94&&peak===1)
      assert.deepEqual(sample,transient(kind,variant))
      upper=slope
    }
    assert.deepEqual(transient(kind),intact)
  }
  t.setSignal('early');t.playing=false
  const silent=projectedSound(t)
  assert.equal(silent.print+silent.noise+silent.hit,0)
  t.select('local')
  assert.deepEqual(projectedSound(t),silent)
})

test('one-second comparison follows the visible swing and the future cutoff releases the signal',()=>{
  const t=new Timeline(),clock=new PendulumClock()
  t.select('future');t.setOffset(1);t.setSignal('resolved')
  clock.sample(t,true)
  for(let i=0;i<3;i++){t.advance(.1,true);assert.equal(clock.sample(t,true),undefined)}
  t.advance(.1,true)
  assert.equal(clock.sample(t,true),1)
  t.setOffset(0)
  assert.equal(clock.sample(t,true),undefined)
  assert.ok(clock.discontinuity)
  t.setOffset(1);t.seek(horizonAt-1-.03);clock.sample(t,true)
  const recovered=projectedSound(t)
  t.advance(.05,true)
  assert.ok(t.staticLoss)
  assert.equal(clock.sample(t,true),undefined)
  assert.ok(clock.discontinuity)
  const lost=projectedSound(t)
  assert.ok(!lost.hit&&!lost.print&&lost.noise>0&&lost.noise<recovered.print)
  for(let i=0;i<14;i++){t.advance(.1,true);assert.equal(clock.sample(t,true),undefined)}
  t.setHorizon(false)
  assert.equal(clock.sample(t,true),undefined)
  assert.deepEqual(projectedSound(t),recovered)
  t.setHorizon(true);t.seek(.32)
  assert.equal(clock.sample(t,true),undefined)
  t.advance(.1,true)
  assert.equal(clock.sample(t,true),1)
})

test('the flush is local to the washroom and fires once per accepted press',()=>{
  const j=listener(flushKey.x-.99,flushKey.z)
  const clock=new Thresholds(),events:SoundEvent[]=[]
  const sample=(quiet=false)=>clock.sample(j,space(j),quiet,e=>events.push(e),()=>{})
  assert.equal(j.area,'WASHROOM')
  assert.ok(transient('flush').length/sourceRate<flushTime)
  sample(true)
  assert.ok(j.services.flush())
  sample()
  assert.ok(!j.services.flush())
  sample()
  assert.deepEqual(events.map(e=>e.kind),['flush'])
  assert.equal(events[0].place,j.services.flushPoint)
  assert.ok(events[0].pan>.5&&events[0].level>0)
  j.services.step(flushTime+.01,j.pos)
  assert.ok(j.services.flush())
  sample(true)
  sample()
  j.services.reset()
  sample()
  j.pos.x=1
  assert.ok(j.services.flush())
  sample()
  j.pos.x=flushKey.x-.99
  sample()
  assert.equal(events.length,1)
  j.services.step(flushTime+.01,j.pos)
  assert.ok(j.services.flush())
  sample()
  assert.equal(events.length,2)
})

test('only locally coupled capsule events sound at each dock and an obstruction reverses the seal',()=>{
  const pod=new Capsule()
  const rider=listener(0,pod.z), outer=listener(0,outerDock+.61), inner=listener(0,innerDock-.61)
  const observers=[rider,outer,inner].map(j=>{
    j.pod=pod
    const clock=new Thresholds(),events:Cue[]=[]
    const sample=(silent=false)=>clock.sample(j,space(j),silent,e=>events.push(e.kind),()=>{})
    sample(true)
    return {j,sample,events}
  })
  assert.ok(pod.request(rider.pos))
  for(let i=0;i<640;i++){
    pod.step(1/60,rider.pos)
    rider.pos.z=pod.z
    for(const o of observers)o.sample()
    if(pod.phase==='travelling'){
      assert.ok(space(rider).mount>0)
      assert.equal(space(inner).mount+space(outer).mount,0)
    }
  }
  assert.ok(pod.idle)
  assert.deepEqual(observers[0].events,['track','latch','dock','release','track','latch'])
  assert.deepEqual(observers[1].events,['track','latch'])
  assert.deepEqual(observers[2].events,['dock','release','track','latch'])
  observers[0].events.length=0
  assert.ok(pod.request(rider.pos))
  pod.step(.23,rider.pos)
  observers[0].sample()
  rider.pos.z=innerDock-.04
  pod.step(.016,rider.pos)
  observers[0].sample()
  assert.equal(pod.phase,'recovery')
  assert.deepEqual(observers[0].events,['track','release','track'])
})

test('the sound facade starts silent, tolerates missing Web Audio and closes once',async()=>{
  const s=new Soundscape()
  assert.equal(s.status,'off')
  assert.equal(await s.start(),false)
  s.mute(true)
  s.dispose()
  s.dispose()
  assert.equal(s.status,'off')
  assert.equal(await s.start(),false)
})
