import * as T from 'three'
import {berth} from '../world/plan'
import {cameras,placeCamera,type CameraFit} from '../visual/cameras'
import {type Stage} from '../visual/stage'
import type {Motion} from '../systems/journey'
import {surfaceProbe} from '../visual/probe'
import {metres,sliderAt} from '../visual/photograph'
import {clamp} from '../systems/journey'
import {el,input,label,level,listen,select,show,toast} from './dom'


export const previews:CameraFit[]=[
 {id:'frontispiece',title:'Isolation chamber',pos:[-16.6,2.22,15.63],at:[-6.6,1.71,11.19],fov:50,refs:['C07','VP02'],fit:'Oblique preview across the travelling capsule.',aspect:1.7,pod:(berth[0]+berth[1])*.5,visitor:true},
 ...['forest','office','instrument','projection'].map(id=>cameras.find(c=>c.id===id)!)
]
export function drawPreview(index:number,stage:Stage){
 const c=stage.camera,def=previews[index]
 const shot={...def}
 if(!index){
  if(c.aspect<.88){
   shot.pos=[-16.16,2.02,14.94]
   shot.at=[-6.6,.72,13.77]
   shot.fov=54
  }else shot.fov=clamp(54*Math.sqrt(1.6/c.aspect),35,60)
 }else if(c.aspect<1.33)shot.fov=Math.min(75,def.fov*1.27)
 stage.snapshot(shot)
 label('view-name',def.title)
 label('ordinal',String(index+1).padStart(2,'0'))
 el('cover').querySelector<HTMLElement>('.rail i')!.style.width=((index+1)/previews.length*100)+'%'
}
export interface Registry {
 study:string;views:number
 records:Record<string,{observation:string;source:string;creator?:string;timecode?:string;conflicts?:string[];interpretation?:string;status:string;confidence:string}>
 limits?:Record<string,{note:string;indirect?:boolean}>
}
export class Inspector{
 private camera=select('cameras')
 private index=-1
 private fit?:CameraFit
 private dirty=true
 private photo=false
 private showAvatar=false
 private lens=input('fov')
 private aperture=select('aperture')
 private distance=input('focus')
 private settle=0
 private markTimer=0
 private facing=new T.Euler(0,0,0,'YXZ')
 private move=new T.Vector3()
 private probe=document.createElement('div')
 private annotationsOpen?:boolean
 private selectedSource?:string
 private indexData?:Registry
 set registry(data:Registry){
  this.indexData=data
  if(this.fit&&!this.photo)this.describe(this.fit)
 }
 constructor(private stage:Stage,end:()=>void){
  this.probe.id='sample'
  this.probe.setAttribute('aria-live','polite')
  for(const def of cameras)this.camera.add(new Option(def.title,def.id))
  this.camera.onchange=()=>{this.switch(this.camera.selectedIndex);this.camera.blur()}
  listen('leave-inspection',end)
  listen('hide-ui',()=>this.hide())
  stage.renderer.domElement.addEventListener('click',()=>{
   if(el('inspection').hidden&&['inspect','photo'].includes(document.body.dataset.mode??''))show('inspection')
  })
  listen('camera-prev',()=>this.switch(this.index-1))
  listen('camera-next',()=>this.switch(this.index+1))
  listen('capture',()=>this.save())
  this.lens.oninput=()=>{
   stage.camera.fov=this.lens.valueAsNumber;stage.camera.updateProjectionMatrix()
   this.clearSample();this.updateFov();this.dirty=true
  }
  input('neutral').onchange=()=>{
   stage.finish.neutral=input('neutral').checked;this.dirty=true
  }
  this.aperture.onchange=()=>{
   stage.finish.lens.aperture=Number(this.aperture.value)
   if(!stage.finish.lens.aperture)stage.finish.lens.reset()
   this.aperture.blur()
   this.updateFocus();this.dirty=true
  }
  this.distance.oninput=()=>{
   this.focus(metres(this.distance.valueAsNumber))
  }
 }
 hide(){show('inspection',!!el('inspection').hidden)}
 start(photo:boolean,id?:string,source?:string){
  this.photo=photo;this.fit=undefined;this.showAvatar=this.stage.visitor.root.visible
  label('mode-name',photo?'Photo mode':'Inspector')
  show('inspection')
  show('photo-controls',photo&&this.stage.finish.canFocus)
  this.aperture.value='0'
  this.settle=0
  for(const id of ['notes','cameras','camera-prev','camera-next'])show(id,!photo)
  if(!photo)this.switch(Math.max(0,cameras.findIndex(c=>c.id===id)),source)
  else{
   this.facing.setFromQuaternion(this.stage.camera.quaternion)
   this.updateFov()
   if(this.stage.finish.canFocus){
    this.stage.finish.focusAt(.5,.5)
    this.updateFocus()
   }
  }
  this.dirty=true
 }
 finish(){
  this.stage.finish.lens.reset()
  window.clearTimeout(this.markTimer)
  el('focus-mark').classList.remove('marked')
  this.stage.finish.neutral=input('neutral').checked=false
  show('inspection',false)
 }
 switch(index:number,source?:string){
  this.selectedSource=source
  if(this.photo)return
  this.index=(index+cameras.length)%cameras.length
  this.fit={...cameras[this.index]};this.camera.selectedIndex=this.index
  const cam=this.stage.camera,shot=this.fit
  placeCamera(cam,shot,cam.aspect)
  this.facing.setFromQuaternion(cam.quaternion)
  this.describe(shot)
  this.clearSample();this.updateFov();this.dirty=true
 }
 private describe(shot:CameraFit){
  const notes=el('notes')
  notes.replaceChildren();notes.scrollTop=0
  const textBody=document.createElement('div')
  textBody.id='annotations'
  function line(text:string,c='',target:HTMLElement=textBody){
   const p=document.createElement('p')
   p.className=c;p.textContent=text;target.appendChild(p)
  }
  const source=this.indexData
  const scope=source?.limits?.[shot.id]
  const toggle=document.createElement('button')
  toggle.id='annotation-toggle';toggle.className='caps'
  toggle.textContent=scope?.indirect?'Indirect study':'Camera study'
  toggle.setAttribute('aria-controls',textBody.id)
  const expand=(on:boolean)=>{
   textBody.hidden=!on;toggle.setAttribute('aria-expanded',String(on))
   notes.scrollTop=0
  }
  toggle.onclick=()=>expand(this.annotationsOpen=textBody.hidden===true)
  expand(!!this.selectedSource||(this.annotationsOpen??!matchMedia('(max-width:740px), (max-height:480px)').matches))
  notes.append(toggle,this.probe,textBody)
  if(['threshold','entry','rosette','capsule','departure'].includes(shot.id)){
   const toggle=document.createElement('button')
   toggle.id='red-study'
   toggle.setAttribute('aria-pressed',String(!!shot.redStudy))
   toggle.textContent='Red lighting · DOCK15'
   toggle.onclick=()=>{
    shot.redStudy=!shot.redStudy
    toggle.setAttribute('aria-pressed',String(shot.redStudy))
    this.dirty=true
   }
   textBody.append(toggle)
   line('Compare the photographed red lighting with the ordinary warm light. The cause of the change is unknown.')
  }
  if(['diagonal','span','traverse','suspension','landing','departure','below'].includes(shot.id)){
   const alternate=document.createElement('button')
   alternate.id='span-study';alternate.type='button'
   alternate.textContent='Braced crossing · C02'
   alternate.setAttribute('aria-pressed',String(!!shot.spanStudy))
   alternate.onclick=()=>{
    shot.spanStudy=!shot.spanStudy
    alternate.setAttribute('aria-pressed',String(shot.spanStudy))
    this.clearSample();this.dirty=true
   }
   textBody.append(alternate)
   if(shot.id!=='span'&&shot.id!=='diagonal')
    line('Inspect the structure visible in C02. The live ride stays paused.')
  }
  if(scope?.note)line(scope.note)
  const first=source?.records[shot.refs[0]]
  if(first){
   const detail=document.createElement('details')
   const label=document.createElement('summary')
   const picker=document.createElement('select')
   picker.id='evidence-list'
   picker.setAttribute('aria-label','Select an evidence record')
   const text=document.createElement('div')
   text.id='source-note'
   text.setAttribute('aria-live','polite')
   const group=(name:string)=>{
    const g=document.createElement('optgroup')
    g.label=name
    return g
   }
   const research=group('Production and visual sources'),episodes=group('Episode notes')
   for(const id of shot.refs){
    const r=source?.records[id]
    if(!r)continue
    const transcript=r.source==='SUB'
    const caption=transcript?r.observation.split(' · ').slice(0,2).join(' · '):r.source
    const parent=transcript?episodes:research
    parent.append(new Option(id+' · '+caption,id))
   }
   picker.append(research)
   if(episodes.children.length)picker.append(episodes)
   const count=episodes.children.length
   label.textContent='Sources · '+picker.length+(count?' / '+count+(count===1?' episode note':' episode notes'):'')
   detail.append(label,picker,text)
   if(this.selectedSource&&shot.refs.includes(this.selectedSource)){
    detail.open=true
    picker.value=this.selectedSource
   }
   const read=()=>{
    text.replaceChildren()
    const id=picker.value,r=source?.records[id]
    if(!r)return
    line([id,r.source==='SUB'?'Episode notes':r.source,r.timecode].filter(Boolean).join(' · '),'caps',text)
    if(r.creator)line(r.creator,'note',text)
    line(r.observation,'',text)
    line(r.status+' · '+r.confidence+' confidence'+(r.source==='SUB'?' in the text':''),'note',text)
    if(r.interpretation)line('In the model · '+r.interpretation,'',text)
    if(Array.isArray(r.conflicts))for(const gap of r.conflicts)line(gap,'note',text)
   }
   picker.onchange=()=>{this.selectedSource=picker.value;read()}
   read()
   textBody.appendChild(detail)
  }else{
   line(shot.refs.join('  /  '),'caps')
   line('Reference notes unavailable. The camera fit is an estimate.','note')
  }
  line('Estimated camera · '+shot.fit,'note')
  line('Tap a surface or press E at centre for model coordinates. Drag to look. Fly with WASD, R and C. Hide with H, tap to restore.','note')
 }
 sample(x=innerWidth/2,y=innerHeight/2){
  if(el('inspection').hidden)return
  if(this.photo){
   if(!this.stage.finish.canFocus)return
   if(this.dirty)this.stage.render(this.showAvatar,undefined,false,true)
   const rect=this.stage.renderer.domElement.getBoundingClientRect()
   const depth=this.stage.finish.focusAt((x-rect.left)/rect.width,1-(y-rect.top)/rect.height)
   this.focus(depth)
   const mark=el('focus-mark')
   mark.style.left=x+'px';mark.style.top=y+'px'
   mark.classList.remove('marked');void mark.offsetWidth;mark.classList.add('marked')
   window.clearTimeout(this.markTimer)
   this.markTimer=window.setTimeout(()=>mark.classList.remove('marked'),1100)
   return
  }
  const hits=surfaceProbe(this.stage,x,y)
  this.probe.replaceChildren()
  const line=(text:string,primary=false)=>{
   const p=document.createElement('p')
   p.textContent=text;p.className=primary?'caps':'note';this.probe.appendChild(p)
  }
  if(!hits.length)line('No model surface in range.')
  else{
   const hit=hits[0]
   line(hit.id,true)
   line('Model XYZ  '+hit.point.map(n=>n.toFixed(2)).join('   ')+' m')
   line(hit.distance.toFixed(2)+' m from lens'+(hit.material?' · '+hit.material:''))
   if(hits.length>1)line('Beyond glass · '+hits.slice(1).map(h=>h.id).join(' / '))
  }
  el('notes').scrollTop=0
 }
 private clearSample(){this.probe.replaceChildren()}
 private focus(m:number){
  const lens=this.stage.finish.lens
  lens.distance=m
  if(lens.aperture===0){
   this.aperture.value='1.8'
   lens.aperture=1.8
  }
  this.updateFocus();this.dirty=true
 }
 private updateFocus(){
  const z=this.stage.finish.lens.distance
  const distance=z>=159.9?'∞':z.toFixed(z<10?2:z<100?1:0)+' m'
  label('focus-m',distance)
  this.distance.value=String(Math.round(sliderAt(z)))
  this.distance.setAttribute('aria-valuetext',distance==='∞'?'Infinity':distance)
  level(this.distance)
 }
 private updateFov(){
  const n=Math.round(this.stage.camera.fov)
  this.lens.max=String(Math.max(99,n));this.lens.value=String(n);label('angle',n+'°');level(this.lens)
 }
 aim(dx:number,dy:number){
  if(dx===0&&dy===0)return
  this.clearSample()
  this.facing.y+=dx;this.facing.x=clamp(this.facing.x+dy,-1.567,1.567)
  this.stage.camera.quaternion.setFromEuler(this.facing)
  this.dirty=true
 }
 frame(dt:number,input:Motion&{rise:number},force=false){
  this.aim(input.turn*dt*1.55,input.look*dt*1.26)
  if(!this.photo&&(input.forward||input.right||input.rise)){
   const c=this.stage.camera
   this.clearSample()
   this.move.set(input.right,0,-input.forward).applyQuaternion(c.quaternion)
   this.move.y+=input.rise
   c.position.addScaledVector(this.move,dt*(input.brisk?12:3.6));this.dirty=true
   c.position.clamp(new T.Vector3(-80,-17,-85),new T.Vector3(80,68,200))
  }
  const lens=this.stage.finish.lens
  const refresh=force||this.dirty
  if(refresh)this.settle=this.photo&&lens.aperture>0?.09:0
  else{
   if(!this.settle)return
   this.settle=Math.max(0,this.settle-dt)
   if(this.settle)return
  }
  lens.preview=this.settle>0
  this.dirty=false
  this.stage.render(this.photo?this.showAvatar:!!this.fit?.visitor,this.fit,false,this.photo)
 }
 save(){
  this.stage.finish.lens.preview=false
  this.stage.render(this.photo?this.showAvatar:!!this.fit?.visitor,this.fit,false,this.photo)
  const file='amaya-'+(this.fit?.id??'photograph')+'.png'
  this.stage.renderer.domElement.toBlob(blob=>{
   if(!blob){toast('Could not capture this view.');return}
   const link=document.createElement('a')
   link.download=file;link.href=URL.createObjectURL(blob);link.click()
   setTimeout(()=>URL.revokeObjectURL(link.href),5000)
  },'image/png')
 }
}
