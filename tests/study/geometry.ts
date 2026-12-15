import * as T from 'three'
import type {Stage} from '../../src/visual/stage'

/** Development fixture only. Measure submitted geometry per optical path,
 * independent of frame timings. No frustum, object or material is modified. */
export function analyzeDraws(stage:Stage,draw:()=>void){
 const r=stage.renderer,real=r.renderBufferDirect
 const rows:{target:string,object:string,parent:string,material:string,triangles:number}[]=[]
 const identify=(target:ReturnType<typeof r.getRenderTarget>)=>{
  if(target===stage.panes.mirror.getRenderTarget())return 'pane'
  if(target===stage.interior.mirror.getRenderTarget())return 'oxide'
  if(target===stage.interior.vanity.getRenderTarget())return 'vanity'
  if(target===stage.projection.target)return 'screen'
  if(target?.texture.name==='HDR scene')return 'scene'
  return target?.texture.name||'post'
 }
 r.renderBufferDirect=function(camera,scene,geometry,material,object,group){
  const target=identify(r.getRenderTarget()),n=r.info.render.triangles
  real.call(r,camera,scene,geometry,material,object,group)
  const names=[object.name]
  for(let p=object.parent;p&&p!==stage.scene;p=p.parent)if(p.name)names.push(p.name)
  rows.push({target,object:object.name,parent:names.reverse().join(' > '),material:material.name,triangles:r.info.render.triangles-n})
 }
 try{draw()}finally{r.renderBufferDirect=real}
 return {rows,...r.info.render}
}
