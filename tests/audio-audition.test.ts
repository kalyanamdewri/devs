import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Audition } from '../src/systems/audition'
import { PendulumClock, projectedSound, screenHalfPeriod } from '../src/systems/audio-space'
import { Timeline } from '../src/systems/timeline'

test('the five workstation markers match the audible screen contacts at equal lookback',()=>{
  const session=new Audition(),projector=new Timeline()
  assert.ok(!session.active&&session.progress===0&&session.sample===-1)
  assert.notEqual(session.timeline,projector)
  projector.setLookback(.72)
  for(const mode of ['early','sound'] as const){
    projector.setSignal(mode)
    session.start(mode)
    assert.equal(session.timeline.lookback,projector.lookback)
    assert.equal(session.timeline.duration,5)
    assert.equal(session.timeline.signal,mode)
    assert.deepEqual(session.hits,mode==='early'?[true,false,true,true,false]:[true,true,true,true,true])
    const history=session.hits
    for(let i=0;i<5;i++){
      const contact=(i+.5)*screenHalfPeriod
      session.advance(contact-session.timeline.time-.001)
      assert.equal(session.sample,i-1)
      session.advance(.001)
      projector.seek(contact)
      assert.equal(session.sample,i)
      assert.equal(!!projectedSound(projector).hit,history[i])
      assert.deepEqual(projectedSound(projector),projectedSound(session.timeline))
    }
    session.advance(1.1)
    assert.ok(!session.active)
    assert.equal(session.progress,1)
    assert.equal(session.sample,4)
    assert.equal(session.hits,history)
    assert.equal(projectedSound(session.timeline).hit,0)
    session.stop()
    assert.equal(session.progress,0)
    assert.equal(session.sample,-1)
  }
})

test('the excerpt runs once at varied frame rates without editing the theatre timeline',()=>{
  const presentation=new Timeline(),session=new Audition()
  presentation.select('future')
  presentation.seek(10.87)
  presentation.setOffset(1)
  const before={...presentation}
  for(const rate of [24,30,60,120]){
    const clock=new PendulumClock()
    for(const mode of ['early','sound'] as const){
      session.start(mode)
      const indices=[]
      for(let i=0;i<rate*6;i++){
        const index=clock.sample(session.timeline,true)
        if(index!==undefined&&projectedSound(session.timeline).hit)indices.push(index)
        session.advance(1/rate)
        assert.ok(session.progress>=0&&session.progress<=1)
      }
      assert.deepEqual(indices,mode==='early'?[0,2,3]:[0,1,2,3,4])
      assert.ok(!session.active)
      assert.equal(session.progress,1)
    }
  }
  assert.deepEqual({...presentation},before)
})

test('switches, stops and invalid deltas leave no outstanding contact',()=>{
  const clock=new PendulumClock(),a=new Audition(),b=new Audition()
  a.start('sound');b.start('sound')
  for(const delta of [0,-1,NaN,Infinity])a.advance(delta)
  assert.equal(a.progress,0)
  a.advance(.45);b.advance(.48)
  clock.sample(a.timeline,true)
  assert.equal(clock.sample(b.timeline,true),undefined)
  assert.ok(clock.discontinuity)
  b.start('early')
  assert.equal(b.sample,-1)
  assert.equal(clock.sample(b.timeline,true),undefined)
  assert.ok(clock.discontinuity)
  b.advance(.45);clock.sample(b.timeline,true)
  b.stop();b.advance(.5)
  assert.equal(clock.sample(b.timeline,true),undefined)
  assert.ok(clock.discontinuity&&!b.active)
  assert.equal(b.progress,0)
  b.start('sound');b.advance(5)
  assert.ok(!b.active)
  assert.equal(b.progress,1)
  assert.equal(b.sample,4)
})
