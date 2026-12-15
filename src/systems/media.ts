import * as T from 'three'
import type {Timeline} from './timeline'

const supported=new Set(['image/png','image/jpeg','image/webp','video/webm','video/mp4'])
export function validateMedia(file:Pick<File,'type'|'size'>){
 if(!supported.has(file.type))throw Error('Use a PNG, JPEG, WebP, MP4 or WebM file.')
 if(!file.size)throw Error('That file is empty.')
 const max=file.type.startsWith('video/')?500:24
 if(file.size>max*1024*1024)throw Error('Choose a file smaller than '+max+' MB.')
}
interface Media{
 url:string
 video?:HTMLVideoElement
 image?:HTMLImageElement
 tex?:T.Texture
 ratio:number
 duration:number
 label:string
}
function clear(item?:Media){
 if(!item)return
 item.tex?.dispose()
 if(item.video){
  item.video.pause()
  item.video.removeAttribute('src')
  item.video.load()
 }
 item.image?.removeAttribute('src')
 URL.revokeObjectURL(item.url)
}
function loaded(node:HTMLElement,event:string,signal:AbortSignal):Promise<void>{
 return new Promise((resolve,reject)=>{
  const cleanup=()=>{
   window.clearTimeout(timer)
   node.removeEventListener(event,ok);node.removeEventListener('error',bad)
   signal.removeEventListener('abort',cancel)
  }
  const ok=()=>{cleanup();resolve()}
  const bad=()=>{cleanup();reject(Error('This file could not be decoded. Check its format and codec.'))}
  const cancel=()=>{cleanup();reject(Error('Import cancelled.'))}
  const timer=window.setTimeout(bad,15000)
  signal.addEventListener('abort',cancel,{once:true})
  node.addEventListener(event,ok,{once:true});node.addEventListener('error',bad,{once:true})
 })
}
/** Only blob URLs are accepted. Neither the file nor its name enters a save. */
export class LocalMedia{
 active?:Media
 private pending?:AbortController
 private blocked=false
 private starting?:symbol
 error=''
 async load(file:File){
  validateMedia(file)
  this.pending?.abort()
  const request=this.pending=new AbortController()
  const item:Media={url:URL.createObjectURL(file),label:file.name,ratio:2,duration:16}
  try{
   let w=0,h=0
   if(file.type.startsWith('video/')){
    const v=item.video=document.createElement('video')
    v.loop=true;v.preload='auto';v.playsInline=true
    if(!v.canPlayType(file.type))throw Error('This browser cannot play that video format.')
    const ready=loaded(v,'loadeddata',request.signal)
    v.src=item.url
    await ready
    w=v.videoWidth;h=v.videoHeight
    if(!Number.isFinite(v.duration)||v.duration<=0)throw Error('Use a video with a known duration.')
    item.duration=v.duration
    item.tex=new T.VideoTexture(v)
   }else{
    const img=item.image=new Image()
    const ready=loaded(img,'load',request.signal)
    img.src=item.url
    await ready
    w=img.naturalWidth;h=img.naturalHeight
    item.tex=new T.Texture(img)
    item.tex.needsUpdate=true
   }
   if(!w||!h||w>8192||h>8192||w*h>16777216)throw Error('Choose media up to 16 megapixels and 8192 pixels on each side.')
   if(request.signal.aborted)throw Error('Import cancelled.')
   item.tex.colorSpace=T.SRGBColorSpace
   item.ratio=w/h
   clear(this.active)
   this.active=item
   this.error=''
   this.blocked=false
   this.starting=undefined
   return item
  }catch(err){clear(item);throw err}
  finally{if(this.pending===request)this.pending=undefined}
 }
 seek(t:number){
  const v=this.active?.video
  if(v)v.currentTime=Math.max(0,Math.min(v.duration,t))
 }
 permit(){this.blocked=false;this.error=''}
 cancelLoad(){
  this.pending?.abort()
  this.pending=undefined
 }
 private decodeFailure(t:Timeline){
  this.pause()
  this.blocked=true
  t.playing=false
  this.error='This video stopped decoding. Try another file or codec.'
 }
 update(t:Timeline,visible:boolean,volume:number){
  const v=this.active?.video
  if(!v)return
  v.muted=volume<=0
  v.volume=Math.max(0,Math.min(1,volume))
  if(!visible||t.reel!=='local'||!t.playing){
   if(this.starting||!v.paused)this.pause()
   return
  }
  if(v.error){
   this.decodeFailure(t)
   return
  }
  if(v.paused&&!this.blocked&&!this.starting){
   const attempt=this.starting=Symbol()
   void v.play().catch(reason=>{
    // Calling pause() can reject a previous play() after the next reel
    // has started, even when a user returns to the same video quickly.
    if(this.starting!==attempt||this.active?.video!==v||t.reel!=='local'||!t.playing)return
    if(reason?.name==='AbortError')return
    if(reason?.name==='NotSupportedError'||v.error){this.decodeFailure(t);return}
    this.blocked=true;t.playing=false
    this.error=reason?.name==='NotAllowedError'?'Playback was blocked. Press Play to retry.':'Playback failed. Try Play again or choose another file.'
   }).finally(()=>{if(this.starting===attempt)this.starting=undefined})
  }
  if(!v.seeking)t.time=v.currentTime
 }
 pause(){this.starting=undefined;this.active?.video?.pause()}
 dispose(){
  this.starting=undefined
  this.cancelLoad()
  clear(this.active);this.active=undefined
  this.permit()
 }
}
