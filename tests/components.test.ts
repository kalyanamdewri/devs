import assert from 'node:assert/strict'
import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {Timeline,pendulum} from '../src/systems/timeline'
import {validateMedia} from '../src/systems/media'
import {options} from '../src/systems/storage'
import {sweepSeconds,sweepX,section,sampleRadius} from '../src/systems/sweep'
import {buildInstrument,instrumentSpec as spec} from '../src/world/instrument'
import {createVisitor} from '../src/player/visitor'
import {cameras,placeCamera} from '../src/visual/cameras'
import {disposeTree} from '../src/visual/kit'
import {blocks,doors,seats,stations} from '../src/world/layout'
import {plan,berth,innerDock,outerDock,cabinHalf} from '../src/world/plan'

test('both scripted projections seek by time, repeat and stop outside the theatre',()=>{
 const t=new Timeline()
 for(const reel of ['past','future'] as const){
  t.select(reel)
  if(reel==='future')assert.equal(t.resolution,.2,'reel changes keep the manual quality')
  t.automatic=true
  assert.equal(t.time,0)
  t.advance(2,false);assert.equal(t.time,0)
  t.advance(3.125,true);assert.equal(t.frame,75)
  t.playing=false;t.advance(8,true);assert.equal(t.time,3.125)
  const angles=pendulum(t.time,reel==='future')
  assert.equal(angles.filter(v=>Math.abs(v)>.001).length,reel==='past'?1:2)
  t.seek(19);assert.equal(t.time,16);assert.equal(t.resolution,1)
  t.seek(-12);assert.equal(t.time,0)
  t.seek(3.125);assert.deepEqual(pendulum(t.time,reel==='future'),angles)
  t.playing=true;t.advance(16,true);assert.equal(t.time,3.125)
  t.setClarity(.2);t.seek(Infinity);assert.equal(t.resolution,.2)
  assert.equal(t.frame,75)
 }
})
test('media size and MIME boundaries, preference validation',()=>{
 for(const type of ['video/mp4','video/webm','image/png','image/webp','image/jpeg']){
  const size=(type.startsWith('image/')?24:500)*1024**2
  validateMedia({size,type})
  for(const n of [0,size+1])assert.throws(()=>validateMedia({type,size:n}))
 }
 assert.throws(()=>validateMedia({type:'text/html',size:1}))
 assert.deepEqual(options(null),options({exposure:NaN,sound:'false',quality:'Ultra'}))
 assert.equal(options({sensitivity:333}).sensitivity,3.5)
 assert.equal(options({exposure:-4}).exposure,.44)
 assert.equal(options({},true).reduced,true)
})
test('an actual closed section of the calibration object at all 13 stops',()=>{
 let last=-Infinity
 for(let n=0;n<=180;n++){
  const x=sweepX(n*sweepSeconds/180)
  assert.ok(x>last);last=x
 }
 assert.deepEqual(section(sweepX(0)),[])
 assert.deepEqual(section(sweepX(sweepSeconds)),[])
 for(let n=-6;n<=6;n++){
  const x=n*.014,cuts=section(x)
  assert.ok(cuts.length>=6)
  const vertices=cuts.flat()
  for(const v of vertices){
   assert.ok(Math.abs(v.x-x)<1e-7)
   assert.ok(v.length()<=sampleRadius+.00001)
   assert.equal(vertices.filter(a=>a.distanceTo(v)<1e-7).length,2)
  }
 }
})
test('inventory and generated levels preserve the fabrication constraints',()=>{
 assert.equal(spec.height,4.5);assert.equal(spec.plateGauge,.015)
 assert.equal(spec.stations.length,11)
 assert.equal(spec.stations.reduce((n,s)=>n+s.inserts,0),40)
 assert.equal(spec.stations.reduce((n,s)=>n+s.connectors,0)+spec.racks*spec.rowsPerRack*spec.socketsPerRackRow,3000)
 assert.ok(spec.stations.every((a,i,rows)=>!i||a.y>rows[i-1].y))
 const lod=buildInstrument()
 try{
  assert.equal(lod.levels.length,3)
  let last=Infinity
  for(const [k,level] of lod.levels.entries()){
   let tris=0,count=0
   level.object.traverse(o=>{
    if(!(o instanceof T.Mesh))return
    if(o instanceof T.InstancedMesh&&o.name.endsWith('.TERMINALS'))count+=o.count
    const g=o.geometry
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    tris+=(g.index?.count??g.attributes.position.count)*(o instanceof T.InstancedMesh?o.count:1)/3
   })
   if(k===0)assert.equal(count,3000)
   assert.ok(tris>0&&tris<last)
   last=tris
  }
 }finally{disposeTree(lod)}
})
test('skinned visitor holds finite poses under a turn, reach and seated idle',()=>{
 const figure=createVisitor()
 try{
  const skinned:T.SkinnedMesh[]=[]
  figure.root.traverse(o=>{if(o instanceof T.SkinnedMesh)skinned.push(o)})
  assert.ok(skinned.length>0)
  const mesh=skinned[0]
  const joints=new Set(mesh.skeleton.bones.map(b=>b.name))
  assert.ok(joints.size>=20)
  for(const id of ['pelvis','spine','neck',...['l','r'].flatMap(s=>['knee','ankle','elbow','wrist'].map(k=>k+'.'+s))])
   assert.ok(joints.has('VISITOR.'+id),'Missing joint '+id)
  for(let i=0;i<80;i++){
   const seated=i>=64
   figure.pose({time:i/16,speed:seated?0:2.2,turn:Math.sin(i*.12),distance:i*.205,reach:i<=20?Math.sin(i*.05*Math.PI):0,seated})
   figure.root.updateMatrixWorld(true);mesh.skeleton.update()
   for(const foot of [figure.feet.left,figure.feet.right]){
    assert.ok(foot.toArray().every(Number.isFinite))
    assert.ok(foot.y>=0)
   }
   for(const w of [figure.feet.leftLoad,figure.feet.rightLoad])assert.ok(w>=0&&w<=1)
   assert.ok(mesh.skeleton.boneMatrices!.every(Number.isFinite))
   if(seated){
    const p=new T.Vector3()
    for(let k=0;k<mesh.geometry.getAttribute('position').count;k++){
     mesh.getVertexPosition(k,p)
     if(p.y>.69&&p.y<.79)assert.ok(-p.z<plan.lab.seatOffset-.49,'Hands intersect the near worktop edge')
     if(p.y>.55&&p.y<.70)assert.ok(-p.z<plan.lab.seatOffset+.18,'Knees overlap the crossbeam')
    }
   }
  }
 }finally{figure.dispose()}
})
test('evidence coverage, stable scene IDs and portal positions',()=>{
 const shots=JSON.parse(readFileSync('research/shots.json','utf8')) as {id:string;local?:string;counted:boolean}[]
 assert.ok(shots.filter(s=>s.counted).length>=30)
 assert.ok(cameras.length>=30)
 const limits=JSON.parse(readFileSync('research/view-limits.json','utf8'))
 const index=JSON.parse(readFileSync('public/ledger.json','utf8'))
 assert.deepEqual(index.limits,limits)
 assert.deepEqual(Object.keys(limits).sort(),cameras.map(c=>c.id).sort())
 for(const group of [cameras,shots,stations,seats,blocks,doors]){
  assert.equal(new Set(group.map(s=>s.id)).size,group.length)
 }
 const camera=new T.PerspectiveCamera()
 for(const c of cameras){
  assert.ok(limits[c.id]?.note?.length>25)
  assert.ok(c.refs.every(r=>index.records[r].creator&&Array.isArray(index.records[r].conflicts)))
  assert.ok(c.refs.every(r=>shots.some(s=>s.id===r))&&c.refs.some(r=>shots.some(s=>s.id===r&&s.local)))
  placeCamera(camera,c,c.aspect)
  assert.ok(camera.projectionMatrix.elements.every(Number.isFinite))
  const target=new T.Vector3(...c.at).project(camera)
  assert.ok(Math.hypot(target.x,target.y)<.0001)
 }
 assert.equal(berth[0]+cabinHalf,outerDock)
 assert.equal(berth[1]-cabinHalf,innerDock)
 assert.equal(plan.cube.third*3,plan.cube.radius*2)
})

