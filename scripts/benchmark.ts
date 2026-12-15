import {chromium} from '@playwright/test'
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {release,totalmem,cpus} from 'node:os'
import {launchOptions} from './renderer.mjs'
import {buildId} from './build-id.mjs'
import {walk,state,ready,rendered} from '../tests/e2e/driver'
import {keys} from '../src/systems/storage'
import type {Preset} from '../src/visual/finishing'

const platform=process.platform
const signature=buildId()
const ram=Math.round(totalmem()/1073741824)+' GiB'
const machine=platform==='darwin'?{
 model:cpus()[0].model,ram,
 os:execFileSync('sw_vers',['-productVersion']).toString().trim(),
 gpuCores:Number(execFileSync('system_profiler',['SPDisplaysDataType']).toString().match(/Total Number of Cores: (\d+)/)?.[1])
}:{model:cpus()[0].model,os:release(),ram}
const out=process.env.OUT??'reports/performance'
mkdirSync(out,{recursive:true})
type Frame=[number,string,number,number,number,number,number]
const percentile=(a:number[],p:number)=>a[Math.floor((a.length-1)*p)]
function summarize(data:Frame[]){
 const x=data.map(f=>f[0]).sort((a,b)=>a-b)
 const sum=x.reduce((a,b)=>a+b,0)
 const n=(v:number)=>Number(v.toFixed(2))
 return {frames:x.length,elapsedSeconds:n(sum/1000),meanFps:n(data.length*1000/sum),
  msP50:n(percentile(x,.5)),msP95:n(percentile(x,.95)),msP99:n(percentile(x,.99)),worstMs:n(x.at(-1)!),
  over50ms:x.filter(t=>t>50).length,
  maxDrawCalls:Math.max(...data.map(a=>a[2])),maxTriangles:Math.max(...data.map(a=>a[3])),
  maxTextures:Math.max(...data.map(a=>a[4])),maxGeometryBuffers:Math.max(...data.map(a=>a[5])),
  maxPrograms:Math.max(...data.map(a=>a[6]))}
}
async function run(quality:Preset){
 const browser=await chromium.launch(launchOptions)
 const viewport={width:1920,height:1080}
 const ctx=await browser.newContext({viewport,deviceScaleFactor:1,baseURL:'http://127.0.0.1:4178'})
 const page=await ctx.newPage()
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 try{
  await page.addInitScript(({key,q})=>localStorage.setItem(key,JSON.stringify({quality:q})),{key:keys.settings,q:quality})
  const start=performance.now()
  await ready(page)
  const bootMs=performance.now()-start
  await rendered(page)
  if((await state(page)).settings.quality!==quality)throw Error('Quality was not applied')
  await page.locator('#enter').click()
  await page.waitForFunction(()=>window.studyState.seconds>.78)
  const config=await page.evaluate(readFileSync('scripts/frame-meter.js','utf8')) as {graphics:string,buffer:number[]}
  console.log(quality,config)
  await walk(page,'z',26.20,true,55000)
  await page.keyboard.press('e')
  await walk(page,'z',16.43,true,18000)
  await page.keyboard.press('e')
  await page.waitForFunction(()=>window.studyState.pod.from===1&&window.studyState.pod.phase==='docked/open',null,{timeout:45_000})
  await walk(page,'z',3.84)
  await page.waitForTimeout(1850)
  await walk(page,'z',5.5,false)
  await walk(page,'x',5.1,false)
  await walk(page,'z',-4.5)
  await page.keyboard.press('e')
  await page.waitForFunction(()=>window.studyState.seat==='SEAT-L'&&!window.studyState.transfer)
  await page.waitForTimeout(3800)
  if(!(await state(page)).seat)throw Error('Missed left seat')
  await page.locator('#reel').selectOption('crossing')
  await page.waitForFunction(()=>window.studyState.timeline.ride?.phase==='travelling'&&window.studyState.timeline.time>5)
  if(!(await state(page)).seat)throw Error('Leaving the chair during playback')
  const data:Frame[]=await page.evaluate(()=>Reflect.get(window,'endMeter')())
  const {ids,groups,...estimate}=await page.evaluate(()=>Reflect.get(window,'studyInventory'))
  const unique=new Set<string>(),duplicates=new Set<string>()
  for(const id of ids){if(unique.has(id))duplicates.add(id);unique.add(id)}
  if(duplicates.size)throw Error('Repeated component IDs '+[...duplicates].join(', '))
  if(quality==='High'){
   writeFileSync(out+'/assembly.json',JSON.stringify({signature,groups,parts:[...unique].sort(),duplicates:[...duplicates]},null,2)+'\n')
  }
  if(errors.length)throw Error(errors.join('\n'))
  const stages=Object.fromEntries([...new Set(data.map(a=>a[1]))].map(area=>[area,summarize(data.filter(a=>a[1]===area))]))
  const masked=!config.graphics||/^(WebKit WebGL|WebGL Renderer|Generic Renderer|WebGL|ANGLE|Unknown)$/i.test(config.graphics)
  const hardware=!masked&&!/swiftshader|llvmpipe|software|lavapipe|Microsoft Basic Render|WARP|softpipe/i.test(config.graphics)
  const version=browser.version(),game=JSON.parse(readFileSync('package.json','utf8'))
  const result={date:new Date().toISOString(),method:'Playwright Chromium headless. Wall intervals measured with performance.now at animation callbacks, after first walk frame and 0.78 seconds settling. No trace or screenshots. New page for each quality. GPU commands may complete asynchronously. Closed gate, transit, machine stop, two automatic doors, the complete seating movement, 3.8 seconds of the pendulum and selection plus five seconds of the personal replay included.',
   signature,machine,browser:'Chromium '+version,platform,version:game.version,dependencies:game.dependencies,hardware,
   quality,viewport,...config,estimate,bootMs:Math.round(bootMs),overall:summarize(data),stages,errors}
  console.log(result.overall)
  writeFileSync(out+'/'+quality+'.json',JSON.stringify(result,null,2)+'\n')
  writeFileSync(out+'/'+quality+'.csv','intervalMs,room,drawCalls,triangles,textures,geometries,programs\n'+data.map(a=>a.join(',')).join('\n')+'\n')
 }finally{await browser.close()}
}
const names=process.argv.slice(2)
for(const quality of (names.length?names:['Low','High','Cinematic']))await run(quality as Preset)
