import {test,expect} from '@playwright/test'
import {PNG} from 'pngjs'
import {readFileSync} from 'node:fs'
import {ready,state} from './driver'

/** Horizontal local contrast in an area of receding woodland. A focus
 * change should affect the actual exported pixels with the camera held. */
function edges(image:PNG){
 let energy=0
 for(let y=61;y<356;y++)for(let x=695;x<1079;x++){
  const i=(y*image.width+x)*4
  for(let c=i;c<i+3;c++)energy+=Math.abs(image.data[c]-image.data[c+4])
 }
 return energy/(384*295)
}
test('focus on the visitor and grove, export, resize, then release the lens',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await ready(page)
 const meter=()=>page.evaluate(()=>Reflect.get(window.studyState,'lens') as {focus:number,aperture:number,extra:number})
 await page.locator('#enter').click()
 await page.waitForFunction(()=>window.studyState.grounded)
 await page.keyboard.press('v')
 await page.waitForFunction(()=>window.studyState.avatar)
 await page.waitForTimeout(340)
 await page.keyboard.press('Escape')
 await page.keyboard.press('f')
 const here=await state(page)
 const save=async()=>{
  const wait=page.waitForEvent('download')
  await page.locator('#capture').click()
  const file=await wait
  return PNG.sync.read(readFileSync(await file.path()))
 }
 const aperture=page.getByLabel('Aperture')
 expect((await meter()).aperture).toBe(0)
 await page.locator('#fov').fill('37')
 await page.emulateMedia({reducedMotion:'reduce'})
 await page.mouse.click(518,284)
 await expect(page.locator('#focus-mark')).toHaveCSS('opacity','1')
 await expect(page.locator('#focus-mark')).toHaveCSS('animation-name','none')
 await expect(page.locator('#focus-mark')).toHaveCSS('opacity','0')
 await page.emulateMedia({reducedMotion:'no-preference'})
 await expect(aperture).toHaveValue('1.8')
 await aperture.selectOption('1.2')
 const near=await meter()
 expect(near.focus).toBeGreaterThan(1.99)
 expect(near.focus).toBeLessThan(3.27)
 const a=await save()
 expect((await meter()).extra).toEqual(a.width*a.height*8)
 await page.mouse.click(774,198)
 expect((await meter()).focus).toBeGreaterThan(6)
 const b=await save()
 expect(edges(b)).toBeGreaterThan(edges(a)*1.35)
 const c=await save()
 expect(Buffer.compare(b.data,c.data)).toBe(0)
 expect((await state(page)).pos).toEqual(here.pos)
 await page.getByLabel('Focus distance').press('Home')
 expect((await meter()).focus).toBeCloseTo(.20)
 await page.keyboard.press('e')
 expect((await meter()).focus).toBeGreaterThan(.21)
 for(const [width,height] of [[390,844],[844,390],[320,578]]){
  await page.setViewportSize({width,height})
  const bounds=await page.locator('.camera-controls').boundingBox()
  expect(bounds?.x).toBeGreaterThanOrEqual(0)
  expect(bounds!.width+bounds!.x).toBeLessThanOrEqual(width)
  expect(bounds!.y+bounds!.height).toBeLessThanOrEqual(height)
 }
 await page.keyboard.press('Escape')
 expect((await state(page)).mode).toBe('walk')
 expect((await meter()).aperture).toBe(0)
 expect((await meter()).extra).toBe(0)
 expect(errors).toEqual([])
})
