import {matchesLayout} from './text-alignment.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {reading,verifyReading,context} from './reading.mjs'
import {buildId} from './build-id.mjs'

import {portalStudy} from './portal-depth.mjs'

const read=p=>JSON.parse(readFileSync(p))
const sha=data=>createHash('sha256').update(data).digest('hex')
const out='output/playwright/views/'
/** Source photographs stay outside both versions of the report.
 * Each pair consists of a hand pick on the reference and a projection
 * of the corresponding model feature on that same pixel canvas. */
function comparisons(areas,manifest,fit){
 const lens=read('research/lens-fits.json')
 const bench=read('research/bench-alternatives.json').guide
 const through=read('research/through-window.json')
 const views={}
 function pack(view,ref,[w,h],position,aim,fov,points,checkCount,text,spans=[],labels=[]){
  const current=manifest.views[view]
  assert.ok(areas.some(a=>a.view===view&&a.refs.includes(ref)),view+' source')
  assert.equal(current.fov,fov)
  assert.ok(Math.abs(current.aspect-w/h)<.004)
  const near=(a,b)=>assert.ok(a.every((v,i)=>Math.abs(v-b[i])<.005),view+' refit')
  near(position,current.pos);near(aim,current.at)
  for(const pair of points)assert.ok(pair.length===4&&pair.every(Number.isFinite))
  if(labels.length)assert.equal(labels.length,points.length,view+' labels')
  views[view]={ref,w,h,points,checkCount,text,spans,labels}
 }
 for(const view of ['bunker','registration','corner','workstations']){
  const row=lens[view],checks=row.heldOut
  const pts=a=>a.picks.map((p,i)=>[...p.slice(3,5),...a.projection[i]])
  const text=`${row.picks.length} fitted points have a median difference of ${row.medianResidualPx} px.`+
   (checks?` Another ${checks.picks.length} points left out of the fit give ${checks.medianResidualPx} px.`:' All points helped set the camera.')+
   (view==='registration'?' The two horizontal bars compare the light visible through the next window.':'')
  const bars=[]
  if(view==='registration')for(const [i,[a,b]] of through.measuredPx.entries()){
   const [x,y]=through.active.intervalsPx[i],h=through.lineY
   bars.push([[a,h,b,h],[x,h,y,h]])
  }
  pack(view,row.shot,row.referenceSize,row.position,row.lookAt,row.verticalFOV,
   [...pts(row),...(checks?pts(checks):[])],checks?.picks.length??0,text,bars,
   [...row.picks,...(checks?.picks??[])].map(p=>'XYZ '+p.slice(0,3).map(x=>Number(x.toFixed(3))).join(', ')+' m'))
 }
 // The high-resolution DESK22 crop distinguishes the six cases.
 // Keep the original camera residuals at their original 775 px scale.
 const cases=read('research/case-fit.json'),workspace=views.workstations
 const {size,top,edges:caseEdges}=cases.DESK22
 const index=workspace.points.length-workspace.checkCount
 const labels=caseEdges.map((_,i)=>'Case '+(i+1)+' · top centre of bounding box')
 const extra=caseEdges.map(([a,b],i)=>{
  const [[x,y],[u]]=cases.active.deskEdges[i]
  return [(a+b)/2*workspace.w/size[0],top[i]*workspace.h/size[1],
    (x+u)/2*workspace.w/size[0],y*workspace.h/size[1]]
 })
 workspace.points.splice(index,0,...extra)
 workspace.labels.splice(index,0,...labels)
 workspace.groups=[['Camera fit',0,index],['Six case tops',index,index+extra.length]]
 workspace.text+=' The six additional case tops use the same crop. Their horizontal centres differ by '+cases.active.centerRMS.toFixed(2)+' px RMS at the original width of 2,500 px.'
 const span=read('research/span-fit.json').guide
 assert.equal(manifest.views.span.spanStudy,true)
 assert.deepEqual(manifest.views.diagonal.pos,span.pos)
 pack('span',span.ref,span.frame,span.pos,span.at,span.fov,span.points,0,
  'The six pin centres fit within '+span.fitRms.toFixed(2)+' px RMS. The two central joints differ by '+span.checkRms.toFixed(2)+
  ' px RMS. The joints informed the first trial, so they are an additional check within this image.',[],span.labels)
 views.span.groups=[['End and centre pins',0,6],['Two joints',6,8]]
 const car=fit.cases[5]
 assert.equal(car.cabinZ,manifest.views.passenger.pod)
 pack('passenger',fit.reference,[fit.width,fit.height],car.eye,car.aim,car.fovY,
  fit.landmarks.map((p,i)=>[...p.imageXY,...car.projected[i]]),fit.checkCount,
  `The ${fit.fitCount} fitted points give a median difference of ${car.fit.medianPx} px. The ${fit.checkCount} reserved points give ${car.checks.medianPx} px. The car position was fitted too.`,[],fit.landmarks.map(p=>p.name))
 const outer=read('research/flank-fit.json'),room=read('research/theatre-fit.json')
 const tunnel=read('research/tunnel-fit.json').guide
 const carDetails=read('research/threshold-check.json')
 const low=carDetails.lowDock,lamps=carDetails.hoodLamps,edges=low.comparison.outerMovingLeaves.narrowerLine
 const marks=(source,projected)=>source.map((p,i)=>[...p,...projected[i]])
 const t=tunnel.threshold
 assert.equal(low.podZ,manifest.views.threshold.pod)
 assert.deepEqual(low.outerSeam,t.points.slice(-2).map(p=>p.slice(0,2)))
 pack('threshold','DOCK15',t.frame,t.pos,t.at,t.fov,
  [...t.points.slice(0,-2),...marks(low.outerSeam,edges.projected),...marks(lamps.observed,lamps.selected.projected)],0,
  'The first 14 wall and display points give 6.53 px RMS. The two glass marks now guide their own spacing, from 76.54 to 5.37 px RMS. The two lamp centres give 8.19 px. Rim distances are horizontal.',[],
  [...t.labels,'Left car lamp','Right car lamp'])
 views.threshold.groups=[['Walls and controls',0,14],['Glass joins',14,16],['Car lamps',16,18]]
 const a=outer.meadow.guide,b=outer.meadow.postsGuide
 assert.deepEqual(a.pos,b.pos);assert.deepEqual(a.at,b.at);assert.equal(a.fov,b.fov)
 const factor=b.frame[0]/a.frame[0]
 assert.equal(factor,b.frame[1]/a.frame[1])
 pack('meadow',b.ref,b.frame,b.pos,b.at,b.fov,
  [...a.points.map(p=>p.map(n=>n*factor)),...b.points],0,
  'Sixteen building marks were scaled from GR02 to this larger copy. At this width they give '+(a.fitRms*factor).toFixed(2)+' px RMS. The 27 post tips give '+b.fitRms.toFixed(2)+' px. Two are possible overlaps.',[],
  [...a.labels,...b.labels])
 views.meadow.groups=[['Building',0,a.points.length],['Post tips',a.points.length,a.points.length+b.points.length]]
 assert.equal(carDetails.guide.capsule.pod,manifest.views.capsule.pod)
 for(const [id,row,note] of [
  ['flank',outer.flank,'The five checks are the middle side fin heads. The crop removes 31 px from either side.'],
  ['rear',outer.rear,'The checks are four fin feet at the grass line. The crop removes 9 px from either side.'],
  ['entry',{...tunnel.entry,ref:'VIS03'},'These are 12 selected sockets and four upper corners. The two checks test where the dark opening meets the floor.'],
  ['capsule',carDetails.guide.capsule,'Four independent marks check the smaller details. The near seams and the blue display remain uncertain.'],
  ['seatline',bench,'The earlier west placement missed the base centre by 735 px. The new lens looks east. The four reserved points test the edges of this same seat in the same photograph.'],
  ['projection',room.PROJ07.guide,'The empty chair backs hide a section of the lower edge. The comparison includes its projected position.'],
  ['oblique',room.PROJ00.guide,'The screen is viewed from one side. The edge fit does not fix the width of the room.']
 ]){
  const {ref,frame,pos,at,fov,points,checkCount,labels,fitRms,checkRms}=row
  const size=points.length-checkCount
  const text=size+' points in the fit give '+fitRms.toFixed(2)+' px RMS.'+
   (checkCount?' Another '+checkCount+' reserved points give '+checkRms.toFixed(2)+' px RMS. ':' ')+note
  pack(id,ref,frame,pos,at,fov,points,checkCount,text,row.spans??[],labels)
 }
 return views
}

