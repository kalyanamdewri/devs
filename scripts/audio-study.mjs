/** Render only the project's procedural audio through an isolated offline graph.
 * No microphone, media elements, sound device, or external request is used. */
import { chromium } from '@playwright/test'
import { mkdir,writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import { launchOptions } from './renderer.mjs'

const base='http://127.0.0.1:5178'
const folder='output/playwright/scratch'
await mkdir(folder,{recursive:true})
const browser=await chromium.launch(launchOptions)
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route(base+'/audio-study',r=>r.fulfill({
    contentType:'text/html',body:'<!DOCTYPE html><title>Offline sound check</title>',
  }))
  await page.goto(base+'/audio-study')
  const report=await page.evaluate(async()=>{
    const {SpatialMix,Soundscape}=await import('/src/systems/audio.ts')
    const {Timeline}=await import('/src/systems/timeline.ts')
    const {Services}=await import('/src/systems/services.ts')
    const {Capsule}=await import('/src/systems/capsule.ts')
    const {room}=await import('/src/world/layout.ts')
    const {visitorStride}=await import('/src/player/visitor-motion.ts')
    const sr=48000
    const round=(v,places=4)=>Number(v.toFixed(places))
    const db=v=>round(20*Math.log10(Math.max(v,1e-8)),2)
    function observer(){
      const pos={x:0,y:0,z:83.5}
      return {pos,eye:pos,viewYaw:0,orbitYaw:0,third:false,time:0,gaitPhase:0,speed:0,strafe:0,turn:0,
        seated:null,tap:0,pod:new Capsule(),open:new Map(),unlocked:false,scans:0,services:new Services(),get area(){return room(pos)}}
    }
    function measure(buffer,start=0,end=buffer.duration){
      const l=buffer.getChannelData(0),r=buffer.getChannelData(1)
      const a=Math.ceil(start*sr),b=Math.floor(end*sr)
      let peak=0,left=0,right=0,dc=0,difference=0,jump=0
      for(let i=a;i<b;i++){
        if(!Number.isFinite(l[i]+r[i]))throw new Error('Non-finite rendered sample at '+i)
        peak=Math.max(peak,Math.abs(l[i]),Math.abs(r[i]))
        left+=l[i]**2;right+=r[i]**2
        dc+=l[i]+r[i]
        difference+=(l[i]-r[i])**2
        if(i)jump=Math.max(jump,Math.abs(l[i]-l[i-1]),Math.abs(r[i]-r[i-1]))
      }
      const n=b-a
      return {span:[start,end],peak:round(peak,7),peakDB:db(peak),rmsDB:db(Math.sqrt((left+right)/(2*n))),
        leftDB:db(Math.sqrt(left/n)),rightDB:db(Math.sqrt(right/n)),sideDB:db(Math.sqrt(difference/(4*n))),
        dc:round(dc/(2*n),7),maxDelta:round(jump,5)}
    }
    async function render(seconds,frequency,update,windows){
      const j=observer(),t=new Timeline()
      const context=new OfflineAudioContext(2,sr*seconds,sr)
      const events=[]
      const mix=new SpatialMix(context,(event,at)=>events.push({
        t:round(at,6),kind:event.kind,pan:round(event.pan),level:round(event.level),
        rate:round(event.rate??1),reel:t.reel,time:round(t.time,6),phase:round(j.gaitPhase,5),area:j.area,
      }))
      let peakCost=0,firstCost=0,prev=0
      function tick(i){
        const now=context.currentTime,dt=now-prev
        j.time=now
        const gain=update(j,t,now,dt,i)
        const start=performance.now()
        mix.step(j,t,gain)
        const cost=performance.now()-start
        if(i===0)firstCost=round(cost,2)
        peakCost=Math.max(peakCost,cost)
        prev=now
      }
      tick(0)
      const pauses=[]
      for(let i=1;i<seconds*frequency;i++)pauses.push(context.suspend(i/frequency))
      const rendering=context.startRendering()
      for(let i=0;i<pauses.length;i++){
        await pauses[i]
        tick(i+1)
        await context.resume()
      }
      const buffer=await rendering
      const spans={}
      for(const [label,range] of Object.entries(windows))spans[label]=measure(buffer,...range)
      const before=mix.stats()
      mix.dispose()
      mix.dispose()
      return {seconds,frequency,events,peakCost:round(peakCost,2),firstCost,mix:measure(buffer),spans,
        before,after:mix.stats()}
    }

    const service=await render(16,30,(j,t,now,dt,i)=>{
      j.pos.z=-8.1
      j.pos.x=now<7?-2.31:2.27
      if(i===18||i===132)j.services.tap()
      if(i===242||i===310)j.services.cooler('COOLER-1')
      j.services.step(dt,j.pos)
      return now<13?1:0
    },{running:[1,4],dry:[5.3,6.8],end:[15.5,15.95]})
    const route=await render(47,30,(j,t,now,dt,i)=>{
      let speed=0
      j.turn=0
      if(now<4.3)j.pos.z=83.5
      else if(now<10.6){
        speed=now<8.6?2.22:4.05
        j.pos.z-=speed*dt
      }else if(now<11.6){
        j.turn=1.85
        j.viewYaw+=j.turn*dt
      }else if(now<13.6){
        j.pos.z=27.3
        speed=1.74
        if(now>12.3){j.unlocked=true;j.open.set('DOOR-ENTRY',Math.min(1,(now-12.3)*1.72))}
      }else if(now<15.5){
        j.pos.z=22.6
        speed=2.22
      }else if(now<17.2){
        j.pos.z=j.pod.z
        speed=1.4
      }else if(now<27.7){
        if(i===517)j.pod.request(j.pos)
        j.pod.step(dt,j.pos)
        j.pos.z=j.pod.z
      }else if(now<29.5){
        j.pos.z=14.11
      }else if(now<32.5){
        j.pos.z=0;j.pos.x=1.7;j.viewYaw=now<31?0:Math.PI
      }else if(now<34){
        j.pos.x=6.2;j.pos.z=5.5
        if(now>33)j.scans=1
      }else if(now<36){
        j.pos.x=5.58;j.pos.z=-5.66;j.viewYaw=0
        speed=1.54
        t.playing=false
      }else if(now<40.7){
        t.playing=true;t.advance(dt,true)
      }else if(now<42.2){
        t.advance(dt,true)
      }else if(now<43.65){
        if(t.reel!=='local')t.select('local')
        t.advance(dt,true)
      }else{j.pos.x=-6.4;j.pos.z=1.7}
      j.speed=speed
      j.gaitPhase+=speed*dt/visitorStride(speed)
      return (now>40.7&&now<42.2)||now>45.36?0:.64
    },{
      forest:[1,4.1],earth:[4.65,8.42],brisk:[8.85,10.54],concrete:[11.8,13.55],bronze:[13.8,15.45],
      cabin:[15.7,17.1],sealed:[18.5,18.93],moving:[20.3,23.7],vacuum:[28,29.31],
      coreLeft:[30.21,30.95],coreRight:[31.74,32.43],scan:[32.75,33.92],rug:[34.2,35.93],
      projector:[36.19,40.54],mute:[40.82,42.14],local:[42.46,43.52],desks:[44.37,45.32],end:[45.51,46.89],
    })

    const reel=await render(24,60,(j,t,now,dt,i)=>{
      j.pos.x=6.23;j.pos.z=-5.62
      t.advance(dt,true)
      if(i===1002)t.seek(6.072)
      if(i===1029)t.playing=false
      if(i===1047)t.select('future')
      if(i===1081)t.playing=false
      if(i===1107)t.playing=true
      if(i===1161)t.select('local')
      if(i===1206){t.select('future');t.seek(.45)}
      if(i===1263)t.select('past')
      if(i===1294)t.seek(13.487)
      if(i===1314)t.playing=false
      return i>=1205&&i<1255||i>=1350?0:1
    },{
      first:[.461,.54],before:[.36,.46],afterLoop:[16.46,16.57],
      local:[19.56,20.02],muted:[20.22,20.85],end:[22.6,23.93],
    })

    const stress=await render(16,30,(j,t,now,dt,i)=>{
      j.pos.x=.34;j.pos.z=22
      j.speed=4.05;j.turn=2.2
      j.gaitPhase+=j.speed*dt/visitorStride(j.speed)
      if(i%9===0 && i<420){
        j.pos.z=25.99
        j.open.set('DOOR-ENTRY',i%18?1:0)
        j.unlocked=i%18>0
      }else j.pos.z=25.97
      return i>420?0:1
    },{end:[14.34,15.92]})

    // Exercise the lifecycle with a disposable offline graph and a simulated
    // browser state. No hardware context is started, even under autoplay.
    const Native=window.AudioContext
    let created=0,closed=0,suspended=0,resumed=0
    const lifecycle={}
    try{
      let change
      window.AudioContext=class{
        constructor(){
          const c=new OfflineAudioContext(2,24000,sr)
          let state='suspended'
          change=(s)=>{state=s;c.onstatechange?.(new Event('statechange'))}
          Object.defineProperties(c,{
            state:{get:()=>state},
            resume:{value:async()=>{resumed++;change('running')}},
            suspend:{value:async()=>{suspended++;change('suspended')}},
            close:{value:async()=>{closed++;change('closed')}},
          })
          created++
          return c
        }
      }
      const s=new Soundscape(),j=observer(),t=new Timeline()
      s.step(j,t,1)
      lifecycle.before=[created,s.status]
      lifecycle.first=await s.start()
      s.step(j,t,.64)
      change('interrupted')
      lifecycle.interrupted=s.status
      lifecycle.resumed=await s.start()
      s.mute(true)
      await s.start()
      await new Promise(r=>setTimeout(r,62))
      lifecycle.cancelledSuspend=s.status
      s.mute(true)
      await new Promise(r=>setTimeout(r,62))
      lifecycle.paused=s.status
      lifecycle.returned=await s.start()
      s.mute()
      lifecycle.pendingMenu=s.status
      await s.start()
      await new Promise(r=>setTimeout(r,390))
      lifecycle.reopened=s.status
      s.mute()
      await new Promise(r=>setTimeout(r,390))
      lifecycle.menuPaused=s.status
      await s.start()
      s.dispose();s.dispose()
      lifecycle.after=[created,closed,suspended,resumed,s.status,await s.start()]
      window.AudioContext=class{constructor(){throw new Error('simulated permission denial')}}
      const blocked=new Soundscape()
      lifecycle.denied=await blocked.start()
      blocked.dispose()
    }finally{ window.AudioContext=Native }
    return {sampleRate:sr,channels:2,route,reel,stress,service,lifecycle}
  })
  report.chromium=browser.version()
  const path=folder+'/vis2-audio.json'
  await writeFile(path,JSON.stringify(report,null,2)+'\n')
  console.log(path,report.chromium)
  for(const name of ['route','reel','stress','service']){
    const r=report[name]
    console.log(name,'peak',r.mix.peakDB,'dBFS, RMS',r.mix.rmsDB,'dBFS,',r.events.length,'events, max voices',r.before.peakVoices)
    assert.ok(r.mix.peak<.88 && r.mix.rmsDB< -18 && Math.abs(r.mix.dc)<.002)
    assert.equal(r.spans.end.peak,0)
    assert.equal(r.before.voices,0)
    assert.equal(r.before.layers,0)
    assert.ok(r.before.peakLayers<=11 && r.before.bytes<7*1024*1024)
    assert.ok(r.before.peakVoices<=16)
    for(const key of ['layers','samples','spaces','voices','bytes'])assert.equal(r.after[key],0)
  }
  const service=report.service
  assert.deepEqual(service.events.map(e=>e.kind),['valve','valve','cooler','cooler'])
  assert.ok(service.spans.running.rmsDB>service.spans.dry.rmsDB+3)
  assert.ok(service.spans.running.rightDB>service.spans.running.leftDB+2)
  assert.ok(service.events.slice(2).every(e=>e.pan<-.2))
  const {spans,events}=report.route
  for(const type of ['earth','slab','metal','vinyl','carpet','cloth','scanner','reader','glass','latch','track','dock','release'])
    assert.ok(events.some(e=>e.kind===type),type+' missing')
  assert.ok(events.some(e=>e.kind==='warble'||e.kind==='pip'))
  const steps=events.filter(e=>['earth','slab','metal','vinyl','carpet'].includes(e.kind))
  for(const e of steps){
    const strike=Math.floor(e.phase*2)
    assert.ok(Math.sign(e.pan)===(strike%2?-1:1))
    assert.ok(e.phase*2-strike<.14)
  }
  const intervals=steps.filter(e=>e.t>=5&&e.t<=8.4)
  const averageInterval=(intervals.at(-1).t-intervals[0].t)/(intervals.length-1)
  assert.ok(Math.abs(averageInterval-1.67310/(2*2.22))<.01)
  assert.ok(spans.rug.rmsDB<spans.bronze.rmsDB-2)
  for(const name of ['vacuum','mute'])assert.equal(spans[name].peak,0)
  assert.ok(spans.coreLeft.leftDB>spans.coreLeft.rightDB+3)
  assert.ok(spans.coreRight.rightDB>spans.coreRight.leftDB+3)
  assert.ok(spans.moving.sideDB> -70 && spans.desks.sideDB> -76)
  assert.ok(spans.forest.sideDB> -62 && spans.moving.rmsDB>spans.sealed.rmsDB+2)
  const hits=report.reel.events.filter(e=>e.kind==='single'||e.kind==='double')
  const opening=hits.filter(e=>e.t<16.58)
  assert.equal(opening.length,18)
  let maxDelay=0
  for(const h of hits){
    const delta=h.time-(.465+.93*Math.round((h.time-.465)/.93))
    assert.ok(delta>=-1e-5 && delta<.021,'detached click at '+h.time)
    maxDelay=Math.max(maxDelay,delta)
  }
  assert.equal(hits.filter(h=>h.kind==='double').length,2)
  assert.equal(hits.filter(h=>h.t>=19.35&&h.t<21.05).length,0)
  assert.equal(report.reel.spans.muted.peak,0)
  assert.ok(report.reel.spans.first.peakDB>report.reel.spans.before.peakDB+5)
  console.log('Maximum pendulum dispatch delay',(1000*maxDelay).toFixed(2),'ms over',hits.length,'audible impacts')
  const life=report.lifecycle
  assert.deepEqual(life.before,[0,'off'])
  assert.deepEqual(life.after,[1,1,2,4,'off',false])
  assert.ok(life.first&&life.resumed&&life.returned&&!life.denied)
  assert.equal(life.interrupted,'interrupted')
  assert.equal(life.cancelledSuspend,'running')
  assert.equal(life.paused,'suspended')
  assert.equal(life.pendingMenu,'suspended')
  assert.equal(life.reopened,'running')
  assert.equal(life.menuPaused,'suspended')
  assert.deepEqual(errors,[])
}finally{
  await browser.close()
}
