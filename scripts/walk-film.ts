/** Optional one-take presentation from a fresh production journey. The
 * recorder's only sources are this canvas and the synthesized game mix.
 * No input media, world writes, diagnostic cameras or cuts during travel. */
import {previewOrigin} from './ports.mjs'
import {seats} from '../src/world/layout'
import {berth,plan,startZ} from '../src/world/plan'
import {chromium,type Page} from '@playwright/test'
import {appendFileSync,mkdirSync,readFileSync,writeFileSync,renameSync} from 'node:fs'
import {execFileSync,spawnSync} from 'node:child_process'
import {createHash} from 'node:crypto'
import {launchOptions} from './renderer.mjs'
import {buildId} from './build-id.mjs'
import {state,ready,rendered} from '../tests/e2e/driver'

const work='output/playwright/scratch/film'
const out=process.env.FILM_DIR??'release'
const film='devs-v3-walkthrough'
const raw=work+'/recording.webm'
mkdirSync(work,{recursive:true});mkdirSync(out,{recursive:true})
const signature=buildId()
const assert=(condition:boolean,why:string)=>{if(!condition)throw Error(why)}
const viewport={width:1920,height:1080}
const marks:{name:string,at:number,[detail:string]:unknown}[]=[]
const digest=(path:string)=>createHash('sha256').update(readFileSync(path)).digest('hex')
for(const tool of ['ffmpeg','ffprobe'])execFileSync(tool,['-version'])
const fresh=await chromium.launch(launchOptions)
const errors:string[]=[]
const page=await fresh.newPage({viewport,deviceScaleFactor:1,baseURL:previewOrigin})
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
const key=(s:string)=>page.keyboard.press(s)
const pause=(ms:number)=>page.waitForTimeout(ms)
const mark=async(name:string)=>{
 const at=await page.evaluate(()=>Reflect.get(window,'filmTime')())
 const {area,pos,step,yaw,pitch,seconds,distance,side,pod,seat,third,rescues,timeline,scans,audition}=await state(page)
 console.log(at,name,area,pos.x.toFixed(2),pos.z.toFixed(2))
 assert(rescues===0&&errors.length===0,JSON.stringify({rescues,errors}))
 marks.push({name,at,area,pos,step,yaw,pitch,seconds,distance,side,pod,seat,third,rescues,scans,audition,reel:timeline.reel,reelTime:timeline.time})
}

// Move a real pointer in a smooth arc. Use the current view angles only to
// calculate the required pixel deltas. All input goes through the same UI.
async function drag(p:Page,dx:number,dy:number,ms:number){
 const x=(viewport.width-dx)/2,y=(viewport.height-dy)/2
 assert(Math.abs(dx)<1480&&Math.abs(dy)<690,'Requested drag too large')
 if(Math.hypot(dx,dy)<3)return
 await p.mouse.move(x,y)
 await p.mouse.down()
 const start=performance.now()
 try{
  for(;;){
   const u=Math.min(1,(performance.now()-start)/ms)
   const ease=u*u*(3-2*u)
   await p.mouse.move(x+ease*dx,y+ease*dy)
   if(u===1)break
  }
 }finally{await p.mouse.up()}
}
async function aim(yaw:number,pitch:number,ms:number){
 const eye=await state(page)
 await drag(page,(eye.yaw-yaw)/.00235,(eye.pitch-pitch)/.00235,ms)
 const s=await state(page)
 assert(Math.hypot(s.yaw-yaw,s.pitch-pitch)<.012,'Lost pointer drag')
}

