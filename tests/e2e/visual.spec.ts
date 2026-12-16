import {expect,test,type Page} from '@playwright/test'
import {state,ready,rendered} from './driver'
import {PNG} from 'pngjs'
import {cameras} from '../../src/visual/cameras'

/** Only compare against the reviewed platform set on the same backend.
 * Other drivers compare repeated frozen frames, avoiding misleading
 * cross-vendor pixel comparisons. The reference review is a separate report.
 */
async function compare(page:Page,name:string){
 const info=await state(page)
 await rendered(page)
 expect(info.render.triangles).toBeGreaterThan(1000)
 if(process.platform==='darwin'&&/ANGLE.*Metal/i.test(info.graphics)){
  await expect(page).toHaveScreenshot(name+'.png',{caret:'hide'})
 }else{
  const a=PNG.sync.read(await page.screenshot())
  await page.waitForTimeout(120)
  const b=PNG.sync.read(await page.screenshot())
  expect(a.data.equals(b.data)).toBe(true)
  expect(new Set(a.data.filter((_,i)=>i%748===0)).size).toBeGreaterThan(15)
  test.info().annotations.push({type:'backend',description:'Same-run stability only on '+info.graphics})
 }
}

test('frontispiece and the compact control layout',async({page})=>{
 await ready(page)
 await compare(page,'cover')
 const inv=await page.evaluate(()=>Reflect.get(window,'studyInventory'))
 expect(inv.ids.length).toBeGreaterThan(15000)
 expect(new Set(inv.ids).size).toBe(inv.ids.length)
 expect(inv.estimatedMiB).toBeLessThan(512)
 await page.setViewportSize({width:390,height:844})
 await page.waitForFunction(()=>window.studyState.viewport[0]===390)
 await compare(page,'compact')
})

for(const [id,quality,t] of [['forest','Low',0],['traverse','High',0],['instrument','High',0],['workstations','High',0],['projection','High',13.77],['nocturne','High',0],['underplate','High',0],
 ['passenger','High',0],['registration','High',0],['seatline','High',0],['sugar','High',0],['span','High',0]] as const){
 test('frozen camera · '+id+' · '+quality,async({page})=>{
  const warnings:string[]=[]
  page.on('pageerror',e=>warnings.push(e.message))
  page.on('console',e=>{if(e.type()==='error')warnings.push(e.text())})
  const shot=cameras.find(c=>c.id===id)!
  await page.setViewportSize({width:1080,height:Math.round(1080/shot.aspect)})
  await page.goto('/?shot='+id+'&time='+t+'&preset='+quality+'&exposure=1.03')
  await expect(page.locator('body')).toHaveAttribute('data-ready','true',{timeout:75_000})
  const a=await state(page)
  expect(a.settings.quality).toBe(quality)
  expect(a.mode).toBe('capture')
  expect(a.seconds).toBe(0)
  expect(a.timeline.frame).toBe(Math.floor(t*24))
  await compare(page,id)
  expect((await state(page)).seconds).toBe(0)
  expect(warnings).toEqual([])
 })
}
