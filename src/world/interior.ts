import {tapWater} from './water'
import {furnishings} from './furniture'
import {polishedFloor,vanityGlass} from '../visual/reflection'
import * as T from 'three'
import {buildChamber,buildCube} from './chamber'
import {buildTransport} from './transport'
import {buildSpan} from './span'
import {threshold} from './threshold'
import {laboratory} from './laboratory'
import type {Journey} from '../systems/journey'
import {Materials,studio} from '../visual/materials'
import {group,mesh,disposeTree} from '../visual/kit'
import {Capsule} from '../systems/capsule'
import {plan as p,berth} from './plan'
import {projector,rear} from './layout'
import {Projection} from '../systems/projection'

export function buildInterior(scene:T.Scene,m:Materials,projection:Projection){
 const chamber=buildChamber(m),shell=buildCube(m),cube=shell.root,lab=laboratory(m),transit=buildTransport(m),hall=threshold(m)
 for(const laminate of m.laminates)laminate.uniforms.leaf.value=chamber.leaf.mat.uniforms.relief.value
 const root=group('INTERIOR',scene)
 root.add(chamber.root,cube,lab.root,transit.root,hall.root)
 // Keep the outer sliding pair visible independently of the suspended floor.
 const entry=lab.root.getObjectByName('DOOR-ENTRY')!
 hall.root.add(entry)
 const furniture=furnishings(lab.root,m),water=tapWater(lab.root)
 const mirror=polishedFloor(),vanity=vanityGlass(rear.washX)
 root.add(mirror,vanity)
 const fill=new T.PointLight(0xffe4c4,0,3.54,2)
 fill.position.set(rear.washX,2.26,-8.85)
 root.add(fill)
 // PROJ07 permits a very shallow bow. Keep the full image and its 2:1
 // texture domain. The uncertain return is only 26 mm over a half-width.
 const screenGeometry=new T.PlaneGeometry(p.screen.width,p.screen.height,48)
 const edge=screenGeometry.attributes.position
 for(let i=0;i<edge.count;i++)edge.setZ(i,p.screen.edgeReturn*(edge.getX(i)*2/p.screen.width)**2)
 screenGeometry.computeVertexNormals()
 const screen=mesh(lab.root,'PROJECTOR',screenGeometry,projection.screen,projector.x,projector.y,projector.z+.21)
 projection.spill.position.set(projector.x,1.66,projector.z+.93)
 root.add(projection.spill)
 const machineEnv=studio(false,true)
 lab.instrument.traverse(obj=>{
  if(obj instanceof T.Mesh&&obj.material instanceof T.MeshStandardMaterial){
   obj.material.envMap=machineEnv
  }
 })
 const ambient=new T.HemisphereLight(0xffe2be,0x99897a,.35);root.add(ambient)
 const high=new T.DirectionalLight(0xffe6c2,.46);high.position.set(-6,11,4);root.add(high)
 const wash=new T.PointLight(0xffd99e,12.5,10.4,2);wash.position.set(-6.89,2.77,-1.43);root.add(wash)
 const docking=new T.PointLight(0xffcf8a,5.7,7.1,2);docking.position.set(.03,3.55,14.0);root.add(docking)
 const env=studio()
 let span:T.Group|undefined
 const targets:T.WebGLCubeRenderTarget[]=[]
 function probes(renderer:T.WebGLRenderer){
  for(const old of targets.splice(0))old.dispose()
  const hdr=renderer.extensions.has('EXT_color_buffer_float')
  const wide=new T.WebGLCubeRenderTarget(192,{type:hdr?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const tight=new T.WebGLCubeRenderTarget(416,{type:hdr?T.HalfFloatType:T.UnsignedByteType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  targets.push(wide,tight)
  // Allocate only the base faces before the first cube update. CubeCamera
  // builds the mip chain once all six views contain valid pixels.
  for(const target of targets){
   target.texture.generateMipmaps=false
   renderer.initRenderTarget(target)
   target.texture.generateMipmaps=true
  }
  const set=m.laminates
  set.forEach(g=>{g.uniforms.probe.value=null;g.uniforms.valid.value=0;g.visible=false})
  const labEye=new T.CubeCamera(.12,47,tight),voidEye=new T.CubeCamera(.12,62,wide)
  labEye.position.set(0,1.59,0)
  voidEye.position.set(.40,1.55,(berth[0]+berth[1])/2)
  const withCar=transit.cabin.visible,withSpan=span?.visible
  try{
   transit.cabin.visible=false
   if(span)span.visible=false
   screen.visible=false
   lab.instrument.visible=false
   labEye.update(renderer,scene)
   lab.instrument.visible=true
   voidEye.update(renderer,scene)
  }finally{
   transit.cabin.visible=withCar
   if(span)span.visible=!!withSpan
   lab.instrument.visible=screen.visible=true
   set.forEach(g=>g.visible=true)
  }
  set.forEach(g=>{
   const local=g===m.glass||g===m.caseGlass||g===m.displayGlass
   g.uniforms.probe.value=local?tight.texture:wide.texture
   g.uniforms.origin.value.copy(local?labEye.position:voidEye.position)
   g.uniforms.valid.value=1
  })
  return {wide,tight}
 }
 const ghost=new Capsule()
 function update(j:Journey,podZ?:number,opened?:0|1,redStudy=false,spanStudy=false){
  // Never allow the alternate display to replace the moving cabin in
  // a live walk. Both views retain the gate planes and stationary shell.
  const alternate=spanStudy&&podZ!==undefined
  if(alternate&&!span){
   span=buildSpan(m)
   transit.root.add(span)
  }
  if(span)span.visible=alternate
  transit.cabin.visible=!alternate
  if(alternate){
   podZ=(berth[0]+berth[1])*.5
   opened=undefined
  }
  if(podZ===undefined)transit.update(j.pod,redStudy)
  else{
   const u=(podZ-berth[0])/(berth[1]-berth[0])
   let lo=0,hi=1
   for(let k=0;k<18;k++){
    const a=(lo+hi)/2
    if(a*a*(3-2*a)<u)lo=a;else hi=a
   }
   ghost.restore(opened!==undefined?{phase:'docked/open',from:opened,t:0,riding:false}:{phase:'travelling',from:0,t:(lo+hi)/2*p.pod.speedTime,riding:false})
   transit.update(ghost,redStudy)
  }
  const carrierZ=podZ??j.pod.z
  const alarm=podZ===undefined&&j.pod.phase==='recovery',red=alarm||redStudy
  docking.position.z=carrierZ
  docking.color.set(red?0xff1931:0xffcf8a)
  docking.position.y=red?2.26:3.55
  docking.intensity=red?18:5.7
  shell.signal(Math.abs(berth[0]-carrierZ),Math.abs(carrierZ-berth[1]))
  hall.signal(j.unlocked,j.pod.idle,alarm,red)
  lab.updateDoors(j)
  furniture.panes(j.services)
  furniture.depress(j.services.depression)
  water.update(j.services,j.time)
 }
 return {root,cube,lab,furniture,mirror,vanity,fill,env,transit,hall,chamber,probes,update,dispose(){
  mirror.dispose();vanity.dispose();for(const t of targets)t.dispose()
  env.dispose();machineEnv.dispose();lab.bounce.texture.dispose();chamber.leaf.mat.uniforms.relief.value.dispose();disposeTree(root)
 }}
}
