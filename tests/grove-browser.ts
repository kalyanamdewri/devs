/** This optical fixture isolates foliage motion from shadows cast by a moving
 * avatar. The full project journey remains the integration test for walking. */
import * as T from 'three'
import {buildGrove} from '../src/world/grove'
import {plan} from '../src/world/plan'
import {disposeTree} from '../src/visual/kit'

export async function exerciseGrove() {
  const scene=new T.Scene(),cam=new T.PerspectiveCamera(58,2,.034,430)
  const render=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  render.setSize(720,360)
  render.toneMapping=T.ACESFilmicToneMapping
  render.info.autoReset=false
  const gl=render.getContext()
  const debug=gl.getExtension('WEBGL_debug_renderer_info')
  const gpu=debug?gl.getParameter(debug.UNMASKED_RENDERER_WEBGL):gl.getParameter(gl.RENDERER)
  const options={start:plan.path.spawn,halfWidth:plan.bunker.width/2,depth:plan.bunker.depth}
  let site=buildGrove(options)
  const root=site.root,face=plan.bunker.face
  root.position.z=face
  const sun=new T.DirectionalLight(0xffebc1,2.7)
  sun.position.set(-68,79,-20)
  const actor=new T.Group()
  actor.name='VISITOR-SHADOW'
  scene.add(root,sun,new T.HemisphereLight(0xd6e6ff,0x706047,.79),actor)
  scene.background=new T.Color(0xb5c1c5)
  scene.fog=new T.FogExp2(0x817862,.008)
  const look=(x:number,y:number,z:number,a:number,b:number,c:number)=>{
    cam.position.set(x,y,z+face)
    cam.lookAt(a,b,c+face)
  }
  const frame=(t:number,x:number,z:number,reduced=false)=>{
    site.update(t,x,z+face,reduced)
    render.info.reset()
    render.render(scene,cam)
    const pixels=new Uint8Array(720*360*4)
    gl.readPixels(0,0,720,360,gl.RGBA,gl.UNSIGNED_BYTE,pixels)
    return pixels
  }
  const difference=(a:Uint8Array,b:Uint8Array)=>{
    let changed=0
    for(let i=0;i<a.length;i+=4){
      const v=Math.abs(a[i]-b[i])+Math.abs(a[i+1]-b[i+1])+Math.abs(a[i+2]-b[i+2])
      if(v>5)changed++
    }
    return changed
  }
  try{
    look(0,1.58,54,.26,2.15,42.6)
    const fallback=frame(0,0,54)
    const missing=await site.ready
    const scans=frame(0,0,54)
    const imageDelta=difference(fallback,scans)
    render.info.reset()
    site.capture(render,scene)
    const load={draws:render.info.render.calls,triangles:render.info.render.triangles}
    render.info.reset()
    site.capture(render,scene)
    const repeatedProbe=render.info.render.calls
    const still=frame(1.125,0,54)
    const high={draws:render.info.render.calls,triangles:render.info.render.triangles}
    const wind=difference(still,frame(4.81,0,54))
    const restored=difference(still,frame(1.125,0,54))
    const reduced=difference(frame(0,1,53,true),frame(22,-1,52,true))
    look(0,1.58,54,-2.56,7.18,49.1)
    const above=frame(1.125,0,54)
    const crown=difference(above,frame(6.21,0,54))
    const crownRestore=difference(above,frame(1.125,0,54))
    const crownStill=difference(frame(0,1,53,true),frame(22,-1,52,true))
    look(.17,.81,14.7,1.42,.36,12.78)
    const untouched=frame(1.4,0,54)
    const contact=difference(untouched,frame(1.4,1.35,12.76))
    const release=difference(untouched,frame(1.4,0,54))
    site.setLow(true)
    look(0,1.58,54,.26,2.15,42.6)
    frame(1.125,0,54)
    const low={draws:render.info.render.calls,triangles:render.info.render.triangles}
    site.setLow(false)
    const highAgain=difference(still,frame(1.125,0,54))
    let contextRecovery:string|number='unavailable'
    // A clean rebuild models the application's reload boundary. Release
    // old WebGL handles during loss, before Three binds the new context.
    if(!missing.length&&gl.getExtension('WEBGL_lose_context')){
      const event=(name:string)=>new Promise<void>((resolve,reject)=>{
        const abort=setTimeout(()=>reject(new Error('missing '+name)),8000)
        render.domElement.addEventListener(name,e=>{
          e.preventDefault();clearTimeout(abort);resolve()
        },{once:true})
      })
      const lost=event('webglcontextlost')
      render.forceContextLoss()
      await lost
      site.dispose()
      scene.remove(site.root)
      disposeTree(site.root)
      // The browser processes preventDefault after dispatch finishes.
      await new Promise(resolve=>setTimeout(resolve,25))
      const recovered=event('webglcontextrestored')
      render.forceContextRestore()
      await recovered
      site=buildGrove(options)
      site.root.position.z=face
      scene.add(site.root)
      const unavailable=await site.ready
      if(unavailable.length)throw Error('second load failed '+unavailable.join(', '))
      render.info.reset()
      site.capture(render,scene)
      contextRecovery=render.info.render.calls
      frame(1.125,0,54)
    }
    const error=gl.getError()
    return {gpu,contextRecovery,missing,imageDelta,wind,crown,crownRestore,crownStill,contact,restored,release,reduced,highAgain,load,repeatedProbe,actorVisible:actor.visible,low,high,error}
  }finally{
    site.dispose()
    disposeTree(scene)
    render.dispose()
  }
}
