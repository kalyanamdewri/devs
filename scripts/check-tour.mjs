/** Exercise the local tour, including the relationship to the private-text
 * guide. Never open a network connection or load any source imagery. */
import assert from 'node:assert/strict'
import {resolve,join} from 'node:path'
import {pathToFileURL} from 'node:url'
import {existsSync,readFileSync,mkdirSync,copyFileSync} from 'node:fs'
import {chromium,firefox,webkit} from '@playwright/test'
import {tourFiles} from './tour.mjs'
import {read} from './asset-check.mjs'

const [dir='release',...engines]=process.argv.slice(2)
const root=resolve(dir)
for(const [path,body] of Object.entries(tourFiles(dir)))assert.ok(readFileSync(join(root,path),'utf8')===body,'Stale tour file')
const film=read(join(root,'devs-v3-walkthrough.json'))
const pageUrl=pathToFileURL(join(root,'devs-v3-tour.html')).href
const movie=pathToFileURL(join(root,'devs-v3-walkthrough.mp4')).href
const chapters=film.marks.slice(0,-1)
const time=i=>Math.round((chapters[i].at-film.leadInSeconds)*1000)/1000
const scratch='output/playwright/scratch/tour'
mkdirSync(scratch,{recursive:true})
for(const engine of engines.length?engines:['chromium']){
 const api={chromium,firefox,webkit}[engine]
 assert.ok(api)
 const browser=await api.launch()
 try{
  const errors=[]
  const nativeImages=new Set()
  const p=await browser.newPage({viewport:{width:1440,height:960}})
  p.setDefaultTimeout(12000)
  await p.context().setOffline(true)
  p.on('pageerror',e=>errors.push(e.message))
  p.on('request',r=>{
   // WebKit exposes in-memory image blobs when it paints media controls
   // on a file page. External URLs and all other file requests still fail.
   if(engine==='webkit'&&r.resourceType()==='image'&&/^blob:null\/[a-f0-9-]{36}$/i.test(r.url())){
    nativeImages.add(r.url())
    return
   }
   if(!r.url().startsWith('data:')&&![pageUrl,movie].includes(r.url().split('#')[0]))errors.push('Unexpected resource '+r.resourceType()+' '+r.url().replace(pageUrl.slice(0,pageUrl.lastIndexOf('/')),'<delivery>').slice(0,164))
  })
  await p.goto(pageUrl)
  await p.waitForFunction(()=>document.querySelector('video').readyState>=1||!!document.querySelector('video').error)
  assert.equal(await p.evaluate(()=>navigator.onLine),false)
  const meta=await p.evaluate(()=>{
   const v=document.querySelector('video')
   return [v.error?.message,v.duration,v.videoWidth,v.videoHeight,v.textTracks[0]?.cues?.length]
  })
  assert.ok(!meta[0],String(meta[0]))
  assert.ok(Math.abs(meta[1]-film.marks.at(-1).at+film.leadInSeconds)<.09)
  assert.deepEqual(meta.slice(2,4),[1920,1080])
  assert.equal(await p.locator('#list button').count(),chapters.length)
  const snapshot=async key=>{
   if(engine==='chromium')await p.screenshot({path:scratch+'/'+key+'.png'})
  }
  await snapshot('opening')
  const select=async i=>{
   await p.locator('#list button').nth(i).click()
   await p.waitForFunction(t=>{
    const v=document.querySelector('video')
    return !v.seeking&&v.readyState>=2&&Math.abs(v.currentTime-t)<.1
   },time(i))
   assert.match(await p.textContent('#status'),new RegExp(chapters[i].name))
   assert.equal(await p.locator('#list button[aria-current]').count(),1)
   assert.match(await p.getAttribute('#place','href'),/^devs-v3-reading\.html#view-/)
   assert.match(await p.getAttribute('#evidence','href'),/^devs-v3-reading\.html#T[1-8]-/)
   assert.equal(await p.isDisabled('#prev'),i===0)
   assert.equal(await p.isDisabled('#next'),i===chapters.length-1)
  }
  for(let i=0;i<chapters.length;i++)await select(i)
  await p.click('#prev')
  assert.match(await p.textContent('#status'),/Fictional alternative/)
  await p.click('#next')
  assert.match(await p.textContent('#status'),/Replaying this ride/)
  await p.goto(pageUrl+'#stop-06')
  await p.waitForFunction(()=>document.querySelector('#status').textContent.includes('Live side view'))
  for(const id of ['place','evidence']){
   const hit=p.context().waitForEvent('page',{timeout:10000})
   const url=new URL(await p.getAttribute('#'+id,'href'),pageUrl)
   await p.locator('#'+id).click()
   const target=await hit
   await target.waitForURL(url.href,{timeout:10000})
   assert.ok(await target.evaluate(()=>!navigator.onLine))
   if(id==='place')await target.waitForFunction(s=>document.querySelector('#zone')?.value===s,url.hash.slice(6))
   else{
    await target.waitForFunction(()=>document.querySelectorAll('#records article').length===1)
    const reading=read('research/reading.json').cues.find(c=>c.id===url.hash.slice(1))
    assert.ok((await target.textContent('#records article')).includes(reading.observation))
   }
   await target.close()
  }
  await p.locator('#overlay').check()
  await p.waitForFunction(()=>document.querySelector('video').textTracks[0]?.mode==='showing')
  const count=await p.evaluate(()=>document.querySelector('video').textTracks[0].cues.length)
  assert.equal(count,chapters.length)
  await p.evaluate(async()=>{
   const v=document.querySelector('video')
   v.muted=true
   await v.play()
  })
  await p.waitForFunction(t=>document.querySelector('video').currentTime>t+.25,time(5))
  await p.evaluate(()=>document.querySelector('video').pause())
  await snapshot('crossing')
  await p.locator('#overlay').uncheck()
  await p.waitForFunction(()=>document.querySelector('video').textTracks[0].mode==='disabled')
  const showPlan=async()=>{
   await p.click('#trace')
   await p.locator('#floor').waitFor({state:'visible'})
   assert.equal(await p.getAttribute('#trace','aria-pressed'),'true')
  }
  const closePlan=async()=>{
   await p.click('#trace')
   assert.ok(await p.isHidden('#floor'))
  }
  const jumpPlan=async(t,sheet,copy=false)=>{
   await p.evaluate(s=>document.querySelector('video').currentTime=s,t)
   await p.waitForFunction(({sheet,t,copy})=>{
    const v=document.querySelector('video'),c=document.getElementById('scheme')
    return !v.seeking&&Math.abs(v.currentTime-t)<.1&&c.dataset.sheet===sheet&&document.getElementById('recordline').hidden!==copy
   },{sheet,t,copy})
   const sample=film.route.reduce((best,x)=>Math.abs(x[0]/1000-film.leadInSeconds-t)<Math.abs(best[0]/1000-film.leadInSeconds-t)?x:best)
   const {x,z}=await p.evaluate(()=>({...document.getElementById('scheme').dataset}))
   assert.ok(Math.hypot(x-sample[1],z-sample[2])<.36,'Visitor position at '+t)
  }
  await showPlan()
  await jumpPlan(time(0)+1,'Approach')
  await snapshot('approach-plan')
  await jumpPlan(time(5)+.7,'Crossing')
  await snapshot('crossing-plan')
  await jumpPlan(time(10)+.15,'Laboratory')
  await snapshot('desk-plan')
  const sample=film.route.find(p=>p[4]!==null&&p[4]-p[3]>1.8&&p[4]-p[3]<2.8)
  assert.ok(sample)
  await jumpPlan(sample[0]/1000-film.leadInSeconds,'Laboratory',true)
  assert.notEqual(await p.textContent('#physical'),await p.textContent('#recorded'))
  await snapshot('replay-plan')
  await closePlan()
  for(const [width,height] of [[1440,960],[1024,768],[844,390],[390,844],[320,568]]){
   await p.setViewportSize({width,height})
   await select(width===1440?5:14)
   const extra=await p.evaluate(()=>Math.max(document.documentElement.scrollWidth-innerWidth,
    document.getElementById('list').scrollWidth-document.getElementById('list').clientWidth))
   assert.ok(extra<=1,'Horizontal clipping at '+width)
   await snapshot('width-'+width)
   await showPlan()
   assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1))
   await snapshot('plan-'+width)
   await closePlan()
  }
  const links=await p.locator('a[href]').evaluateAll(links=>links.map(a=>a.getAttribute('href').split('#')[0]))
  for(const link of links)assert.ok(existsSync(join(root,link)),'Missing tour link '+link)
  assert.deepEqual(errors,[])
  const broken=resolve(scratch,'missing-movie.html')
  copyFileSync(join(root,'devs-v3-tour.html'),broken)
  const problem=await browser.newPage({offline:true})
  await problem.goto(pathToFileURL(broken).href)
  await problem.locator('#error').waitFor({state:'visible',timeout:6000})
  assert.match(await problem.innerText('#error'),/devs-v3-walkthrough.mp4/)
  assert.ok(await problem.isDisabled('#overlay'))
  await problem.close()
  if(nativeImages.size)console.log(engine,nativeImages.size,'local media control blobs')
  console.log(engine,browser.version(),chapters.length,'stops, overlays, positions, two cars, local links, missing file, playback, chapter URL and five widths passed')
 }finally{await browser.close()}
}
