import {test,expect} from '@playwright/test'
import {ready,state} from './driver'

test('first light shows real boot stages, keeping early keystrokes outside the walk',async({page})=>{
 await page.addInitScript(()=>{
  const events:{phase:string,step:number}[]=[]
  const observe=()=>{
   const line=document.getElementById('loadtext')
   if(!line)return
   const phase=line.textContent??''
   if(events.at(-1)?.phase===phase)return
   events.push({phase,step:Number(document.getElementById('loading')?.style.getPropertyValue('--load'))})
   if(phase.includes('forest'))window.dispatchEvent(new KeyboardEvent('keydown',{code:'Enter',bubbles:true}))
  }
  new MutationObserver(observe).observe(document,{subtree:true,childList:true,characterData:true})
  Object.assign(window,{startupObservations:events})
 })
 await ready(page)
 const stages=await page.evaluate(()=>Reflect.get(window,'startupObservations') as {phase:string,step:number}[])
 expect(stages.map(s=>s.step).filter(n=>n>0)).toEqual([1,2,3,4,5,6,7].map(i=>i/8))
 expect((await state(page)).mode).toBe('cover')
 await expect(page.locator('#loading')).toBeHidden()
 await page.keyboard.press('Enter')
 await page.waitForFunction(()=>window.studyState.mode==='walk')
})

test('the walk can start while optional surfaces are delayed and refreshes both probes on delivery',async({page})=>{
 let release!:()=>void
 const pending=new Promise<void>(r=>release=r)
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.route('**/surfaces/form-nor_gl.webp',async route=>{
  await pending
  await route.continue()
 })
 try{
  await page.goto('/?qa=1',{waitUntil:'domcontentloaded'})
  const root=page.locator('body')
  await expect(root).toHaveAttribute('data-ready','true',{timeout:45_000})
  await expect(root).toHaveAttribute('data-surfaces','streaming')
  const count=()=>page.evaluate(()=>Reflect.get(window,'studyInventory').startup.map((s:{pass:string})=>s.pass) as string[])
  expect(await count()).toEqual(['room probes','sun + meadow','replay warm-up','shader warm-up'])
  await page.locator('#enter').click()
  await page.keyboard.down('w')
  await page.waitForFunction(()=>window.studyState.distance>.3,undefined,{timeout:14000})
  await page.keyboard.up('w')
  const first=await state(page)
  release()
  await expect(root).toHaveAttribute('data-surfaces','ready',{timeout:18000})
  await expect.poll(count).toEqual(['room probes','sun + meadow','replay warm-up','shader warm-up','room probes','sun + meadow'])
  await page.waitForFunction(n=>window.studyState.seconds>n+.2,first.seconds)
  const last=await state(page)
  expect(last.pos.z).toBeLessThanOrEqual(first.pos.z)
  expect(last.rescues).toBe(0)
  expect(last.render.triangles).toBeGreaterThan(10000)
  expect(errors).toEqual([])
 }finally{release()}
})

test('walk and orbit survive missing finish, bark and corrupt lighting',async({page})=>{
 const failures:string[]=[],runtime:string[]=[]
 page.on('pageerror',e=>runtime.push(e.message))
 page.on('console',m=>{if(m.type()==='error'&&!m.text().includes('404'))runtime.push(m.text())})
 await page.route(/\/(surfaces\/oxide-arm\.webp|grove\/bark-diff\.webp|lighting\/diffuse\.bin)$/,async route=>{
  const url=new URL(route.request().url())
  failures.push(url.pathname)
  await route.fulfill({status:url.pathname.endsWith('bin')?200:404,body:'partial'})
 })
 await ready(page)
 await expect(page.locator('body')).toHaveAttribute('data-surfaces','fallback')
 expect(failures.sort()).toEqual(['/grove/bark-diff.webp','/lighting/diffuse.bin','/surfaces/oxide-arm.webp'])
 await page.locator('#enter').click()
 await page.keyboard.press('v')
 await page.waitForFunction(()=>window.studyState.avatar)
 const first=await state(page)
 await page.keyboard.down('q')
 await page.keyboard.down('ArrowLeft')
 await page.waitForFunction(()=>window.studyState.orbit>.68)
 await page.keyboard.up('ArrowLeft')
 const arc=await state(page)
 expect(arc.yaw).toBeCloseTo(first.yaw,4)
 expect(Math.abs(arc.camera[0]-first.camera[0])).toBeGreaterThan(.55)
 await page.keyboard.up('q')
 await page.waitForFunction(()=>Math.abs(window.studyState.orbit)<.008)
 await page.keyboard.down('w')
 await page.waitForFunction(()=>window.studyState.distance>1.15)
 await page.keyboard.up('w')
 const last=await state(page)
 expect(last.avatar).toBe(true)
 expect(last.yaw).toBeCloseTo(first.yaw,4)
 expect(last.pos.z).toBeLessThan(first.pos.z-1)
 expect(last.rescues).toBe(0)
 expect(runtime).toEqual([])
})
