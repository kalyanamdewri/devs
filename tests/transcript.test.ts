import {test} from 'node:test'
import {Raycaster,Vector3,InstancedMesh} from 'three'
import {buildChamber,buildCube} from '../src/world/chamber'
import {ChamberMaterials} from '../src/visual/materials'
import {disposeTree} from '../src/visual/kit'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {initRapier,dt} from '../src/player/physics'
import {Journey,type SavePoint} from '../src/systems/journey'
import {berth,cabinHalf,innerDock,outerDock,plan,fullShell} from '../src/world/plan'
import {Timeline,horizonAt} from '../src/systems/timeline'
import {Services,flushTime} from '../src/systems/services'
import {keys,read,write} from '../src/systems/storage'
import {cameras} from '../src/visual/cameras'
import {trace} from '../src/systems/experiment'
import {pathToFileURL} from 'node:url'

await initRapier()
const close=(a:number,b:number,tol=1e-6)=>assert.ok(Math.abs(a-b)<tol,`${a} vs ${b}`)
test('reading covers every numbered line, keeps private notes off the camera ledger and assigns no fake video frames',async()=>{
 const {reading,verifyReading}=await import(pathToFileURL(process.cwd()+'/scripts/reading.mjs').href)
 const audit=verifyReading()
 assert.deepEqual(audit,{episodes:8,lines:4713,windows:68,cues:80,included:43,fileVerified:false})
 const clone=structuredClone(reading)
 clone.episodes[3].windows[0].lines[1]++
 assert.throws(()=>verifyReading(clone))
 assert.throws(()=>verifyReading(reading,Buffer.alloc(9)))
 const records=JSON.parse(readFileSync('research/shots.json','utf8'))
 const ledger=JSON.parse(readFileSync('public/ledger.json','utf8'))
 for(const c of reading.cues){
  const rec=records.find((r:{id:string})=>r.id===c.id)
  assert.equal(Boolean(ledger.records[c.id]),c.includeInApp,c.id)
  if(!c.includeInApp){assert.ok(!rec);continue}
  assert.equal(rec.sourceId,'SUB')
  assert.equal(rec.timecode,null);assert.equal(rec.local,null)
  assert.equal(rec.rights,'reference-only');assert.equal(rec.counted,false)
  assert.match(rec.observation,/^E[1-8] · L\d+/)
  assert.equal(c.spoiler,false)
 }
 const accessible=new Set(cameras.flatMap(c=>c.refs))
 for(const c of reading.cues.filter((c:{includeInApp:boolean})=>c.includeInApp))assert.ok(accessible.has(c.id),c.id+' needs an inspector view')
 for(const c of cameras){
  assert.notEqual(ledger.records[c.refs[0]].source,'SUB')
  for(const r of c.refs)assert.ok(ledger.records[r],c.id+' '+r)
 }
})
test('nominal shielding and visual shell remain independent, two docking allowances and a whole moving car fit',()=>{
 const {shielding:s,chamber:h,cube:q,pod,entry}=plan
 close(s.vacuum,8*.9144);close(s.concrete,13*.9144)
 close(h.tile*16,h.radius*2)
 close(outerDock-innerDock,h.radius-q.radius-.24)
 close(berth[0]-berth[1],outerDock-innerDock-pod.side)
 assert.ok(fullShell*2>plan.bunker.width&&fullShell+h.centreY>plan.bunker.ridge)
 assert.ok(berth[0]-berth[1]>3)
 assert.ok(h.tile>entry.width/2&&h.centreY+h.tile>entry.height)
})
test('a physical section hits both caps at the stated separation and all sixteen runs have nine independent lamps',t=>{
 const m=new ChamberMaterials()
 const chamber=buildChamber(m).root,cube=buildCube(m).root
 t.after(()=>{disposeTree(chamber);disposeTree(cube)})
 for(const node of [chamber,cube])node.updateMatrixWorld()
 const hit=(direction:number,expected:string)=>{
  const ray=new Raycaster(new Vector3(0,-10,0),new Vector3(0,direction,0))
  const h=ray.intersectObjects([chamber,cube],true)[0]
  assert.ok(h&&h.instanceId!==undefined)
  assert.equal(h.object.userData.ids[h.instanceId],expected)
  return h.point.y
 }
 const top=hit(1,'NODE--100-cap'),bottom=hit(-1,'FIELD-0-0-CAP')
 close(top,-8.633,2e-6)
 close(bottom,-15.9482,2e-6)
 close(top-bottom,8*.9144,2e-6)
 const bands=new Map<string,number[]>()
 cube.traverse(o=>{
  if(o instanceof InstancedMesh)for(const id of o.userData.ids){
   const match=/^F([0-3])\/T(\d+)\.(\d+)\/lamp$/.exec(id)
   if(!match)continue
   const [,f,i,j]=match.map(Number)
   const key=[f,Math.sign(i-13),j].join('.')
   if(!bands.has(key))bands.set(key,[])
   bands.get(key)!.push(Math.abs(i-13))
   assert.equal(Math.abs(j-13),4)
  }
 })
 assert.equal(bands.size,16)
 for(const run of bands.values())assert.deepEqual(run.sort((a,b)=>a-b),[5,6,7,8,9,10,11,12,13])
})
test('v1 restores both directions at every transit phase with local position preserved and no slip',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 const original=[16.4512,12.0738]
 for(const from of [0,1] as const)for(const [phase,time] of [
  ['docked/open',0],['closing',.42],['sealed',.13],['travelling',1.43],
  ['travelling',4.23],['arriving',.39],['opening',.21],['recovery',.4]
 ] as const){
  const riding=phase!=='docked/open'&&phase!=='recovery'
  const pod={from,phase,t:time,riding}
  const x=time/6.2
  const p=phase==='arriving'||phase==='opening'?1:phase==='travelling'?x*x*(3-2*x):0
  const z=original[from]*(1-p)+original[1-from]*p
  const save:SavePoint={...j.save(),version:1,pod,pos:{x:.411,y:0,z:z-.214}}
  const backup=structuredClone(save)
  assert.ok(j.restore(save),phase+' from '+from)
  assert.deepEqual(save,backup)
  close(j.pos.z-j.pod.z,-.214,.00005)
  const restored=j.save()
  assert.equal(restored.version,2);assert.ok(j.restore(restored))
  for(let i=0;i<680&&!j.pod.idle;i++)j.step()
  assert.ok(j.pod.idle);close(j.pos.z-j.pod.z,-.214,.002)
  assert.equal(j.rescues,0)
 }
 for(const z of [18.28,18.54,19.35,22.8,25.31,27.33]){
  const old={...j.save(),version:1 as const,pos:{x:0,y:0,z},pod:{from:0 as const,phase:'docked/open' as const,t:0,riding:false}}
  assert.ok(j.restore(old),'threshold '+z)
  if(z<=19.35)close(j.pos.z-outerDock,z-18.28,.0001)
  if(z>plan.entry.door)close(j.pos.z,z,.0001)
 }
 const bad={...j.save(),version:1 as const,pos:{x:cabinHalf+1,y:0,z:14}}
 assert.equal(j.restore(bad),false)
})
test('six-to-eight station refit preserves legitimate saves on both sides of the glass and along the desk banks',t=>{
 const j=new Journey()
 t.after(()=>j.dispose())
 const base={...j.save(),version:1 as const,yaw:.42,pitch:-.11,view:true}
 const attempt=(x:number,z:number,version:1|2=1)=>j.restore({...base,version,pos:{x,z,y:0}})
 for(const [x,z] of [[-3.48,1.58],[-3.24,1.62],[-6.7,1.98],[-6.7,-1.96],[-7.68,3.84],[-5.7,2.42],[-7.63,-5.16]]){
  assert.equal(attempt(x,z,2),false,'only old saves can move '+[x,z])
  assert.ok(attempt(x,z),'unrecoverable '+[x,z])
  const restored=j.save()
  assert.ok(j.walker.safe(j.pos)&&Math.hypot(x-j.pos.x,z-j.pos.z)<.76)
  assert.equal(j.pos.x<-plan.lab.cell,x<-plan.lab.cell)
  assert.ok(j.third);close(j.yaw,base.yaw);close(j.pitch,base.pitch)
  assert.ok(j.restore(restored));assert.deepEqual(j.save(),restored)
  for(let i=0;i<12;i++)j.step()
  close(j.pos.x,restored.pos.x,.002);close(j.pos.z,restored.pos.z,.002)
 }
 for(const [x,z] of [[-6.51,3.12],[-6.52,-4.74],[-3.37,1.02],[-3.47,.21],[-7.02,-6.4],[-3.38,3.12]]){
  assert.equal(attempt(x,z),false,'old invalid position '+[x,z])
 }
 for(const [x,z] of [[-4.4,1.63],[-3.9,-1.64],[-6.4,1.14],[-8.35,-6.35]]){
  assert.ok(attempt(x,z))
  close(j.pos.x,x);close(j.pos.z,z)
 }
})
test('v1 browser slots remain byte-identical when a migrated checkpoint is stored',()=>{
 const previous=Object.getOwnPropertyDescriptor(globalThis,'localStorage')
 const map=new Map<string,string>()
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{
  getItem:(key:string)=>map.get(key)??null,
  setItem:(key:string,v:string)=>map.set(key,v)
 }})
 const j=new Journey()
 try{
  for(const slot of ['manual','save'] as const){
   const old=keys[slot].replace(/:2$/,':1')
   const before=JSON.stringify({...j.save(),version:1,pos:{x:0,y:0,z:83.5}})
   map.set(old,before)
   assert.equal((read(slot) as SavePoint).version,1)
   assert.ok(j.restore(read(slot) as SavePoint));assert.ok(write(slot,j.save()))
   assert.equal((read(slot) as SavePoint).version,2)
   assert.equal(map.get(old),before)
  }
 }finally{
  j.dispose()
  if(previous)Object.defineProperty(globalThis,'localStorage',previous)
  else Reflect.deleteProperty(globalThis,'localStorage')
 }
})
test('sound restoration keeps a picture bit-for-bit fixed, far lookback degrades faster and full loss follows source time',()=>{
 const t=new Timeline()
 t.select('past');t.seek(2.58);t.playing=false;t.setSignal('early')
 const levels=[0,.25,.5,.75,1].map(v=>{t.setLookback(v);return t.resolution})
 for(let i=2;i<5;i++)assert.ok(levels[i-1]-levels[i]>levels[i-2]-levels[i-1])
 const fixed=[t.time,t.sampleFrame,t.resolution]
 t.setSignal('sound');t.advance(4,true)
 assert.deepEqual([t.time,t.sampleFrame,t.resolution],fixed)
 t.setSignal('resolved');assert.equal(t.resolution,1)
 t.setView('fixed');assert.equal(t.time,fixed[0])
 t.setOffset(1);assert.equal(t.sampleFrame,fixed[1]+24)
 t.seek(15.91);assert.equal(t.sampleTime,16);assert.equal(t.staticLoss,false)
 t.select('future');assert.equal(t.offset,0)
 t.seek(horizonAt-1);assert.equal(t.staticLoss,false);t.setOffset(1)
 assert.equal(t.staticLoss,true)
 t.seek(0);assert.equal(t.staticLoss,false);t.seek(horizonAt)
 t.setClarity(1);assert.equal(t.staticLoss,true)
 t.setHorizon(false);assert.equal(t.staticLoss,false)
 t.setHorizon(true);assert.equal(t.staticLoss,true)
 t.select('local',77)
 t.setOffset(1);t.seek(24);t.setView('high');t.setSignal('early')
 assert.equal(t.sampleTime,24);assert.equal(t.view,'track');assert.equal(t.staticLoss,false)
 assert.equal(t.signal,'manual')
 t.select('crossing',10.1);t.setOffset(1);t.seek(9.8)
 assert.equal(t.sampleTime,10.1)
})
test('blank is independent of a paused picture, static and source changes',()=>{
 const t=new Timeline()
 t.select('future')
 t.setSignal('sound');t.seek(11.5);t.setOffset(1);t.setView('fixed')
 const sample=t.sampleFrame
 assert.ok(t.playing&&t.staticLoss)
 t.setBlank(true);t.advance(3,true)
 assert.ok(!t.playing&&t.blanked&&t.staticLoss);assert.equal(t.sampleFrame,sample)
 t.setBlank(false)
 assert.ok(!t.playing&&!t.blanked);assert.equal(t.sampleFrame,sample)
 assert.equal(t.view,'fixed');assert.equal(t.signal,'sound')
 t.setBlank(true)
 for(const source of ['past','crossing','local','future'] as const){
  t.select(source);t.advance(.2,true)
  assert.equal(t.time,0);assert.ok(!t.playing&&t.blanked)
 }
 t.playing=true;t.advance(.1,true)
 assert.ok(!t.blanked&&t.playing)
 close(t.time,.1)
})
test('the shared trace returns the desk value exactly, including held sample offsets',()=>{
 for(let k=0;k<3200;k+=17)for(let slot=1;slot<=8;slot++)for(let line=0;line<3;line++){
  const t=k*.125+slot+line*2.3,i=55
  assert.equal(trace(i,t),Math.cos(.57*i-t*.73)*Math.sin(.12*i+.63*t)*Math.exp(-.00053*(i-60)**2))
 }
})
test('the side fixture and basin are independently usable and a second flush is gated by the refill time',()=>{
 const s=new Services()
 assert.equal(s.depression,0)
 s.tap()
 assert.ok(s.flush());assert.equal(s.flush(),false)
 s.step(.10,s.flushPoint)
 assert.ok(s.depression>.006&&s.water)
 s.step(flushTime,s.flushPoint);assert.equal(s.depression,0);assert.ok(s.flush())
 assert.equal(s.flushes,2);s.reset();assert.equal(s.flushes,0);assert.equal(s.flushing,false)
 const j=new Journey()
 try{
  j.walker.place({x:-1.61,y:0,z:-8.25});j.step()
  assert.equal(j.prompt()?.kind,'tap')
  j.aim(-Math.PI*.5,0);assert.equal(j.prompt()?.kind,'flush')
  j.interact();j.interact()
  assert.equal(j.services.flushes,1);assert.equal(j.prompt()?.kind,'notice')
  for(let i=0;i<flushTime/dt+1;i++)j.step()
  assert.equal(j.prompt()?.kind,'flush')
 }finally{j.dispose()}
})