// Cardinal walks permit a vertical tilt while underway. Verify the final
// location after the controller has decelerated, before issuing another key.
async function move(axis:'x'|'z',target:number,brisk=false,action?:()=>Promise<void>){
 const s=await state(page)
 const sign=Math.sign(target-s.pos[axis])
 const f=sign*(axis==='z'?-Math.cos(s.yaw):-Math.sin(s.yaw))
 const r=sign*(axis==='z'?-Math.sin(s.yaw):Math.cos(s.yaw))
 const code=Math.abs(f)>.9998?(f>0?'w':'s'):Math.abs(r)>.9998?(r>0?'d':'a'):''
 assert(Boolean(code),'Begin a straight walk facing a cardinal direction')
 if(brisk)await page.keyboard.down('Shift')
 await page.keyboard.down(code)
 try{
  await Promise.all([
   page.waitForFunction(({axis,target,sign})=>{
    const {speed,pos}=window.studyState
    const ticks=Math.floor(speed/.9)
    return sign*(pos[axis]-target)>=-.035-(ticks*speed-.45*ticks*(ticks+1))/60
   },{axis,target,sign},{timeout:24500}),action?.()
  ])
 }finally{
  await page.keyboard.up(code)
  if(brisk)await page.keyboard.up('Shift')
 }
 await page.waitForFunction(()=>window.studyState.speed<.01)
 const end=await state(page)
 assert(Math.abs(end.pos[axis]-target)<.165,'Stopped at '+JSON.stringify(end.pos)+' on walk to '+axis+'='+target)
}
async function journey(){
 await mark('Redwoods')
 await pause(620)
 await move('z',startZ-24.5,true,async()=>{
  await pause(930)
  await page.keyboard.down('q')
  await drag(page,374,-114,1470)
  await pause(450)
  await drag(page,-374,114,1970)
  await page.keyboard.up('q')
 })
 await mark('Meadow')
 await key('v')
 await move('z',26.2,true,async()=>{
  await aim(0,.248,1380)
  await pause(2510)
  await aim(0,-.045,2550)
 })
 await mark('Entry')
 assert((await state(page)).action==='unlock','Missed reader')
 await key('e')
 await pause(385)
 await move('z',21.23,false,async()=>{await aim(0,0,1060)})
 await mark('Threshold')
 await aim(.91,.05,1170)
 await pause(330)
 await aim(0,0,1310)
 await move('z',berth[0])
 await mark('Glass cabin')
 assert((await state(page)).action==='ride','Missed cabin')
 await pause(430)
 await key('e')
 await page.waitForFunction(()=>window.studyState.pod.phase==='travelling')
 await pause(380)
 await key('c')
 await page.waitForFunction(()=>window.studyState.side)
 await mark('Live side view')
 await page.waitForFunction(()=>window.studyState.timeline.crossingReady)
 await mark('Inner dock')
 await move('z',8.08)
 await mark('Laboratory')
 await pause(535)
 // Approach from the clear aisle. The first-person body, seat pull,
 // return and reach all run from the visitor's ordinary input.
 await aim(Math.PI/2,-.065,1490)
 await move('x',-7.38)
 await aim(0,-.43,1360)
 await move('z',7.13)
 await aim(-.51,-.87,735)
 assert((await state(page)).action==='seat','Missed the south workstation')
 await mark('Workstation')
 await key('e')
 await page.waitForFunction(()=>window.studyState.panel==='terminal'&&!!window.studyState.transfer)
 await key('e')
 await page.waitForFunction(()=>window.studyState.seat==='STOOL-DESK-R3'&&!window.studyState.transfer)
 await pause(750)
 await aim(0,-.617,790)
 await mark('At the touchpad')
 await key('p')
 await page.locator('#channel').selectOption('B')
 await page.waitForFunction(()=>window.studyState.tap>.1)
 await page.waitForFunction(()=>window.studyState.tap===0)
 await page.locator('#hold').click()
 await page.waitForFunction(()=>window.studyState.tap>.45)
 await pause(540)
 await key('Escape')
 await aim(0,-.062,880)
 await key('p')
 await page.locator('#listen-toggle').click()
 for(const [name,signal,contacts] of [['Partial sound','early',3],['Recovered sound','sound',5]] as const){
  await page.locator('#listen-'+signal).click()
  await mark(name)
  await page.waitForFunction(()=>window.studyState.audition.progress===1)
  assert(await page.locator('#beats-'+signal+' [data-hit=yes]').count()===contacts,'Audition was interrupted')
  await pause(510)
 }
 await page.locator('#listen-toggle').click()
 await page.locator('#hold').click()
 await key('Escape')
 await pause(650)
 await key('e')
 await page.waitForFunction(()=>!window.studyState.seat&&!window.studyState.transfer)
 await aim(0,-.082,785)
 await move('z',8.08)
 await aim(-Math.PI/2,.025,1740)
 await move('x',-4.52)
 await aim(0,-.033,1450)
 await move('z',plan.lab.coreDoor.z)
 await aim(-Math.PI/2,.025,1400)
 await mark('West door')
 await move('x',-1.72)
 // Strafe along the well with the column in view.
 await move('z',1.63)
 await aim(-.796,.46,1530)
 await mark('Upper instrument')
 await pause(390)
 await aim(-.796,-.49,2420)
 await mark('Lower instrument')
 await aim(0,.08,1930)
 await move('x',2.26)
 await mark('Glass well')
 await move('z',plan.lab.coreDoor.z)
 await aim(-Math.PI/2,0,1550)
 await move('x',5.11)
 await mark('East aisle')
 await aim(-Math.PI,-.056,1330)
 await move('z',5.54)
 await aim(-Math.PI/2,-.31,1280)
 await mark('Window seat')
 await pause(410)
 await move('x',4.65,false)
 await aim(-Math.PI,-.15,1090)
 await move('z',7.5,false)
 await aim(-2.52,-.405,1370)
 assert((await state(page)).action==='scan','Missed scanner')
 await key('e')
 await pause(640)
 await page.locator('#scan-start').click()
 await mark('Sugar sample')
 await page.waitForFunction(()=>document.querySelector('#scan-status')?.textContent?.includes('complete'))
 await pause(830)
 await key('Escape')
 await pause(420)
 await aim(0,0,1610)
 await move('z',5.5,false)
 await move('x',5.11,false)
 await move('z',-5.12)
 await mark('Theatre')
 assert((await state(page)).action==='seat','Missed left seat')
 await key('v')
 await pause(520)
 await key('e')
 await page.waitForFunction(()=>window.studyState.seat==='SEAT-L'&&!window.studyState.transfer)
 await mark('Past')
 await pause(2510)
 await page.locator('#clarity').press('End')
 await pause(1520)
 await key('Escape')
 await key('v')
 await key('p')
 await page.locator('#reel').selectOption('future')
 await page.waitForFunction(()=>window.studyState.timeline.reel==='future'&&window.studyState.timeline.time>0)
 await mark('Fictional alternative')
 await pause(4080)
 await page.locator('#reel').selectOption('crossing')
 await page.waitForFunction(()=>window.studyState.timeline.reel==='crossing'&&window.studyState.timeline.time>0)
 await mark('Replaying this ride')
 await page.waitForFunction(()=>window.studyState.timeline.ride?.phase==='travelling')
 await pause(2830)
 await key('Escape')
 await key('v')
 await pause(3800)
 const s=await state(page)
 assert(s.timeline.reel==='crossing'&&s.seat==='SEAT-L'&&!!s.timeline.ride&&s.third,'Replay interrupted')
 await mark('End')
}

