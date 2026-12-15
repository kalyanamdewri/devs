import {expect,test} from '@playwright/test'
import {ready,state,walk} from './driver'
import {PNG} from 'pngjs'
import {readFileSync} from 'node:fs'
import {keys} from '../../src/systems/storage'

test('delayed key release is corrected by walking back to the turn',async({page})=>{
 await ready(page)
 await page.locator('#enter').click()
 await page.waitForFunction(()=>window.studyState.grounded)
 await walk(page,'z',80,true,12000,365)
 const stop=await state(page)
 expect(Math.abs(stop.pos.z-80)).toBeLessThan(.11)
 expect(stop.distance).toBeGreaterThan(5.1)
 expect(stop.rescues).toBe(0)
})

test('quality and input preferences, resumable walk, photo state, reset and drag fallback',async({page})=>{
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>{
  HTMLCanvasElement.prototype.requestPointerLock=()=>Promise.reject(new DOMException('Blocked','NotAllowedError'))
 })
 await ready(page)
 await page.locator('#next').click()
 await expect(page.locator('#view-name')).toHaveText('Redwood walk')
 await page.locator('#prev').click()
 await page.locator('[aria-label=Settings]').click()
 await page.locator('#quality').selectOption('Low')
 await page.locator('#sensitivity').press('End')
 await page.locator('#reduced').check()
 await page.locator('#sound-toggle').uncheck()
 await page.keyboard.press('Escape')
 await page.reload()
 await expect(page.locator('body')).toHaveAttribute('data-ready','true',{timeout:40_000})
 expect((await state(page)).settings).toMatchObject({quality:'Low',sensitivity:3.5,sound:false,reduced:true})
 await page.locator('#enter').click()
 await walk(page,'z',80)
 await page.keyboard.press('m')
 await expect(page.locator('#map-location')).toContainText('outer dock')
 await expect(page.locator('#you')).toBeVisible()
 await page.keyboard.press('Escape')
 await expect(page.locator('#menu')).toBeHidden()
 await page.mouse.click(590,340)
 await expect(page.locator('#toast')).toContainText('Drag')
 await page.mouse.move(590,340);await page.mouse.down();await page.mouse.move(640,332,{steps:5});await page.mouse.up()
 expect((await state(page)).yaw).toBeLessThan(-.2)
 const before=await state(page)
 await page.keyboard.press('Escape')
 await page.keyboard.press('m')
 await expect(page.locator('#plan-page')).toBeVisible()
 await page.keyboard.press('Escape')
 await expect(page.locator('#pause-page')).toBeVisible()
 await page.keyboard.press('g')
 const old=await state(page)
 expect(old.pos.z).toBeCloseTo(before.pos.z,3)
 await expect(page.locator('#inspection')).toBeVisible()
 await page.locator('#cameras').selectOption('registration')
 await page.keyboard.press('e')
 await expect(page.locator('#sample')).toContainText('GATE-1/E/laminate')
 await expect(page.locator('#sample')).toContainText('WELL-PANE')
 await expect(page.locator('#notes')).toContainText('high confidence')
 await page.locator('#cameras').selectOption('scanner')
 await expect(page.locator('#notes')).toContainText('Indirect study')
 await page.locator('#notes summary').focus()
 await page.keyboard.press('Enter')
 await expect(page.locator('#notes details[open]')).toContainText('MODEL10')
 await expect(page.locator('#notes details')).toContainText('WIRED')
 await expect(page.locator('#notes details')).toContainText('inferred')
 await page.locator('#cameras').selectOption('traverse')
 await expect(page.locator('#notes details')).not.toHaveAttribute('open','')
 await page.mouse.click(418,310)
 await expect(page.locator('#sample')).toContainText('RELIEF-')
 await page.locator('#cameras').selectOption('below')
 await expect(page.locator('#sample')).toBeEmpty()
 await page.keyboard.down('r')
 await page.waitForTimeout(450)
 await page.keyboard.up('r')
 const cam=await state(page)
 expect(cam.camera[1]).toBeGreaterThan(-12.98)
 expect(cam.pos).toEqual(old.pos)
 await page.keyboard.press('Escape')
 // Escape resumes the fixed-step controller. A ground contact can settle
 // another fraction of a micron between native inputs. Take the exact
 // freeze boundary on the capture phase of F, before the app handles it.
 await page.evaluate(()=>{
  window.addEventListener('keydown',event=>{
   if(event.code==='KeyF')Object.assign(window,{photoStart:window.studyState.pos})
  },{capture:true,once:true})
 })
 await page.keyboard.press('f')
 const photo=await state(page)
 expect(photo.mode).toBe('photo')
 const start=await page.evaluate(()=>Reflect.get(window,'photoStart'))
 expect(photo.pos).toEqual(start)
 for(const axis of ['x','y','z'] as const)expect(photo.pos[axis]).toBeCloseTo(before.pos[axis],4)
 // The inspection camera is independent of the walking pose. Photo
 // resumes at the walker's eyes, forward of the centre of the feet.
 expect(photo.camera[2]).toBeCloseTo(before.pos.z-.129*Math.cos(before.yaw),3)
 expect(photo.camera[0]).toBeCloseTo(before.pos.x-.129*Math.sin(before.yaw),3)
 const download=page.waitForEvent('download')
 await page.locator('#capture').click()
 const file=await download
 expect(file.suggestedFilename()).toMatch(/amaya-.*png/)
 const picture=PNG.sync.read(readFileSync(await file.path()))
 expect((await state(page)).pos).toEqual(start)
 expect([picture.width,picture.height]).toEqual(photo.buffer)
 expect(new Set(picture.data.filter((_,i)=>i%1012===0)).size).toBeGreaterThan(20)
 await page.keyboard.press('Escape')
 await page.keyboard.press('Escape')
 await page.locator('#save').click()
 await page.keyboard.press('Escape');await page.locator('#reset').click()
 expect((await state(page)).pos.z).toBeCloseTo(83.5,1)
 // Page suspension must advance the automatic slot without overwriting
 // the explicitly saved point at 80 m.
 await page.evaluate(()=>{window.dispatchEvent(new Event('blur'));window.dispatchEvent(new Event('focus'))})
 const slots=await page.evaluate(k=>[k.save,k.manual].map(name=>JSON.parse(localStorage.getItem(name)!).pos.z),keys)
 expect(slots[0]).toBeCloseTo(83.5,2)
 expect(slots[1]).toBeCloseTo(old.pos.z,2)
 await page.keyboard.press('Escape');await page.locator('#load').click()
 expect((await state(page)).pos.z).toBeCloseTo(old.pos.z,1)
 await page.keyboard.press('Escape');await page.locator('#home').click()
 await page.locator('#resume').click()
 expect((await state(page)).restored).toBe(true)
 expect((await state(page)).pos.z).toBeCloseTo(old.pos.z,1)
 expect(errors).toEqual([])
})

