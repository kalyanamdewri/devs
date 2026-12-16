// Start npm run dev on loopback first. --report also records a successful run.
import {devOrigin} from './ports.mjs'
import {chromium} from '@playwright/test'
import {createHash} from 'node:crypto'
import {readFileSync,writeFileSync} from 'node:fs'
import {strict as assert} from 'node:assert'
import {launchOptions} from './renderer.mjs'

const flags=process.argv.slice(2)
if(flags.length&&flags.join(' ')!=='--report')throw Error('Usage: node scripts/signal-study.mjs [--report]')
const origin=devOrigin
const manifest=()=>Object.fromEntries([
 'scripts/signal-study.mjs','scripts/renderer.mjs','tests/study/signal.ts','package-lock.json',
 'src/systems/projection.ts','src/systems/timeline.ts','src/systems/media.ts','src/systems/audio-space.ts',
 'src/visual/kit.ts','src/visual/materials.ts','src/visual/reconstruction.ts','src/visual/spill.ts','src/world/tabletop.ts'
].map(name=>[name,createHash('sha256').update(readFileSync(name)).digest('hex')]))
const inputs=manifest(),issues=[]
const browser=await chromium.launch(launchOptions)
try{
 const page=await browser.newPage({viewport:{width:640,height:320},serviceWorkers:'block'})
 page.on('pageerror',e=>issues.push(String(e)))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 await page.route('**/*',r=>{
  const u=new URL(r.request().url())
  if(u.origin!==origin){issues.push('Nonlocal request blocked');return r.abort()}
  if(u.pathname==='/signal-study.html')return r.fulfill({
   contentType:'text/html',body:'<!doctype html><meta charset="utf-8"><title>Isolated projection study</title>'
  })
  return r.continue()
 })
 await page.goto(origin+'/signal-study.html')
 const data=await page.evaluate(async()=>{
  const {signalStudy}=await import('/tests/study/signal.ts')
  return signalStudy()
 })
 assert.deepEqual(issues,[])
 assert.deepEqual(manifest(),inputs,'Inputs changed during signal study')
 const report={
  fixture:'Isolated WebGL2 projection on loopback Vite with a generated PNG. No episode media.',
  comparison:'All opaque pixels. Changed counts any RGB difference. Peak and MAE use 8-bit channel levels.',
  browser:'Chromium '+browser.version(),platform:process.platform,
  inputs,...data
 }
 console.table(data.results)
 console.log('Passed',Object.keys(data.results).length,'comparisons from',data.captures,'captures on',data.gpu)
 if(flags.length){
  writeFileSync('reports/signal-study.json',JSON.stringify(report,null,2)+'\n')
  console.log('Saved reports/signal-study.json')
 }
}finally{await browser.close()}