const edition=out+'/'+film
async function capture(){
 await page.addInitScript({path:'scripts/canvas-record.js'})
 await ready(page);await rendered(page)
 await page.locator('#enter').click()
 await page.waitForFunction(()=>window.studyState.seconds>.85)
 await key('v')
 await page.waitForFunction(()=>window.studyState.avatar)
 const {graphics,settings}=await state(page)
 const anchors=Object.fromEntries(seats.map(({id,x,z})=>[id,{x,z}]))
 const source=await page.evaluate(s=>Reflect.get(window,'startFilm')(s),anchors)
 assert(source.width===viewport.width&&source.height===viewport.height&&settings.quality==='High','Unexpected output size or quality')
 // Skip recorder startup only. There is no movement during this lead-in.
 await pause(970)
 await journey()
 await pause(370)
 const size=await page.evaluate(()=>Reflect.get(window,'stopFilm')())
 writeFileSync(raw,'')
 for(let start=0;start<size;start+=1048576){
  const chunk=await page.evaluate(s=>Reflect.get(window,'filmPart')(s,1048576),start)
  appendFileSync(raw,Buffer.from(chunk,'base64'))
 }
 assert(errors.length===0&&signature===buildId(),JSON.stringify(errors))
 const route=await page.evaluate(()=>Reflect.get(window,'filmRoute')()) as [number,number,number,number,number|null,string][]
 assert(route.length>600&&route.some(p=>p[4]!==null),'Recording is missing positions or replay')
 const data={signature,renderer:graphics,browser:'Chromium '+fresh.version(),source,quality:settings.quality,
  method:'Single continuous take. Keyboard, mouse and menu controls only. Original game canvas and stereo mix. The HTML overlay is separate from the canvas. No imported media. Real-time capture can drop frames.',marks,
  routeKeys:['recorder time ms','visitor X m','visitor Z m','live car Z m','projected car Z m or null','room'],route}
 writeFileSync(work+'/log.json',JSON.stringify(data,null,2)+'\n')
 return data
}

