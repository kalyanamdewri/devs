import {Audition} from '../systems/audition'
import {button,el,label,listen,show} from './dom'

/** Five binary contacts from exactly the same sampler as the room sound.
 * Leave a completed row visible to support direct comparison without audio. */
export function listeningPanel(wake:()=>void,audible:()=>boolean){
 const session=new Audition()
 const rows=['early','sound'] as const
 const marks=rows.map(row=>Array.from({length:5},()=>{
  const m=document.createElement('span')
  m.textContent='·'
  el('beats-'+row).append(m)
  return m
 }))
 let showing=false,last='',completed=false
 const resetRow=(row:number)=>{
  for(const m of marks[row]){m.removeAttribute('data-hit');m.textContent='·'}
 }
 function stop(){
  session.stop()
  button('listen-stop').disabled=true
  last=''
 }
 function update(){
  if(!showing)return
  const row=session.timeline.signal==='early'?0:1
  const name=row===0?'Early':'Recovered'
  const count=session.progress===0?0:session.sample+1
  const progress=Math.round(session.progress*100)
  const on=audible()
  const key=[row,count,progress,on,session.active].join('.')
  if(last===key)return
  last=key
  for(let i=0;i<count;i++){
   const m=marks[row][i],hit=session.hits[i]
   if(!m.hasAttribute('data-hit')){
    m.dataset.hit=hit?'yes':'no';m.textContent=hit?'●':'–'
   }
  }
  if(progress===100&&!completed){
   const answer=session.hits.map((v,i)=>v?i+1:null).filter(Boolean)
   label('listen-result',name+' contacts at '+answer.join(', ')+'.')
   completed=true
  }
  for(const [i,id]of rows.entries())
   button('listen-'+id).setAttribute('aria-pressed',String(session.active&&i===row))
  button('listen-stop').disabled=!session.active
  el('listen-clock').style.setProperty('--elapsed',progress+'%')
  label('listen-state',(on?'':'Silent · ')+(progress?name+'  '+(session.progress*5).toFixed(1)+' s':'Five seconds'))
 }
 for(const [i,id]of rows.entries())listen('listen-'+id,()=>{
  wake()
  resetRow(i)
  label('listen-result','')
  completed=false
  session.start(id);last='';update()
 })
 listen('listen-stop',()=>{stop();update()})
 function open(on:boolean){
  showing=on
  show('listen-box',on)
  if(!on){
   stop();resetRow(0);resetRow(1)
   label('listen-result','')
  }else update()
 }
 return {session,open,update,get showing(){return showing}}
}