export const guidePath='release/devs-v3-reading.html'
export function readingReport(signature,portable=false){
 const counts=verifyReading()
 const {episodes,cues,source,method}=reading
 const {areas,guide}=read('research/reading-guide.json')
 const {dimensions,anchors,stations,solids,doors,partitions,cameras}=read('research/world.json')
 const names=Object.fromEntries(cameras.map(c=>[c.id,c.title]))
 const manifest=read(out+'manifest.json')
 const limits=read('research/view-limits.json')
 assert.equal(manifest.signature,signature,'Capture current views before preparing the reading')
 const shots=read('research/shots.json')
 const links=Object.fromEntries(shots.filter(s=>s.sourceId!=='SUB').map(s=>{
  const {id,sourceId,creator,type,observation,status,confidence,url,image,timecode,conflicts,interpretation}=s
  return [id,{sourceId,creator,type,observation,status,confidence,url:/^https:\/\//i.test(url)?url:null,image,timecode,conflicts,interpretation}]
 }))
 const images={}
 const ids=new Set(),cueById=new Map(cues.map(c=>[c.id,c]))
 assert.equal(guide.length,8)
 for(const item of [...areas,...guide]){
  for(const id of item.cues)assert.ok(cueById.has(id)&&!cueById.get(id).spoiler,'Missing or revealing note '+id)
 }
 for(const a of areas){
  assert.ok(!ids.has(a.id)&&a.known&&a.gap&&a.action&&a.grade)
  ids.add(a.id)
  for(const id of a.refs)assert.ok(links[id],id)
  const current=manifest.views[a.view]
  assert.ok(current&&limits[a.view]?.note,a.view)
  assert.equal(current.image,a.view+'.jpg')
  const src=readFileSync(out+current.image)
  assert.equal(sha(src),current.sha256)
  images[a.view]=portable?'data:image/jpeg;base64,'+src.toString('base64'):'../'+out+current.image
 }
 const matches={}
 for(const c of cues){
  for(const id of c.compare)assert.ok(links[id],id)
  matches[c.id]=cameras.filter(shot=>shot.refs.includes(c.id)).map(shot=>shot.title)
  assert.equal(matches[c.id].length>0,c.includeInApp,c.id+' inspector coverage')
 }
 const fit=read('research/clearance-fit.json')
 // Compare like with like. The cabin is a fitted nuisance variable in each case.
 const cases=[5,2,4].map(i=>{
  const {gapM,strokeM,fit:res,checks}=fit.cases[i]
  const {cube,shielding,chamber,pod}=dimensions
  const capF=chamber.fieldCap.centre+chamber.fieldCap.thickness*.5
  const capC=chamber.cubeCap.centre+chamber.cubeCap.thickness*.5
  const side=2*(cube.radius+gapM)
  const returns=chamber.radius-cube.radius-(anchors.outerDock-anchors.innerDock)
  assert.ok(Math.abs(strokeM-(gapM-returns-pod.side))<1e-5)
  return {gap:gapM,clear:gapM-capF-capC,stroke:strokeM,width:side,returns,
   fit:res.medianPx,check:checks.medianPx,concrete:side+2*shielding.concrete}
 })
 assert.ok(Math.abs(cases[0].clear-dimensions.shielding.vacuum)<1e-6)
 assert.ok(Math.abs(cases[0].stroke-(anchors.berth[0]-anchors.berth[1]))<1e-6)
 const furniture=solids.filter(s=>/^(DESK-|STOOL-|STANDS-|SCREEN|SOFA|SCANNER|BASIN|SERVING|WASH-CABINET|BENCH-BASE)/.test(s.id))
 const data={counts,source,episodes,cues,context:context.groups,terms:context.terms,hits:context.hits,method,areas,guide,images,names,limits,links,matches,
  comparisons:comparisons(areas,manifest,fit),portal:portalStudy(signature,portable),
  signature,cases,dimensions,profile:anchors.profile,furniture,doors,partitions,stations,viewCount:shots.filter(s=>s.counted).length}
 const template=readFileSync('scripts/reading-template.html','utf8')
 assert.ok(template.includes('/*ATLAS*/null'))
 const html=template.replace('/*MATCH_LAYOUT*/',()=>matchesLayout.toString()).replace('/*ATLAS*/null',()=>JSON.stringify(data).replaceAll('<','\\u003c'))
 assert.doesNotMatch(html,/\/(?:Users|home)\/|local-reference\/|\.img["']|\bS0\dE0\d\.txt/i)
 return html
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 const id=buildId()
 mkdirSync('release',{recursive:true})
 writeFileSync('reports/reading.html',readingReport(id))
 writeFileSync(guidePath,readingReport(id,true))
 console.log('Wrote linked and offline readings for '+id.slice(0,12))
}
