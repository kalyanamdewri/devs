import {button,input,select,level,label,listen,show,el} from './dom'
import {options,read,write,type Settings} from '../systems/storage'

const ids:Record<keyof Settings,string>={
 quality:'quality',exposure:'exposure',bob:'bob',sound:'sound-toggle',volume:'volume',
 invert:'invert',sensitivity:'sensitivity',reduced:'reduced',reticle:'reticle-toggle',night:'night'
}
export const loadSettings=()=>options(read('settings'),matchMedia('(prefers-reduced-motion:reduce)').matches)

export function preferences(prefs:Settings,onChange:(k:keyof Settings)=>void){
 function apply(){
  for(const key of Object.keys(ids) as (keyof Settings)[]){
   const node=input(ids[key]),v=prefs[key]
   if(typeof v==='string')select(ids[key]).value=v
   else if(typeof v==='boolean')node.checked=v
   else{
    node.value=String(v)
    level(node)
    node.nextElementSibling!.textContent=key==='volume'?Math.round(v*100)+'%':v.toFixed(2)
   }
  }
  button('sound').setAttribute('aria-pressed',String(prefs.sound))
  label('sound-label',prefs.sound?'Sound on':'Sound off')
  input('volume').disabled=!prefs.sound
  input('bob').disabled=prefs.reduced
  show('reticle',prefs.reticle)
  document.body.classList.toggle('reduced',prefs.reduced)
 }
 function changed(k:keyof Settings){
  apply()
  if(!write('settings',prefs))el('settings-page').querySelector('.note')!.textContent='Browser storage is disabled. Changes last for this visit.'
  onChange(k)
 }
 for(const k of Object.keys(ids) as (keyof Settings)[]){
  const i=input(ids[k])
  i.oninput=()=>{
   const value=i.type==='checkbox'?i.checked:i.type==='range'?i.valueAsNumber:i.value
   Object.assign(prefs,options({...prefs,[k]:value}))
   changed(k)
  }
 }
 listen('sound',()=>{prefs.sound=!prefs.sound;changed('sound')})
 apply()
}
