import assert from 'node:assert/strict'
import test, { type TestContext } from 'node:test'
import { dt, initRapier, radius, inset } from '../src/player/physics'
import { Journey, still, type Motion, type SavePoint } from '../src/systems/journey'
import { doors, seats, stations } from '../src/world/layout'
import { buildGrove } from '../src/world/grove'
import { berth, cabinHalf, innerDock, outerDock, plan, startZ } from '../src/world/plan'

await initRapier()

function visitor(t: TestContext) {
  const j = new Journey()
  t.after(() => j.dispose())
  return j
}

function move(j: Journey, count: number, input: Partial<Motion> = {}) {
  const keys = { ...still, brisk: true, ...input }
  for (let tick = 0; tick < count; tick++) j.step(keys)
}

// Aim at a floor waypoint and walk. The extra time permits a fully closed
// automatic door to open. There is no position setter or alternate solver.
function walk(j: Journey, x: number, z: number) {
  const distance = () => Math.hypot(x-j.pos.x, z-j.pos.z)
  const limit = Math.ceil(distance() / (4.05 * dt)) + 90
  for (let tick = 0; tick < limit && distance() > .045; tick++) {
    j.aim(Math.atan2(j.pos.x-x, j.pos.z-z) - j.yaw, 0)
    move(j, 1, {forward: 1})
  }
  assert.ok(distance() <= .045, 'Blocked walking to ('+x+', '+z+') in '+j.area+' at '+JSON.stringify(j.pos))
  assert.equal(j.rescues, 0)
}
function use(j: Journey, kind: string, target?: string) {
  const p = j.prompt()
  assert.equal(p?.kind, kind, 'At '+JSON.stringify(j.pos)+' in '+j.area)
  if (target) assert.equal(p?.target, target)
  j.interact()
}
function enter(j: Journey) {
  walk(j,-2,55)
  walk(j,1.30,32)
  walk(j,.25,26.60)
  assert.equal(j.area,'BUNKER')
  use(j,'unlock')
  walk(j,-.35,24.05)
  walk(j,.31,19.05)
  assert.equal(j.area,'THRESHOLD')
}

function ride(j: Journey) {
  const from = j.pod.from
  walk(j,.17,berth[from])
  use(j,'ride')
  move(j,625)
  assert.equal(j.pod.dock, 1-from)
  assert.ok(j.pod.idle)
}

const roundTrip = (v: SavePoint): SavePoint => JSON.parse(JSON.stringify(v))
function checkpoint(j: Journey) {
  const saved = roundTrip(j.save())
  j.reset()
  assert.equal(j.pos.z,startZ)
  assert.equal(j.area,'GROVE')
  assert.ok(j.pod.idle)
  assert.equal(j.pod.from,0)
  assert.equal(j.panel,null)
  assert.equal(j.seated,null)
  assert.ok(j.restore(saved), 'Rejected reachable save '+JSON.stringify(saved))
  assert.deepEqual(roundTrip(j.save()),saved)
}

