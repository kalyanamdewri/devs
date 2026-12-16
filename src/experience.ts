import {rendererClass} from './visual/backend'
import type * as T from 'three'
import {dt} from './player/physics'
import {Input,type Mode} from './player/input'
import {Journey,still,type SavePoint} from './systems/journey'
import {Soundscape} from './systems/audio'
import {read,write,options} from './systems/storage'
import {inventory} from './visual/inventory'
import {Stage} from './visual/stage'
import {sideAvailable} from './visual/crossing-camera'
import {cameras,type CameraFit} from './visual/cameras'
import {drawPreview,Inspector,previews,type Registry} from './ui/inspection'
import {instrumentPanel} from './ui/instruments'
import {areas,el,show,button,input,label,listen,toast,fail,loading} from './ui/dom'
import {localStudy,mapPage} from './ui/plan'
import {Overlay} from './ui/overlay'
import {playback} from './ui/player'
import {preferences,loadSettings} from './ui/settings'

const query=new URLSearchParams(location.search)
const screenPages=new Set(['instrument','scan','terminal'])
/** The live journey, optical previews and inspection cameras never share transforms. */
export class Experience {
 private j=new Journey()
 private stage:Stage
 private prefs=loadSettings()
 private sound=new Soundscape()
 private input:Input
 private overlay=new Overlay(this.j)
 private menu=el<HTMLDialogElement>('menu')
 private player:ReturnType<typeof playback>
 private panels:ReturnType<typeof instrumentPanel>
 private inspector:Inspector
 private preview=0
 private mode:Mode='cover'
 private sheet=''
 private quickPlan=false
 private last=0
 private remainder=0
 private frameId=0
 private redraw=true
 private shot?:CameraFit
 private frameNo=0
 private running=true
 private suspended=false
 private resumed=false
 private lastSave=-1
 private audioError=false
 private disposed=false
 constructor(renderer:T.WebGLRenderer){
  const canvas=renderer.domElement
  this.stage=new Stage(renderer,this.j)
  this.inspector=new Inspector(this.stage,()=>this.endTools())
  this.player=playback(this.stage.projection,()=>this.level())
  this.panels=instrumentPanel(this.stage,()=>this.soundOn(),()=>this.level()>0&&this.sound.status==='running')
  this.input=new Input(canvas,this.prefs,{
   mode:()=>this.mode,focus:()=>this.anyDialog(),
   key:c=>this.key(c),look:(dx,dy)=>this.mode==='walk'?this.j.aim(dx,dy,this.input.orbit):this.inspector.aim(dx,dy),
   pause:()=>this.openPage('pause'),wake:()=>this.soundOn(),probe:(x,y)=>this.inspector.sample(x,y)
  })
  this.shot=cameras.find(c=>c.id===query.get('shot'))
  if(this.shot){
   this.mode='capture';this.prefs=Object.assign(this.prefs,options({quality:query.get('preset')}))
   this.stage.finish.neutral=query.get('neutral')==='1'
   this.stage.finish.exposure=Number(query.get('exposure'))||1.03
   this.stage.projection.timeline.seek(Number(query.get('time'))||0)
  }
  if(query.has('qa')||this.shot)this.diagnostics()
  this.setup()
  this.resize()
 }
 private async registry(){
  try{
   const response=await fetch(new URL('ledger.json',document.baseURI))
   if(!response.ok)throw Error()
   const registry:Registry=await response.json()
   if(!registry?.records?.C07||!Number.isInteger(registry.views))throw Error()
   this.inspector.registry=registry
   label('credits-info',registry.views+' distinct reference views. Locally bundled type by Manrope and IBM Plex. See the source ledger and license folder for credits.')
   document.body.dataset.ledger='ready'
  }catch{
   label('credits-info','Reference notes are unavailable. Camera names and the walkthrough are still available.')
   document.body.dataset.ledger='missing'
  }
 }
 private anyDialog(){return this.menu.open||this.player.dlg.open}
 private setup(){
  void this.registry()
  if(!this.shot){
   this.stage.finish.exposure=this.prefs.exposure
   this.stage.night=this.prefs.night
  }
  this.stage.bob=this.prefs.bob;this.j.reduced=this.stage.reduced=this.prefs.reduced
  preferences(this.prefs,k=>{
   this.stage.bob=this.prefs.bob;this.j.reduced=this.stage.reduced=this.prefs.reduced
   this.stage.finish.exposure=this.prefs.exposure
   if(k==='night')this.stage.night=this.prefs.night
   if(k==='quality'){this.resize();this.stage.prepare()}
   if(k==='sound'){
    if(this.prefs.sound)this.soundOn()
    else this.sound.mute()
   }
   this.redraw=true
  })
  listen('prev',()=>this.cycle(-1));listen('next',()=>this.cycle(1))
  listen('enter',()=>this.begin(false));listen('resume',()=>this.begin(true))
  listen('fullscreen',()=>this.fullscreen())
  listen('pause',()=>this.openPage('pause'))
  listen('view',()=>this.toggle())
  listen('ride-camera',()=>this.sideCamera())
  listen('prompt',()=>this.act())
  listen('playback',()=>this.screen())
  listen('back',()=>this.back())
  listen('photo',()=>this.tools(true));listen('inspect',()=>this.tools(false))
  listen('macro',()=>this.tools(false,'wiring'))
  listen('map-study',()=>this.tools(false,...localStudy(this.j)))
  listen('section-study',()=>this.tools(false,'diagonal','T1-GAP'))
  listen('save',()=>{const ok=this.save(true);this.close();toast(ok?'Position saved on this device.':'Browser storage is unavailable.')})
  listen('load',()=>this.begin(true,'manual'))
  listen('reset',()=>{this.begin(false);toast('Returned to the redwood path.')})
  listen('home',()=>this.home())
  document.querySelectorAll<HTMLElement>('[data-open]').forEach(n=>n.onclick=()=>this.openPage(n.dataset.open!))
  document.querySelectorAll<HTMLElement>('[data-close]').forEach(n=>n.onclick=()=>this.close())
  for(const dialog of [this.menu,this.player.dlg]){
   dialog.oncancel=e=>{e.preventDefault();this.back()}
   dialog.addEventListener('click',e=>{
    const rect=dialog.getBoundingClientRect()
    if(e.target===dialog&&e.detail!==0&&(e.clientX<rect.left||e.clientX>rect.right||e.clientY<rect.top||e.clientY>rect.bottom))this.close()
   })
  }
  addEventListener('resize',()=>this.resize())
  const suspend=()=>{
   if(!this.running||this.suspended)return
   this.last=0;this.input.clear()
   this.suspended=true
   this.save()
   this.sound.mute(true);this.stage.projection.media.pause()
  }
  const resume=()=>{
   if(!this.running||document.hidden)return
   this.last=0;this.suspended=false
   this.redraw=true
   if(this.mode==='walk'&&(!this.menu.open||screenPages.has(this.sheet)))this.soundOn()
  }
  document.addEventListener('visibilitychange',()=>document.hidden?suspend():resume())
  addEventListener('blur',suspend);addEventListener('focus',resume)
  document.addEventListener('freeze',suspend);document.addEventListener('resume',resume)
  addEventListener('pagehide',e=>{
   if(this.running)this.save()
   if(!e.persisted)this.dispose()
  })
  addEventListener('pageshow',e=>{if(e.persisted){this.last=0;this.redraw=true}})
  const node=this.stage.renderer.domElement
  node.addEventListener('webglcontextlost',e=>{
   e.preventDefault()
   if(this.disposed)return
   const saved=this.save()
   this.dispose()
   fail('Graphics were interrupted. '+(saved?'Your position was saved. ':'')+'Reload to start the renderer again.')
  })
  node.addEventListener('webglcontextrestored',()=>{
   if(!this.running)label('loadtext','Graphics restored. Reload to rebuild the lighting and resume.')
  })
  this.updateResume()
 }
 private updateResume(){
  const exists=!!read('save')
  show('resume',exists)
  button('load').disabled=!read('manual')
 }
 private save(manual=false){
  // A photographer or inspector still owns a live journey. Only the
  // journey is serialized, never a free camera or a release study.
  if(this.mode==='cover'||this.mode==='capture')return false
  this.lastSave=this.j.time
  const point=this.j.save()
  const pinned=manual&&write('manual',point)
  const latest=write('save',point)
  return manual?pinned:latest
 }
 private level(){return this.prefs.sound?this.prefs.volume:0}
 private soundOn(){
  if(!this.prefs.sound||this.sound.status==='running')return
  void this.sound.start().then(ok=>{
   if(!ok&&!this.audioError){
    this.audioError=true;toast('Sound unavailable. Continue with the volume off or retry in Settings.')
   }
  })
 }
 private async fullscreen(){
  try{
   if(document.fullscreenElement)await document.exitFullscreen()
   else await document.documentElement.requestFullscreen()
  }catch{toast('Fullscreen is unavailable in this browser.')}
 }
 private resize(){
  this.stage.resize(innerWidth,innerHeight,this.prefs.quality)
  this.redraw=true
 }
 private begin(restore:boolean,slot:'manual'|'save'='save'){
  this.close()
  this.stage.side=false
  if(!restore){
   this.j.reset();this.j.third=false
   this.stage.scan=-1
   this.j.distance=0
  }else if(!this.j.restore(read(slot) as SavePoint)){
   restore=false;this.j.third=false
   toast('Could not use that save. Returned to the redwood path.')
  }
  if(!restore){
   const p=this.stage.projection
   p.clearRecord()
   p.blank(false)
   p.select('past')
   p.timeline.setSignal('early')
   p.timeline.setLookback(.72)
   p.timeline.setView(this.prefs.reduced?'fixed':'track')
   p.timeline.setHorizon(true)
   this.j.scans=0
  }
  else this.stage.projection.record.cancelAttempt()
  this.mode='walk'
  this.resumed=restore
  this.lastSave=this.j.time
  this.overlay.reset()
  this.soundOn();this.input.clear()
  this.stage.renderer.domElement.focus({preventScroll:true})
  this.display()
 }
 private home(){
  this.save()
  this.close()
  this.stage.projection.media.pause()
  this.sound.mute()
  this.mode='cover'
  this.preview=0
  this.updateResume();this.display()
 }
 private cycle(dir:number){
  this.preview=(this.preview+dir+previews.length)%previews.length
  this.redraw=true
 }
 private display(){
  show('cover',this.mode==='cover')
  show('hud',this.mode==='walk'&&!this.anyDialog())
  document.body.dataset.mode=this.mode
  this.last=this.remainder=0;this.redraw=true
 }
 private openPage(page:string){
  if(this.mode!=='walk'&&this.mode!=='cover')return
  this.input.unlock()
  this.quickPlan=page==='plan'&&!this.menu.open
  if(page==='plan')mapPage(this.j,this.stage.camera)
  this.sheet=page
  this.menu.classList.toggle('object-panel',screenPages.has(page))
  this.updateResume()
  for(const s of document.querySelectorAll<HTMLElement>('#sheet>section'))s.hidden=s.id!==page+'-page'
  const credit=el('menu').querySelector<HTMLElement>('[data-open=credits]')!
  credit.hidden=page==='credits'
  const isInstrument=screenPages.has(page)
  if(!isInstrument){this.panels.close();this.j.panel=null;this.sound.mute();this.stage.projection.media.pause()}
  label('menu-status',this.mode==='cover'?'Amaya':areas[this.j.area])
  label('back',page==='pause'||this.quickPlan||this.mode==='cover'||isInstrument?'Close':'Back')
  if(!this.menu.open)this.menu.showModal()
  el('sheet').scrollTop=0
  show('hud',false);this.input.clear()
  if(isInstrument)this.panels.reset()
  this.last=0
 }
 private close(){
  this.panels.close()
  if(this.menu.open)this.menu.close()
  if(this.player.dlg.open){this.player.cancelImport();this.player.dlg.close()}
  this.sheet=''
  this.j.panel=null
  this.input.clear();this.last=0
  if(this.mode==='walk'){
   this.stage.renderer.domElement.focus({preventScroll:true})
   show('hud');this.soundOn()
  }
 }
 private back(){
  if(!this.quickPlan&&this.mode==='walk'&&this.menu.open&&this.sheet!=='pause'&&!screenPages.has(this.sheet))this.openPage('pause')
  else this.close()
 }
 private tools(photo:boolean,id?:string,source?:string){
  this.close();this.input.unlock();show('toast',false)
  this.mode=photo?'photo':'inspect'
  this.stage.projection.media.pause();this.sound.mute()
  if(photo)this.stage.walk(0)
  this.inspector.start(photo,id,source)
  this.display()
 }
 private endTools(){
  this.inspector.finish();this.input.clear()
  this.mode='walk'
  this.stage.renderer.domElement.focus({preventScroll:true})
  this.display();this.soundOn()
 }
 private toggle(){
  this.stage.side=false
  this.j.third=!this.j.third
  this.stage.renderer.domElement.focus({preventScroll:true})
 }
 private sideCamera(){
  if(!sideAvailable(this.j.pod))return
  this.stage.side=!this.stage.side
  this.stage.renderer.domElement.focus({preventScroll:true})
 }
 private focusPanel(){
  if(!this.j.panel)return
  this.input.unlock()
  if(this.j.panel==='screen'){show('hud',false);this.player.open()}
  else this.openPage(this.j.panel)
 }
 private act(){
  if(this.mode!=='walk'||this.anyDialog())return
  this.j.interact();this.focusPanel()
 }
 private screen(){
  this.j.controlScreen();this.focusPanel()
 }
 private key(code:string){
  if(document.body.dataset.ready!=='true')return false
  if(this.anyDialog()){
   if(code==='KeyM'&&this.sheet==='plan')this.close()
   else if(this.sheet==='pause'&&code==='KeyM')this.openPage('plan')
   else if(this.sheet==='pause'&&(code==='KeyF'||code==='KeyG'))this.tools(code==='KeyF')
   else if(code==='KeyP'&&this.player.dlg.open)this.close()
   else if(code==='KeyE'&&this.j.panel)this.close()
   else if(code==='Space'&&this.player.dlg.open&&
    !document.activeElement?.matches('input[type=checkbox],select,summary,button:not(#play)'))this.player.toggle()
   else return false
   return true
  }
  switch(this.mode){
   case 'inspect':case 'photo':
    if(code==='Escape'||code==='KeyF'||code==='KeyG')this.endTools()
    else if(code==='KeyH')this.inspector.hide()
    else if(code==='KeyE')this.inspector.sample()
    else if(code==='Enter')this.inspector.save()
    else return false
    return true
   case 'cover':
    if(code==='Enter')this.begin(false)
    else if(code==='ArrowLeft')this.cycle(-1)
    else if(code==='ArrowRight')this.cycle(1)
    else return false
    return true
   case 'walk':
    switch(code){
     case 'KeyM':this.openPage('plan');break
     case 'KeyN':input('night').click();toast(this.prefs.night?'Forest at night':'Forest in daylight');break
     case 'KeyV':this.toggle();break
     case 'KeyC':this.sideCamera();break
     case 'KeyE':case 'Enter':this.act();break
     case 'Escape':this.openPage('pause');break
     case 'KeyP':this.screen();break
     case 'KeyF':this.tools(true);break
     case 'KeyG':this.tools(false);break
     default:return false
    }
    return true
  }
  return false
 }
 private walk(delta:number){
  const active=!this.menu.open||screenPages.has(this.sheet)
  if(!active){
   if(this.redraw)this.stage.walk(0)
   return
  }
  const j=this.j,act=this.anyDialog()?still:this.input.sample(),proj=this.stage.projection
  this.remainder+=delta
  while(this.remainder>=dt){
   j.step(act)
   if(proj.record.step(j)&&proj.timeline.reel==='crossing')proj.seek(0)
   this.remainder-=dt
  }
  if(j.time-this.lastSave>22)this.save()
  const cinema=j.area==='PROJECTOR'
  proj.tick(delta,cinema,this.level())
  this.panels.audition.advance(delta)
  if(this.menu.open)this.panels.update()
  else if(this.player.dlg.open)this.player.update()
  else{
   this.overlay.update(this.stage.side)
   show('reticle',this.prefs.reticle&&!j.third&&!j.seated&&!this.stage.side)
  }
  this.sound.step(j,proj.timeline,this.level(),this.stage.night,this.panels.audition.timeline)
  this.stage.walk(delta)
 }
 private tick=(now:number)=>{
  if(!this.running)return
  try{
   const delta=this.last?Math.min(.12,Math.max(0,(now-this.last)*.001)):0
   this.last=now
   if(!document.hidden&&(!this.suspended||this.mode==='capture')){
    if(this.mode==='walk')this.walk(delta)
    else if(this.mode==='photo'||this.mode==='inspect')this.inspector.frame(delta,this.input.sample(),this.redraw)
    else if(this.redraw&&this.shot)this.stage.snapshot(this.shot)
    else if(this.redraw)drawPreview(this.preview,this.stage)
    this.redraw=false
    this.frameNo++
   }
   this.frameId=requestAnimationFrame(this.tick)
  }catch(e){
   this.stop()
   fail('The 3D view was interrupted. Reload to restart the viewer.')
   console.error(e)
  }
 }
 async start(){
  // The walk has authored fallbacks for every optional texture and the
  // bounce field. Do not keep the visitor on a loader for a stalled map.
  // Optical fixtures explicitly wait for the final resolved material set.
  let timer=0
  const failures=this.shot?await this.stage.ready:await Promise.race([
   this.stage.ready,
   new Promise<null>(resolve=>{timer=window.setTimeout(()=>resolve(null),1600)})
  ])
  clearTimeout(timer)
  if(!this.running)return
  const status=(list:string[])=>{document.body.dataset.surfaces=list.length?'fallback':'ready'}
  if(failures)status(failures)
  else document.body.dataset.surfaces='streaming'
  if(!this.shot){
   await this.stage.warmup(async step=>{
    if(!this.running)return false
    if(step==='room')await loading(4/8,'Lighting the chamber and laboratory…')
    else if(step==='woodland')await loading(5/8,'Lighting the forest…')
    else await loading(6/8,'Preparing the glass and reflections…')
    return this.running
   })
   if(!this.running)return
   await loading(7/8,'Framing the opening view…')
   if(!this.running)return
  }
  if(!failures){
   void this.stage.ready.then(list=>{
    if(!this.running)return
    status(list)
    this.stage.refreshLighting()
    this.redraw=true
   })
  }
  this.display()
  show('experience')
  this.tick(performance.now())
  if(!this.running)return
  el('loading').style.setProperty('--load','1')
  requestAnimationFrame(()=>{
   if(!this.running)return
   show('loading',false)
   document.body.dataset.ready='true'
  })
 }
 /** Test observation only. Exposes copies, never live objects or state mutators. */
 private diagnostics(){
  const r=this.stage.renderer,gl=r.getContext()
  const graphics=rendererClass(gl)
  Object.defineProperty(window,'studyInventory',{get:()=>inventory(this.stage)})
  Object.defineProperty(window,'studyState',{get:()=>{
   const j=this.j,p=this.stage.projection,t=p.timeline,pod=j.pod,a=this.panels.audition
   return {suspended:this.suspended,pos:{...j.pos},yaw:j.yaw,pitch:j.pitch,mode:this.mode,page:this.sheet,area:j.area,action:j.prompt()?.kind??'',pod:{...pod.save(),z:pod.z,gap:pod.aperture},
    services:{cooler:j.services.active,gap:j.services.amount,intended:j.services.intended,water:j.services.water,flow:j.services.flow,flushes:j.services.flushes,flushing:j.services.flushing},
    spanStudy:!this.stage.interior.transit.cabin.visible,
    rescues:j.rescues,third:j.third,side:this.stage.side,target:j.target,seat:j.seated?.id??'',panel:j.panel,
    pad:j.pad,tap:j.tap,transfer:j.transfer&&{sit:j.transfer.sit,at:j.transfer.root,swivel:j.transfer.swivel,pull:j.transfer.pull},
    speed:Math.hypot(j.speed,j.strafe),orbit:j.orbitYaw,distance:j.distance,gaitPhase:j.gaitPhase,grounded:j.walker.grounded,seconds:j.time,step:this.frameNo,settings:{...this.prefs},
    scans:j.scans,audition:{progress:a.progress,sample:a.sample,signal:a.timeline.signal,playing:a.active},
    timeline:{time:t.time,duration:t.duration,frame:t.frame,playing:t.playing,reel:t.reel,quality:t.resolution,
     signal:t.signal,offset:t.offset,view:t.view,sample:t.sampleTime,phase:p.screen.uniforms.phase.value,
     static:t.staticLoss,masked:p.screen.uniforms.loss.value,lookback:t.lookback,
     blanked:t.blanked,dark:p.screen.uniforms.blanked.value,spill:p.spill.intensity,
     crossingReady:p.record.ready,ride:t.reel==='crossing'?p.crossing?.state:undefined,
     local:!!p.media.active,videoTime:p.media.active?.video?.currentTime,videoGain:p.media.active?.video?.volume},
    graphics,viewport:[innerWidth,innerHeight],buffer:[gl.drawingBufferWidth,gl.drawingBufferHeight],pane:this.stage.panes.planes.active,
    lens:{focus:this.stage.finish.lens.distance,aperture:this.stage.finish.lens.aperture,extra:this.stage.finish.lens.bytes},
    render:{...r.info.render},memory:{...r.info.memory},programs:r.info.programs?.length,
    sound:this.sound.status,restored:this.resumed,avatar:this.stage.visitor.root.visible,body:this.stage.body.mesh.visible,
    camera:this.stage.camera.position.toArray()}
  }})
 }
 private stop(){
  this.running=false
  cancelAnimationFrame(this.frameId)
  this.sound.mute(true)
  this.stage.projection.media.pause()
 }
 dispose(){
  if(this.disposed)return
  this.disposed=true
  this.stop();this.sound.dispose();this.j.dispose();this.stage.dispose()
 }
}
