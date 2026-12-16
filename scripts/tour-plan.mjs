/** Position readout for the local film. No geometry or state from the
 * current play session. Keep the three scales explicit and north up. */
import assert from 'node:assert/strict'
import {read} from './asset-check.mjs'

export function locateWalk(film){
 const world=read('research/world.json')
 const {dimensions:d,anchors:{innerDock,outerDock,startZ},rooms}=world
 const {bunker,entry,pod,cube,chamber,path}=d
 const origin=Math.round(1000*film.leadInSeconds)
 const end=Math.round(film.marks.at(-1).at*1000)-origin
 const titles=Object.fromEntries(rooms.map(r=>[r.id,r.title]))
 const route=film.route.map(([ms,...p])=>[ms-origin,...p])
 assert.deepEqual(film.routeKeys,['recorder time ms','visitor X m','visitor Z m','live car Z m','projected car Z m or null','room'])
 assert.ok(route.length>600&&route[0][0]<=0&&route.at(-1)[0]>=end,'Route must span the movie')
 const a=innerDock+pod.side/2,b=outerDock-pod.side/2
 let prior,peak=0
 const byCar=new Set()
 for(const p of route){
  const [t,x,z,car,replay,zone]=p
  assert.ok([t,x,z,car].every(Number.isFinite)&&titles[zone]&&Math.abs(x)<cube.radius&&z>-cube.radius&&z<startZ+.1)
  if(prior){
   assert.ok(t>prior[0])
   peak=Math.max(peak,t-prior[0])
  }
  assert.ok(car>=a-.002&&car<=b+.002)
  if(replay!==null){
   assert.ok(replay>=a-.002&&replay<=b+.002&&zone==='PROJECTOR'&&Math.abs(car-a)<.002)
   byCar.add(replay)
  }
  prior=p
 }
 assert.ok(peak<490&&byCar.size>15,'Trace is too sparse')
 // Verify four known stops independently against the seated positions.
 for(const name of ['At the touchpad','Past','Fictional alternative','Replaying this ride']){
  const m=film.marks.find(v=>v.name===name)
  const seat=world.seats.find(v=>v.id===m.seat)
  const p=route.find(([ms])=>ms>=Math.round(m.at*1000)-origin+500)
  assert.ok(seat&&Math.hypot(p[1]-seat.x,p[2]-seat.z)<.16,'Position of '+name)
 }
 const solids=world.solids.filter(v=>/^(DESK-|SOFA-|BENCH-|STANDS-|SCANNER|WELL|BASIN|SERVING|SCREEN|FOYER-FLOOR|PORTICO-FLOOR)/.test(v.id))
 return {route,titles,outerDock,innerDock,startZ,face:bunker.face,width:bunker.width,tunnel:entry.door,
  hall:chamber.radius,lab:cube.radius,car:pod.side,aperture:pod.aperture,posts:path.posts.XZ,trail:path.width,
  furniture:solids.map(({id,x,z,w,d})=>[id,x,z,w,d]),
  lines:world.partitions.map(({axis,x,z,length,kind})=>[x,z,axis==='x'?length:0,axis==='x'?0:length,kind]),
  doors:world.doors.map(({axis,x,z,width})=>[x,z,axis==='x'?width:0,axis==='x'?0:width])}
}
