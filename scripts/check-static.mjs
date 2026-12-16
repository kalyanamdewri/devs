/** Validate an unpacked static site independently of Vite.
 * Default mode also requires the matching complete release evidence.
 * For a throwaway build use CANDIDATE_SITE=output/playwright/scratch/...
 * to exercise the same content and hosting checks before reports exist. */
import assert from 'node:assert/strict'
import {createServer} from 'node:http'
import {once} from 'node:events'
import {existsSync,readFileSync} from 'node:fs'
import {readingReport} from './reading-report.mjs'
import {alignedViews} from './upgrade-report.mjs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {launchOptions} from './renderer.mjs'
import {checkUpgrade} from './check-upgrade.mjs'
import {digest,inspectSite,limits,read,transfer} from './asset-check.mjs'
import {budget,siteChecks,imageRecord,signedReport} from './asset-check-budget.mjs'

/** Rebuilding the public entry does not refresh the attribution manifest.
 * Check authored source, generated maps and notices against their own
 * digests, including the input files kept out of the browser package. */
function verifyAssets(){
 const paths=new Map()
 const visit=record=>{
  if(!record||typeof record!=='object')return
  if(record.path&&record.sha256){
   const key=record.path
   assert.match(key,/^[a-zA-Z0-9_./-]+$/)
   assert.ok(!key.startsWith('/')&&!key.includes('..')&&!key.includes('local-reference'))
   if(!paths.has(key)){
    const data=readFileSync(key)
    paths.set(key,{bytes:data.length,sha256:digest(data)})
   }
   const actual=paths.get(key)
   assert.equal(actual.sha256,record.sha256,'Stale asset digest for '+key)
   if(record.bytes!==undefined)assert.equal(actual.bytes,record.bytes,'Wrong asset size for '+key)
  }
  for(const value of Object.values(record))visit(value)
 }
 visit(read('research/assets.json'))
 for(const key of ['src/visual/entry-volume.ts','src/world/grove.ts','src/systems/projection.ts'])assert.ok(paths.has(key),'Missing asset source '+key)
 console.log(paths.size,'asset paths verified against the source manifest')
}
function releaseEvidence(site){
 verifyAssets()
 const {html}=alignedViews(site.signature)
 assert.ok(readFileSync('reports/reading.html','utf8')===readingReport(site.signature),'Stale linked spatial guide')
 assert.ok(readFileSync('reports/upgrade.html','utf8')===html,'Stale V2/V3 viewer')
 const signed=file=>signedReport(file,site.signature)
 const saved=signed('reports/budgets.json')
 const live=budget(site)
 assert.deepEqual(saved.limits,limits,'Budget limits changed')
 assert.ok(saved.pass&&saved.checks.every(c=>c.ok)&&live.pass,'Release exceeds a budget')
 // Different zlib versions may produce slightly different gzip sizes.
 // The bytes, packaged paths, classifications and transfer arithmetic must agree.
 const identity=files=>files.map(({gzip,...rest})=>rest)
 assert.deepEqual(identity(saved.files),identity(live.files),'Package inventory changed')
 const recomputed=transfer(saved.files)
 assert.deepEqual(saved.totals,recomputed.totals)
 assert.deepEqual(saved.bytes,recomputed.bytes)
 assert.deepEqual(saved.checks,[...siteChecks(recomputed),...live.checks.slice(siteChecks(site).length)])
 assert.deepEqual(saved.perf,live.perf,'Benchmark and budget disagree')
 assert.deepEqual(saved.startup,live.startup,'Recorded startup passes differ')
 const boxes=read('reports/box-study.json')
 assert.deepEqual(boxes.errors,[])
 assert.equal(boxes.shots.length,32)
 assert.equal(new Set(boxes.shots.map(s=>s.view)).size,32)
 for(const file of ['scripts/box-study.mjs','tests/study/geometry.ts','tests/study/slice.ts','src/visual/entry-volume.ts','src/visual/portals.ts','src/world/transport.ts','public/lighting/diffuse.bin']){
  assert.equal(boxes.inputs[file],digest(readFileSync(file)),'Stale visibility study '+file)
 }
 assert.ok(boxes.shots.some(s=>s.all.calls-s.filtered.calls>50))
 for(const s of boxes.shots){
  assert.ok(s.width===1280&&s.height===720&&s.all.calls>=s.filtered.calls&&s.all.triangles>=s.filtered.triangles)
  for(const pass of [s.all,s.filtered])assert.equal(pass.calls,Object.values(pass.eyes).reduce((a,b)=>a+b,0))
  for(const result of [s.delta,s.repeat])assert.ok(result.changed<=64&&result.peak<=8&&result.mean<.00025,s.view)
 }
 const night=signed('reports/performance/evening.json')
 const csv=readFileSync('reports/performance/evening.csv','utf8')
 assert.equal(night.sha256,digest(csv))
 assert.equal(night.driver,digest(readFileSync('scripts/evening.ts')))
 assert.equal(night.meter,digest(readFileSync('scripts/evening-meter.js')))
 assert.ok(night.night&&night.quality==='High'&&night.rescues===0)
 assert.ok(night.bootMs>0&&night.estimate.estimatedMiB<=limits.estimatedGraphicsMiB.High)
 assert.deepEqual(night.errors,[])
 const samples=csv.trim().split('\n').slice(1).map(line=>line.split(','))
 assert.equal(night.overall.frames,samples.length)
 for(const stage of ['GROVE','ORBIT','RIDER','SIDE','LAB','SEAT'])assert.ok(night.stages[stage].frames>12)
 const split=Object.groupBy(samples,v=>v[1])
 assert.deepEqual(Object.keys(split).sort(),Object.keys(night.stages).sort())
 for(const [stage,rows] of Object.entries({...split,TOTAL:samples})){
  const result=stage==='TOTAL'?night.overall:night.stages[stage]
  assert.equal(rows.length,result.frames)
  const dt=rows.map(v=>+v[0]).sort((a,b)=>a-b)
  const time=dt.reduce((a,b)=>a+b,0)
  assert.equal(result.seconds,+(time/1000).toFixed(2))
  assert.equal(result.meanFps,+(1000*rows.length/time).toFixed(2))
  for(const p of [50,95,99])assert.equal(result['msP'+p],+dt[Math.floor((rows.length-1)*(p/100))].toFixed(2))
  assert.equal(result.worstMs,+dt.at(-1).toFixed(2))
  assert.equal(result.over50ms,dt.filter(t=>t>50).length)
  assert.equal(result.maxDrawCalls,Math.max(...rows.map(v=>+v[2])))
  assert.equal(result.maxTriangles,Math.max(...rows.map(v=>+v[3])))
  assert.ok(result.maxDrawCalls<=limits.walkDraws&&result.maxTriangles<=limits.triangles)
 }
 const assembly=signed('reports/performance/assembly.json')
 assert.deepEqual(assembly.duplicates,[])
 assert.equal(new Set(assembly.parts).size,assembly.parts.length,'Duplicate scene IDs')
 assert.equal(assembly.parts.length,signed('reports/performance/High.json').estimate.count.ids)
 for(const engine of ['webkit','firefox']){
  const report=signed('reports/engines/'+engine+'.json')
  assert.deepEqual(report.errors,[])
  assert.ok(report.log.length>=7)
  assert.ok(report.log.some(s=>s.state.seat&&s.state.timeline.ride?.phase==='travelling'&&s.state.pod.phase==='docked/open'))
  for(const row of report.log){
   assert.match(row.key,/^[\w-]+$/)
   assert.equal(row.image,'output/playwright/engines/'+engine+'/'+row.key+'.jpg')
   imageRecord(row.image,row)
   assert.equal(row.state.rescues,0)
  }
  assert.ok(report.log.some(s=>s.state.pod.riding&&s.state.third&&s.state.pod.phase==='travelling'))
 }
 const tests=signed('reports/test-results.json')
 assert.ok(tests.simulation.total>0&&tests.simulation.passed===tests.simulation.total&&!tests.simulation.failed)
 assert.ok(tests.browser.cases.length&&tests.browser.cases.every(t=>t.status==='passed'))
 assert.deepEqual(tests.paths.map(t=>t.name).sort(),['journey','recovery','service'])
 const checkpoints=[]
 for(const run of tests.paths){
  assert.equal(run.rescues,0)
  assert.equal(run.root,'output/playwright/'+run.name)
  assert.equal(run.images.length,run.checkpoints.length)
  for(const [i,item] of run.images.entries()){
   assert.match(item.file,/^[\w-]+\.png$/)
   assert.equal(item.file,run.checkpoints[i]+'.png')
   imageRecord(run.root+'/'+item.file,item)
  }
  checkpoints.push(...run.checkpoints)
 }
 assert.ok(checkpoints.includes('01-basin')&&checkpoints.includes('05-rear-aisle'))
 assert.ok(checkpoints.includes('04-second-return'))
 assert.ok(checkpoints.includes('03b-station'))
 assert.ok(checkpoints.includes('01b-looking-down')&&checkpoints.includes('03a-hand'))
 assert.ok(checkpoints.includes('01b-window-seat')&&checkpoints.includes('01c-chair'))
 assert.ok(checkpoints.includes('02b-sideways'))
 assert.ok(checkpoints.includes('14b-crossing'))
 assert.ok(checkpoints.includes('07b-side')&&checkpoints.includes('16b-side'))
 console.log('Release evidence and asset hashes match the static fingerprint.',site.signature)
 return checkpoints
}

