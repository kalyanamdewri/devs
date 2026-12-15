import * as T from 'three'

/** Local shell and materials keep the same relative paths on nested hosts.
 * No CDN, fallback URL, media upload or readback of a remote web page. */
export function assetPath(file:string){
 const root=location.pathname.endsWith('/tests/study/slice.html')?'../../':'./'
 return new URL(root+file,document.baseURI).href
}
export function localTexture(file:string, signal:AbortSignal):Promise<T.Texture>{
 return new Promise((resolve,reject)=>{
  if(signal.aborted||typeof Image==='undefined')return reject(new Error(file))
  const image=new Image()
  const timer=setTimeout(cancel,40000)
  signal.addEventListener('abort',cancel,{once:true})
  function cleanup(){
   clearTimeout(timer)
   signal.removeEventListener('abort',cancel)
   image.onload=image.onerror=null
  }
  function cancel(){
   cleanup()
   image.removeAttribute('src')
   reject(new Error(file))
  }
  image.onload=()=>{
   if(!image.naturalWidth||!image.naturalHeight){cancel();return}
   cleanup()
   const texture=new T.Texture(image)
   texture.name=file
   texture.colorSpace=T.NoColorSpace
   texture.needsUpdate=true
   resolve(texture)
  }
  image.onerror=cancel
  image.src=assetPath(file)
 })
}
export type UniformMap=Record<string,T.IUniform>
export type MaterialHook=(shader:T.WebGLProgramParametersWithUniforms,r:T.WebGLRenderer)=>void
/** Preserve every earlier material extension. A shared cache key must always
 * name the same program text, including extensions installed by the room. */
export function extend(mat:T.Material,key:string,hook:MaterialHook){
 const original=mat.onBeforeCompile,old=mat.customProgramCacheKey()
 mat.customProgramCacheKey=()=>old+'-'+key
 mat.onBeforeCompile=(shader,r)=>{
  original.call(mat,shader,r)
  hook(shader,r)
 }
 mat.needsUpdate=true
}
