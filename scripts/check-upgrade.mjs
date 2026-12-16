import {chromium} from '@playwright/test'
import assert from 'node:assert/strict'
import {mkdirSync} from 'node:fs'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'

export async function checkUpgrade(page,screens=false,portable=false){
 const failures=[]
 page.on('pageerror',e=>failures.push(e.message))
 const out='output/playwright/scratch'
 if(screens)mkdirSync(out,{recursive:true})
 const url=pathToFileURL(resolve(portable?'release/devs-v3-comparison.html':'reports/upgrade.html')).href
 if(portable){
  await page.context().setOffline(true)
  page.on('request',r=>{
   const path=r.url().split('#')[0]
   if(path!==url&&!/^(blob:|data:)/.test(path))failures.push('Unexpected request '+path)
  })
 }
 await page.goto(url)
 assert.equal(await page.locator('#strip button').count(),47)
 const choose=async id=>{
  await page.locator('#views').selectOption(id)
  await page.waitForURL(url+'#'+id)
  await page.waitForFunction(key=>document.querySelector('#second img').dataset.view===key,id)
  const path=await page.locator('#second img').getAttribute('src')
  assert.ok(portable?path.startsWith('blob:'):path.endsWith('/'+id+'.jpg'))
  await page.evaluate(async()=>Promise.all([...document.querySelectorAll('.photo img[src]')].map(img=>img.decode())))
 }
 const inspect=async(name='')=>{
  await page.waitForFunction(()=>document.querySelector('#box').clientWidth>0)
  const values=await page.evaluate(()=>{
   const photos=[...document.querySelectorAll('.photo img[src]')].filter(e=>e.clientWidth>0)
   const ratios=photos.map(p=>Math.abs(p.clientWidth-p.clientHeight*p.naturalWidth/p.naturalHeight))
   return {count:photos.length,overflow:document.documentElement.scrollWidth-innerWidth,ratios,missing:!document.querySelector('#error').hidden}
  })
  assert.ok(values.overflow<=1&&values.count&&!values.missing,JSON.stringify(values))
  assert.ok(values.ratios.every(d=>d<3),'A photograph is distorted '+name+' '+JSON.stringify(values))
  if(name&&screens)await page.screenshot({path:out+'/upgrade-'+name+'.png',fullPage:true})
 }
 await page.setViewportSize({width:1440,height:930})
 await choose('clearing')
 await page.locator('[data-show=split]').click()
 await inspect('start')
 const slider=page.locator('#cut')
 await slider.press('End')
 assert.equal(await slider.inputValue(),'100')
 await slider.press('Shift+ArrowLeft')
 assert.equal(await slider.inputValue(),'90')
 const rect=await slider.boundingBox()
 await page.mouse.click(rect.x+rect.width*.425,rect.y+.4*rect.height)
 assert.ok(Math.abs(Number(await slider.inputValue())-42.5)<1)
 await choose('wiring')
 await page.locator('[data-show=pair]').click()
 await inspect('wide')
 await page.locator('[data-show=split]').click()
 await page.keyboard.press('ArrowRight')
 await page.waitForURL(url+'#underplate')
 for(const [width,height] of [[1440,930],[1280,720],[844,390],[390,844],[320,568]]){
  await page.setViewportSize({width,height})
  for(const id of ['underplate','forest','visitor','rings','understory','terminal','passenger','below','nocturne','corner','threshold','capsule','scanner','posts','alcove','entry','meadow','rear','flank','projection','seated','diagonal','crown','foot','phones','seatline','rosette','oblique','sugar']){
   await choose(id)
   await inspect(width===390&&id==='forest'?'phone':'')
   if(['diagonal','crown','foot','phones','seatline','rosette','oblique','sugar'].includes(id)){
    assert.ok(await slider.isHidden())
    assert.ok(await page.locator('#only').isVisible())
    continue
   }
   const label=await page.locator('#match').innerText()
   if(['forest','rings','nocturne','visitor','understory','passenger','terminal','threshold','capsule','scanner','posts','alcove','entry','meadow','projection','seated','rear','flank'].includes(id)){
    assert.match(label,/revised camera/i)
    if(id==='threshold'){
     assert.match(await page.locator('#hint').innerText(),/red lighting state/i)
     assert.match(await page.locator('#facts').innerText(),/red lighting/i)
    }
    assert.match(await page.locator('#hint').innerText(),/camera position/)
    assert.equal(await page.locator('#box').getAttribute('data-mode'),'pair')
   }else if(id==='below')assert.match(label,/car moved/i)
   else assert.match(label,/same camera and settings/i,id+' should be a matched camera')
   for(const m of ['pair','before','after','split']){
    if(id==='threshold'&&m==='split'){
     assert.ok(await page.locator('[data-show=split]').isHidden())
     // Reset the user preference on a matched pair.
     await choose('clearing')
    }
    await page.locator('[data-show='+m+']').click()
    await inspect(width===390&&id==='terminal'&&m==='pair'?'stack':'')
   }
  }
 }
 await choose('alcove')
 await page.locator('#notes').click()
 await page.locator('dialog[open]').waitFor()
 assert.match(await page.locator('#credit').innerText(),/BENCH/)
 assert.equal(await page.locator('dialog dt').count(),4)
 assert.equal(await page.locator('#further').isHidden(),portable)
 assert.ok(await page.locator('dialog').evaluate(el=>el.scrollWidth<=el.clientWidth+1))
 await page.keyboard.press('ArrowLeft')
 assert.equal(page.url(),url+'#alcove')
 await page.keyboard.press('Escape')
 await page.locator('dialog[open]').waitFor({state:'detached'})
 if(portable){
  for(const id of await page.locator('#views option').evaluateAll(nodes=>nodes.map(e=>e.value))){
   await choose(id)
   await inspect()
  }
  await choose('alcove')
 }
 await choose('passenger')
 await page.locator('#notes').click()
 const pose=await page.locator('#pose').innerText()
 assert.match(pose,/V2.+car Z/)
 assert.match(pose,/V3.+rider/)
 await page.keyboard.press('Escape')
 await choose('sugar')
 await page.locator('#next').click()
 await page.waitForURL(url+'#forest')
 await page.locator('#prev').click()
 await page.waitForURL(url+'#sugar')
 assert.deepEqual(failures,[])
 console.log(portable?'Offline viewer passed.':'Linked viewer passed.','47 views, 5 viewport sizes, 4 modes, notes, keyboard and mouse.')
}
if(pathToFileURL(process.argv[1]).href===import.meta.url){
 const browser=await chromium.launch()
 try{
  await checkUpgrade(await browser.newPage(),true)
  await checkUpgrade(await browser.newPage(),false,true)
 }
 finally{await browser.close()}
}
