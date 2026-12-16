import {rendererClass} from '../../src/visual/backend'
import * as T from 'three'
import {Projection} from '../../src/systems/projection'
import {horizonAt} from '../../src/systems/timeline'
import {projectedSound} from '../../src/systems/audio-space'
import {studio} from '../../src/visual/materials'

const w=640,h=320,count=w*h,channels=count*4
const check=(ok:boolean,why:string)=>{if(!ok)throw Error(why)}
const round=(v:number)=>Number(v.toFixed(4))
type Pixels=Uint8Array<ArrayBuffer>
async function hash(data:Pixels){
 const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',data))
 return Array.from(bytes,n=>n.toString(16).padStart(2,'0')).join('')
}
function compare(a:Pixels,b:Pixels){
 let peak=0,sum=0,changed=0
 for(let i=0;i<channels;i+=4){
  let diff=0
  for(let c=i;c<i+3;c++){
   const d=Math.abs(a[c]-b[c]);peak=Math.max(peak,d);sum+=d;diff+=d
  }
  if(diff)changed++
  check(a[i+3]===255&&b[i+3]===255,'Unexpected transparency')
 }
 return {changed,peak,mae:round(sum/(3*count))}
}
function stats(data:Pixels){
 let sum=0,square=0
 for(let i=0;i<channels;i+=4){
  const y=.2126*data[i]+.7152*data[i+1]+.0722*data[i+2]
  sum+=y;square+=y*y
 }
 return {mean:round(sum/count),sd:round(Math.sqrt(Math.max(0,square/count-(sum/count)**2)))}
}
async function pattern(){
 const c=document.createElement('canvas')
 c.width=128;c.height=64
 const ctx=c.getContext('2d')!
 for(let y=0;y<4;y++)for(let x=0;x<8;x++){
  ctx.fillStyle=['#ff4400','#1255ee','#050505','#eeeeee'][(x+y*3)%4]
  ctx.fillRect(16*x,16*y,16,16)
 }
 const png=await new Promise<Blob>((ok,fail)=>c.toBlob(b=>b?ok(b):fail(Error('PNG export failed'))))
 return new File([png],'signal-test.png',{type:'image/png'})
}

/** Orthographic inspection of the real screen material. The app's scene
 * graph, input loop and postprocessing never sit between it and readPixels. */
