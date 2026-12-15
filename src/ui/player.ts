import type {Projection} from '../systems/projection'
import type {Reel} from '../systems/timeline'
import {button,el,icon,input,label,level,listen,select,show} from './dom'
const pad=(n:number)=>String(Math.floor(n)).padStart(2,'0')
const fmt=(time:number)=>pad(time/60)+':'+pad(time%60)
export function playback(proj:Projection,volume:()=>number){
 const t=proj.timeline,dlg=el<HTMLDialogElement>('player'),choice=select('reel')
 const seek=input('seek'),clarity=input('clarity')
 const local=choice.querySelector<HTMLOptionElement>('option[value=local]')!
 const crossing=choice.querySelector<HTMLOptionElement>('option[value=crossing]')!
 const error=(s:string)=>{label('media-error',s);show('media-error',!!s)}
 let last=-1
 let importing=0
 function cancelImport(){
  importing++
  proj.media.cancelLoad()
  button('import').disabled=false
  error('')
 }
 function refresh(){
  choice.value=t.reel
  local.disabled=!proj.media.active
  crossing.disabled=!proj.record.ready
  crossing.textContent=proj.record.ready?'Your last crossing':'Complete a ride to replay it'
  show('remove-file',!!proj.media.active)
  label('reel-info',t.reel==='past'?'Original scripted replay':t.reel==='future'?'Fictional alternative':
   t.reel==='crossing'?'This visit · Movement replay':proj.media.active?.label??'')
  const play=button('play')
  play.setAttribute('aria-label',t.playing?'Pause projection':'Play projection')
  icon(play,t.playing?'hold':'play')
  button('auto').setAttribute('aria-pressed',String(t.automatic))
  seek.max=String(t.duration)
  label('duration',fmt(t.duration))
  last=-1
 }
 const update=()=>{
  if(!dlg.open)return
  if(proj.media.error){refresh();error(proj.media.error);proj.media.error=''}
  if(last===t.frame)return
  last=t.frame
  label('playhead',fmt(t.time))
  seek.value=String(t.time);level(seek)
  clarity.value=String(t.resolution);level(clarity)
 }
 function toggle(){
  error('')
  proj.play(!t.playing);proj.tick(0,true,volume())
  refresh();update()
 }
 choice.onchange=()=>{
  cancelImport()
  proj.select(choice.value as Reel);proj.media.permit()
  proj.tick(0,true,volume())
  error('');refresh();update()
 }
 listen('play',toggle)
 seek.oninput=()=>{proj.seek(seek.valueAsNumber);last=-1;update()}
 clarity.oninput=()=>{t.setClarity(clarity.valueAsNumber);refresh();update()}
 listen('auto',()=>{
  if(t.automatic)t.setClarity(t.resolution)
  else{t.automatic=true;t.revision++}
  refresh();update()
 })
 listen('import',()=>input('media').click())
 listen('remove-file',()=>{cancelImport();proj.remove();refresh();update()})
 input('media').onchange=async()=>{
  const picker=input('media'),file=picker.files?.[0]
  if(!file)return
  picker.value=''
  const job=++importing
  button('import').disabled=true
  try{
   error('Opening local file…')
   await proj.media.load(file)
   // A tab can be hidden or suspended while the decoder opens. Playback
   // starts on the next active simulation frame in the theatre.
   if(job===importing)proj.select('local')
   error('')
  }catch(e){
   if(job===importing)error(e instanceof Error?e.message:'This file cannot be read.')
  }finally{
   if(job===importing){button('import').disabled=false;refresh();update()}
  }
 }
 return {open(){
  error('');refresh()
  dlg.showModal();button('play').focus({preventScroll:true})
  update()
 },update,toggle,dlg,cancelImport}
}
