import {test,expect,type Page} from '@playwright/test'
import {PNG} from 'pngjs'
import {ready,state} from './driver'

// Use the central area of a real walking frame. Avoid the HUD, the reticle,
// toast and the edge controls. Sample all three channels.
async function brightness(page:Page){
 const {data,width,height}=PNG.sync.read(await page.screenshot())
 let sum=0,count=0
 for(let y=Math.ceil(.125*height);y<.69*height;y+=4){
  for(let x=Math.ceil(.1*width);x<.9*width;x+=4){
   const i=(width*y+x)*4
   sum+=.213*data[i]+.715*data[i+1]+.072*data[i+2]
   count++
  }
 }
 return sum/count
}

test('the same trail switches from day to lit rings at night and remembers the setting in Low',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const counts=()=>page.evaluate(()=>Reflect.get(window,'studyInventory').startup.map((s:{pass:string})=>s.pass) as string[])
 const wait=async()=>{
  const t=(await state(page)).seconds
  await page.waitForFunction(start=>window.studyState.seconds>start+.2,t)
 }
 await ready(page)
 await expect(page.locator('body')).toHaveAttribute('data-surfaces','ready')
 await page.locator('#enter').click()
 await page.waitForFunction(()=>window.studyState.grounded)
 await wait()
 const high=await state(page),day=await brightness(page),initial=await counts()
 expect(high.settings.night).toBe(false)
 expect(high.settings.quality).toBe('High')
 await page.keyboard.press('n')
 await page.waitForFunction(()=>window.studyState.settings.night)
 await wait()
 const night=await brightness(page),after=await state(page)
 console.log({day,night})
 expect(night).toBeGreaterThan(4)
 expect(night).toBeLessThan(day*.76)
 expect(after.pos.x).toBeCloseTo(high.pos.x,4)
 expect(after.pos.z).toBeCloseTo(high.pos.z,4)
 expect(after.yaw).toBe(high.yaw)
 expect(after.pitch).toBe(high.pitch)
 expect(await counts()).toEqual([...initial,'sun + meadow'])
 await page.reload()
 await expect(page.locator('body')).toHaveAttribute('data-ready','true',{timeout:45_000})
 await page.locator('[aria-label=Settings]').click()
 await expect(page.locator('#night')).toBeChecked()
 await page.locator('#quality').selectOption('Low')
 await page.keyboard.press('Escape')
 await page.locator('#enter').click()
 await page.waitForFunction(()=>window.studyState.grounded)
 await wait()
 const lowNight=await brightness(page)
 expect((await state(page)).settings.quality).toBe('Low')
 expect((await state(page)).settings.night).toBe(true)
 await page.keyboard.press('n')
 await page.waitForFunction(()=>!window.studyState.settings.night)
 await wait()
 const lowDay=await brightness(page)
 console.log({lowDay,lowNight})
 expect(lowNight).toBeGreaterThan(4)
 expect(lowNight).toBeLessThan(lowDay*.76)
 expect((await state(page)).rescues).toBe(0)
 expect(errors).toEqual([])
})
