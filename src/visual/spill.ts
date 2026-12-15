import {Color,MathUtils} from 'three'
import type {LocalMedia} from '../systems/media'

type Source=NonNullable<LocalMedia['active']>
const linear=Array.from({length:256},(_,i)=>MathUtils.clamp(i/255,0,1)**2.2)
const cool=new Color(.183,.192,.239),blue=new Color(.110,.154,.205)
const ash=new Color(.238,.235,.275),amber=new Color(.271,.194,.130)
const haze=new Color(.159,.163,.183),foil=new Color(.286,.136,.048)

/** A bounded source estimate for the dim, lined room. The two authored
 * reels have known light envelopes sampled in linear light at either end.
 * Imported media is sampled locally at most once per six source frames.
 * No live WebGL readback. No file pixels are stored in the save or log. */
export class ScreenLight{
 private ctx?:CanvasRenderingContext2D
 private current?:Source
 private last=-1
 private tone=new Color()
 private dest=new Color()
 private sample(source:Source){
  const input=source.video??source.image
  if(!input)return
  if(!this.ctx){
   const canvas=document.createElement('canvas')
   canvas.width=12;canvas.height=6
   const ctx=canvas.getContext('2d',{willReadFrequently:true})
   if(!ctx)return
   this.ctx=ctx
  }
  const ctx=this.ctx
  try{
   ctx.drawImage(input,0,0,12,6)
   const data=ctx.getImageData(0,0,12,6).data
   let r=0,g=0,b=0
   for(let i=0;i<data.length;i+=4){
    const opacity=data[i+3]/255
    r+=linear[data[i]]*opacity;g+=linear[data[i+1]]*opacity;b+=linear[data[i+2]]*opacity
   }
   this.dest.setRGB(r/72,g/72,b/72)
  }catch{
   // A browser may decline a read while seeking. Keep the last good tint.
  }finally{ctx.clearRect(0,0,12,6)}
 }
 update(output:Color,source:Source|undefined,future:boolean,clarity:number,frame:number,ride=false){
  const c=this.tone,t=MathUtils.smoothstep(clarity,.36,1)
  if(!source){
   this.current=undefined
   c.lerpColors(ride?haze:future?cool:ash,ride?foil:future?blue:amber,t)
  }else{
   const fresh=this.current!==source
   if(fresh){this.current=source;this.last=-1;this.dest.setRGB(.155,.155,.155)}
   if(this.last===-1||source.video&&(frame<this.last||frame-this.last>=6)){
    this.sample(source)
    this.last=frame
   }
   c.copy(this.dest)
   const grey=.2126*c.r+.7152*c.g+.0722*c.b
   c.setRGB(.89*grey,.94*grey,grey).lerp(this.dest,t)
   c.multiplyScalar(Math.min(1,2/source.ratio,source.ratio/2))
  }
  // Saturate over the last stops so a white title card cannot flood the room.
  const mx=Math.max(.01,c.r,c.g,c.b)
  output.copy(c).multiplyScalar(1/mx)
  return 16.8*(1-Math.exp(-3.2*mx))
 }
 invalidate(){this.last=-1}
 dispose(){
  this.current=undefined
  this.last=-1
  if(this.ctx){this.ctx.canvas.width=this.ctx.canvas.height=0;this.ctx=undefined}
 }
}