export async function signalStudy(){
 const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
 renderer.setSize(w,h)
 renderer.toneMapping=T.ACESFilmicToneMapping
 renderer.toneMappingExposure=1.03
 renderer.info.autoReset=false
 const gl=renderer.getContext()
 const film=new Projection(),environment=studio(),t=film.timeline
 film.quality('Low',0)
 film.scene.environment=environment
 const screen=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.01,2)
 camera.position.z=1
 const quad=new T.Mesh(new T.PlaneGeometry(2,2),film.screen)
 screen.add(quad)
 const results:Record<string,ReturnType<typeof compare>>={}
 function expectPixels(name:string,a:Pixels,b:Pixels,minimum=0){
  const delta=results[name]=compare(a,b)
  check(minimum?delta.mae>=minimum:delta.peak===0,name+' '+JSON.stringify(delta))
 }
 function display(){
  renderer.render(screen,camera)
  const rgba=new Uint8Array(channels)
  gl.readPixels(0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba)
  check(!gl.isContextLost()&&gl.getError()===gl.NO_ERROR,'WebGL readback failed')
  return rgba
 }
 let captures=0
 function take(){
  captures++
  film.tick(0,true,0)
  renderer.info.reset()
  const last=film.lastFrame
  film.frame(renderer,false)
  check(film.lastFrame===last&&renderer.info.render.calls===0,'Hidden frame updated the source')
  film.frame(renderer,true)
  const calls=renderer.info.render.calls
  film.frame(renderer,true)
  check(calls===renderer.info.render.calls,'Repeated source draw')
  check(renderer.getRenderTarget()===null,'Projection leaked its framebuffer')
  const u=film.screen.uniforms
  check(u.blanked.value===t.blanked,'Stale standby uniform')
  check(u.loss.value===(t.staticLoss&&!t.blanked)&&u.phase.value===t.sampleFrame&&u.clarity.value===t.resolution,'Stale screen uniforms')
  if(t.staticLoss||t.blanked||t.reel==='local')check(calls===0,'Unnecessary source draw')
  if(t.reel!=='local')check(u.picture.value===film.target.texture,'Wrong scene texture')
  const source=new Uint8Array(channels)
  renderer.readRenderTargetPixels(film.target,0,0,w,h,source)
  return {
   rgba:display(),source,audio:projectedSound(t),phase:t.sampleFrame,time:t.time,
   spill:JSON.stringify([film.lightLevel,...film.spill.color.toArray()]),
   view:JSON.stringify(film.camera.matrixWorld.elements),
   swing:JSON.stringify(film.bobs.map(b=>b.rotation.z))
  }
 }
 // Only the authored render target is overwritten. Do not replace the
 // screen material, camera, timeline or loss uniform for the masking checks.
 function paint(red:boolean){
  const old=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
  renderer.setRenderTarget(film.target)
  renderer.setClearColor(red?0xff0000:0x00ffff,1)
  renderer.clear()
  renderer.setRenderTarget(null)
  renderer.setClearColor(old,alpha)
 }
 function solid(data:Pixels,red:boolean){
  const expected=red?[255,0,0,255]:[0,255,255,255]
  check(data.every((v,i)=>v===expected[i%4]),'Masked source was not fully replaced')
 }
 try{
  check(gl instanceof WebGL2RenderingContext&&film.target.width===w&&film.target.height===h,'Expected Low WebGL2 target')
  film.select('past');t.setView('fixed');t.setLookback(.6);t.setSignal('early')
  film.seek(1.395)
  const early=take()
  t.setSignal('sound')
  const audio=take()
  check(early.phase===33&&audio.phase===33&&early.audio.hit===0&&audio.audio.hit===1,'Expected one recovered impact')
  check(early.audio.noise>0&&!audio.audio.noise&&early.spill===audio.spill,'Unexpected recovery settings')
  expectPixels('soundOnly',early.rgba,audio.rgba)
  expectPixels('soundSource',early.source,audio.source)
  t.setLookback(1)
  const deep=take()
  expectPixels('depth',audio.rgba,deep.rgba,1)
  expectPixels('depthSource',audio.source,deep.source)
  t.setLookback(.6);t.setSignal('resolved')
  const clear=take()
  expectPixels('resolved',early.rgba,clear.rgba,5)
  expectPixels('resolvedSource',early.source,clear.source)
  t.setLookback(0)
  expectPixels('resolvedDepth',clear.rgba,take().rgba)
  t.setView('high')
  const high=take()
  check(clear.time===high.time&&clear.swing===high.swing&&clear.view!==high.view,'View changed playback')
  expectPixels('view',clear.rgba,high.rgba,3)
  t.setView('fixed');film.seek(.395)
  const moved=take()
  check(moved.view===clear.view&&moved.swing!==clear.swing,'Fixed camera or motion incorrect')
  expectPixels('time',clear.rgba,moved.rgba,.1)
  t.setSignal('early');t.setLookback(.6);t.setOffset(1)
  const shifted=take()
  check(shifted.time===.395&&shifted.phase===moved.phase+24&&shifted.phase===early.phase,'Offset moved the playhead')
  check(shifted.spill===early.spill&&shifted.audio.hit===early.audio.hit,'Offset effects disagree')
  expectPixels('offsetSource',early.source,shifted.source)
  expectPixels('offset',early.rgba,shifted.rgba)
  film.seek(15.75)
  const end=take()
  t.setOffset(0);film.seek(16)
  check(end.phase===384&&end.time===15.75,'Offset wrapped beyond the end')
  expectPixels('offsetEnd',end.rgba,take().rgba)

  film.select('future');t.setHorizon(true);t.setSignal('resolved')
  check(horizonAt===12,'Unexpected boundary in the original alternative')
  film.seek(287/24)
  const before=take()
  check(!t.staticLoss&&before.phase===287,'Premature signal loss')
  paint(true);film.seek(12)
  const red=take()
  solid(red.source,true)
  check(t.staticLoss&&red.phase===288&&!red.audio.hit&&!red.audio.print&&red.audio.noise>0,'Expected full loss on frame 288')
  paint(false);film.seek(12)
  const cyan=take()
  solid(cyan.source,false)
  expectPixels('maskedSourceSwap',red.rgba,cyan.rgba)
  t.setClarity(0)
  const faded=take()
  check(t.resolution===0&&faded.spill===red.spill,'Static spill changed with clarity')
  expectPixels('maskedClarity',cyan.rgba,faded.rgba)
  t.setView('high')
  const altered=take()
  check(t.view==='high'&&altered.spill===red.spill,'Static spill changed with viewpoint')
  expectPixels('maskedView',faded.rgba,altered.rgba)
  film.seek(289/24)
  const next=take()
  expectPixels('staticPhase',red.rgba,next.rgba,2)
  const staticStats=[stats(red.rgba),stats(next.rgba)]
  check(staticStats.every(s=>s.sd>4)&&Math.abs(staticStats[0].mean-staticStats[1].mean)<2,'Flat or flashing static')
  film.seek(11);t.setOffset(1)
  const boundary=take()
  check(boundary.time===11&&boundary.phase===288&&t.staticLoss,'Offset missed the boundary')
  expectPixels('offsetBoundary',red.rgba,boundary.rgba)
  t.setHorizon(false);t.setView('fixed');t.setSignal('resolved')
  const unmasked=take()
  check(!t.staticLoss&&unmasked.phase===288,'Disabled boundary left static on')
  expectPixels('boundaryDisabled',red.rgba,unmasked.rgba,5)
  // Positive control for the same source substitution on a visible frame.
  paint(true);const visibleRed=display()
  paint(false);const visibleCyan=display()
  // ACES mixes the colour channels. Require a half-range mean change,
  // the expected ordering for all channels, and no unchanged pixels.
  expectPixels('visibleSourceSwap',visibleRed,visibleCyan,255/2)
  check(results.visibleSourceSwap.changed===count,'Visible source swap missed pixels')
  for(let i=0;i<channels;i+=4)check(visibleRed[i]>visibleCyan[i]&&visibleRed[i+1]<visibleCyan[i+1]&&
   visibleRed[i+2]<visibleCyan[i+2],'Visible swatches have the wrong channel order')
  const swatches={red:Array.from(visibleRed.slice(0,3)),cyan:Array.from(visibleCyan.slice(0,3))}
  t.setOffset(0);t.setHorizon(true);film.seek(287/24)
  const restored=take()
  check(restored.spill===before.spill&&!t.staticLoss,'Spill did not recover')
  expectPixels('seekRestore',before.rgba,restored.rgba)
  expectPixels('seekRestoreSource',before.source,restored.source)

  film.seek(12);take()
  const local=await film.media.load(await pattern())
  film.select('local');t.setClarity(1);film.seek(12)
  const original=take()
  check(!t.staticLoss&&film.screen.uniforms.picture.value===local.tex&&stats(original.rgba).sd>35,'Local picture missing')
  t.setSignal('early');t.setOffset(1);t.setView('high');t.setHorizon(true);t.setLookback(1)
  const ignored=take()
  check(!t.horizon&&t.offset===0&&t.view==='track'&&t.signal==='manual','Study controls entered local mode')
  check(!ignored.audio.print&&!ignored.audio.hit&&!ignored.audio.noise,'Authored sound entered local mode')
  expectPixels('localIsolated',original.rgba,ignored.rgba)
  film.seek(13)
  expectPixels('localClear',original.rgba,take().rgba)
  t.setClarity(.4);film.seek(12)
  const grain=take()
  expectPixels('localManual',original.rgba,grain.rgba,8)
  film.seek(12.02)
  expectPixels('samePhase',grain.rgba,take().rgba)
  film.seek(289/24)
  expectPixels('nextPhase',grain.rgba,take().rgba,2)
  film.seek(12)
  expectPixels('repeatPhase',grain.rgba,take().rgba)
  film.blank(true)
  const off=take()
  check(!t.playing&&!film.lightLevel&&!off.audio.hit&&!off.audio.print&&!off.audio.noise,'Blank screen leaked light or sound')
  check(stats(off.rgba).mean<24&&stats(off.rgba).sd<.02,'Unexpected standby colour')
  expectPixels('blankRemovesImage',grain.rgba,off.rgba,6)
  film.blank(false)
  expectPixels('showPaused',grain.rgba,take().rgba)
  film.blank(true);film.select('future');film.seek(12)
  const hiddenFuture=take()
  check(t.staticLoss&&!t.playing&&film.lightLevel===0,'New source bypassed standby')
  expectPixels('blankAcrossSources',off.rgba,hiddenFuture.rgba)
  paint(true)
  expectPixels('blankSourceSwap',off.rgba,display())
  film.play(true)
  expectPixels('revealAtBoundary',red.rgba,take().rgba)
  const hashes:Record<string,string>={}
  for(const [key,image] of Object.entries({early,audio,clear,high,shifted,before,red,cyan,restored,original,grain,off}))
   hashes[key]=await hash(image.rgba)
  return {width:w,height:h,preset:'Low',exposure:renderer.toneMappingExposure,captures,
   gpu:rendererClass(gl),webgl:gl.getParameter(gl.VERSION),
   swatches,staticStats,results,hashes,
   parameters:{frame:early.phase,playhead:shifted.time,comparisonFrame:shifted.phase,
    early:early.audio,sound:audio.audio,loss:red.audio,local:ignored.audio}}
 }finally{
  quad.geometry.dispose();film.dispose();environment.dispose();renderer.dispose()
 }
}
