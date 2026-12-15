import assert from 'node:assert/strict'
import {test, type TestContext} from 'node:test'
import {dt, initRapier} from '../src/player/physics'
import {Capsule, type Phase, other} from '../src/systems/capsule'
import {CrossingRecord, type CrossingSample} from '../src/systems/crossing-record'
import {Journey, still, type Motion, type SavePoint} from '../src/systems/journey'
import {berth, innerDock} from '../src/world/plan'
import {deckShade} from '../src/world/crossing-film'

await initRapier()

test('stepping through an opening during the final tick cannot invert the projected contact patch',t=>{
  const {j,record,step,use}=setup(t)
  use('ride')
  for(let n=0;n<730&&!j.pod.idle;n++)step({forward:j.pod.phase==='opening'?1:0,brisk:true})
  assert.ok(record.ready)
  const end=record.sample(record.duration)!
  const offset=end.pos.z-berth[1]
  assert.ok(end.pos.z<innerDock)
  for(const sign of [-1,1]){
    assert.deepEqual(deckShade(0,sign*offset),{width:1.33,depth:0,visible:false})
    assert.ok(deckShade(0,sign*offset*.4).visible)
  }
})

// Reach both berths through the ordinary controls, including the moving floor.
function setup(t: TestContext) {
  const j = new Journey(), record = new CrossingRecord()
  t.after(() => j.dispose())
  function step(input: Partial<Motion> = {}) {
    j.step({...still, ...input})
    record.step(j)
  }
  function walk(x: number, z: number) {
    const gap = () => Math.hypot(x-j.pos.x, z-j.pos.z)
    const limit = 90 + Math.ceil(gap() / (4.05*dt))
    for (let i=0; i<limit && gap()>.045; i++) {
      j.aim(Math.atan2(j.pos.x-x,j.pos.z-z)-j.yaw, 0)
      step({forward:1, brisk:true})
    }
    assert.ok(gap()<=.045, 'blocked walking to '+x+', '+z)
    assert.equal(j.rescues, 0)
  }
  function use(kind: string) {
    assert.equal(j.prompt()?.kind, kind)
    j.interact()
  }
  function finish(after?: () => void) {
    for (let i=0; i<900 && !j.pod.idle; i++) {
      step()
      after?.()
    }
    assert.ok(j.pod.idle)
  }
  walk(0,26.6)
  use('unlock')
  walk(0,berth[0])
  return {j, record, step, walk, use, finish}
}

function expected(j: Journey): CrossingSample {
  return {
    transit: j.pod.save(), pos: {...j.pos}, yaw: j.yaw,
    pose: {
      live:false, time:j.time, speed:j.speed, strafe:j.strafe, distance:j.distance,
      phase:j.gaitPhase, turn:j.turn, reach:Math.sin(Math.PI*j.reach), seated:false,
    },
  }
}

test('record the actual ride one tick at a time, then replace it only on full return', t => {
  const {j,record,step,walk,use} = setup(t)
  assert.equal(record.ready, false)
  assert.equal(record.duration, 0)
  assert.equal(record.sample(0), undefined)
  let previous: CrossingSample | undefined
  for (const side of [0,1]) {
    walk(0,berth[side])
    use('ride')
    const poses: CrossingSample[] = []
    for (let i=0; i<900 && !j.pod.idle; i++) {
      const moving = j.pod.phase === 'travelling'
      if (i===153) j.aim(2*Math.PI+.03, 0)
      step(moving ? {right:.31*Math.sin(i*.071), forward:.22*Math.cos(i*.097), turn:.51} : {})
      poses.push(expected(j))
      if (!j.pod.idle) assert.deepEqual(record.sample(0), previous)
    }
    assert.equal(record.ready, true)
    assert.equal(record.duration, (poses.length-1)*dt)
    assert.deepEqual([...new Set(poses.map(s=>s.transit.phase))],
      ['closing','sealed','travelling','arriving','opening','docked/open'])
    assert.deepEqual(record.sample(-1)?.transit, {phase:'closing', from:side, t:dt, riding:true})
    assert.deepEqual(record.sample(record.duration+1)?.transit,
      {phase:'docked/open', from:1-side, t:0, riding:false})
    assert.ok(poses.some(({pose})=>pose.reach>.99))
    assert.ok(poses.some(({pose})=>Math.abs(pose.strafe!)>.4 && Math.abs(pose.turn)>.5))
    // Seek backwards over every recorded motion sample, including phase boundaries.
    const replay = new Capsule()
    for (let i=poses.length-1; i>=0; i--) {
      const out = record.sample(i*dt)!
      assert.deepEqual(out, poses[i])
      assert.ok(replay.restore(out.transit))
      if (i && poses[i-1].transit.phase !== out.transit.phase)
        assert.deepEqual(record.sample((i-.5)*dt), poses[i-1])
    }
    // This turn crosses a full revolution in the numerical yaw representation.
    const mid = record.sample(152.5*dt)!
    const before = poses[152], after = poses[153]
    assert.ok(Math.abs(mid.yaw-before.yaw)<.03)
    assert.ok(Math.abs(mid.pos.z-(before.pos.z+after.pos.z)/2)<1e-9)
    assert.ok(Math.abs(mid.pose.phase!-(before.pose.phase!+after.pose.phase!)/2)<1e-9)
    assert.ok(Math.abs(mid.transit.t-before.transit.t-dt/2)<1e-9)
    assert.ok(replay.restore(mid.transit))
    previous = poses[0]
    assert.deepEqual(record.sample(0), previous)
    t.diagnostic('from berth '+side+', '+poses.length+' observations over '+record.duration+' s')
  }
})