async function inspectReports(page,site,checkpoints,failures){
 const study=pathToFileURL(resolve('reports/comparison.html')).href
 await page.goto(study)
 const count=await page.locator('article').count()
 const paired=await page.evaluate(()=>({
  left:[...document.querySelectorAll('img.source')].filter(i=>i.naturalWidth>0).length,
  missing:[...document.querySelectorAll('figure p')].filter(p=>!p.hidden).length,
  right:[...document.querySelectorAll('img.render')].filter(i=>i.naturalWidth>0).length,
  notes:document.querySelectorAll('dl').length,parts:document.querySelectorAll('dt').length,
  available:[...document.querySelectorAll('img.source')].map(i=>decodeURIComponent(new URL(i.src).pathname))
 }))
 assert.equal(count,Object.keys(site.ledger.limits).length)
 assert.deepEqual((await page.locator('article').evaluateAll(list=>list.map(e=>e.id))).sort(),Object.keys(site.ledger.limits).sort())
 assert.equal(paired.left,paired.available.filter(p=>existsSync(p)).length)
 assert.equal(paired.left+paired.missing,count)
 assert.equal(paired.right,count)
 assert.equal(paired.notes,count)
 assert.equal(paired.parts,count*4)
 await page.locator('nav select').selectOption('wiring')
 await page.waitForURL('**#wiring')
 await page.locator('nav button').click()
 assert.ok(await page.locator('body').evaluate(b=>b.classList.contains('stack')))
 console.log('Reference viewer passed.',paired.right+' renderings,',paired.left+' local references,',paired.missing+' source-link fallbacks,',paired.parts+' notes')
 await page.goto(pathToFileURL(resolve('reports/walk.html')).href)
 assert.equal(await page.locator('#strip button').count(),checkpoints.length)
 assert.ok(await page.evaluate(()=>[...document.querySelectorAll('#strip img')].every(i=>i.naturalWidth>0)))
 await page.keyboard.press('ArrowRight')
 await page.waitForURL('**#01b-looking-down')
 await page.keyboard.press('ArrowRight')
 await page.waitForURL('**#02-visitor')
 await page.locator('#strip button[title="Between the docks"]').click()
 await page.waitForURL('**#07-continuous-trip')
 await page.locator('#name').filter({hasText:'Between the docks'}).waitFor()
 assert.match(await page.locator('#data').innerText(),/Aboard · travelling/)
 await page.locator('#jump').selectOption(String(checkpoints.indexOf('04-second-return')))
 await page.waitForURL('**#04-second-return')
 await page.locator('#name').filter({hasText:'Fourth crossing complete'}).waitFor()
 await page.keyboard.press('ArrowRight')
 await page.waitForURL('**#01-basin')
 await page.locator('#name').filter({hasText:'Water at the basin'}).waitFor()
 for(const [width,height] of [[1350,840],[390,844],[320,568]]){
  await page.setViewportSize({width,height})
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Walk viewer overflow at '+width+' px')
 }
 assert.deepEqual(failures,[])
 console.log('Walking viewer passed.',checkpoints.length,'images, chapter links, mobile widths and recorded midspan state.')
 await page.goto(pathToFileURL(resolve('reports/timing.html')).href)
 await page.locator('#rooms tr').first().waitFor()
 for(const preset of ['evening','Cinematic','Low','High']){
  const report=read('reports/performance/'+preset+'.json')
  await page.getByRole('button',{name:preset==='evening'?'High · Night':preset,exact:true}).click()
  if(preset==='evening'){
   await page.getByRole('button',{name:'Side view',exact:true}).click()
   assert.match(await page.locator('#reading').innerText(),/Side view/)
   assert.match(await page.locator('#route').innerText(),/separate visit/)
   await page.reload()
   await page.getByRole('button',{name:'Desk chair'}).click()
   assert.match(await page.locator('#reading').innerText(),/Desk chair/)
   assert.equal(await page.locator('#csv').getAttribute('href'),'performance/evening.csv')
   const table=page.locator('.scroller')
   await table.evaluate(el=>el.scrollLeft=el.scrollWidth)
   const label=await page.locator('#rooms tr.active td').first().boundingBox()
   assert.ok(label&&label.x>0&&label.x+label.width<page.viewportSize().width)
   await table.evaluate(el=>el.scrollLeft=0)
  }
  assert.ok((await page.locator('#platform').innerText()).includes(report.buffer.join(' × ')))
  assert.equal(await page.locator('#rooms tr').count(),Object.keys(report.stages).length)
  await page.locator('#metric').selectOption('2')
  await page.getByRole('button',{name:'Laboratory'}).click()
  assert.match(await page.locator('#reading').innerText(),/Laboratory/)
  await page.locator('#sample').press('Home')
  assert.match(await page.locator('#reading').innerText(),/Redwoods/)
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Timings overflow')
  await page.setViewportSize({width:1180,height:865})
 }
 assert.deepEqual(failures,[])
 console.log('Timing viewer passed. Day and night data, location sampling, chart controls and mobile layout.')
 await checkUpgrade(page)
}