test('diagonal loop through both scanner and well doors, projection seats, eight workstations, benches and services', t => {
  const j = visitor(t)
  enter(j)
  ride(j)
  walk(j,.3,9.48)
  const visited = new Set<string>()
  const accessed = new Set<string>()
  const opened = new Set<string>()
  function to(x:number,z:number) {
    walk(j,x,z)
    visited.add(j.area)
    for (const [id, fraction] of j.open) if (fraction >= .92) opened.add(id)
  }
  function sit(id:string, panel:'screen'|'terminal'|null) {
    const {x,z} = j.pos, yaw = j.yaw, pitch = j.pitch
    use(j,'seat',id)
    accessed.add(id)
    assert.equal(j.panel,panel)
    assert.equal(j.seated?.id,id)
    assert.equal(j.eye.y,1.22)
    move(j,12,{forward:1,turn:1,right:-1})
    assert.ok(Math.hypot(j.pos.x-x,j.pos.z-z)<.02,'Seated body drifted')
    if (panel) {
      assert.equal(j.prompt(),null)
      j.controlScreen()
      assert.equal(j.panel,null)
    }
    use(j,'stand')
    assert.equal(j.yaw,yaw)
    assert.equal(j.pitch,pitch)
  }
  function terminal(id:string) {
    use(j,'terminal',id)
    accessed.add(id)
    assert.equal(j.panel,'terminal')
    assert.equal(j.target,id)
    assert.equal(j.prompt(),null)
    j.panel=null
  }
  to(1.75,6.1)
  to(2.6,5.47)
  to(4.70,5.63)
  to(4.65,7.5)
  use(j,'scan')
  assert.equal(j.panel,'scan')
  j.panel=null
  to(4.65,5.51)
  for(const s of seats.filter(s=>s.kind==='bench')){
    to(s.x,5.54)
    sit(s.id,null)
  }
  to(5.06,4.6)
  assert.equal(j.prompt(),null)
  to(5.13,2.98)
  to(6.05,.6)
  to(5.05,-2.58)
  to(5.25,-5.09)
  sit('SEAT-L','screen')
  to(4.4,-4.78)
  to(4.12,-6.91)
  to(5.9,-8)
  use(j,'screen')
  assert.equal(j.panel,'screen')
  j.controlScreen()
  to(8.97,-7.4)
  to(8.85,-4.48)
  to(7.68,-5.12)
  sit('SEAT-R','screen')
  // A seated save resumes at the unobstructed approach position.
  use(j,'seat','SEAT-R')
  checkpoint(j)
  assert.equal(j.seated,null)
  assert.equal(j.panel,null)
  assert.equal(j.prompt()?.target,'SEAT-R')
  to(5,-4.2)
  to(4.93,-2.8)
  to(4.32,-1.67)
  to(2.5,-1.58)
  to(2.4,-.08)
  to(1.36,.1)
  j.aim(Math.PI/2-j.yaw,0)
  move(j,30,{forward:1})
  assert.ok(j.pos.x>=plan.lab.well+radius-.01,'Passed through inner glass')
  use(j,'instrument')
  assert.equal(j.panel,'instrument')
  j.panel=null
  to(2.1,2.1)
  to(-2.2,2.4)
  to(-2.35,-1.63)
  to(-4.62,-1.63)
  // Follow the two sides separately. Adjacent stations face opposite directions.
  function insideRow(st:typeof stations[number]){
    to(-4.58,st.z)
    if(st.yaw>0){sit('STOOL-'+st.id,'terminal')}
    else {to(st.x+1.01,st.z);terminal(st.id);to(-4.58,st.z)}
  }
  for (const st of stations.filter(s=>s.z>0))insideRow(st)
  to(-4.58,7.97)
  to(-8.35,8.26)
  for (const s of seats.filter(s=>s.kind==='office').sort((a,b)=>b.z-a.z)) {
    to(-8.30,s.z)
    if(s.kind==='office'&&s.yaw>0){to(-7.57,s.z);terminal(s.id.slice(6));to(-8.30,s.z)}
    else sit(s.id,'terminal')
  }
  to(-8.24,-8.02)
  to(-4.2,-7.8)
  for (const st of stations.filter(s=>s.z<0).reverse())insideRow(st)
  to(-4.72,-5.27)
  to(-1.85,-5.28)
  to(-1.65,-7.3)
  to(-2.15,-8.45)
  checkpoint(j)
  to(-1.58,-5.42)
  to(1.65,-5.19)
  to(1.68,-8.16)
  checkpoint(j)
  to(1.71,-5.42)
  to(-4.52,-4.85)
  to(-4.27,4.16)
  to(-.1,8.7)
  assert.deepEqual(visited,new Set(['LAB','WELL','SCANNER','PROJECTOR','DESKS','PANTRY','WASHROOM']))
  for (const d of doors) if (d.auto) assert.ok(opened.has(d.id),d.id+' never opened')
  for (const item of [...stations,...seats]) assert.ok(accessed.has(item.id),item.id+' not used')
  ride(j)
  walk(j,0,23.2)
  assert.equal(j.area,'THRESHOLD')
})