test('response to missing notes, damaged save and unavailable local storage',async({page})=>{
 await page.route('**/ledger.json',r=>r.abort())
 await page.addInitScript(key=>{
  localStorage.setItem(key,'{"version":1,"pos":{"z":"bad"}}')
 },keys.save)
 await ready(page)
 await expect(page.locator('body')).toHaveAttribute('data-ledger','missing')
 await page.locator('#resume').click()
 await expect(page.locator('#toast')).toContainText('Could not use')
 expect((await state(page)).area).toBe('GROVE')
 await page.evaluate(()=>{Storage.prototype.setItem=()=>{throw new DOMException('Quota','QuotaExceededError')}})
 await page.keyboard.press('Escape');await page.locator('#save').click()
 await expect(page.locator('#toast')).toContainText('unavailable')
 await walk(page,'z',82)
})
test('unsupported graphics reports a recoverable message',async({page})=>{
 await page.addInitScript(()=>{
  const original=HTMLCanvasElement.prototype.getContext
  Object.defineProperty(HTMLCanvasElement.prototype,'getContext',{value:function(kind:string,...args:unknown[]){
   return kind==='webgl2'?null:Reflect.apply(original,this,[kind,...args])
  }})
 })
 await page.goto('/?qa=1')
 await expect(page.locator('#retry')).toBeVisible()
 await expect(page.locator('#loadtext')).toContainText('WebGL 2')
})
test('lost WebGL context offers recovery with local position and reload',async({page})=>{
 await ready(page);await page.locator('#enter').click()
 await walk(page,'z',81.3)
 const saved=await state(page)
 await page.keyboard.press('f')
 await page.waitForFunction(()=>window.studyState.mode==='photo')
 const lost=await page.locator('#viewport').evaluate(c=>{
  const ext=(c as HTMLCanvasElement).getContext('webgl2')?.getExtension('WEBGL_lose_context')
  ext?.loseContext()
  return !!ext
 })
 test.skip(!lost,'Browser does not expose the context-loss test extension')
 await expect(page.locator('#retry')).toBeVisible()
 await expect(page.locator('#loadtext')).toContainText('saved')
 await page.locator('#retry').click()
 await expect(page.locator('#resume')).toBeVisible({timeout:35_000})
 await page.locator('#resume').click()
 expect((await state(page)).pos.z).toBeCloseTo(saved.pos.z,1)
})

