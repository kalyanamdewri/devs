import type {Projection} from '../systems/projection'
import type {Reel,Signal,Angle} from '../systems/timeline'
import {button,el,icon,input,label,level,listen,select,show} from './dom'
const pad=(n:number)=>String(Math.floor(n)).padStart(2,'0')
const fmt=(time:number)=>pad(time/60)+':'+pad(time%60)
export function playback(proj:Projection,volume:()=>number){
 const t=proj.timeline,dlg=el<HTMLDialogElement>('player'),choice=select('reel')
 const seek=input('seek'),clarity=input('clarity')
 const local=choice.querySelector<HTMLOptionElement>('option[value=local]')!
 const crossing=choice.querySelector<HTMLOptionElement>('option[value=crossing]')!
 const error=(s:string)=>{label('media-error',s);show('media-error',!!s)}
 const depth=input('depth'),limit=input('limit'),signal=select('signal'),site=select('site')
 let compare=false
 const notes:Record<Signal,string>={
  early:'Older samples lose more detail and impacts. Hold a frame and change Lookback.',
  sound:'The same image, with lost impacts restored. Play the pendulum to hear the change.',
  resolved:'Both channels are clear. The alternative is still a different release.',
  auto:'An artistic reveal over playback time. Use Early to study distance into the past.',
  manual:'Clarity changes the picture. It leaves the recorded motion and timing intact.'
 }
 function study(){
  const own=t.reel!=='local'
  show('signal-panel',own)
  if(!own)return
  signal.value=t.signal;site.value=t.view
  depth.value=String(t.lookback);level(depth)
  depth.setAttribute('aria-valuetext',Math.round(t.lookback*100)+' of 100 · relative depth')
  limit.checked=t.horizon
  button('offset').setAttribute('aria-pressed',String(t.offset===1))
  button('study-toggle').setAttribute('aria-expanded',String(compare))
  show('study-tools',compare)
  show('depth-control',t.signal==='early'||t.signal==='sound')
  show('limit-control',t.reel==='future')
  const ride=t.reel==='crossing'
  label('signal-guide',(ride?'Local movement replay. Compare the same instant from another position.':notes[t.signal])+
   (t.offset?' The view advances by up to one recorded second, stopping at the end.':'')+
   (t.horizon?' The fictional boundary hides every later frame.':''))
 }
 let last=-1
 let importing=0
 function cancelImport(){
  importing++
  proj.media.cancelLoad()
  button('import').disabled=false
  error('')
 }
 function refresh(){
  study()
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
  const blank=button('blank')
  blank.textContent=t.blanked?'Show':'Blank'
  blank.title=t.blanked?'Show the paused frame':'Blank the screen and stop playback'
  blank.setAttribute('aria-label',t.blanked?'Show paused frame':'Blank screen')
  blank.dataset.blank=String(t.blanked)
  dlg.dataset.blank=String(t.blanked)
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
  if(t.reel!=='local'){
   label('source-time',(t.blanked?'Off · ':t.staticLoss?'Static · ':t.offset?'View · ':'')+t.sampleTime.toFixed(2)+' s')
   el('source-time').classList.toggle('accent',!!t.offset||t.staticLoss)
  }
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
 listen('blank',()=>{
  proj.blank(!t.blanked)
  refresh();update()
 })
 seek.oninput=()=>{proj.seek(seek.valueAsNumber);last=-1;update()}
 clarity.oninput=()=>{t.setClarity(clarity.valueAsNumber);refresh();update()}
 listen('auto',()=>{
  if(t.automatic)t.setClarity(t.resolution)
  else t.automatic=true
  refresh();update()
 })
 const redraw=()=>{refresh();update()}
 signal.onchange=()=>{t.setSignal(signal.value as Signal);redraw()}
 site.onchange=()=>{t.setView(site.value as Angle);redraw()}
 depth.oninput=()=>{t.setLookback(depth.valueAsNumber);redraw()}
 limit.onchange=()=>{t.setHorizon(limit.checked);redraw()}
 listen('study-toggle',()=>{compare=!compare;study()})
 listen('offset',()=>{t.setOffset(t.offset?0:1);redraw()})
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