test('empty dispatch and call from both ends, sealed gate pressure, obstruction recovery and entrance hold', t => {
  const j = visitor(t)
  enter(j)
  for (const dock of [0,1] as const) {
    const z = dock===0 ? outerDock : innerDock
    const s = dock===0 ? 1 : -1
    walk(j,0,z+s*.88)
    walk(j,1.42*s,z+s*1.05)
    use(j,'send')
    assert.equal(j.pod.riding,false)
    const at = j.pos.z
    move(j,255)
    checkpoint(j)
    move(j,375)
    assert.ok(Math.abs(j.pos.z-at)<.02,'Empty dispatch dragged caller')
    assert.equal(j.pod.dock,1-dock)
    walk(j,-.14*s,z+s*.40)
    j.aim(-j.yaw,0)
    move(j,35,{forward:s})
    assert.ok((j.pos.z-z)*s>=radius,'Entered vacuum without capsule')
    use(j,'call')
    assert.equal(j.pod.riding,false)
    move(j,625)
    assert.equal(j.pod.dock,dock)
    walk(j,0,z-s*(plan.pod.sealInset[dock]+.55))
    use(j,'ride')
    j.aim(-j.yaw,0)
    move(j,10,{forward:-s})
    assert.equal(j.pod.phase,'recovery')
    assert.equal(j.pod.z,berth[dock])
    checkpoint(j)
    move(j,95)
    assert.ok(j.pod.idle)
    assert.equal(j.pod.dock,dock)
    ride(j)
  }
  walk(j,0,24.86)
  j.aim(-j.yaw,0)
  move(j,60,{forward:-1})
  assert.ok(j.pos.z<plan.entry.door-radius)
  assert.equal(j.unlocked,false)
  use(j,'unlock')
  walk(j,.11,plan.entry.door+.02)
  move(j,420)
  assert.equal(j.open.get('DOOR-ENTRY'),1,'Door closed on an occupied sill')
  checkpoint(j)
  walk(j,-.05,plan.bunker.face+1)
  move(j,360)
  assert.equal(j.open.get('DOOR-ENTRY'),0)
  assert.equal(j.unlocked,false)
  assert.equal(j.rescues,0)
})

test('continuous turning and diagonal movement in transit, load in every phase, reset while moving', t => {
  const j = visitor(t)
  enter(j)
  walk(j,.17,berth[0])
  use(j,'ride')
  j.aim(-j.yaw,0)
  j.third=true
  const phases = new Set<string>()
  const contacts = new Set<string>()
  const stride = 4.05*dt
  for (let i=0;i<650&&!j.pod.idle;i++) {
    const phase = j.pod.phase
    if (!phases.has(phase)) {
      phases.add(phase)
      checkpoint(j)
      assert.equal(j.third,true)
    }
    const z=j.pod.z, x=j.pos.x, local=j.pos.z-z
    move(j,1,phase==='travelling'?{forward:1,right:1,turn:.75}:{})
    const offset=j.pos.z-j.pod.z
    if (phase!=='travelling') continue
    assert.equal(j.pod.aperture,0)
    assert.ok(Math.abs(j.pod.z-z)<.03)
    assert.ok(Math.hypot(j.pos.x-x,offset-local)<stride+.004,'Standing frame shifted')
    assert.ok(Math.abs(j.pos.x)<cabinHalf-radius)
    assert.ok(Math.abs(offset)<cabinHalf-radius)
    assert.ok(Math.abs(j.pos.y)<.025)
    if (Math.abs(j.pos.x)>1.36) contacts.add(j.pos.x>0?'right':'left')
    // Compare to the actual faces, since the raked and plumb ends have
    // different setbacks. Both penetration and lack of contact must fail.
    const seal=offset>0?0:1
    const limit=cabinHalf-plan.pod.sealInset[seal]-plan.pod.sealDepth/2-radius-inset
    assert.ok(Math.abs(offset)<limit+.005,'Entered a seal')
    if(Math.abs(offset)>limit-.009)contacts.add(offset>0?'rear':'front')
    if (i===309) checkpoint(j)
  }
  assert.deepEqual([...phases],['closing','sealed','travelling','arriving','opening'])
  assert.deepEqual(contacts,new Set(['right','left','front','rear']))
  assert.equal(j.pod.dock,1)
  assert.ok(j.pod.idle)
  assert.equal(j.rescues,0)
  walk(j,.01,berth[1])
  use(j,'ride')
  move(j,210)
  assert.equal(j.pod.phase,'travelling')
  j.reset()
  move(j,5)
  assert.equal(j.area,'GROVE')
  assert.equal(j.pod.z,berth[0])
  assert.equal(j.unlocked,false)
  assert.equal(j.prompt(),null)
})

