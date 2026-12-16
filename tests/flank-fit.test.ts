import {test} from 'node:test'
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildBunker} from '../src/world/exterior'
import {buildGrove} from '../src/world/grove'
import {plan} from '../src/world/plan'
import {cameras,placeCamera} from '../src/visual/cameras'
import {disposeTree} from '../src/visual/kit'

const p=plan.bunker
const rear=p.face-p.depth, toe=rear-p.taper
const bottom=(p.depth+p.taper)*p.grade
const slope=(p.taper-p.crown)/(p.ridge-bottom)
const cos=1/Math.hypot(1,slope)
const onFace=(y:number)=>rear-p.crown-(p.ridge-y)*slope
const bunker=()=>buildBunker({
 concrete:new T.MeshStandardMaterial(),concreteMap:new T.DataTexture(),micro:new T.DataTexture(),
 low:new T.MeshBasicMaterial(),amber:new T.MeshBasicMaterial(),black:new T.MeshStandardMaterial()
})
function parts(root:T.Group){
 const placed=new Map<string,T.Box3>()
 root.updateMatrixWorld(true)
 root.traverse(o=>{
  if(!(o instanceof T.InstancedMesh))return
  const g=o.geometry
  g.computeBoundingBox()
  for(let i=0;i<o.count;i++){
   const name:string=o.userData.ids[i],mat=new T.Matrix4()
   o.getMatrixAt(i,mat)
   assert.ok(!placed.has(name))
   placed.set(name,g.boundingBox!.clone().applyMatrix4(mat.premultiply(o.matrixWorld)))
  }
 })
 return placed
}

test('the end fins surround five smaller fins, followed by six upright canopy blades',t=>{
 const building=bunker()
 t.after(()=>disposeTree(building))
 const placed=parts(building)
 for(const side of ['E','W']){
  const row=[...placed.entries()].filter(([id])=>id.startsWith('RIB-'+side)).sort()
  const blades=[...placed.entries()].filter(([id])=>id.startsWith('FORE-FIN-'+side)&&!id.endsWith('-SEAM')).sort()
  assert.equal(row.length,7)
  assert.equal(blades.length,6)
  let last=rear
  for(const [i,[,bounds]] of row.entries()){
   assert.ok(Math.abs(bounds.max.y-p.finHeight)<.02)
   assert.equal(bounds.max.x-bounds.min.x>3,i===0||i===6)
   assert.ok(bounds.min.z>last)
   last=bounds.max.z
  }
  assert.ok(last<rear+p.roofLength)
  for(const [,bounds] of blades){
   assert.ok(bounds.min.z>rear+p.roofLength&&bounds.max.z<=p.face+.001)
  }
 }
 // The foremost stepped portion remains clear of the chamber roof.
 assert.ok(placed.get('FLUTES-SUPPORT')!.min.y>plan.chamber.radius+plan.chamber.centreY)
 assert.ok(placed.get('FORE-WALL-E')!.min.x>plan.chamber.radius)
 assert.ok(placed.get('FORE-WALL-W')!.max.x< -plan.chamber.radius)
 const roof=placed.get('ROOF-SKIN')!
 assert.ok(Math.abs(roof.max.z-roof.min.z-p.roofLength+.49)<.001)
 assert.ok(Math.abs(roof.max.x+roof.min.x)<.001)
})

test('both round cuts are open through the sloped face and terminate in the dark return',t=>{
 const building=bunker()
 t.after(()=>disposeTree(building))
 building.updateMatrixWorld()
 const ray=new T.Raycaster()
 function first(x:number,y:number){
  ray.set(new T.Vector3(x,y,toe-3),new T.Vector3(0,0,1))
  const hit=ray.intersectObject(building,true)[0]
  assert.ok(hit&&hit.object instanceof T.InstancedMesh)
  return {name:hit.object.userData.ids[hit.instanceId!],z:hit.point.z}
 }
 const cuts=[
  [p.ventY,p.ventY,p.ventRadius],
  [p.slotBottom,p.slotTop,p.slotRadius]
 ]
 for(const [low,high,r] of cuts){
  for(let i=0;i<36;i++){
   const a=i*Math.PI/18,y0=Math.sin(a)>0?high:low
   const inside=first((r-.16)*Math.cos(a),y0+(r-.16)*Math.sin(a)*cos)
   assert.equal(inside.name,'BACK-OCCLUSION')
   const y=y0+(r+.16)*Math.sin(a)*cos
   const outside=first((r+.16)*Math.cos(a),y)
   assert.equal(outside.name,'REAR-RETURN')
   assert.ok(Math.abs(outside.z-onFace(y))<.06)
   assert.ok(inside.z-outside.z>p.crown-p.reveal-.2)
  }
 }
})

