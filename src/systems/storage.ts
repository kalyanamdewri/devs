import {clamp,type SavePoint} from './journey'
import type {Preset} from '../visual/finishing'
export interface Settings{
 quality:Preset
 exposure:number
 sensitivity:number
 sound:boolean
 volume:number
 bob:boolean
 reduced:boolean
 invert:boolean
 reticle:boolean
 night:boolean
}
export const keys={settings:'amaya:preferences:1',save:'amaya:checkpoint:2',manual:'amaya:manual:2'}
export function options(raw:unknown,reduced=false):Settings{
 const data:Record<string,unknown>=typeof raw==='object'&&raw!==null?raw as Record<string,unknown>:{}
 const bool=(k:string,def=false)=>typeof data[k]==='boolean'?data[k]:def
 const num=(k:string,def:number,lo:number,hi:number)=>Number.isFinite(data[k])?clamp(Number(data[k]),lo,hi):def
 const quality=data.quality==='Cinematic'||data.quality==='Low'?data.quality:'High'
 return {quality,exposure:num('exposure',1.03,.44,1.85),sensitivity:num('sensitivity',1,.2,3.5),
  sound:bool('sound',true),volume:num('volume',.64,0,1),bob:bool('bob'),reduced:bool('reduced',reduced),
  invert:bool('invert'),reticle:bool('reticle',true),night:bool('night')}
}
export function read(k:keyof typeof keys):unknown{
 try{
  let value=localStorage.getItem(keys[k])
  if(value===null&&k!=='settings')value=localStorage.getItem(keys[k].replace(/:2$/,':1'))
  return JSON.parse(value??'null')
 }catch{return null}
}
export function write(k:keyof typeof keys,value:SavePoint|Settings):boolean{
 try{localStorage.setItem(keys[k],JSON.stringify(value));return true}catch{return false}
}
