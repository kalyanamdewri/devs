import {berth} from '../../src/world/plan'
import {type Page,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
type Status={
 suspended:boolean;area:string;pos:{x:number;y:number;z:number};yaw:number;pitch:number
 pad:number;tap:number;transfer?:{sit:number|null,at:{x:number,z:number},swivel:number,pull:number}
 services:{cooler:string;gap:number;intended:string;flushes:number,flushing:boolean,water:boolean;flow:number}
 action:string;page:string;spanStudy:boolean;mode:string;seat:string;panel:string|null;target:string
 distance:number;speed:number;orbit:number;gaitPhase:number;grounded:boolean;rescues:number;third:boolean;side:boolean;step:number;seconds:number;avatar:boolean;body:boolean
 scans:number;audition:{signal:string;progress:number;playing:boolean;sample:number}
 timeline:{signal:string;offset:number;view:string;blanked:boolean;dark:boolean;spill:number;sample:number;phase:number;static:boolean;masked:boolean;lookback:number;time:number;duration:number;frame:number;playing:boolean;reel:string;quality:number;local:boolean;videoTime?:number;videoGain?:number
  crossingReady:boolean;ride?:{z:number;phase:string;gap:number;x:number;riderZ:number;yaw:number}}
 pod:{phase:string;from:number;t:number;riding:boolean;gap:number;z:number}
 graphics:string;viewport:number[];buffer:number[];settings:{sensitivity:number;quality:string;sound:boolean;reduced:boolean;exposure:number;night:boolean}
 sound:string;restored:boolean;camera:number[];render:{calls:number;triangles:number}
}
declare global {interface Window{readonly studyState:Status}}
export const state=(page:Page)=>page.evaluate(()=>window.studyState)
export const ready=async(page:Page)=>{
 await page.goto('/?qa=1')
 await expect(page.locator('body')).toHaveAttribute('data-ready','true',{timeout:45_000})
}
/** The build is playable with a late map or damaged asset. Evidence must
 * additionally observe the complete material set and all source notes. */
export const rendered=async(page:Page)=>{
 await page.waitForSelector('body[data-ready="true"][data-ledger="ready"][data-surfaces="ready"]',{state:'attached',timeout:90_000})
 await page.evaluate(async()=>{await document.fonts.ready;await new Promise(requestAnimationFrame)})
}
/** The runner can deliver key-up late. Check the actual stop before turning.
 * A correction is another ordinary walk along the same axis. A blocked
 * crossing times out on its first attempt. No rescue or position setter. */
export async function walk(page:Page,axis:'x'|'z',target:number,fast=true,limit=12_000,releaseDelayMs=0){
 let from=(await state(page)).pos[axis]
 for(let attempt=0;attempt<3;attempt++){
  const sgn=Math.sign(target-from),brisk=fast&&attempt===0
  if(Math.abs(target-from)<(attempt ? .11 : .045))return
  if(attempt)console.log('Adjusting stop on',axis,'from',from.toFixed(2),'to',target)
  const key=axis==='x'?(sgn>0?'d':'a'):(sgn>0?'s':'w')
  if(brisk)await page.keyboard.down('Shift')
  await page.keyboard.down(key)
  try{
   // Release before the waypoint. Braking is simulated at 60 Hz. A short
   // correction may never reach full speed, so use the measured velocity.
   await page.waitForFunction(({axis,target,sgn})=>{
    const {speed,pos}=window.studyState
    const ticks=Math.floor(speed/.9)
    const brake=(ticks*speed-.45*ticks*(ticks+1))/60
    return sgn*(pos[axis]-target)>=-.045-brake
   },{axis,target,sgn},{timeout:limit})
   if(!attempt&&releaseDelayMs)await page.waitForTimeout(releaseDelayMs)
  }catch(e){
   console.error('Stopped:',axis,target,await state(page));throw e
  }finally{
   await page.keyboard.up(key)
   if(brisk)await page.keyboard.up('Shift')
  }
  await page.waitForFunction(()=>window.studyState.speed<.01,undefined,{timeout:3000})
  from=(await state(page)).pos[axis]
  if(Math.abs(target-from)<.11)return
  if((from-target)*sgn>2.2)break
 }
 throw Error('Failed to stop at '+axis+'='+target+', ended at '+from)
}
export async function trip(page:Page,captureMidpoint?:()=>Promise<void>){
 const prev=await state(page)
 expect(prev.action).toBe('ride')
 const side=prev.pod.from
 const travel=()=>page.waitForFunction(()=>window.studyState.pod.phase==='travelling')
 await page.keyboard.press('e')
 await travel()
 await page.waitForFunction(()=>window.studyState.pod.t>2.45)
 const mid=await state(page)
 expect(mid.pod.phase).toBe('travelling');expect(mid.pod.gap).toBe(0)
 expect(mid.pod.z).toBeGreaterThan(berth[1]+.076);expect(mid.pod.z).toBeLessThan(berth[0]-.10)
 expect(Math.abs((mid.pos.z-prev.pos.z)-(mid.pod.z-prev.pod.z))).toBeLessThan(.03)
 if(captureMidpoint)await captureMidpoint()
 await page.waitForFunction(s=>window.studyState.pod.phase==='docked/open'&&window.studyState.pod.from!==s,side,{timeout:20_000})
 const end=await state(page)
 expect(end.pod.gap).toBe(1);expect(end.pod.from).toBe(1-side)
 expect(Math.abs((end.pos.z-prev.pos.z)-(end.pod.z-prev.pod.z))).toBeLessThan(.03)
 return mid
}
export function ledger(page:Page,out=process.env.WALK_RECORD??'output/playwright/journey'){
 mkdirSync(out,{recursive:true})
 const log:unknown[]=[]
 const errors:string[]=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 const record=async(name:string,image=true)=>{
  const snapshot=await state(page)
  log.push({name,...snapshot})
  writeFileSync(out+'/path.json',JSON.stringify(log,null,2)+'\n')
  console.log(name, snapshot.area, snapshot.pos.x.toFixed(2),snapshot.pos.z.toFixed(2),snapshot.pod.phase,snapshot.seat||snapshot.action||'-')
  if(image)await page.screenshot({path:out+'/'+name+'.png'})
  expect(snapshot.rescues).toBe(0)
 }
 return {out,record,errors}
}
export async function entrance(page:Page){
 await walk(page,'z',26.2,true,42_000)
 await page.waitForTimeout(200)
 expect((await state(page)).action).toBe('unlock')
}