test('corrupt checkpoint data cannot strand a visitor or leave transit stuck', t => {
  const j=visitor(t)
  const valid=roundTrip(j.save())
  const invalid: unknown[] = [
    {...valid,pod:{...valid.pod,phase:['travelling']}},
    {...valid,pod:{...valid.pod,phase:'recovery',riding:true,t:.4}},
    {...valid,pod:{...valid.pod,phase:'travelling',t:.1,riding:true}},
    {...valid,pod:{...valid.pod,t:-.01}},
    {...valid,pos:{x:0,y:0,z:0}},
    {...valid,pos:{x:0,y:0,z:plan.entry.door}},
    {...valid,pos:{x:0,y:0,z:berth[1]}},
    {...valid,pos:{x:0,y:0,z:startZ+21}},
    {...valid,pos:{x:0,y:20,z:startZ}},
    {...valid,pitch:9},
    {...valid,view:1},
    {...valid,version:0},
  ]
  for (const snap of invalid) {
    assert.equal(j.restore(snap as SavePoint),false,JSON.stringify(snap))
    assert.ok(j.pod.idle)
    assert.equal(j.pos.z,startZ)
    assert.equal(j.pod.dock,0)
    assert.equal(j.area,'GROVE')
  }
})

test('authored grove obstacles stop the body and camera, then permit the offset approach after reset', t => {
  const j=visitor(t)
  const grove=buildGrove({
    start:plan.path.spawn, halfWidth:plan.bunker.width/2, depth:plan.bunker.depth, low:true,
  })
  j.walker.trees(grove.obstacles)
  const origin=j.save()
  const legacy=(x:number,z:number)=>j.restore({...origin,version:1,pos:{x,y:0,z}})
  for(const offset of [-22,-16.5,0,9,13]){
    assert.ok(legacy(0,83.5+offset))
    assert.ok(Math.abs(j.pos.z-startZ-offset)<.00002)
    const checkpoint=j.save()
    assert.ok(j.restore(checkpoint))
    assert.deepEqual(j.save(),checkpoint)
  }
  assert.equal(legacy(0,98),false)
  j.reset()
  const trunk=grove.obstacles.find(a=>a.id==='GROVE/TRUNK/001')
  assert.ok(trunk)
  assert.equal(legacy(trunk.x,83.5+trunk.z-plan.path.spawn),false)
  j.reset()
  const yaw=Math.atan2(-trunk.x,plan.path.spawn-trunk.z)
  j.aim(yaw,0)
  move(j,74,{forward:1})
  const clearance=Math.hypot(j.pos.x-trunk.x,j.pos.z-plan.bunker.face-trunk.z)-trunk.r
  assert.ok(clearance>radius-.01 && clearance<radius+.05,'Unexpected trunk clearance '+clearance)
  const max=j.walker.cameraTravel(j.eye,{x:-Math.sin(yaw),y:0,z:-Math.cos(yaw)},2.5)
  assert.ok(max>=0 && max<.25,'Camera crossed the trunk')
  checkpoint(j)
  assert.equal(j.area,'GROVE')
  j.reset()
  enter(j)
})