test('focused walk controls keep native Enter and Space activation',async({page})=>{
 await ready(page)
 await page.locator('#enter').click()
 await page.locator('#view').focus()
 await page.keyboard.press('Enter')
 await page.waitForFunction(()=>window.studyState.third)
 await page.locator('#view').focus()
 await page.keyboard.press('Space')
 await page.waitForFunction(()=>!window.studyState.third)
 await page.locator('#pause').focus()
 await page.keyboard.press('Enter')
 await expect(page.locator('#menu')).toBeVisible()
 expect((await state(page)).page).toBe('pause')
})

test('small touch viewport and suspended audio permission do not block walking',async({browser})=>{
 const mobile=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true})
 try{
  const page=await mobile.newPage()
  await page.addInitScript(()=>{
   window.AudioContext=class extends AudioContext{constructor(){super();throw new Error('denied')}}
  })
  await ready(page)
  await expect(page.locator('#enter')).toBeInViewport()
  await page.locator('#enter').tap()
  await expect(page.locator('#toast')).toContainText('Sound unavailable')
  await expect(page.locator('#pad')).toBeVisible()
  const b=(await page.locator('#pad').boundingBox())!
  const cdp=await mobile.newCDPSession(page)
  const point={x:b.x+b.width/2,y:b.y+10}
  await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[point]})
  await page.waitForFunction(()=>window.studyState.pos.z<82)
  await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  await page.locator('#view').tap()
  await page.waitForFunction(()=>window.studyState.avatar)
  await page.locator('#pause').tap()
  await expect(page.locator('#menu')).toBeInViewport()
  await page.locator('#inspect').tap()
  await expect(page.locator('#annotations')).toBeHidden()
  await page.locator('#annotation-toggle').tap()
  await expect(page.locator('#annotations')).toBeVisible()
  await page.locator('#notes summary').tap()
  await expect(page.locator('#notes details[open]')).toContainText('C07')
  await page.locator('#annotation-toggle').tap()
  await page.locator('#hide-ui').tap()
  await expect(page.locator('#inspection')).toBeHidden()
  await page.locator('#viewport').tap()
  await expect(page.locator('#inspection')).toBeVisible()
  await page.locator('#leave-inspection').tap()
  expect((await state(page)).mode).toBe('walk')
 }finally{await mobile.close()}
})

test('a narrow touch screen can reach the laboratory without a keyboard',async({browser})=>{
 const mobile=await browser.newContext({viewport:{width:320,height:690},hasTouch:true,isMobile:true})
 try{
  const page=await mobile.newPage(),cdp=await mobile.newCDPSession(page)
  const forward=async(z:number)=>{
   const b=(await page.locator('#pad').boundingBox())!
   await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:b.x+b.width/2,y:b.y+10}]})
   try{await page.waitForFunction(stop=>window.studyState.pos.z<=stop,z,{timeout:46_000})}
   finally{await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})}
   await page.waitForFunction(()=>window.studyState.speed<.01)
  }
  const checkSpace=async()=>{
   const pad=(await page.locator('#pad').boundingBox())!
   for(const node of await page.locator('.prompts button:visible').all()){
    await expect(node).toBeInViewport({ratio:1})
    expect((await node.boundingBox())!.x).toBeGreaterThan(pad.x+pad.width+3)
   }
  }
  await ready(page)
  await page.locator('#enter').tap()
  await forward(26.4)
  await checkSpace()
  await page.getByRole('button',{name:'Open entrance'}).tap()
  await forward(16.65)
  await checkSpace()
  await page.getByRole('button',{name:'Cross to laboratory'}).tap()
  await page.waitForFunction(()=>window.studyState.pod.phase==='travelling')
  await page.getByRole('button',{name:'Side view'}).tap()
  await page.waitForFunction(()=>window.studyState.side)
  await checkSpace()
  await expect(page.locator('#ride-camera')).toHaveAttribute('aria-pressed','true')
  await page.screenshot({path:'output/playwright/scratch/narrow-crossing.png'})
  await page.setViewportSize({width:690,height:320})
  await checkSpace()
  await page.getByRole('button',{name:'Inside view'}).tap()
  await page.waitForFunction(()=>!window.studyState.side)
  await page.waitForFunction(()=>window.studyState.pod.phase==='docked/open')
  await forward(7.5)
  const s=await state(page)
  expect(s.area).toBe('LAB')
  expect(s.rescues).toBe(0)
  expect(s.timeline.crossingReady).toBe(true)
 }finally{await mobile.close()}
})

test('a missing physics dependency reports failure and can be retried',async({page})=>{
 const chunk='**/assets/physics-*.js'
 await page.route(chunk,r=>r.abort())
 await page.goto('/')
 await expect(page.locator('#loadtext')).toContainText('could not load')
 await page.unroute(chunk)
 await page.locator('#retry').click()
 await expect(page.locator('body')).toHaveAttribute('data-ready','true',{timeout:45_000})
 await expect(page.locator('#enter')).toBeVisible()
})
