import {readout,sweepSeconds} from '../systems/sweep'
import {trace} from '../world/furniture'
import {stations} from '../world/layout'
import {button,el,label,listen,select} from './dom'
import type {Stage} from '../visual/stage'
export function instrumentPanel(stage:Stage){
 const graph=el<HTMLCanvasElement>('graph'),g=graph.getContext('2d')!
 const j=stage.journey
 let last=-1,hold=-1,lastScan=-2
 function apply(){
  last=-1
  stage.interior.furniture.display(j.target)?.set(select('channel').selectedIndex,hold)
 }
 select('channel').onchange=()=>{apply();j.touch()}
 listen('hold',()=>{
  hold=hold===-1?j.time:-1
  apply();j.touch();label('hold',hold===-1?'Hold':'Resume')
 })
 listen('scan-start',()=>{stage.scan=j.time})
 function update(){
  if(j.panel==='scan'){
   const time=stage.scan<0?-1:j.time-stage.scan
   const live=time>=0&&time<sweepSeconds
   const frame=Math.min(72,Math.floor(time*24))
   if(frame!==lastScan){
    readout(el('sweep-graph'),time)
    lastScan=frame
   }
   button('scan-start').disabled=live
   const meter=el<HTMLProgressElement>('scan-meter')
   meter.value=Math.min(sweepSeconds,Math.max(0,time))
   label('scan-status',live?'Sampling '+Math.round(time*100/sweepSeconds)+'%':time<0?'Ready':'Sweep complete · 13 sections')
   return
  }
  if(j.panel!=='terminal')return
  const line=select('channel').selectedIndex,k=Math.floor((hold<0?j.time:hold)*8)
  const key=k*10+line
  if(last===key)return
  last=key
  const index=j.target.replace('DESK-','')
  label('station-name','Workstation '+index)
  const n=parseInt(index.slice(-1))||1
  const t=k/8+line*2.3+n+(index.startsWith('R')?3:0)
  g.fillStyle='#0f191d';g.fillRect(0,0,768,408)
  g.strokeStyle='#304146'
  for(let i=0;i<=18;i++){
   g.beginPath();g.moveTo(24+i*40,20);g.lineTo(24+i*40,364)
   if(i<=8){g.moveTo(24,24+i*42);g.lineTo(744,24+i*42)}
   g.stroke()
  }
  g.lineWidth=2.5
  for(let b=0;b<3;b++){
   g.strokeStyle=['#bdd6dc','#e3bc78','#73a2ae'][b]
   g.beginPath()
   for(let k=0;k<=240;k++)g.lineTo(24+k*3,82+110*b+trace(k*.5,t+.81*b)*52)
   g.stroke()
  }
  g.fillStyle='#b8c7c9';g.font='21px monospace'
  g.fillText('SAMPLE '+String(k).padStart(6,'0')+'    '+['A','B','C'][line]+'     '+trace(55,t).toFixed(6),24,395)
 }
 return {update,reset(){
  if(j.panel==='terminal'){
   const d=stage.interior.furniture.display(j.target)
   const st=stations.find(s=>s.id===j.target)!
   const behind=(j.pos.x-st.x)*Math.sin(st.yaw)+(j.pos.z-st.z)*Math.cos(st.yaw)<0
   label('station-note',!j.seated&&behind?
    'This is a copy of the simulated signal. The screen and chair are on the other side of the desk.':
    'A fictional instrument readout. Channel selection and Hold affect this workstation display.')
   select('channel').selectedIndex=d.channel;hold=d.freeze
   label('hold',hold<0?'Hold':'Resume');apply()
  }
  update()
 }}
}
