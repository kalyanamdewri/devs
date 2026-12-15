import {el,show,label,areas,button} from './dom'
import type {Journey} from '../systems/journey'
import {sideAvailable} from '../visual/crossing-camera'
export class Overlay{
 private name=''
 private action=''
 private guideTime=0
 private changedAt=0
 constructor(readonly j:Journey){}
 reset(){
  this.name='';this.action=''
  this.guideTime=this.j.time+6.5;this.changedAt=this.j.time
  show('prompt',false);show('playback',false);show('ride-camera',false)
 }
 update(side:boolean){
  const j=this.j,a=j.prompt()
  const where=j.area
  if(this.name!==where){
   this.changedAt=j.time;this.name=where
   label('location',areas[where])
  }
  el('location').style.opacity=j.time-this.changedAt>4?'0':'1'
  if(this.action!==(a?.label??'')){
   this.action=a?.label??''
   const node=button('prompt')
   node.hidden=!a
   if(a){
    node.disabled=a.kind==='notice'
    node.querySelector('kbd')!.hidden=node.disabled
    node.querySelector('span')!.textContent=a.label
   }
  }
  show('guide',!a&&j.time<this.guideTime&&j.distance<4)
  const exterior=button('ride-camera'),available=sideAvailable(j.pod)
  if(exterior.hidden===available)exterior.hidden=!available
  if(available&&exterior.getAttribute('aria-pressed')!==String(side)){
   exterior.setAttribute('aria-pressed',String(side))
   exterior.title=side?'Return to the passenger view · C':'View the crossing from the side · C'
   label('ride-label',side?'Inside view':'Side view')
  }
  show('playback',j.seated?.kind==='office'||j.seated?.kind==='projection'||
   where==='PROJECTOR'&&a?.kind==='seat')
 }
}
