/** An optional local round trip, never part of the production build.
 * Exercise the actual file selector offline. No log, screenshot, trace,
 * stored preview, clip or cache contains a line of the supplied text. */
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {chromium,firefox,webkit} from '@playwright/test'
import {reading,verifyReading} from './reading.mjs'
import {guidePath} from './reading-report.mjs'
const [flag,path,...engines]=process.argv.slice(2)
if(flag!=='--text'||!path)throw Error('Expected --text <private text file> [chromium firefox webkit]')
const bytes=readFileSync(path)
verifyReading(reading,bytes)
const expected=bytes.toString('utf8').replace(/\r?\n$/,'').split(/\r?\n/)
for(const name of engines.length?engines:['chromium']){
 const type={chromium,firefox,webkit}[name]
 assert.ok(type,'Unknown browser')
 const browser=await type.launch()
 try{
  const page=await browser.newPage()
  await page.context().setOffline(true)
  let errors=0,unexpected=0
  page.setDefaultTimeout(8500)
  const file=pathToFileURL(resolve(guidePath)).href
  page.on('pageerror',()=>errors++)
  page.on('request',r=>{
   if(r.url().split('#')[0]!==file&&!r.url().startsWith('data:'))unexpected++
  })
  await page.goto(file+'#T1-GAP')
  await page.click('#T1-GAP footer button')
  const input=page.locator('#pair-file')
  const pair=()=>input.setInputFiles({name:'local.txt',mimeType:'text/plain',buffer:bytes})
  const lines=page.locator('#private-lines')
  const count=async()=>lines.locator('[data-n]').count()
  await pair()
  await lines.waitFor()
  assert.equal(await count(),9)
  await page.click('#private-actions button')
  assert.equal(await count(),13)
  assert.equal(await lines.locator('.hit').count(),9)
  await page.click('#pair-close')
  await page.waitForFunction(()=>!document.getElementById('private-lines').childNodes.length)
  // Test a guarded passage without enabling sensitive notes.
  await page.goto(file+'#L979')
  await page.click('#window .chip.visual')
  assert.equal(await count(),0)
  await page.click('#private-actions button')
  assert.equal(await count(),1)
  assert.ok(await page.isChecked('#spoiler'))
  await page.click('#pair-close')
  await page.click('#reset')
  // Check every numbered selection against the original lines. Never print
  // expected or actual words in the assertion report, even on a mismatch.
  let total=0
  for(const cue of reading.cues){
   const btn=page.locator('#'+cue.id+' footer button')
   await btn.click()
   const rows=await lines.evaluate(el=>Array.from(el.querySelectorAll('div[data-n]'),
    e=>[Number(e.dataset.n),e.querySelector('span').textContent]))
   const indices=cue.lines.flatMap(([a,b])=>Array.from({length:b-a+1},(_,j)=>a+j))
   assert.deepEqual(rows.map(r=>r[0]),indices,cue.id+' line numbers')
   for(const [i,value] of rows)assert.ok(value===expected[i-1],cue.id+' text mismatch at line '+i)
   total+=rows.length
   await page.click('#pair-close')
  }
  for(const [width,height] of [[320,568],[390,844],[844,390],[1440,940]]){
   await page.setViewportSize({width,height})
   await page.click('#T1-LAYERS footer button')
   const clipped=await page.locator('#reader').evaluate(el=>[el,el.querySelector('#private-lines')].some(n=>n.scrollWidth>n.clientWidth+1))
   assert.equal(clipped,false,'Line view at '+width)
   await page.click('#pair-close')
  }
  await page.click('#forget-local')
  await page.click('#T1-GAP footer button')
  assert.equal(await count(),0)
  assert.ok(await page.isVisible('#pair-pick'))
  await pair();await lines.waitFor()
  await page.click('#drop-text')
  assert.equal(await count(),0)
  assert.ok(!await page.isVisible('#reader-status'))
  assert.equal(await input.evaluate(el=>el.files.length),0)
  await pair();await lines.waitFor()
  await page.reload()
  assert.equal(await count(),0)
  assert.ok(!await page.isVisible('#reader-status'))
  assert.equal(errors,0)
  assert.equal(unexpected,0)
  console.log(name,browser.version(),reading.cues.length,'findings,',total,'cited line occurrences verified, no external requests or saved text')
 }finally{await browser.close()}
}
