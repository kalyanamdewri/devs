/** Compare the approach across isolated builds with actual key input.
 * Both pages receive local HTTP content through the same route. Alternate
 * the order of the builds to limit the effect of a warm graphics driver. */
import {previewOrigin} from './ports.mjs'
import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {inspectSite} from './asset-check.mjs'
import {launchOptions} from './renderer.mjs'
import {rendered,state,walk} from '../tests/e2e/driver.ts'
import {keys} from '../src/systems/storage.ts'
const publish='output/playwright/scratch'
const base=previewOrigin+'/'
const builds=process.argv.slice(2)
assert.ok(builds.length)
const repetitions=+(process.env.REPEAT||'2')
const viewport={width:1920,height:1080}
const night=process.env.NIGHT==='1'
const third=process.env.THIRD==='1'
const results=[]
const read=readFileSync('scripts/frame-meter.js','utf8')
for(let cycle=0;cycle<repetitions;cycle++){
 for(const original of cycle%2?[...builds].reverse():builds){
  const bundle=inspectSite(original)
  const errors=[]
  const browser=await chromium.launch(launchOptions)
  try{
   const page=await browser.newPage({viewport,deviceScaleFactor:1,serviceWorkers:'block'})
   page.on('pageerror',e=>errors.push(e.message))
   page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,250))})
   const packaged=new Map(bundle.files.map(o=>[base+o.path,{body:bundle.data.get(o.path),contentType:o.type}]))
   packaged.set(base,packaged.get(base+'index.html'))
   await page.route('**/*',route=>{
    const url=route.request().url().split('?')[0]
    if(packaged.has(url))return route.fulfill(packaged.get(url))
    errors.push('Unexpected request '+url.slice(0,128))
    return route.abort()
   })
   await page.addInitScript(({key,night})=>localStorage.setItem(key,JSON.stringify({quality:'High',night})),{key:keys.settings,night})
   await page.goto(base+'?qa=1')
   await rendered(page)
   await page.locator('#enter').click()
   if(third)await page.keyboard.press('v')
   await page.waitForFunction(()=>window.studyState.seconds>.82)
   const start=await state(page)
   assert.ok(start.grounded&&start.settings.quality==='High'&&start.settings.night===night&&start.third===third)
   const settings=await page.evaluate(read)
   await walk(page,'z',58,true,29000)
   const frames=await page.evaluate(()=>Reflect.get(window,'endMeter')())
   const end=await state(page)
   assert.equal(end.rescues,0)
   assert.ok(end.distance>25&&Math.abs(end.pos.z-58)<.12)
   assert.deepEqual(errors,[])
   const ms=frames.map(a=>a[0]).sort((a,b)=>a-b)
   const total=ms.reduce((a,b)=>a+b,0)
   const f=x=>+x.toFixed(3),p=q=>f(ms[Math.floor((ms.length-1)*q)])
   const stats={fps:f(ms.length*1000/total),msP50:p(.5),msP95:p(.95),msP99:p(.99),max:p(1),seconds:f(total/1000),
    draws:Math.max(...frames.map(a=>a[2])),triangles:Math.max(...frames.map(a=>a[3]))}
   console.log(cycle,original.split('/').at(-1),JSON.stringify(stats))
   results.push({signature:bundle.signature,viewport,night,third,settings,
    browser:browser.version(),z:[start.pos.z,end.pos.z],stats,frames:frames.map(a=>[f(a[0]),a[2],a[3]])})
   mkdirSync(publish,{recursive:true})
   writeFileSync(publish+'/approach-'+(process.env.PREFIX||'pair')+'.json',JSON.stringify(results)+'\n')
  }finally{await browser.close()}
 }
}
