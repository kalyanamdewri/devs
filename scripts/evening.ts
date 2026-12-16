/** Additional visit to exercise contrasts the daytime benchmark misses.
 * Record frame intervals without screenshots or camera jumps. */
import {previewOrigin} from './ports.mjs'
import {berth,startZ} from '../src/world/plan'
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {chromium} from '@playwright/test'
import {buildId} from './build-id.mjs'
import {launchOptions} from './renderer.mjs'
import {limits,digest} from './asset-check.mjs'
import {ready,rendered,state,walk,trip} from '../tests/e2e/driver'
import {keys} from '../src/systems/storage'

const output=process.env.OUT??'reports/performance'
const signature=buildId()
const viewport={width:1920,height:1080}
const errors:string[]=[]
const browser=await chromium.launch(launchOptions)
const page=await browser.newPage({baseURL:previewOrigin,viewport,deviceScaleFactor:1})
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})

type Sample=[number,string,number,number]
const summarize=(rows:Sample[])=>{
 const dt=rows.map(v=>v[0]).sort((a,b)=>a-b)
 const time=dt.reduce((a,b)=>a+b,0)
 const p=(q:number)=>dt[Math.floor(q*(dt.length-1))]
 const peak=(i:2|3)=>Math.max(...rows.map(r=>r[i]))
 const n=(v:number)=>+v.toFixed(2)
 return {frames:rows.length,seconds:n(time/1000),meanFps:n(1000*rows.length/time),
  msP50:n(p(.5)),msP95:n(p(.95)),msP99:n(p(.99)),worstMs:n(dt.at(-1)!),
  over50ms:dt.filter(d=>d>50).length,maxDrawCalls:peak(2),maxTriangles:peak(3)}
}

try {
 await page.addInitScript(key=>localStorage.setItem(key,JSON.stringify({quality:'High',night:true})),keys.settings)
 const begin=performance.now()
 await ready(page)
 const bootMs=Math.round(performance.now()-begin)
 await rendered(page)
 await page.locator('#enter').click()
 const press=(key:string)=>page.keyboard.press(key)
 await press('v')
 await page.waitForFunction(()=>window.studyState.avatar&&window.studyState.seconds>.78)
 const first=await state(page)
 assert.equal(first.settings.quality,'High')
 assert.ok(first.settings.night&&first.third&&first.grounded)
 assert.deepEqual(first.buffer,[1920,1080])
 // The meter only reads the scene. Separate samples from the car and the
 // side camera, and keep both seat transfers in the contact measurement.
 const meter=readFileSync('scripts/evening-meter.js','utf8')
 await page.evaluate(meter)
 await walk(page,'z',startZ-11.5,true,17000)
 await page.keyboard.down('q')
 await page.keyboard.down('ArrowLeft')
 await page.waitForFunction(()=>window.studyState.orbit>1.92)
 await page.keyboard.up('ArrowLeft')
 await page.waitForTimeout(550)
 await page.keyboard.up('q')
 await page.waitForFunction(()=>Math.abs(window.studyState.orbit)<.008)
 await walk(page,'z',26.20,true,50000)
 assert.equal((await state(page)).action,'unlock')
 await press('e')
 await walk(page,'z',berth[0],true,18000)
 await trip(page,async()=>{
  assert.ok((await state(page)).third)
  await press('c')
  await page.waitForFunction(()=>window.studyState.side&&window.studyState.camera[0]>10)
 })
 const landed=await state(page)
 assert.ok(!landed.side&&landed.third&&landed.timeline.crossingReady)
 await walk(page,'z',8.08)
 await walk(page,'x',-7.42)
 await press('v')
 await walk(page,'z',7.10,false)
 await page.keyboard.down('ArrowDown')
 await page.waitForFunction(()=>window.studyState.pitch<-.94)
 await page.keyboard.up('ArrowDown')
 assert.equal((await state(page)).action,'seat')
 await press('e')
 await page.waitForFunction(()=>window.studyState.panel==='terminal')
 await press('e')
 await page.waitForFunction(()=>window.studyState.seat==='STOOL-DESK-R3'&&!window.studyState.transfer)
 await page.keyboard.down('ArrowDown')
 await page.waitForFunction(()=>window.studyState.pitch<-.61)
 await page.keyboard.up('ArrowDown')
 assert.equal((await state(page)).pad,1)
 await page.waitForTimeout(1350)
 await press('e')
 await page.waitForFunction(()=>!window.studyState.transfer&&!window.studyState.seat)
 await page.keyboard.down('ArrowUp')
 await page.waitForFunction(()=>window.studyState.pitch>=-.035)
 await page.keyboard.up('ArrowUp')
 await walk(page,'z',8.12)
 await walk(page,'x',0)
 await press('v')
 await walk(page,'z',3.78)
 await page.waitForTimeout(730)
 const end=await state(page)
 assert.ok(end.settings.night&&end.third&&end.avatar&&end.action==='instrument')
 assert.equal(end.rescues,0)
 assert.deepEqual(errors,[])
 const rows:Sample[]=await page.evaluate(()=>Reflect.get(window,'endNightReading')())
 const estimate=await page.evaluate(()=>{
  const {ids,groups,...estimate}=Reflect.get(window,'studyInventory')
  return estimate
 })
 assert.ok(estimate.estimatedMiB<=limits.estimatedGraphicsMiB.High)
 const stages=Object.fromEntries([...new Set(rows.map(a=>a[1]))].map(s=>[s,summarize(rows.filter(r=>r[1]===s))]))
 for(const name of ['GROVE','ORBIT','RIDER','SIDE','LAB','SEAT'])assert.ok(stages[name].frames>12,name)
 const overall=summarize(rows)
 const csv='intervalMs,stage,drawCalls,triangles\n'+rows.map(r=>r.join(',')).join('\n')+'\n'
 const data={signature,browser:'Chromium '+browser.version(),graphics:first.graphics,
  quality:first.settings.quality,bootMs,estimate,night:true,viewport,buffer:first.buffer,overall,stages,rescues:end.rescues,errors,
  method:'Separate High visit. Third person at night with an orbit stop, rider and side views, first-person seat transfer, hand at touchpad, return to the instrument in third person. Callback intervals, no screenshots.',
  sha256:digest(csv),driver:digest(readFileSync('scripts/evening.ts')),meter:digest(meter)}
 assert.equal(signature,buildId())
 mkdirSync(output,{recursive:true})
 writeFileSync(output+'/evening.csv',csv)
 writeFileSync(output+'/evening.json',JSON.stringify(data,null,2)+'\n')
 console.table(stages)
 console.log(overall)
 assert.ok(overall.maxDrawCalls<=limits.walkDraws&&overall.maxTriangles<=limits.triangles,'Supplementary walk exceeds geometry budget')
}finally{await browser.close()}
