import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Soundscape } from '../src/systems/audio'
import { ambience, impulse, transient, type Cue } from '../src/systems/audio-samples'
import { panorama, PendulumClock, space, Thresholds, type Listener } from '../src/systems/audio-space'
import {Services} from '../src/systems/services'
import { Capsule } from '../src/systems/capsule'
import { Timeline, pendulum } from '../src/systems/timeline'
import { innerDock, outerDock } from '../src/world/plan'
import { room } from '../src/world/layout'

function listener(x=0,z=83.5):Listener{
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
    'pip','chirp','latch','release','dock','reader','scanner','single','double','pad','rollers'] as Cue[]){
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
  for(const kind of ['canopy','needle','room','machine','cabin','rack','print','water'] as const){
    const a=ambience(kind)
    const {peak,rms,slope}=energy(a)
    assert.ok(peak<.65&&Math.abs(rms-.1)<1e-5,kind)
    assert.ok(Math.abs(a[0]-a[a.length-1])<2*slope*rms,kind)
  }
  for(const kind of ['hard','small','lined','overlook'] as const){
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
  assert.equal(space(listener(0,27.6)).surface,'slab')
  assert.equal(space(listener(0,22)).surface,'metal')
  assert.equal(space(listener(0,new Capsule().z)).surface,'vinyl')
  assert.equal(space(listener(6.4,-5.3)).surface,'carpet')
  const j=listener(0,25.32)
  assert.equal(space(j).trees,0)
  j.open.set('DOOR-ENTRY',1)
  assert.ok(space(j).trees>.1)
  const s=space(listener(0,13))
  assert.ok(s.gap)
  assert.equal(s.mount+s.trees+s.room+s.machine+s.imager+s.rack,0)
  assert.ok(space(listener(1.5,0)).machine>.98)
  assert.ok(space(listener(6.4,-5.4)).machine===0)
  assert.ok(panorama(2,0,0)>.7 && panorama(2,0,Math.PI)<-.7)
  assert.ok(panorama(0,-2,Math.PI/2)>.7)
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
