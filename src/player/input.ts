import {clamp,type Motion} from '../systems/journey'
import type {Settings} from '../systems/storage'
import {el,toast} from '../ui/dom'

export type Mode='cover'|'walk'|'photo'|'inspect'|'capture'
export interface Handler {
 mode:()=>Mode
 focus:()=>boolean
 key:(code:string)=>boolean
 look:(dx:number,dy:number)=>void
 pause:()=>void
 wake:()=>void
 probe:(x:number,y:number)=>void
}
export class Input {
 private keys=new Set<string>()
 private moving?:number
 private looking?:number
 private x=0;private y=0;private moved=false
 private right=0;private forward=0
 private knob=el('pad').firstElementChild as HTMLElement
 private release=false
 constructor(private canvas:HTMLCanvasElement,private prefs:Settings,private handler:Handler){
  const h=handler,pad=el('pad')
  const active=()=>!h.focus()&&['walk','photo','inspect'].includes(h.mode())
  const look=(x:number,y:number,touch=false)=>{
   if(!active())return
   const mag=this.prefs.sensitivity*(touch?.0058:.00235)
   h.look(-clamp(x,-240,240)*mag,clamp(y,-240,240)*mag*(this.prefs.invert?1:-1))
  }
  addEventListener('keydown',e=>{
   if(e.altKey||e.ctrlKey||e.metaKey)return
   if(e.code==='Escape'&&h.focus())return
   if(e.target instanceof HTMLElement&&e.target.tagName==='SUMMARY'&&['Enter','Space'].includes(e.code))return
   if(active()&&e.target instanceof HTMLSelectElement&&e.code!=='Escape')return
   if(e.target instanceof HTMLInputElement&&['Enter','Space','ArrowLeft','ArrowRight','ArrowUp','ArrowDown','Home','End'].includes(e.code))return
   if((e.code==='Space'||e.code==='Enter')&&e.target instanceof HTMLButtonElement)return
   if(!e.repeat&&h.key(e.code)){e.preventDefault();return}
   if(!active())return
   if(/^Key[WASDIJKLQRZC]$|^Shift|^Arrow|^Page/.test(e.code)){
    e.preventDefault();this.keys.add(e.code)
   }
  })
  addEventListener('keyup',e=>this.keys.delete(e.code))
  addEventListener('blur',()=>this.clear())
  canvas.addEventListener('pointerdown',e=>{
   if(!active()||this.looking!==undefined||e.button!==0||document.pointerLockElement)return
   canvas.setPointerCapture(e.pointerId);this.looking=e.pointerId
   this.x=e.clientX;this.y=e.clientY;this.moved=false
   h.wake()
  })
  canvas.addEventListener('pointermove',e=>{
   if(e.pointerId!==this.looking||document.pointerLockElement)return
   const dx=e.clientX-this.x,dy=e.clientY-this.y
   if(!this.moved&&Math.hypot(dx,dy)<3)return
   this.x=e.clientX;this.y=e.clientY;this.moved=true
   look(dx,dy,e.pointerType==='touch')
  })
  canvas.addEventListener('pointerup',e=>{
   if(e.pointerId!==this.looking)return
   this.looking=undefined
   if(!this.moved&&active()&&(h.mode()==='inspect'||h.mode()==='photo'))h.probe(e.clientX,e.clientY)
   if(!this.moved&&active()&&e.pointerType==='mouse'&&h.mode()==='walk')this.lock()
  })
  canvas.addEventListener('pointercancel',()=>this.looking=undefined)
  document.addEventListener('mousemove',e=>{if(document.pointerLockElement===canvas)look(e.movementX,e.movementY)})
  document.addEventListener('pointerlockchange',()=>{
   if(!document.pointerLockElement){
    if(!this.release&&active()&&h.mode()==='walk')h.pause()
    this.release=false;this.clear()
   }else if(!active())this.unlock()
  })
  document.addEventListener('pointerlockerror',()=>this.denied())
  const joystick=(e:PointerEvent)=>{
   const b=pad.getBoundingClientRect(),x=e.clientX-b.left-b.width*.5,y=e.clientY-b.top-b.height*.5
   const norm=Math.max(Math.hypot(x,y),39)
   this.right=x/norm;this.forward=-y/norm
   this.knob.style.transform='translate('+this.right*34+'px,'+(-this.forward*34)+'px)'
  }
  pad.onpointerdown=e=>{
   if(this.moving!==undefined)return
   this.moving=e.pointerId;pad.setPointerCapture(e.pointerId)
   joystick(e);h.wake()
  }
  pad.onpointermove=e=>{if(e.pointerId===this.moving)joystick(e)}
  pad.onpointerup=pad.onpointercancel=pad.onlostpointercapture=e=>{
   if(e.pointerId===this.moving)this.center()
  }
 }
 private lock(){
  try{
   if(!this.canvas.requestPointerLock){this.denied();return}
   const p=this.canvas.requestPointerLock()
   if(p)p.catch(()=>this.denied())
  }catch{this.denied()}
 }
 private denied(){toast('Mouse capture unavailable. Drag to look around.')}
 unlock(){
  if(document.pointerLockElement){this.release=true;document.exitPointerLock()}
  this.clear()
 }
 private center(){this.right=this.forward=0;this.moving=undefined;this.knob.style.transform='none'}
 clear(){this.keys.clear();this.looking=undefined;this.center()}
 get orbit(){return this.keys.has('KeyQ')}
 sample():Motion & {rise:number}{
  const k=(...codes:string[])=>Number(codes.some(c=>this.keys.has(c)))
  return {
   forward:clamp(this.forward+k('KeyW','KeyI')-k('KeyS','KeyK'),-1,1),
   right:clamp(this.right+k('KeyD','KeyL')-k('KeyA','KeyJ'),-1,1),
   turn:k('ArrowLeft')-k('ArrowRight'),look:k('ArrowUp')-k('ArrowDown'),orbit:this.orbit,
   rise:k('PageUp','KeyR')-k('PageDown','KeyC'),
   brisk:!!k('ShiftLeft','ShiftRight')||Math.hypot(this.right,this.forward)>.985
  }
 }
}
