import * as T from 'three'
import {print,screenVertex,scatterDown,scatterUp,traceLight} from './light-shaders'
import {PhotoLens} from './photograph'
import {plan} from '../world/plan'
import type {RingLight} from './night'
export type Preset='Low'|'High'|'Cinematic'
const vec=()=>({value:new T.Vector2()})
const buffer=()=>new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:false})
const material=(fragmentShader:string,uniforms:Record<string,T.IUniform>)=>
 new T.ShaderMaterial({depthTest:false,depthWrite:false,vertexShader:screenVertex,fragmentShader,uniforms})

/** A single linear HDR scene. Optional half-resolution depth lighting and
 * a five-level highlight pyramid share a fullscreen triangle pair. */
export class Finish{
 private depth=new T.DepthTexture(1,1,T.UnsignedIntType)
 private main=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,depthBuffer:true,depthTexture:this.depth})
 private field=buffer()
 private narrow=Array.from({length:5},buffer)
 private wide=Array.from({length:4},buffer)
 private plane=new T.PlaneGeometry(2,2)
 private cam=new T.OrthographicCamera(-1,1,1,-1,.1,2)
 private viewport=new T.Scene()
 private planes=vec()
 private lighting=material(traceLight,{pixel:vec(),planes:this.planes,sceneDepth:{value:this.depth},
  sunDepth:{value:null},sunInView:{value:new T.Vector3()},air:{value:new T.Vector3()},
  nearbyRings:{value:null},rings:{value:null},eyeToWorld:{value:new T.Matrix4()},nightAir:{value:0},
  viewToSun:{value:new T.Matrix4()},inverseLens:{value:new T.Vector4()},detail:{value:0}})
 private down=material(scatterDown,{pixel:vec(),imageMap:{value:null},selectBright:{value:0}})
 private up=material(scatterUp,{pixel:vec(),imageMap:{value:null},wideMap:{value:null},carry:{value:.64}})
 private present=material(print,{imageMap:{value:this.main.texture},planes:this.planes,
  fieldPixel:vec(),scatter:{value:this.wide[0].texture},glare:{value:this.wide[3].texture},
  grade:{value:1},exterior:{value:0},chamber:{value:0},
  screenField:{value:this.field.texture},sceneDepth:{value:this.depth}})
 private screen=new T.Mesh(this.plane,this.down)
 readonly lens=new PhotoLens(this.present)
 get canFocus(){return this.preset!=='Low'&&this.isHDR}
 focusAt(u:number,v:number){return this.canFocus?this.lens.focus(u,v,this.renderer,this.pass):0}
 readonly isHDR:boolean
 preset:Preset='High'
 neutral=false
 exposure=1.03
 constructor(private renderer:T.WebGLRenderer,ring:RingLight){
  this.lighting.uniforms.rings.value=ring.lamps
  this.lighting.uniforms.nearbyRings.value=ring.map
  this.isHDR=renderer.extensions.has('EXT_color_buffer_float')
  this.depth.minFilter=this.depth.magFilter=T.NearestFilter
  this.depth.name='View depth'
  this.field.texture.minFilter=this.field.texture.magFilter=T.NearestFilter
  this.main.texture.name='HDR scene'
  this.screen.frustumCulled=false;this.viewport.add(this.screen)
  renderer.toneMapping=T.ACESFilmicToneMapping
 }
 get allocatedBytes(){
  if(!this.isHDR||this.preset==='Low')return 0
  const b=this.main
  return this.lens.bytes+b.width*b.height*12*(1+b.samples)+[...this.narrow,...this.wide,this.field].reduce((n,x)=>n+8*x.width*x.height,0)
 }
 resize(w:number,h:number,preset:Preset){
  const r=this.renderer
  const low=preset==='Low',cinema=preset==='Cinematic'
  if(low&&this.preset!==preset){
   for(const rt of [this.main,this.field,...this.narrow,...this.wide])rt.dispose()
  }
  this.preset=preset
  const ratio=Math.min(low?.77:cinema?1.6:1.12,cinema?Math.max(devicePixelRatio,1.25):devicePixelRatio,
   Math.sqrt((low?1036800:cinema?4100000:2400000)/(w*h)))
  r.setPixelRatio(ratio);r.setSize(w,h,false)
  if(!this.isHDR||low)return
  const v=r.getDrawingBufferSize(new T.Vector2())
  const msaa=Math.min(r.capabilities.maxSamples,4)
  if(this.main.samples!==msaa){this.main.dispose();this.main.samples=msaa}
  this.main.setSize(v.x,v.y)
  this.field.setSize(Math.max(1,v.x>>1),Math.max(1,v.y>>1))
  this.lighting.uniforms.detail.value=cinema?1:0
  this.lighting.uniforms.pixel.value.set(1/v.x,1/v.y)
  this.present.uniforms.fieldPixel.value.set(1/this.field.width,1/this.field.height)
  for(let i=0;i<this.narrow.length;i++){
   const n=i+2,width=Math.max(2,v.x>>n),height=Math.max(2,v.y>>n)
   this.narrow[i].setSize(width,height)
   this.wide[i]?.setSize(width,height)
  }
 }
 private pass=(mat:T.ShaderMaterial,target:T.WebGLRenderTarget|null)=>{
  this.screen.material=mat;this.renderer.setRenderTarget(target)
  this.renderer.render(this.viewport,this.cam)
 }
 private glow(){
  let last=this.main
  const down=this.down.uniforms,up=this.up.uniforms
  for(let i=0;i<this.narrow.length;i++){
   const ratio=i===0?1:1.15
   down.imageMap.value=last.texture
   down.pixel.value.set(ratio/last.width,ratio/last.height)
   down.selectBright.value=i===0?1:0
   this.pass(this.down,this.narrow[i])
   last=this.narrow[i]
  }
  for(let i=this.wide.length-1;i>=0;i--){
   up.imageMap.value=this.narrow[i].texture
   up.wideMap.value=last.texture
   up.pixel.value.set(1/last.width,1/last.height)
   up.carry.value=i===0?.83:.72
   this.pass(this.up,this.wide[i])
   last=this.wide[i]
  }
 }
 draw(scene:T.Scene,camera:T.PerspectiveCamera,sun:T.DirectionalLight,daylight:number,shade:number,night=false){
  const r=this.renderer
  r.toneMappingExposure=this.exposure
  if(!this.isHDR||this.preset==='Low'){r.setRenderTarget(null);r.render(scene,camera);return}
  r.setRenderTarget(this.main);r.render(scene,camera)
  this.planes.value.set(camera.near,camera.far)
  const u=this.lighting.uniforms,lens=camera.projectionMatrix.elements
  u.inverseLens.value.set(1/lens[0],1/lens[5],lens[8],lens[9])
  u.viewToSun.value.multiplyMatrices(sun.shadow.matrix,camera.matrixWorld)
  u.eyeToWorld.value.copy(camera.matrixWorld)
  u.nightAir.value=night?.00263*daylight*T.MathUtils.smoothstep(camera.position.z,28,47):0
  u.sunInView.value.subVectors(sun.position,sun.target.position).transformDirection(camera.matrixWorldInverse)
  const available=!night&&daylight>0&&sun.shadow.map?.depthTexture
  u.sunDepth.value=available||null
  const woodland=available?daylight:0
  const air=woodland*(.00061+.00825*shade)*(1-T.MathUtils.smoothstep(camera.position.y,6,22))
  u.air.value.set(air,shade>.5?40:63,.019+.035*shade)
  this.pass(this.lighting,this.field)
  if(!this.neutral)this.glow()
  this.present.uniforms.grade.value=this.neutral?0:1
  this.present.uniforms.exterior.value=daylight
  const p=camera.position,extent=Math.max(Math.abs(p.x),Math.abs(p.y-plan.chamber.centreY),Math.abs(p.z))
  this.present.uniforms.chamber.value=T.MathUtils.smoothstep(extent,plan.cube.radius-2.2,plan.cube.radius+.8)*
   (1-T.MathUtils.smoothstep(extent,plan.chamber.radius-.1,plan.entry.door-.6))
  if(this.lens.aperture>0)this.lens.draw(this.main.width,this.main.height,camera,this.pass)
  else this.pass(this.present,null)
 }
 dispose(){
  this.lens.dispose()
  for(const r of [this.main,this.field,...this.narrow,...this.wide])r.dispose()
  for(const m of [this.down,this.up,this.lighting,this.present])m.dispose()
  this.plane.dispose()
 }
}
