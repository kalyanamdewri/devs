/** Render only the project's procedural audio through an isolated offline graph.
 * No microphone, media elements, sound device, or external request is used. */
import {devOrigin} from './ports.mjs'
import { chromium } from '@playwright/test'
import { mkdir,writeFile } from 'node:fs/promises'
import { strict as assert } from 'node:assert'
import { launchOptions } from './renderer.mjs'

const base=devOrigin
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
    const {Audition}=await import('/src/systems/audition.ts')
    const {Services}=await import('/src/systems/services.ts')
    const {Capsule}=await import('/src/systems/capsule.ts')
    const {room}=await import('/src/world/layout.ts')
    const {plan,startZ,outerDock,berth,cabinHalf}=await import('/src/world/plan.ts')
    const {door}=plan.entry
    const {visitorStride}=await import('/src/player/visitor-motion.ts')
    const sr=48000
    const round=(v,places=4)=>Number(v.toFixed(places))
    const db=v=>round(20*Math.log10(Math.max(v,1e-8)),2)
    function observer(){
      const pos={x:0,y:0,z:startZ}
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
    async function render(seconds,frequency,update,windows,session){
      const j=observer(),t=new Timeline()
      const context=new OfflineAudioContext(2,sr*seconds,sr)
      const events=[]
      const mix=new SpatialMix(context,(event,at)=>{
        const feed=j.area==='DESKS'&&session?.active?session.timeline:t
        events.push({
          t:round(at,6),kind:event.kind,pan:round(event.pan),level:round(event.level),
          rate:round(event.rate??1),reel:feed.reel,time:round(feed.time,6),phase:round(j.gaitPhase,5),area:j.area,
          ...(event.kind==='single'||event.kind==='double'?
            {source:round(feed.sampleTime,6),signal:feed.signal,variation:event.variation??0}:{}),
          ...(session?{sample:session.sample,theatreTime:t.time}:{}),
        })
      })
      let peakCost=0,firstCost=0,prev=0
      function tick(i){
        const now=context.currentTime,dt=now-prev
        j.time=now
        const gain=update(j,t,now,dt,i)
        const start=performance.now()
        mix.step(j,t,gain,false,session?.timeline)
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

    const service=await render(18,30,(j,t,now,dt,i)=>{
      j.pos.z=-8.1
      j.pos.x=now<7?-2.31:2.27
      if(i===18||i===132)j.services.tap()
      if(i===242||i===310)j.services.cooler('COOLER-1')
      if(i>=360){
        j.pos.x=j.services.flushPoint.x-.99
        j.pos.z=j.services.flushPoint.z
        if(i===375)j.services.flush()
      }
      j.services.step(dt,j.pos)
      return now<16?1:0
    },{running:[1,4],dry:[5.3,6.8],flush:[12.74,13.89],end:[17.5,17.95]})
    const route=await render(47,30,(j,t,now,dt,i)=>{
      let speed=0
      j.turn=0
      if(now<4.3)j.pos.z=startZ
      else if(now<10.6){
        speed=now<8.6?2.22:4.05
        j.pos.z-=speed*dt
      }else if(now<11.6){
        j.turn=1.85
        j.viewYaw+=j.turn*dt
      }else if(now<13.6){
        j.pos.z=door+1.5
        speed=1.74
        if(now>12.3){j.unlocked=true;j.open.set('DOOR-ENTRY',Math.min(1,(now-12.3)*1.72))}
      }else if(now<15.5){
        j.pos.z=(outerDock+door)/2
        speed=2.22
      }else if(now<17.2){
        j.pos.z=j.pod.z
        speed=1.4
      }else if(now<27.7){
        if(i===517)j.pod.request(j.pos)
        j.pod.step(dt,j.pos)
        j.pos.z=j.pod.z
      }else if(now<29.5){
        j.pos.z=(berth[1]+cabinHalf+outerDock)/2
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

    // Same five contacts in three signal modes, then the same future
    // passage twice at +1 s, once more with the horizon suspended.
    const profiles=await render(24,60,(j,t,now,dt,i)=>{
      j.pos.x=6.23;j.pos.z=-5.62
      t.advance(dt,true)
      if(i===0)t.setSignal('early')
      if(i===300){t.seek(0);t.setSignal('sound')}
      if(i===600){t.seek(0);t.setSignal('resolved')}
      if(i===900){t.select('future');t.setOffset(1);t.seek(10.41)}
      if(i===1110)t.seek(10.41)
      if(i===1230){t.setHorizon(false);t.seek(11.26)}
      if(i===1290)t.select('local')
      return i<1350?1:0
    },{
      missing:[1.389,1.49],sound:[6.389,6.49],resolved:[11.389,11.49],
      approach:[15.175,15.305],loss:[16.02,18.25],return:[18.69,18.81],end:[22.69,23.92],
    })

    // Compare at the desk with the theatre parked beyond the future limit.
    // Turn around during recovery, interrupt a new pass before its first
    // contact, then run one outside the office to check for leakage.
    const session=new Audition()
    const audition=await render(16,60,(j,t,now,dt,i)=>{
      j.pos.x=i>=687&&i<786?-3.12:-6.42
      j.pos.z=.15
      j.viewYaw=now<7.48?0:Math.PI
      session.advance(dt)
      if(i===0){
        t.select('future');t.seek(13.25);t.playing=false
        session.start('early')
      }
      if(i===330||i===642||i===687)session.start('sound')
      if(i===660||i===786)session.stop()
      return i<870?1:0
    },{
      first:[.461,.54],missing:[1.389,1.49],restored:[6.887,6.99],
      turned:[7.82,7.93],end:[15.51,15.93],
    },session)

    const stress=await render(16,30,(j,t,now,dt,i)=>{
      j.pos.x=.34
      j.speed=4.05;j.turn=2.2
      j.gaitPhase+=j.speed*dt/visitorStride(j.speed)
      if(i%9===0 && i<420){
        j.pos.z=door+.19
        j.open.set('DOOR-ENTRY',i%18?1:0)
        j.unlocked=i%18>0
      }else j.pos.z=door+.17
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
    return {sampleRate:sr,channels:2,route,reel,profiles,audition,stress,service,lifecycle}
  })
  report.chromium=browser.version()
  const path=folder+'/vis3-audio.json'
  await writeFile(path,JSON.stringify(report,null,2)+'\n')
  console.log(path,report.chromium)
  for(const name of ['route','reel','profiles','audition','stress','service']){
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
  assert.deepEqual(service.events.map(e=>e.kind),['valve','valve','cooler','cooler','flush'])
  assert.ok(service.spans.running.rmsDB>service.spans.dry.rmsDB+3)
  assert.ok(service.spans.running.rightDB>service.spans.running.leftDB+2)
  assert.ok(service.events.slice(2,4).every(e=>e.pan<-.2))
  assert.ok(service.spans.flush.rmsDB>service.spans.dry.rmsDB+2)
  assert.ok(service.spans.flush.rightDB>service.spans.flush.leftDB+1)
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
  const p=report.profiles
  const modes=p.events.filter(e=>e.reel==='past')
  const indices=signal=>modes.filter(e=>e.signal===signal).map(e=>Math.round((e.source-.465)/.93))
  assert.deepEqual(indices('early'),[0,2,3])
  assert.deepEqual(indices('sound'),[0,1,2,3,4])
  assert.deepEqual(indices('resolved'),indices('sound'))
  assert.ok(modes.every(e=>e.signal==='early'?e.variation>0:e.variation===0))
  const comparison=p.events.filter(e=>e.reel==='future')
  assert.equal(comparison.length,3)
  assert.ok(comparison.every(e=>Math.abs(e.source-e.time-1)<.00001))
  assert.ok(comparison[0].source<12&&comparison[1].source<12&&comparison[2].source>12)
  for(const h of p.events){
    const delta=h.source-(.465+.93*Math.round((h.source-.465)/.93))
    assert.ok(delta>=-1e-5&&delta<.021,'profile click at '+h.source)
  }
  for(const k of ['sound','resolved'])assert.ok(p.spans[k].peakDB>p.spans.missing.peakDB+5)
  for(const k of ['approach','return'])assert.ok(p.spans[k].peakDB>p.spans.loss.peakDB+4)
  assert.ok(p.spans.loss.rmsDB> -65&&p.spans.loss.rmsDB< -38)
  const desk=report.audition
  const beats=signal=>desk.events.filter(e=>e.signal===signal).map(e=>e.sample)
  assert.deepEqual(beats('early'),[0,2,3])
  assert.deepEqual(beats('sound'),[0,1,2,3,4])
  assert.equal(desk.events.length,8)
  for(const e of desk.events){
    assert.ok(e.kind==='single'&&e.t<10.5&&e.reel==='past'&&e.area==='DESKS')
    assert.ok(e.pan===0&&e.theatreTime===13.25)
    // The desk's fixed .72 lookback maps to .542... after the exponential
    // response. It must use the middle damage band and recover to the dry cue.
    assert.equal(e.variation,e.signal==='early'?2:0)
    const delay=e.source-(.465+.93*e.sample)
    assert.ok(delay>=-1e-5&&delay<.021)
  }
  for(const k of ['restored','turned'])assert.ok(desk.spans[k].peakDB>desk.spans.missing.peakDB+6)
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
