/** Original local recording with interpretation tied to the capture clock. */
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync} from 'node:fs'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {reading,verifyReading} from './reading.mjs'
import {locateWalk} from './tour-plan.mjs'
import {buildId} from './build-id.mjs'
import {digest,read} from './asset-check.mjs'

const edition='devs-v3-',walk=edition+'walkthrough'
const stamp=t=>{
 assert.ok(t>=0&&t<3600000)
 const pad=(v,w=2)=>String(Math.floor(v)).padStart(w,'0')
 return '00:'+pad(t/60000)+':'+pad(t/1000%60)+'.'+pad(t%1000,3)
}
export function tourFiles(root='release'){
 const path=file=>join(root,file)
 const report=read(path(walk+'.json'))
 const inputs=read('research/tour.json')
 const {areas}=read('research/reading-guide.json')
 verifyReading()
 assert.equal(report.signature,buildId(),'Walkthrough needs the current build')
 assert.equal(report.export.sha256,digest(readFileSync(path(walk+'.mp4'))),'Changed recording')
 const {marks,leadInSeconds}=report
 assert.equal(marks.at(-1).name,'End')
 assert.equal(marks.length-1,inputs.length)
 const at=i=>Math.round(1000*(marks[i].at-leadInSeconds))
 assert.equal(at(0),0)
 const t=inputs.map((item,i)=>{
  const {name,area,cue,line,body}=item
  const a=areas.find(a=>a.id===area)
  const c=reading.cues.find(c=>c.id===cue)
  const start=at(i),end=at(i+1)
  assert.ok(end-start>500&&a&&c?.includeInApp&&!c.spoiler&&line&&body,name)
  assert.equal(name,marks[i].name,'Chapter '+(i+1))
  assert.equal(marks[i].rescues,0)
  const cited=c.lines.map(([p,q])=>p===q?p:p+'–'+q).join(', ')
  return {...item,start,end,episode:c.episode,cited,room:a.title,number:String(i+1).padStart(2,'0')}
 })
 assert.equal(new Set(t.map(c=>c.episode)).size,8)
 const vtt='WEBVTT\n\n'+t.map(c=>c.number+'\n'+stamp(c.start)+' --> '+stamp(Math.min(c.start+6200,c.end-1))+'\n'+c.line+'\n').join('\n')
 const template=readFileSync('scripts/tour-template.html','utf8')
 const manifest=read('output/playwright/views/manifest.json')
 assert.equal(manifest.signature,report.signature)
 const image=readFileSync('output/playwright/views/forest.jpg')
 assert.equal(manifest.views.forest.sha256,digest(image))
 const html=template.replace('<!--ICON-->',()=>readFileSync('public/cube.svg','utf8').trim())
  .replace('<!--POSTER-->',()=>image.toString('base64'))
  .replace('/*LOCATION*/',()=>readFileSync('scripts/tour-location.js','utf8'))
  .replace('/*PLAN*/null',()=>JSON.stringify(locateWalk(report)).replaceAll('<','\\u003c'))
  .replace('/*GUIDE*/null',()=>JSON.stringify(t).replaceAll('<','\\u003c'))
 assert.doesNotMatch(html,/local-reference|https?:\/\/(?!www\.w3\.org\/2000\/svg)|\/(?:Users|home)\//)
 return {[edition+'tour.html']:html,[walk+'.vtt']:vtt}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const directory=process.argv[2]??'release'
 for(const [name,content] of Object.entries(tourFiles(directory))){
  writeFileSync(join(directory,name),content)
  console.log('Wrote',name)
 }
}
