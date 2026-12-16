import {listeningPanel} from './listen'
import {sweepPanel} from './sweep'
import {trace} from '../systems/experiment'
import listing from '../systems/experiment.ts?raw'
import {stations} from '../world/layout'
import {button,el,input,label,level,listen,select,show} from './dom'
import type {Stage} from '../visual/stage'
export function instrumentPanel(stage:Stage,wake:()=>void,audible:()=>boolean){
 const listening=listeningPanel(wake,audible)
 const graph=el<HTMLCanvasElement>('graph'),g=graph.getContext('2d')!
 const j=stage.journey
 const sweep=sweepPanel(stage)
 let last=-1,hold=-1,reading=false
 const lines=listing.trim().split('\n')
 const probe=input('trace-index')
 label('trace-code',listing.trim())
 function syncSource(){
  const ears=listening.showing
  button('listen-toggle').setAttribute('aria-pressed',String(ears))
  button('source-toggle').setAttribute('aria-pressed',String(!ears&&reading))
  show('trace-file',!ears&&reading);show('graph',!ears&&!reading)
  show('hold',!ears);select('channel').disabled=ears
  label('station-mode',ears?'Pendulum · sound recovery':reading?'Shared source · experiment.ts':'Phase residual')
  label('listen-toggle',ears?(reading?'Code':'Graph'):'Listen')
  show('source-toggle',!ears)
  label('source-toggle',reading?'Graph':'Code')
  label('station-note',ears?'Play each version. A dot marks an impact and a dash marks missing sound. Both use the same pendulum motion.':note)
 }
 let note=''
 listen('listen-toggle',()=>{
  listening.open(!listening.showing)
  syncSource();last=-1;update()
 })
 listen('source-toggle',()=>{
  reading=!reading
  stage.interior.furniture.display(j.target)?.code(reading?lines:undefined)
  syncSource();apply();j.touch();update()
 })
 probe.oninput=()=>{last=-1;update()}
 function apply(){
  last=-1
  stage.interior.furniture.display(j.target)?.set(select('channel').selectedIndex,hold)
 }
 select('channel').onchange=()=>{apply();j.touch()}
 listen('hold',()=>{
  hold=hold===-1?j.time:-1
  apply();j.touch();label('hold',hold===-1?'Hold':'Resume')
 })
 function update(){
  if(j.panel==='scan')return sweep.update()
  if(j.panel!=='terminal')return
  if(listening.showing)return listening.update()
  const line=select('channel').selectedIndex,k=Math.floor((hold<0?j.time:hold)*8)
  const key=k*10+line
  if(last===key)return
  last=key
  const index=j.target.replace('DESK-','')
  label('station-name','Workstation '+index)
  const n=stations.find(s=>s.id===j.target)!.channelIndex
  const t=k/8+line*2.3+n
  if(reading){
   const i=probe.valueAsNumber,result=trace(i,t)
   label('trace-id',String(i));level(probe)
   label('trace-eval',`trace(${i}, ${t.toFixed(3)})`)
   label('trace-value',result.toFixed(6))
   label('trace-frame','Sample '+String(k).padStart(6,'0')+' · '+['A','B','C'][line])
   return
  }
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
 return {update,audition:listening.session,close(){listening.open(false)},reset(){
  listening.open(false)
  if(j.panel==='scan')return sweep.reset()
  if(j.panel==='terminal'){
   const d=stage.interior.furniture.display(j.target)
   reading=d.reading
   const st=stations.find(s=>s.id===j.target)!
   const behind=(j.pos.x-st.x)*Math.sin(st.yaw)+(j.pos.z-st.z)*Math.cos(st.yaw)<0
   note=!j.seated&&behind?
    'This is a copy of the simulated signal. The screen and chair are on the other side of the desk.':
    'Hold a sample and open Code to check the result. Choose Listen to compare two versions of a sound.'
   syncSource()
   select('channel').selectedIndex=d.channel;hold=d.freeze
   label('hold',hold<0?'Hold':'Resume');apply()
  }
  update()
 }}
}
