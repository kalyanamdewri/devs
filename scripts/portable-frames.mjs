/** Compare two real WebGL boots on the same browser and device. Serve the
 * audited static files through Playwright's request handler, then read the
 * single-file edition on disk with all network access switched off. */
import {previewOrigin} from './ports.mjs'
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {PNG} from 'pngjs'
import {launchOptions} from './renderer.mjs'
import {digest,inspectSite,read} from './asset-check.mjs'
import {rendered,state} from '../tests/e2e/driver.ts'
import {cameras} from '../src/visual/cameras.ts'

const site=inspectSite('dist')
const bundle=read('release/devs-v3-play.json')
assert.equal(bundle.path,'release/devs-v3-play.html')
assert.equal(bundle.staticBuild,site.signature)
assert.equal(bundle.sha256,digest(readFileSync(bundle.path)))
const remote=previewOrigin+'/edition/'
const file=pathToFileURL(bundle.path).href
const inputs=new Map(site.files.map(f=>[remote+f.path,{body:site.data.get(f.path),contentType:f.type}]))
inputs.set(remote,inputs.get(remote+'index.html'))
const cases=['cover','compact','forest','nocturne','traverse','corner','wiring','projection']
const images=new Map(),errors=[],results=[]
const browser=await chromium.launch(launchOptions)
const tolerance={channelStep:12,areaFraction:.001,mean:.25}
const same=(a,b)=>{
 const {width,height,data:x}=PNG.sync.read(a)
 const {data:y}=PNG.sync.read(b)
 assert.equal(x.length,y.length)
 let peak=0,total=0,changed=0,beyond=0
 for(let i=0;i<x.length;i+=4){
  let delta=0
  for(let k=i;k<i+3;k++){
   const d=Math.abs(x[k]-y[k])
   total+=d
   delta=Math.max(d,delta)
  }
  peak=Math.max(delta,peak)
  if(delta)changed++
  if(delta>tolerance.channelStep)beyond++
 }
 const mean=total/(width*height*3)
 return {width,height,peak,changed,beyond,mean,ok:beyond<=width*height*tolerance.areaFraction&&mean<=tolerance.mean}
}
try{
 for(const offline of [false,true]){
  const context=await browser.newContext({serviceWorkers:'block',deviceScaleFactor:1,offline})
  const page=await context.newPage()
  if(!offline)await page.route('**/*',route=>{
   const url=route.request().url().split('?')[0]
   const payload=inputs.get(url)
   if(payload)return route.fulfill(payload)
   errors.push('Unexpected site request '+url.slice(0,92))
   return route.abort()
  })
  page.on('request',r=>{
   const src=r.url().split('?')[0]
   if(offline&&src!==file&&!/^(blob|data):/.test(src))errors.push('Unexpected file request '+src.slice(0,92))
  })
  page.on('pageerror',e=>errors.push(e.message.slice(0,300)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  try{
   for(const id of cases){
    const camera=cameras.find(c=>c.id===id)
    const quality=id==='forest'?'Low':'High'
    const width=camera?1080:id==='compact'?390:1280
    const height=camera?Math.round(width/camera.aspect):id==='compact'?844:720
    const search=camera?'?shot='+id+'&time='+(id==='projection'?6.47:0)+'&exposure=1.03&preset='+quality:'?qa=1'
    await page.goto('about:blank')
    await page.setViewportSize({width,height})
    await page.goto((offline?file:remote)+search)
    await rendered(page)
    assert.equal(await page.evaluate(()=>navigator.onLine),!offline)
    assert.deepEqual(errors,[])
    const info=await state(page)
    assert.equal(info.mode,camera?'capture':'cover')
    assert.equal(info.seconds,0)
    assert.equal(info.settings.quality,quality)
    const pixels=await page.screenshot({animations:'disabled'})
    const structure={renderer:info.graphics,buffer:info.buffer,frame:info.timeline.frame,camera:info.camera,
     draws:info.render.calls,triangles:info.render.triangles}
    if(!offline){
     images.set(id,{structure,pixels})
    }else{
     const {pixels:original,structure:control}=images.get(id)
     assert.deepEqual(structure,control)
     const diff=same(original,pixels)
     results.push({id,quality,...structure,staticPNG:digest(original),standalonePNG:digest(pixels),...diff})
     console.log(id,diff.changed,'changed pixels, peak',diff.peak,'mean',diff.mean.toFixed(5))
     if(!diff.ok){
      const prefix='output/playwright/scratch/packaging-'+id
      mkdirSync('output/playwright/scratch',{recursive:true})
      writeFileSync(prefix+'-site.png',original)
      writeFileSync(prefix+'-file.png',pixels)
     }
    }
   }
  }finally{await context.close()}
 }
 assert.equal(results.length,cases.length)
 assert.ok(results.every(row=>row.ok),'A portable frame differs from the static version')
 assert.deepEqual(errors,[])
 const record={staticBuild:site.signature,sha256:bundle.sha256,browser:browser.version(),tolerance,
  method:'Matched frozen renders from the same Chromium worker. Measures RGB differences due to packaging only.',results}
 mkdirSync('reports/portable',{recursive:true})
 writeFileSync('reports/portable/frames.json',JSON.stringify(record,null,2)+'\n')
}finally{await browser.close()}
