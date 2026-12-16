import './sweep.css'
import {gridSize,mm,planes,previewBytes,readout,sweepSeconds,type Plane,type ScanMode} from '../systems/sweep'
import {halfSide} from '../systems/specimen'
import type {Stage} from '../visual/stage'
import {button,el,input,label,level,listen,show} from './dom'

function describe(p:Plane|undefined,mode:ScanMode){
 if(!p)return 'Enlarged sugar cube awaiting the first measured plane.'
 if(mode==='measured')return 'Slice at '+mm(p.x)+' with '+(p.model!.length-1)+' enclosed voids.'
 const where=mode==='inward'?'Interpolated':'Extrapolated'
 const result=p.different===undefined?'': ' '+p.different+' of '+gridSize**2+' cells disagree with the model.'
 return where+' plane at '+mm(p.x)+'.'+result
}
function guidance(p:Plane|undefined,mode:ScanMode,live:boolean){
 if(!p||live)return live?'Sampling 13 planes through the enlarged sugar model.':
  'Sweep the enlarged sugar model to reveal its internal cavities.'
 const [a,b]=p.anchors
 if(mode==='measured')return 'This cut crosses '+(p.model!.length-1)+' dark cavities. Inward estimates between cuts. Outward continues past them.'
 const check=p.different===undefined?'':p.model!.length?
  ' White lines trace the model. '+p.different+' of '+gridSize**2+' cells differ.':
  ' All '+p.different+' filled cells fall outside the model.'
 if(mode==='inward')return 'Hatching estimates the shape between '+mm(a)+' and '+mm(b)+'.'+check
 return 'Hatching extends past '+mm(b)+'. The cube ends at ±'+halfSide*1000+' mm. Eight planes fill the '+previewBytes/1024+' KiB preview.'+check
}

export function sweepPanel(stage:Stage){
 const canvas=el<HTMLCanvasElement>('sweep-graph'),meter=el<HTMLProgressElement>('scan-meter')
 const slider=input('scan-plane'),check=input('scan-check'),start=button('scan-start')
 const j=stage.journey,modes:ScanMode[]=['measured','inward','outward']
 check.setAttribute('aria-describedby','scan-description')
 el('scan-description').setAttribute('aria-live','polite')
 const cursor={measured:6,inward:6,outward:4}
 let mode:ScanMode='measured',last=-2
 function fresh(){
  mode='measured'
  cursor.measured=6;cursor.inward=6;cursor.outward=4
  check.checked=false
 }
 function update(){
  if(j.panel!=='scan')return
  const t=stage.scan<0?-1:Math.min(sweepSeconds,Math.max(0,j.time-stage.scan))
  const frame=t<0?-1:Math.floor(t*24)
  if(last===frame)return
  last=frame
  const done=t===sweepSeconds,live=t>=0&&!done
  const index=cursor[mode]
  const p=readout(canvas,t,mode,index,check.checked)
  canvas.setAttribute('aria-label',describe(p,done?mode:'measured'))
  start.disabled=live
  meter.max=sweepSeconds
  meter.value=Math.max(0,t)
  label('scan-verb',done?'Sweep again':'Start sweep')
  label('scan-status',done?'Sweep complete':live?'Sampling':'Ready')
  label('scan-description',guidance(p,mode,live))
  show('scan-options',done)
  if(!done)return
  for(const m of modes)button('scan-'+m).setAttribute('aria-pressed',String(m===mode))
  show('scan-verify',mode!=='measured')
  slider.max=String(planes[mode].length-1)
  slider.value=String(index)
  const position=mm(planes[mode][index])
  slider.setAttribute('aria-valuetext',position)
  label('scan-x',position)
  level(slider)
 }
 function reset(){
  if(stage.scan<0)fresh()
  last=-2
  update()
 }
 listen('scan-start',()=>{
  if(start.disabled||j.panel!=='scan')return
  fresh()
  stage.scan=j.time
  j.scans++
  j.touch()
  reset()
 })
 for(const m of modes)listen('scan-'+m,()=>{
  mode=m
  j.touch()
  reset()
 })
 slider.addEventListener('input',()=>{
  cursor[mode]=slider.valueAsNumber
  j.touch()
  reset()
 })
 check.addEventListener('change',()=>{j.touch();reset()})
 return {update,reset}
}
