/** Optical experiment. Compare a window fit with a fit to the nested
 * boundaries around the computer. The closed car remains in every shot.
 * This uses the development fixture. It is distinct from production capture.
 * Run the Vite development server on 5178 and build the current release first.
 */
import {devOrigin} from './ports.mjs'
import {strict as assert} from 'node:assert'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {chromium} from '@playwright/test'
import {launchOptions} from './renderer.mjs'
import {digest,read} from './asset-check.mjs'
import {buildId} from './build-id.mjs'
import {fileURLToPath} from 'node:url'
import {resolve} from 'node:path'

export const destination='output/playwright/portal-depth'
const study=read('research/portal-depth.json')
const source=read('research/world.json').cameras.find(s=>s.id==='registration')
const cap=read('output/playwright/views/manifest.json')
const [x,y,base]=source.pos
const width=1330,height=665
function settings(key,index){
 const {z,fov}=study.cases[index]
 return {key,index,z,fov,pos:[x,y,z],at:[...source.at.slice(0,2),Number((source.at[2]+z-base).toFixed(6))],pod:source.pod}
}
const views=[settings('gap',0),settings('glass',1),settings('core',3),settings('sides',4)]
const inputs=()=>Object.fromEntries(['research/portal-depth.json','research/through-window.json','tests/study/slice.ts',
 'src/world/plan.ts','src/world/transport.ts','src/world/chamber.ts','src/visual/cameras.ts',
 'src/visual/materials.ts','src/visual/foil.ts','src/visual/reflection.ts','src/visual/stage.ts'].map(p=>[p,digest(readFileSync(p))]))
export function portalStudy(signature,portable=false){
 const report=read(destination+'/manifest.json')
 assert.equal(report.signature,signature,'Capture portal diagnostic on this build')
 assert.equal(cap.signature,signature)
 assert.deepEqual(report.inputs,inputs())
 assert.deepEqual(report.views.map(v=>v.camera),views)
 const trials=report.views.map(({camera,sha256})=>{
  const file=destination+'/'+camera.key+'.jpg',bytes=readFileSync(file)
  assert.equal(digest(bytes),sha256)
  const image=portable?'data:image/jpeg;base64,'+bytes.toString('base64'):'../'+file
  return {...study.cases[camera.index],key:camera.key,image}
 })
 return {...study,trials}
}
async function capture(){
 const signature=buildId()
 assert.equal(cap.signature,signature)
 assert.deepEqual(source.pos,cap.views.registration.pos)
 assert.equal(source.pod,cap.views.registration.pod)
 assert.equal(source.pod,read('research/world.json').anchors.berth[0])
 const report={signature,inputs:inputs(),fixture:'Development lens study using the same scene sources as the production build. The car is parked and closed.',
  viewport:[width,height],quality:'High',views:[]}
 const browser=await chromium.launch(launchOptions)
 try{
  report.browser=browser.version()
  mkdirSync(destination,{recursive:true})
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  page.on('console',msg=>{if(msg.type()==='error')errors.push(msg.text())})
  await page.route('**/*',route=>new URL(route.request().url()).origin===devOrigin?route.continue():route.abort())
  for(const camera of views){
   await page.goto('about:blank')
   const coords=[...camera.pos,...camera.at,camera.fov,camera.pod].join(',')
   await page.goto(devOrigin+'/tests/study/slice.html#registration/'+coords+'/High')
   await page.waitForFunction(()=>document.title.startsWith('registration '),undefined,{timeout:60000})
   const [key,draws,triangles,pane]=(await page.title()).split(' ')
   assert.equal(key,'registration')
   assert.ok(+triangles>400000&&+draws>150)
   assert.deepEqual(errors,[])
   const bytes=await page.screenshot({type:'jpeg',quality:96,animations:'disabled',path:destination+'/'+camera.key+'.jpg'})
   report.views.push({camera,sha256:digest(bytes),draws:+draws,triangles:+triangles,pane})
   console.log(camera.key,camera.z,camera.fov,pane)
  }
  assert.equal(new Set(report.views.map(r=>r.sha256)).size,views.length)
  writeFileSync(destination+'/manifest.json',JSON.stringify(report,null,2)+'\n')
  portalStudy(signature)
 }finally{await browser.close()}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await capture()
