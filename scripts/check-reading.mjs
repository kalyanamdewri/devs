import assert from 'node:assert/strict'
import {resolve} from 'node:path'
import {mkdirSync,readFileSync} from 'node:fs'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {guidePath,readingReport} from './reading-report.mjs'
import {reading,context} from './reading.mjs'
import {buildId} from './build-id.mjs'

const read=file=>JSON.parse(readFileSync(file))
const {areas}=read('research/reading-guide.json')
const reports=['reports/reading.html',guidePath]
const prefix='output/playwright/scratch/e3'
const sensitive=reading.cues.filter(c=>c.spoiler).map(c=>c.id)
const total=reading.cues.length
export function checkGuideFiles(signature=buildId(),standalonePath=guidePath){
 for(const [idx,f]of [reports[0],standalonePath].entries()){
  const html=readFileSync(f,'utf8')
  assert.ok(html===readingReport(signature,!!idx),'Stale guide '+f)
  assert.equal((html.match(/data:image\/jpeg;base64,/g)??[]).length,idx*(areas.length+4),'Only authored captures may be included')
  assert.ok(!/<script[^>]+src=/i.test(html))
 }
}
export async function checkGuide(page,standalone=false,pictures=false){
 const failures=[]
 const url=pathToFileURL(resolve(reports[+standalone])).href
 const allowed=new Set(standalone?[]:[
  ...areas.map(a=>'views/'+a.view+'.jpg'),
  ...read('output/playwright/portal-depth/manifest.json').views.map(v=>'portal-depth/'+v.camera.key+'.jpg')
 ].map(f=>pathToFileURL(resolve('output/playwright',f)).href))
 page.setDefaultTimeout(7000)
 page.on('pageerror',e=>failures.push(e.message))
 page.on('console',m=>{if(m.type()==='error')failures.push(m.text().slice(0,240))})
 page.on('request',r=>{
  const path=r.url().split('#')[0]
  if(path!==url&&!path.startsWith('data:')&&!allowed.has(path))failures.push('Unexpected request '+path.slice(0,120))
 })
 if(standalone)await page.context().setOffline(true)
 const visibleCount=async()=>page.locator('#records article').count()
 const shown=async()=>page.locator('#records article').evaluateAll(c=>c.map(a=>a.id))
 const scroll=async id=>page.locator('#'+id).evaluate(el=>el.scrollIntoView({block:'start'}))
 const layout=async(label)=>{
  const size=await page.evaluate(()=>[document.documentElement.scrollWidth,innerWidth])
  assert.ok(size[0]<=size[1]+1,'Page wider than viewport at '+label+' '+size)
  if(pictures&&label)await page.screenshot({path:prefix+'/guide-'+label+'.png'})
 }
 await page.goto(url)
 assert.deepEqual(failures,[],'Guide initialization failed · '+failures.join(', '))
 assert.equal(await visibleCount(),total-sensitive.length)
 assert.deepEqual((await shown()).filter(id=>sensitive.includes(id)),[])
 assert.equal(await page.locator('#intervals button').count(),reading.episodes[0].windows.length)
 assert.equal(await page.locator('#models button[aria-pressed=true]').count(),1)
 await page.locator('#ride').press('Home')
 assert.match(await page.locator('#travel').innerText(),/^0\.00/)
 await page.locator('#ride').press('End')
 assert.match(await page.locator('#travel').innerText(),/^4\.47/)
 await page.locator('#models button').nth(1).click()
 assert.match(await page.locator('#measures').innerText(),/6\.2657/)
 assert.match(await page.locator('#travel').innerText(),/^3\.42/)
 await page.locator('#models button').nth(2).click()
 assert.match(await page.locator('#measures').innerText(),/8\.2750/)
 await page.locator('#models button').nth(0).click()
 await page.locator('#shell').uncheck()
 assert.equal(await page.locator('#cut').innerHTML().then(s=>s.includes('Concrete envelope')),false)
 await page.locator('#shell').check()
 assert.match(await page.locator('#cut').innerHTML(),/60\.75 m/)
 await page.locator('#fit-audit summary').click()
 assert.match(await page.locator('#scores').innerText(),/11\.62/)
 await page.locator('#fit-audit summary').click()
 for(const a of areas){
  await page.locator('#zone').selectOption(a.id)
  assert.equal(await page.locator('#room-name').textContent(),a.title)
  await page.locator('#room-frame').evaluate(async e=>{await e.decode();if(e.naturalWidth<600)throw Error('Unusable render')})
  assert.equal(await page.locator('#visual-refs button').count(),a.refs.length)
  assert.equal(await page.locator('#cue-refs a').count(),a.cues.length)
  assert.equal(await page.isVisible('#depth-study'),a.id==='berth')
  const measured=['shell','front','side','back','tunnel','returns','span','crossing','cabin','berth','floor','row','bench','screen','sightline'].includes(a.id)
  assert.equal(await page.isVisible('#alignment'),measured)
  if(measured){
   await page.click('#alignment')
   assert.ok(await page.isVisible('#landmarks'))
   assert.ok((await page.locator('#landmarks circle').count())>=5)
   await page.click('#enlarge')
   await page.locator('#detail img').evaluate(e=>e.decode())
   assert.ok(await page.isVisible('#detail .marks'))
   const pick=page.locator('#point-pick')
   const offset=await pick.locator('option[value="checks"]').count()
   const n=await pick.locator('option').count()
   assert.ok(n>=6,'No individual points for '+a.id)
   if(offset){
    await pick.selectOption('checks')
    assert.ok((await page.locator('#detail .marks rect').count())>=2)
   }
   const groups=await pick.locator('option[value^="set-"]').count()
   assert.equal(groups,['front','span','row'].includes(a.id)?2:a.id==='tunnel'?3:0)
   for(let i=0;i<groups;i++){
    await pick.selectOption('set-'+i)
    const message=await page.innerText('#point-info')
    assert.match(message,/\d+ points · \d+\.\d\d px RMS/)
    if(a.id==='tunnel'&&i===1)assert.match(message,/5\.37 px/)
    if(a.id==='span')assert.match(message,i?/9\.34 px/:/3\.61 px/)
    if(a.id==='row'&&i===1)assert.match(message,/6 points/)
    if(a.id==='front'&&i===1)assert.match(message,/27 points/)
   }
   await pick.selectOption({index:1+offset+groups})
   const current=await page.locator('#point-info').textContent()
   assert.match(current,/source \(.+?\)\s+→\s+model \(.+?\) · \d+\.\d\d px/)
   assert.equal(await page.locator('#detail .marks circle').count(),offset&&current?.startsWith('Reserved')?2:4)
   await pick.selectOption({index:n-1})
   assert.notEqual(await page.locator('#point-info').textContent(),current)
   await page.click('#over-key button')
   await pick.waitFor({state:'hidden'})
   assert.ok(!await page.isVisible('#detail .marks'))
   await page.keyboard.press('Escape')
   assert.ok(!await page.isVisible('#landmarks'))
  }
 }
 await page.click('#next');assert.equal(await page.inputValue('#zone'),areas[0].id)
 await page.click('#prev');assert.equal(await page.inputValue('#zone'),areas.at(-1).id)
 await page.click('#enlarge')
 await page.locator('#detail img').evaluate(e=>e.decode())
 await page.keyboard.press('Escape')
 await page.locator('#visual-refs button').first().click()
 assert.match(await page.innerText('#detail-body'),/confidence/i)
 await page.click('#close')
 let passages=0
 for(const ep of reading.episodes){
  await page.locator('#episode-tabs button').nth(ep.episode-1).click()
  const n=await page.locator('#intervals button').count()
  assert.equal(n,ep.windows.length);passages+=n
 }
 assert.equal(passages,68)
 await page.locator('#intervals button').first().click()
 assert.ok((await page.innerText('#window')).includes('Plot-sensitive'))
 await page.locator('#spoiler').check()
 assert.ok(!(await page.innerText('#window')).includes('Plot-sensitive'))
 await page.click('#reset')
 assert.equal(await visibleCount(),total)
 await page.locator('#mode button').nth(1).click()
 assert.equal(await visibleCount(),reading.cues.filter(c=>c.includeInApp).length)
 await page.locator('#mode button').nth(2).click()
 assert.equal(await visibleCount(),reading.cues.filter(c=>!c.includeInApp).length)
 await page.locator('#spoiler').uncheck();await page.click('#reset')
 await page.fill('#line','276')
 assert.deepEqual((await shown()).sort(),['T1-GAP','T1-LAYERS'])
 await page.fill('#line','4713')
 assert.equal(await visibleCount(),0)
 for(const bad of ['4714','276.5','0']){
  await page.fill('#line',bad)
  assert.match(await page.innerText('#window'),/whole line/)
 }
 await page.click('a[href="#L2367"]')
 await page.waitForSelector('#context[open]')
 assert.match(await page.innerText('#context'),/between histories/)
 assert.equal(await visibleCount(),0)
 assert.equal(await page.inputValue('#line'),'2367')
 await page.click('#reset')
 await page.click('a[href="#L2367"]')
 assert.equal(await page.inputValue('#line'),'2367')
 for(const [number,phrase] of [[1844,/head movement/],[4221,/either setting/]]){
  await page.click('a[href="#L'+number+'"]')
  await page.waitForFunction(n=>document.getElementById('line').value===String(n),number)
  assert.match(await page.innerText('#context'),phrase)
 }
 // A protected passage and a protected note inside an ordinary passage.
 for(const [number,phrase] of [[979,/bedroom/],[388,/second computer/]]){
  await page.goto(url+'#L'+number)
  await page.waitForFunction(n=>document.getElementById('line').value===String(n),number)
  assert.doesNotMatch(await page.textContent('#window'),phrase)
  await page.click('#context button')
  assert.match(await page.innerText('#context'),phrase)
  await page.locator('#spoiler').uncheck()
  assert.doesNotMatch(await page.textContent('#window'),phrase)
 }
 await page.locator('#spoiler').check()
 const checked=await page.evaluate(groups=>{
  const field=document.getElementById('line')
  let count=0
  for(const g of groups)for(const line of g.lines){
   field.value=String(line)
   field.dispatchEvent(new Event('input'))
   const detail=document.querySelector('#context[open]')
   if(!detail?.textContent.includes(g.note)||document.querySelector('#records article'))
    throw Error('Failed to distinguish exact note from primary finding at '+line)
   count++
  }
  return count
 },context.groups)
 assert.equal(checked,337)
 await page.locator('#spoiler').uncheck()
 await page.click('#reset')
 await page.fill('#search','headphones')
 assert.ok((await shown()).includes('T4-PHONES'))
 await page.click('#reset')
 await page.selectOption('#subject','Structure')
 await page.selectOption('#episode','1')
 await page.selectOption('#object','CHAMBER')
 assert.ok((await shown()).includes('T1-GAP'))
 await page.click('#reset')
 await page.goto(url+'#T1-GAP')
 await page.waitForFunction(()=>document.querySelectorAll('#records article').length===1)
 assert.deepEqual(await shown(),['T1-GAP'])
 await page.click('#T1-GAP footer button')
 assert.equal(await page.locator('#pair-choice button').count(),5)
 assert.match(await page.innerText('#reader-prelude'),/L275–283/)
 assert.equal(await page.locator('#private-lines').isVisible(),false)
 // Correct line count and headings alone cannot validate the location of cues.
 const wrong=Array(reading.source.lines).fill('example')
 for(const ep of reading.episodes)wrong[ep.lines[0]-1]='S01E0'+ep.episode
 await page.setInputFiles('#pair-file',{name:'misaligned.txt',mimeType:'text/plain',buffer:Buffer.from(wrong.join('\n'))})
 await page.waitForFunction(()=>document.getElementById('pair-state').textContent.includes('does not match'))
 assert.equal(await page.locator('#private-lines').textContent(),'')
 for(const size of [23,2*1024*1024+1]){
  await page.setInputFiles('#pair-file',{name:'other.txt',mimeType:'text/plain',buffer:Buffer.alloc(size,65)})
  await page.waitForFunction(()=>document.getElementById('pair-state').textContent.includes('does not match'))
  assert.equal(await page.locator('#private-lines').textContent(),'')
  assert.equal(await page.locator('#reader-status').isVisible(),false)
 }
 await page.locator('#pair-choice button').nth(2).click()
 await page.locator('#pair-frame').evaluate(img=>img.decode())
 assert.match(await page.locator('#pair-frame').getAttribute('alt'),/landings/)
 await page.click('#pair-visit')
 await page.waitForFunction(()=>document.getElementById('zone').value==='crossing')
 assert.equal(await page.locator('#reader').isVisible(),false)
 await page.goto(url+'#T8-END')
 await page.waitForSelector('.lock')
 assert.equal(await visibleCount(),0)
 await page.click('.lock button')
 assert.deepEqual(await shown(),['T8-END'])
 await page.locator('#spoiler').uncheck()
 assert.equal(await visibleCount(),0)
 await page.click('#reset')
 await page.goto(url+'#view-bench')
 await page.waitForFunction(()=>document.querySelector('#zone').value==='bench')
 assert.match(await page.innerText('#measure-note'),/735 px/)
 await page.click('#alignment')
 await page.selectOption('#zone','row')
 await page.locator('#episode-tabs button').first().click()
 for(const [width,height] of [[1440,940],[1024,768],[844,390],[390,844],[320,568]]){
  await page.setViewportSize({width,height})
  await page.goto(url+'#T1-GAP')
  await page.click('#T1-GAP footer button')
  await page.locator('#pair-frame').evaluate(img=>img.decode())
  const overflow=await page.locator('#reader').evaluate(d=>d.scrollWidth-d.clientWidth)
  assert.ok(overflow<=1,'Pairing dialog too wide at '+width)
  await layout(width===1440||width===390?'pair-'+width:'')
  await page.keyboard.press('Escape')
  await page.selectOption('#zone','berth')
  await page.click('#depth-study')
  await page.click('#depth-dimensions')
  for(const [k,score] of ['72.4','35.7','11.5','11.3'].entries()){
   await page.locator('#lens-choices button').nth(k).click()
   await page.locator('#lens-image').evaluate(async img=>{
    await img.decode()
    if(img.naturalWidth!==1330||img.naturalHeight!==665)throw Error('Lens trial frame size')
    if(img.closest('dialog').scrollWidth>img.closest('dialog').clientWidth+1)throw Error('Lens trial overflows')
   })
   assert.ok((await page.innerText('#lens-result')).includes(score+' px RMS'))
   assert.deepEqual(await page.locator('#lens-result table tr').nth(1).locator('td').allTextContents(),['227',['124','178','210','210'][k]])
   assert.equal(await page.locator('#detail .marks path').count(),60)
   if(k===2)await layout(width===1440||width===390?'depth-'+width:'')
  }
  await page.click('#depth-dimensions')
  assert.equal(await page.locator('#detail .marks path').count(),0)
  await page.keyboard.press('Escape')
  await page.selectOption('#zone','row')
  await page.click('#enlarge')
  await page.locator('#detail img').evaluate(e=>e.decode())
  const diff=await page.locator('#detail img').evaluate(img=>{
   const a=img.getBoundingClientRect(),b=img.nextElementSibling.getBoundingClientRect()
   return Math.max(...['x','y','width','height'].map(k=>Math.abs(a[k]-b[k])))
  })
  assert.ok(diff<1,'The marks have detached from the image at '+width)
  await layout(width===1440||width===390?'marks-'+width:'')
  await page.keyboard.press('Escape')
  for(const k of ['start','section','room','plan','episodes','index']){
   await scroll(k);await layout(width===1440||width===390?k+'-'+width:'')
  }
 }
 assert.deepEqual(failures,[])
 console.log(standalone?'Offline guide':'Linked guide',areas.length,'studies,',passages,'passages,',total,'notes,',checked,'context lines, 5 viewports. All passed.')
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 mkdirSync(prefix,{recursive:true})
 checkGuideFiles()
 const browser=await chromium.launch()
 try{
  for(const mode of [false,true]){
   const page=await browser.newPage()
   await checkGuide(page,mode,mode)
   await page.close()
  }
 }finally{await browser.close()}
}