test('obstruction recovery, empty send and empty call preserve the previous trip', t => {
  const {j,record,step,walk,use,finish} = setup(t)
  use('ride')
  finish()
  const old = record.sample(2.5)
  assert.ok(old)
  walk(0,innerDock+.77)
  use('ride')
  j.aim(-j.yaw,0)
  for (let i=0; i<10; i++) step({forward:1, brisk:true})
  assert.equal(j.pod.phase, 'recovery')
  finish()
  assert.deepEqual(record.sample(2.5), old)
  walk(0,innerDock-.88)
  walk(-1.42,innerDock-1.05)
  use('send')
  assert.equal(j.pod.riding, false)
  finish()
  assert.deepEqual(record.sample(2.5), old)
  walk(0,innerDock-.68)
  use('call')
  assert.equal(j.pod.riding, false)
  finish()
  assert.deepEqual(record.sample(2.5), old)
})

test('a partial load, a missed tick or a restored body cannot splice two trips', t => {
  const {j,record,step,use,finish} = setup(t)
  use('ride')
  finish()
  const old = record.sample(0)
  assert.ok(old)
  use('ride')
  const saves = new Map<Phase, SavePoint>()
  for (let i=0; i<130; i++) {
    step()
    saves.set(j.pod.phase,j.save())
  }
  // Restoring at exactly the observed time still ends the take.
  assert.equal(j.restore(j.save()), true)
  finish(() => {
    if (!j.pod.idle) saves.set(j.pod.phase, j.save())
  })
  assert.deepEqual(record.sample(0), old)
  assert.deepEqual([...saves.keys()], ['closing','sealed','travelling','arriving','opening'])
  for (const [phase, save] of saves) {
    assert.equal(j.restore(save), true, phase)
    const fresh = new CrossingRecord()
    finish(() => fresh.step(j))
    assert.equal(fresh.ready, false, phase)
    assert.deepEqual(record.sample(0), old)
  }
  use('ride')
  step()
  j.step() // The recorder did not observe this tick.
  finish()
  assert.deepEqual(record.sample(0), old)
  // A discontinuous pod clock must also be rejected when the visitor clock
  // and position object remain continuous.
  use('ride')
  step()
  assert.ok(j.pod.restore({...j.pod.save(), t:2*dt}))
  finish()
  assert.deepEqual(record.sample(0), old)
  use('ride')
  finish()
  assert.notDeepEqual(record.sample(0), old)
})

test('seek results are detached and neither completed nor partial data survives reset', t => {
  const {j,record,step,use,finish} = setup(t)
  use('ride')
  finish()
  for (const seconds of [0, 1.072, record.duration]) {
    const pristine = structuredClone(record.sample(seconds)!)
    const editable = record.sample(seconds)!
    const otherRead = record.sample(seconds)!
    assert.notEqual(editable, otherRead)
    assert.notEqual(editable.pose, otherRead.pose)
    assert.notEqual(editable.pos, otherRead.pos)
    assert.notEqual(editable.transit, otherRead.transit)
    editable.pose.time = -8
    editable.pose.live = true
    editable.pos.z = -722
    editable.yaw = 4
    editable.transit.from = other(editable.transit.from)
    assert.deepEqual(otherRead, pristine)
    assert.deepEqual(record.sample(seconds), pristine)
  }
  for (const invalid of [NaN, Infinity, -Infinity]) assert.equal(record.sample(invalid), undefined)
  const before = j.save()
  record.sample(.5)
  assert.deepEqual(j.save(), before)
  use('ride')
  step()
  assert.equal(JSON.stringify(record), '{}')
  record.reset()
  assert.equal(record.ready, false)
  assert.equal(record.duration, 0)
  finish()
  assert.equal(record.sample(0), undefined)
  use('ride')
  finish()
  assert.equal(record.ready, true)
  record.reset()
  assert.equal(record.sample(0), undefined)
})