test('the side fins and both corners of the sloped return meet the actual meadow mesh',t=>{
 const building=bunker(),site=buildGrove({start:plan.path.spawn,halfWidth:p.width/2,depth:p.depth})
 t.after(()=>{disposeTree(building);site.dispose();disposeTree(site.root)})
 const terrain=site.root.getObjectByName('GROVE/FLOOR')!
 site.root.position.z=p.face
 site.root.updateMatrixWorld()
 const ray=new T.Raycaster()
 const height=(x:number,z:number)=>{
  ray.set(new T.Vector3(x,40,z),new T.Vector3(0,-1,0))
  const hits=ray.intersectObject(terrain)
  assert.ok(hits.length>0)
  return hits[0].point.y
 }
 for(const [name,b] of parts(building)){
  if(!/^RIB-[WE]\d$/.test(name))continue
  const z=(b.min.z+b.max.z)*.5
  const h=height(b.getCenter(new T.Vector3()).x,z)
  assert.ok(h>b.min.y&&h<b.min.y+.5)
 }
 for(const side of [-1,1]){
  const h=height(side*p.footHalf,toe)
  assert.ok(Math.abs(h-bottom)<.14)
  assert.ok(h<p.ventY-p.ventRadius*cos)
 }
 assert.ok(Math.abs(height(0,p.face+.3))<.012)
})

test('the seven GR10 fin heads project in order under a single pinhole camera',()=>{
 const shot=cameras.find(c=>c.id==='flank')!
 const camera=new T.PerspectiveCamera()
 placeCamera(camera,shot,shot.aspect)
 // GR10 is 2554 × 1246. A centred crop to 2:1 keeps image height and
 // removes 31 px on each side. Report full-frame source coordinates.
 const heads=[[1259,705],[1359,689],[1451,673],[1534,659],[1610,646],[1681,634],[1746,622]]
 const err=heads.map(([x,y],i)=>{
  const z=rear+p.finInset+i*(p.roofLength-2*p.finInset)/(p.finCount-1)
  const q=new T.Vector3(-p.shell-.15,p.finHeight,z).project(camera)
  return Math.hypot(1277+q.x*1246-x,623-q.y*623-y)
 })
 assert.ok(Math.max(...err)<20,JSON.stringify(err))
})

test('both landmark overlays project the same cap corners and use the actual inspector lenses',()=>{
 const report=JSON.parse(readFileSync('research/flank-fit.json','utf8'))
 for(const id of ['rear','flank']){
  const entry=report[id],shot=cameras.find(c=>c.id===id)!
  assert.deepEqual(shot.pos,entry.pos)
  assert.deepEqual(shot.at,entry.at)
  assert.equal(shot.fov,entry.fov)
  const [w,h]=entry.frame
  assert.equal(w/h,shot.aspect)
  assert.equal(entry.points.length-entry.checkCount,12)
  const camera=new T.PerspectiveCamera()
  placeCamera(camera,shot,shot.aspect)
  for(let i=0;i<4;i++){
   const x=i%2?-p.shell:p.shell, z=i<2?rear:rear+p.roofLength
   const projected=new T.Vector3(x,p.height+.135,z).project(camera)
   const [,,u,v]=entry.points[i]
   assert.ok(Math.abs((1+projected.x)*w/2-u)<.002)
   assert.ok(Math.abs((1-projected.y)*h/2-v)<.002)
  }
  const rms=(points:number[][])=>Math.sqrt(points.reduce((sum,[a,b,c,d])=>sum+(a-c)**2+(b-d)**2,0)/points.length)
  assert.ok(Math.abs(rms(entry.points.slice(0,12))-entry.fitRms)<.01)
  assert.ok(Math.abs(rms(entry.points.slice(12))-entry.checkRms)<.01)
 }
})
test('the shorter front lens lies within the foreground grove and retains its measured framing',()=>{
 const row=JSON.parse(readFileSync('research/flank-fit.json','utf8')).meadow
 const shot=cameras.find(c=>c.id==='meadow')!
 assert.ok(row.candidates.length>=8)
 const v=row.selected
 assert.deepEqual(v.position,shot.pos)
 assert.ok(v.lookAt.every((n:number,i:number)=>Math.abs(shot.at[i]-n)<.001))
 assert.ok(shot.pos[2]>=110&&shot.pos[2]<=128)
 assert.equal(v.verticalFov,shot.fov)
 assert.equal(row.selected.points,16)
 assert.ok(row.selected.rmsPx<10&&row.selected.maximumPx<26)
})