const log=await capture().finally(()=>fresh.close())
const input=['-hide_banner','-i',raw]
const measured=spawnSync('ffmpeg',[...input,'-vn','-af','volumedetect','-f','null','-'],{encoding:'utf-8'})
const maxDB=Number(measured.stderr.match(/max_volume: ([-\d.]+) dB/)?.[1])
assert(measured.status===0&&maxDB>-64&&maxDB<0,'Silent or clipped input')
const gain=Number(Math.min(10,-2-maxDB).toFixed(2))
const first=marks[0].at,end=marks.at(-1)!.at
const sourceFrames=(execFileSync('ffprobe',['-v','error','-select_streams','v','-show_entries','packet=pts_time',
 '-of','csv=p=0',raw],{encoding:'utf-8'})).trim().split(/\s+/).map(Number).filter(t=>t>=first&&t<end).sort((a,b)=>a-b)
const worstGapMs=Math.round(Math.max(...sourceFrames.map((t,i)=>i?t-sourceFrames[i-1]:0))*1000)
console.log('Recorded',sourceFrames.length,'source frames. Largest interval',worstGapMs,'ms')
assert(sourceFrames.length>24*(end-first)&&worstGapMs<180,'Insufficient recording cadence. Close other graphics applications and repeat.')
const chapters=work+'/timecode.ffmeta'
const offsets=marks.map(m=>Math.round((m.at-first)*1000))
writeFileSync(chapters,';FFMETADATA1\ntitle=DEVS · A walk through the facility\n'+marks.slice(0,-1).map((m,i)=>
 '[CHAPTER]\nTIMEBASE=1/1000\nSTART='+offsets[i]+'\nEND='+offsets[i+1]+'\ntitle='+m.name+'\n').join(''))
const startFade=(end-first-.82).toFixed(3)
const file=work+'/export.mp4'
const trim='trim=start='+first+':end='+end+','
const command=['-y','-loglevel','error',...input,'-i',chapters,'-map','0:v','-map','0:a','-map_metadata','1','-map_chapters','1',
 '-vf',trim+'setpts=PTS-'+first+'/TB,fps=30,fade=t=in:d=0.34,fade=t=out:st='+startFade+':d=0.8',
 '-af','a'+trim+'asetpts=PTS-'+first+'/TB,volume='+gain+'dB,afade=t=in:d=0.34,afade=t=out:st='+startFade+':d=0.8',
 '-c:v','libx264','-pix_fmt','yuv420p','-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
 '-preset','medium','-crf','22','-c:a','aac','-b:a','192k','-movflags','+faststart',file]
execFileSync('ffmpeg',command,{stdio:'inherit'})
const check=JSON.parse(execFileSync('ffprobe',['-v','error','-show_entries',
 'stream=codec_name,width,height,channels,avg_frame_rate,duration,nb_frames','-of','json',file],{encoding:'utf-8'}))
const [v,a]=check.streams
assert(v.codec_name==='h264'&&a.codec_name==='aac'&&a.channels===2&&v.width===1920&&v.height===1080&&
 v.avg_frame_rate==='30/1'&&Math.abs(Number(a.duration)-Number(v.duration))<.08&&Math.abs(Number(v.duration)-(end-first))<.09,'Bad movie export')
renameSync(file,edition+'.mp4')
const notes={...log,leadInSeconds:first,sourceFrames:sourceFrames.length,worstGapMs,
 export:{...check,gainDB:gain,sourcePeakDB:maxDB,sha256:digest(edition+'.mp4')}}
writeFileSync(edition+'.json',JSON.stringify(notes,null,2)+'\n')
console.log(edition+'.mp4',notes.export)
