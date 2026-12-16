import {reconstruction} from '../visual/reconstruction'
import {ScreenLight} from '../visual/spill'
import * as T from 'three'
import {LocalMedia} from './media'
import {CrossingRecord} from './crossing-record'
import {CrossingFilm} from '../world/crossing-film'
import {Timeline,pendulum,type Reel} from './timeline'
import {disposeTree} from '../visual/kit'
import {buildTabletop} from '../world/tabletop'
export class Projection{
 timeline=new Timeline()
 media=new LocalMedia()
 readonly record=new CrossingRecord()
 stamp?:T.DataTexture
 crossing?:CrossingFilm
 scene=new T.Scene()
 camera=new T.PerspectiveCamera(31,2,.02,40)
 target=new T.WebGLRenderTarget(896,448,{samples:0})
 private tabletop=buildTabletop(this.scene)
 readonly bobs=this.tabletop.bobs
 lastFrame=-1
 lightLevel=0
 quality(preset:string,maxSamples:number){
  const w=preset==='Low'?640:preset==='High'?1024:1536
  const samples=preset==='Low'?0:maxSamples
  if(this.target.width===w&&this.target.samples===samples)return
  this.target.dispose();this.target.samples=samples
  this.target.setSize(w,w/2);this.lastFrame=-1
 }
 readonly screen=reconstruction(this.target.texture)
 readonly spill=new T.PointLight(0xffd6ab,6,5.72,2)
 private light=new ScreenLight()
 private invalidate=()=>{this.lastFrame=-1;this.light.invalidate()}
 clearRecord(){
  this.media.cancelLoad()
  if(this.timeline.reel==='crossing')this.select('past')
  this.record.reset()
  this.crossing?.resetPose()
 }
 prepareCrossing(renderer:T.WebGLRenderer){
  const film=this.crossing??=new CrossingFilm(this.stamp,this.scene.environment)
  const last=renderer.getRenderTarget()
  try{
   renderer.setRenderTarget(this.target)
   renderer.render(film.scene,film.camera)
  }finally{
   renderer.setRenderTarget(last)
   this.lastFrame=-1
  }
 }
 select(reel:Reel){
  if(reel==='local'&&!this.media.active)return
  if(reel==='crossing'&&!this.record.ready)return
  this.media.cancelLoad()
  this.media.pause()
  this.media.active?.video?.removeEventListener('seeked',this.invalidate)
  this.timeline.select(reel,reel==='local'?this.media.active!.duration:reel==='crossing'?this.record.duration:16)
  if(reel==='local'){
   this.media.active?.video?.addEventListener('seeked',this.invalidate)
   this.media.seek(0)
  }
 }
 seek(t:number){
  this.timeline.seek(t)
  if(this.timeline.reel==='local')this.media.seek(this.timeline.time)
 }
 blank(on:boolean){
  this.timeline.setBlank(on)
  if(on){
   this.media.pause()
   this.lightLevel=this.spill.intensity=0
  }
 }
 play(play:boolean){
  this.lastFrame=-1
  this.timeline.playing=play
  if(play)this.media.permit();else this.media.pause()
 }
 remove(){
  if(this.timeline.reel==='local')this.select('past')
  this.media.dispose();this.light.dispose()
  this.screen.uniforms.picture.value=this.target.texture
 }
 tick(dt:number,visible:boolean,volume:number){
  const t=this.timeline
  if(t.reel!=='local'||!this.media.active?.video)t.advance(dt,visible)
  this.media.update(t,visible,volume)
 }
 frame(renderer:T.WebGLRenderer,visible:boolean){
  const t=this.timeline
  const stamp=t.revision*1000000+t.sampleFrame
  if(!visible||this.lastFrame===stamp)return
  this.lastFrame=stamp
  const time=t.sampleFrame/24,future=t.reel==='future'
  const source=this.timeline.reel==='local'?this.media.active:undefined
  this.screen.uniforms.picture.value=source?.tex??this.target.texture
  this.screen.uniforms.aspect.value=source?.ratio??2
  this.screen.uniforms.video.value=!!source?.video
  this.screen.uniforms.clarity.value=this.timeline.resolution
  this.screen.uniforms.phase.value=t.sampleFrame
  this.screen.uniforms.blanked.value=t.blanked
  this.screen.uniforms.loss.value=t.staticLoss&&!t.blanked
  if(t.blanked){
   this.lightLevel=this.spill.intensity=0
   return
  }
  if(t.staticLoss){
   this.spill.color.setRGB(.89,.94,1)
   this.lightLevel=16.8*(1-Math.exp(-3.2*.35))
   return
  }
  const ride=this.timeline.reel==='crossing'
  this.lightLevel=this.light.update(this.spill.color,source,future,t.resolution,t.sampleFrame,ride)
  if(source)return
  let shot:{scene:T.Scene,camera:T.PerspectiveCamera}=this
  if(ride){
   const {duration}=this.timeline
   const tick=t.sampleTime===duration?duration:time
   const sample=this.record.sample(tick)
   if(!sample)return
   const film=this.crossing??=new CrossingFilm(this.stamp,this.scene.environment)
   film.set(sample,tick/duration,t.view)
   shot=film
  }else{
   this.tabletop.update(pendulum(time,future),future,time)
   // Fixed sites allow a matched comparison across releases and times.
   if(t.view==='fixed')this.camera.position.set(0,1.04,3.42)
   else if(t.view==='high')this.camera.position.set(-1.31,3.62,1.77)
   else this.camera.position.set((future?-1:1)*(.47+.655*Math.cos(time*Math.PI/16)),future?1.67:1.06,3.46-.13*Math.sin(time*.19))
   this.camera.lookAt(0,.69,0)
  }
  const last=renderer.getRenderTarget()
  try{renderer.setRenderTarget(this.target);renderer.render(shot.scene,shot.camera)}
  finally{renderer.setRenderTarget(last)}
 }
 dispose(){
  this.crossing?.dispose();this.crossing=undefined
  this.record.reset();this.remove();this.target.dispose();this.screen.dispose();this.tabletop.dispose();disposeTree(this.scene)
 }
}
