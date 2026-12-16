import {previewOrigin} from './ports.mjs'
import {berth,startZ} from '../src/world/plan'
import {chromium,firefox,webkit,expect,type BrowserType} from '@playwright/test'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {state,walk,trip,ready,rendered} from '../tests/e2e/driver'
import {launchOptions} from './renderer.mjs'
import {buildId} from './build-id.mjs'
import {keys} from '../src/systems/storage'

const engines:Record<string,BrowserType>={firefox,webkit,chromium}
const portable=process.argv.includes('--portable')
const kind=portable?'portable':'engines'
const root='output/playwright/'+kind
const output='reports/'+kind
const signature=buildId()
const requested=process.argv.slice(2).filter(s=>s!=='--portable')
const names=requested.length?requested:(portable?['chromium','firefox','webkit']:['firefox','webkit'])
const localFile='release/devs-v3-play.html'
const entry=pathToFileURL(localFile).href+'?qa=1'
// Browser warnings can include the absolute path of a local walkthrough.
const redact=(message:string)=>message.replaceAll(pathToFileURL(localFile).href,'devs-v3-play.html')
 .replaceAll(previewOrigin,'preview').replace(/file:\/\/[^\s'"]+/g,'local resource')
const standalone=portable?JSON.parse(readFileSync('release/devs-v3-play.json','utf8')):undefined
if(portable){
 expect(standalone.staticBuild).toBe(signature)
 expect(standalone.path).toBe(localFile)
 expect(standalone.sha256).toBe(createHash('sha256').update(readFileSync(localFile)).digest('hex'))
}
mkdirSync(output,{recursive:true})
for(const name of names){
 const driver=engines[name]
 if(!driver)throw Error('Unknown Playwright browser '+name)
 const dir=root+'/'+name
 mkdirSync(dir,{recursive:true})
 const browser=await driver.launch(name==='chromium'?launchOptions:{})
 const page=await browser.newPage({baseURL:previewOrigin,viewport:{width:1152,height:648},deviceScaleFactor:1})
 const log:unknown[]=[],errors:string[]=[],warnings:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{
  if(m.type()==='error')errors.push(m.text().slice(0,400))
  if(m.type()==='warning'&&warnings.length<8)warnings.push(redact(m.text()).slice(0,250))
 })
 page.on('request',r=>{
  const url=r.url()
  if(portable){
   if(url!==entry&&!/^(blob|data):/.test(url))errors.push('Unexpected request for '+url.slice(0,120))
  }else if(/^https?:/.test(url)&&!url.startsWith(previewOrigin+'/'))errors.push('External request')
 })
 const record=async(key:string)=>{
  const s=await state(page)
  expect(s.rescues).toBe(0)
  const image=dir+'/'+key+'.jpg'
  const bytes=await page.screenshot({path:image,type:'jpeg',quality:92})
  log.push({key,image,sha256:createHash('sha256').update(bytes).digest('hex'),state:s})
  console.log(name,key,s.area,s.pos.z.toFixed(2),s.pod.phase,s.seat)
 }
 try{
  const quality=process.env.QUALITY??'High'
  if(portable){
   await page.context().setOffline(true)
   await page.goto(entry)
   await rendered(page)
   expect(await page.evaluate(()=>navigator.onLine)).toBe(false)
   expect(await page.locator('#notices details').count()).toBe(7)
   expect(await page.evaluate(()=>['Manrope','Plex'].every(name=>[...document.fonts].some(
    face=>face.family.replace(/['"]/g,'')===name&&face.status==='loaded'
   )))).toBe(true)
  }else{
   await page.addInitScript(({key,quality})=>localStorage.setItem(key,JSON.stringify({quality})),{key:keys.settings,quality})
   await ready(page)
  }
  const cfg=await state(page)
  expect(cfg.settings.quality).toBe(quality)
  await rendered(page)
  console.log(driver.name(),browser.version(),cfg.graphics,quality)
  await record('cover')
  await page.locator('#enter').click()
  await page.waitForFunction(()=>window.studyState.grounded)
  await page.keyboard.press('v')
  await walk(page,'z',startZ-5.5,true,32000)
  await page.waitForFunction(()=>window.studyState.avatar)
  await record('grove')
  await page.keyboard.press('v')
  await walk(page,'z',26.21,true,65000)
  expect((await state(page)).action).toBe('unlock')
  await page.keyboard.press('e')
  await walk(page,'z',berth[0],true,19000)
  await page.keyboard.press('v')
  await trip(page,async()=>{
   const s=await state(page)
   expect(s.avatar).toBe(true)
   expect(s.third).toBe(true)
   expect(Math.abs(s.camera[2]-s.pod.z)).toBeLessThan(1.83)
   expect(s.camera[1]).toBeLessThan(3.35)
   await record('crossing')
  })
  await page.keyboard.press('v')
  await walk(page,'z',7.3)
  await record('arrival')
  await walk(page,'z',3.78)
  await page.keyboard.press('e')
  await expect(page.locator('#instrument-page')).toBeVisible()
  await page.keyboard.press('Escape')
  await walk(page,'z',5.51,false)
  await walk(page,'x',5.11,false)
  await walk(page,'z',-5.12,true,16000)
  await page.keyboard.press('p')
  await expect(page.locator('#player')).toBeVisible()
  expect((await state(page)).seat).toBe('')
  await page.locator('#play').click()
  await page.locator('#seek').press('End')
  expect((await state(page)).timeline.time).toBe(16)
  await page.locator('#reel').selectOption('future')
  await page.keyboard.press('Escape')
  await page.keyboard.press('e')
  await page.waitForFunction(()=>window.studyState.timeline.time>1&&window.studyState.seat==='SEAT-L'&&!window.studyState.transfer)
  await page.keyboard.press('Escape')
  expect((await state(page)).timeline.reel).toBe('future')
  await record('projection')
  await page.keyboard.press('p')
  await page.locator('#reel').selectOption('crossing')
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>window.studyState.timeline.ride?.phase==='travelling'&&window.studyState.timeline.time>4.1)
  expect((await state(page)).pod.phase).toBe('docked/open')
  await record('replay')
  await page.keyboard.press('e')
  await walk(page,'z',5.52,false)
  await walk(page,'x',0)
  await walk(page,'z',12.08)
  await trip(page)
  await walk(page,'z',24.27)
  await page.keyboard.press('e')
  await walk(page,'z',33.25)
  expect((await state(page)).area).toBe('GROVE')
  await record('return')
  expect(errors).toEqual([])
  const identity=portable?{offline:true,sha256:standalone.sha256,staticBuild:signature}:{signature}
  const report={name,version:browser.version(),...identity,quality,headless:true,graphics:cfg.graphics,log,errors,warnings}
  writeFileSync(output+'/'+name+'.json',JSON.stringify(report,null,2)+'\n')
 }catch(e){
  console.error(name,e,errors,warnings)
  await page.screenshot({path:'output/playwright/scratch/'+name+'-trouble.jpg',timeout:5000}).catch(()=>{})
  console.error(await page.evaluate(()=>document.querySelector('#loadtext')?.textContent).catch(()=>{}))
  process.exitCode=1
 }finally{
  await browser.close()
 }
}
