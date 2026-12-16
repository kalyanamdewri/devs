/** Capture the actual production renderer. The walking route lives in tests/e2e. */
import {previewOrigin} from './ports.mjs'
import {chromium} from '@playwright/test'
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'
import {launchOptions} from './renderer.mjs'
import {buildId} from './build-id.mjs'
import {cameras} from '../src/visual/cameras'
import {rendered} from '../tests/e2e/driver'

const out=process.env.OUT??'output/playwright/views'
const base=process.env.BASE_URL??previewOrigin+'/'
const maxWidth=Number(process.env.W??1440)
const params=process.argv.slice(2)
const chosen=params.length?cameras.filter(a=>params.includes(a.id)):cameras
if(params.some(t=>!chosen.some(c=>c.id===t)))throw Error('Unknown camera ID')
const digest=(b:Buffer)=>createHash('sha256').update(b).digest('hex')
const manifest=join(out,'manifest.json')
const signature=process.env.BASE_URL?null:buildId()
const prior=params.length&&existsSync(manifest)?JSON.parse(readFileSync(manifest,'utf8')):undefined
if(prior&&(!signature||prior.signature!==signature))throw Error('Run a full capture after a new build')
const prev:Record<string,unknown>=prior?.views??{}
mkdirSync(out,{recursive:true})
const browser=await chromium.launch(launchOptions)
try{
 const page=await browser.newPage({deviceScaleFactor:1})
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 page.on('request',r=>{if(/^https?:/.test(r.url())&&new URL(r.url()).origin!==new URL(base).origin)errors.push(r.url())})
 let renderer=''
 for(const shot of chosen){
  const width=Math.min(maxWidth,Math.round(1600*shot.aspect))
  const height=Math.round(width/shot.aspect)
  const time=shot.id==='seated'?13.91:shot.id==='projection'?6.47:shot.id==='oblique'?8.75:0
  const url=new URL(base)
  url.search=new URLSearchParams({shot:shot.id,time:String(time),preset:'High',exposure:'1.03'}).toString()
  // Go blank before resizing. Do not allocate the next frame's image in the old scene.
  await page.goto('about:blank')
  await page.setViewportSize({width,height})
  await page.goto(url.href)
  await rendered(page)
  const d=await page.evaluate(()=>({...window.studyState,startup:Reflect.get(window,'studyInventory').startup}))
  if(d.mode!=='capture'||d.render.triangles<500||errors.length)throw Error(shot.id+' '+errors.join(' | '))
  renderer=d.graphics
  const file=shot.id+'.jpg'
  const bytes=await page.screenshot({path:join(out,file),type:'jpeg',quality:95,animations:'disabled'})
  prev[shot.id]={...shot,width,height,buffer:d.buffer,time,quality:'High',exposure:1.03,simulation:d.seconds,frame:d.timeline.frame,
   image:file,sha256:digest(bytes),bytes:bytes.length,calls:d.render.calls,triangles:d.render.triangles,startup:d.startup}
  const sorted=Object.fromEntries(cameras.flatMap(c=>prev[c.id]?[[c.id,prev[c.id]]]:[]))
  const result={signature,browser:'Chromium '+browser.version(),renderer,pixelRatio:1,
   method:'Static camera on the shipped WebGL renderer. Animation is held at simulation time 0. No UI or external images.',views:sorted}
  writeFileSync(manifest,JSON.stringify(result,null,2)+'\n')
  console.log(shot.id,width+' × '+height,'frame',d.timeline.frame,d.render.calls+' draws',d.render.triangles+' triangles')
 }
 if(!params.length){
  await page.goto('about:blank')
  await page.setViewportSize({width:1600,height:1000})
  await page.goto(base+'?qa=1')
  await rendered(page)
  for(const [w,h,name] of [[1600,1000,'cover'],[390,844,'cover-phone']] as const){
   await page.setViewportSize({width:w,height:h})
   await page.waitForFunction(w=>window.studyState.viewport[0]===w,w)
   await page.waitForTimeout(150)
   await page.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:96,animations:'disabled'})
  }
 }
 if(errors.length)throw Error(errors.join(' | '))
}finally{await browser.close()}