const candidate=process.env.CANDIDATE_SITE
if(candidate&&process.argv[2])throw Error('Choose candidate mode or an unpacked release, not both.')
const folder=resolve(candidate||process.argv[2]||'dist')
const site=inspectSite(folder)
const caps=siteChecks(site)
console.table(caps)
assert.ok(caps.every(row=>row.ok),'Package exceeds a transfer limit')
const checkpoints=candidate?null:releaseEvidence(site)
const mount='/museum/walk/'
const responses=new Map()
for(const f of site.files)responses.set(mount+f.path,{data:site.data.get(f.path),type:f.type})
responses.set(mount,responses.get(mount+'index.html'))
const http=createServer((req,res)=>{
 const item=responses.get(req.url.split('?')[0])
 if(!item){res.writeHead(404);res.end();return}
 res.writeHead(200,{'Content-Type':item.type,'Content-Length':item.data.length,'X-Content-Type-Options':'nosniff'})
 res.end(item.data)
})
let browser
try{
 http.listen(0,'127.0.0.1')
 await once(http,'listening')
 const base='http://127.0.0.1:'+http.address().port
 browser=await chromium.launch(launchOptions)
 const page=await browser.newPage({viewport:{width:1350,height:840},serviceWorkers:'block'})
 const failures=[],fetched=new Set()
 page.on('pageerror',e=>failures.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&page.url().startsWith(base))failures.push(m.text().slice(0,400))})
 page.on('requestfailed',r=>{if(/^https?:/.test(r.url()))failures.push('Request failed '+r.url())})
 page.on('response',r=>{
  if(!r.url().startsWith('http'))return
  const url=new URL(r.url())
  const f=responses.get(url.pathname)
  if(!r.ok()||!f||r.headers()['content-type']!==f.type)failures.push('Bad response '+r.status()+' '+url.pathname)
  else fetched.add(url.pathname.slice(mount.length)||'index.html')
 })
 await page.route(/^https?:/,route=>{
  const url=route.request().url()
  if(!url.startsWith(base+mount)){failures.push('Off-site or root-relative request '+url);return route.abort()}
  return route.continue()
 })
 await page.goto(base+mount+'?qa=1')
 await page.waitForSelector('body[data-ready="true"]',{state:'attached',timeout:80000})
 await page.waitForFunction(()=>document.body.dataset.ledger&&['ready','fallback'].includes(document.body.dataset.surfaces))
 const status=await page.evaluate(async()=>{
  const families=await Promise.all(['Manrope','Plex'].map(s=>document.fonts.load('14px '+s,'Amaya 01')))
  await document.fonts.ready
  const {surfaces,ledger}=document.body.dataset
  return {surfaces,ledger,fonts:families.map(f=>f.length>0&&f.every(v=>v.status==='loaded'))}
 })
 assert.deepEqual(failures,[])
 assert.deepEqual(status,{surfaces:'ready',ledger:'ready',fonts:[true,true]},'Nested hosting used a fallback')
 const expected=site.files.filter(f=>f.initial).map(f=>f.path).sort()
 assert.deepEqual([...fetched].sort(),expected,'Startup requests and packaged files differ')
 await page.locator('#enter').click()
 await page.keyboard.down('w')
 await page.waitForFunction(()=>window.studyState.pos.z<82)
 await page.keyboard.up('w')
 const start=await page.evaluate(()=>window.studyState)
 assert.equal(start.mode,'walk')
 assert.equal(start.area,'GROVE')
 assert.equal(start.rescues,0)
 assert.ok(start.grounded)
 assert.deepEqual(failures,[])
 console.log('Nested hosting and keyboard walk passed.',start.graphics,site.files.length+' files,',
  fetched.size+' unique startup responses,',site.totals.initialRawMiB+' MiB before text compression')
 if(checkpoints)await inspectReports(page,site,checkpoints,failures)
 else console.log('Candidate site only. Release evidence and report viewers were not checked.')
}finally{
 await browser?.close()
 http.close()
}
