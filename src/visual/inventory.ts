import * as T from 'three'
import type {Stage} from './stage'

/** A planning estimate. Count source arrays once, independent of frustum.
 * Render surfaces use nominal attachment sizes. Driver residency, compression,
 * compilation scratch, decoded user media and program binaries are unavailable.
 */
export function inventory(stage:Stage){
 const arrays=new Set<ArrayBufferLike>(),textures=new Set<T.Texture>(),geometry=new Set<T.BufferGeometry>()
 const ids:string[]=[],groups:Record<string,number>={}
 const add=(a:T.BufferAttribute|T.InterleavedBufferAttribute|null)=>{
  if(a?.array)arrays.add(a.array.buffer)
 }
 const texture=(v:unknown)=>{
  if(v instanceof T.Texture&&!v.isRenderTargetTexture)textures.add(v)
 }
 const collect=(g:T.BufferGeometry)=>{
  geometry.add(g)
  add(g.index)
  for(const a of Object.values(g.attributes))add(a)
 }
 for(const s of [stage.scene,stage.projection.scene,stage.projection.crossing?.scene]){
  if(!s)continue
  const prefix=s===stage.projection.crossing?.scene?'REPLAY/':''
  s.traverse(obj=>{
   if(obj.name&&obj instanceof T.Group)groups[prefix+obj.name]=(groups[prefix+obj.name]||0)+1
   if(!(obj instanceof T.Mesh))return
   collect(obj.geometry)
   if(obj instanceof T.InstancedMesh){
    add(obj.instanceMatrix);add(obj.instanceColor)
    if(obj.userData.ids)ids.push(...obj.userData.ids.map((id:string)=>prefix+id))
    else if(obj.name)ids.push(prefix+obj.name)
   }else if(obj.name)ids.push(prefix+obj.name)
   for(const m of Array.isArray(obj.material)?obj.material:[obj.material]){
    Object.values(m).forEach(texture)
    if(m instanceof T.ShaderMaterial)Object.values(m.uniforms).forEach(v=>texture(v.value))
   }
  })
 }
 collect(stage.interior.chamber.leaf.detail)
 collect(stage.interior.chamber.leaf.coarse)
 texture(stage.outside.env);texture(stage.interior.env)
 texture(stage.interior.lab.bounce.texture)
 stage.surfaces.textures.forEach(texture)
 stage.lightField.textures.forEach(texture)
 stage.outside.land.textures.forEach(texture)
 texture(stage.rings.map)
 let texelBytes=0
 for(const t of textures){
  const {width:w,height:h,depth=1}=(t.image??{}) as {width?:number,height?:number,depth?:number}
  if(!w||!h)continue
  texelBytes+=w*h*depth*(t.type===T.HalfFloatType?8:t.type===T.FloatType?16:4)*(t.generateMipmaps?4/3:1)
 }
 const f=stage.finish,proj=stage.projection.target
 const {width:w,height:h}=stage.renderer.domElement
 const vanity=stage.interior.vanity.getRenderTarget()
 const high=f.preset!=='Low',hdr=stage.renderer.extensions.has('EXT_color_buffer_float')
 const samples=Math.min(stage.renderer.capabilities.maxSamples,4)
 const bytes={
  geometryAndInstances:[...arrays].reduce((n,b)=>n+b.byteLength,0),
  authoredTextures:Math.ceil(texelBytes),
  // Two RGBA8 back buffers and a depth attachment. No default antialias flag.
  drawingBuffer:w*h*12,
  hdrAndBloom:f.allocatedBytes,
  replay:proj.width*proj.height*8*(1+proj.samples),
  // Cube maps store mipmapped radiance and one depth buffer per face.
  roomProbes:high?Math.ceil((416**2+192**2)*6*((hdr?8:4)*4/3+4)):0,
  planar:high?Math.ceil((8*4/3+4)*[stage.panes.mirror,stage.interior.mirror,stage.outside.roof.mesh].reduce((n,m)=>{
   const t=m.getRenderTarget()
   return n+t.width*t.height
  },0)+12*vanity.width*vanity.height):0,
  actor:high?Math.ceil((f.preset==='Cinematic'?640:384)**2*(4+4/3)):0,
  markers:high?Math.ceil(384**2*6*((hdr?8:4)*4/3+4)):0,
  sun:high?stage.outside.sun.shadow.mapSize.x*stage.outside.sun.shadow.mapSize.y*8:0,
  // Reserve three 256-face half-float CubeUV textures for the environment rigs.
  environmentAllowance:3*256*256*12*8
 }
 const total=Object.values(bytes).reduce((a,b)=>a+b,0)
 return {quality:f.preset,buffer:[w,h],msaa:high&&hdr?samples:0,hdr:high&&hdr,
  count:{geometries:geometry.size,arrays:arrays.size,textures:textures.size,ids:ids.length},
  startup:stage.startup,bytes,estimatedMiB:Number((total/1048576).toFixed(2)),ids,groups}
}
