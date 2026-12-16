/** Sightlines across the pasture in GR02H. Run with node --import tsx.
 * Pure geometry. Photometric comparisons are a separate browser test. */
import * as T from 'three'
import {writeFileSync} from 'node:fs'
import {cameras} from '../src/visual/cameras.ts'
import {plan} from '../src/world/plan.ts'
import {buildGrove} from '../src/world/grove.ts'
import {disposeTree} from '../src/visual/kit.ts'
import {landscapeOccluders,shaftCoverage} from './grove-audit.mjs'

const shot=cameras.find(s=>s.id==='meadow')
const camera=new T.PerspectiveCamera(shot.fov,shot.aspect,.03,370)
camera.position.set(...shot.pos)
camera.lookAt(...shot.at)
camera.updateMatrixWorld()
// Record grass at the left, below the front and behind the clear edge on the right.
// Two windows of dense forest at right and at the upper left check over-clearing.
const fields={
 west:[546,888,888,1117],
 leftFoot:[87,1023,504,1223],
 near:[685,1122,1296,1233],
 shade:[1380,910,1594,1055],
 eastTrees:[1901,795,2179,1130],
 westTrees:[4,282,104,549],
}
const ray=new T.Raycaster(),targets=[],volume=new T.Box3()
volume.expandByPoint(camera.position)
for(const [key,[x,y,r,b]] of Object.entries(fields)){
 for(let i=0;i<21;i++)for(let j=0;j<13;j++){
  const u=x+(r-x)*(i+.5)/21,v=y+(b-y)*(j+.5)/13
  ray.setFromCamera({x:u/1250-1,y:1-v/625},camera)
  const target=ray.ray.at(-camera.position.y/ray.ray.direction.y,new T.Vector3())
  volume.expandByPoint(target)
  targets.push({key,target})
 }
}
function measure(start){
 const site=buildGrove({start,halfWidth:plan.bunker.width*.5,depth:plan.bunker.depth})
 try{
  const {root}=site
  root.position.z=plan.bunker.face
  root.updateMatrixWorld(true)
  const {blockers,opaque}=landscapeOccluders(root,volume)
  const clear=Object.fromEntries(Object.keys(fields).map(k=>[k,0]))
  const hits={}
  for(const {key,target} of targets){
   ray.ray.direction.subVectors(target,camera.position).normalize()
   ray.far=camera.position.distanceTo(target)
   const hit=blockers.find(({bounds,mesh})=>ray.ray.intersectsSphere(bounds)&&
      ray.intersectObject(mesh,false).some(opaque))
   if(!hit)clear[key]++
   else if(process.env.INSPECT){
    const pos=new T.Vector3().setFromMatrixPosition(hit.mesh.matrixWorld)
    const k=[key,hit.mesh.name,Math.round(pos.x),Math.round(pos.z-plan.bunker.face)].join(' ')
    hits[k]=(hits[k]||0)+1
   }
  }
  if(process.env.INSPECT)for(const k of ['west','leftFoot','near','shade']){
   console.log(Object.entries(hits).filter(([name])=>name.startsWith(k)).sort((a,b)=>b[1]-a[1]).slice(0,6))
  }
  const shafts=shaftCoverage(root)
  return {start,clear,meadow:shafts.meadow.clear,bunker:shafts.bunker.clear}
 }finally{
  site.dispose()
  disposeTree(site.root)
 }
}
const variants=process.env.INSPECT?[Number(process.env.INSPECT)]:[...new Set([54,62,66,70,74,78,plan.path.spawn])].sort((a,b)=>a-b)
const rows=[]
for(const start of variants){
 const result=measure(start)
 rows.push(result)
 console.log(JSON.stringify(result))
}
const report={camera:shot.id,size:[2500,1250],fields,samplesPerBox:273,samplesOnPosts:2835,selected:plan.path.spawn,rows}
if(!process.env.INSPECT&&process.argv.includes('--save'))writeFileSync('research/clearing-fit.json',JSON.stringify(report,null,2)+'\n')
