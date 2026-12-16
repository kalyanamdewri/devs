import * as T from 'three'
import type {Journey} from '../systems/journey'
import {Projection} from '../systems/projection'
import {createVisitor} from '../player/visitor'
import {rear} from '../world/layout'
import {vanitySize} from './reflection'
import {plan,startZ} from '../world/plan'
import {exterior} from '../world/exterior'
import {buildInterior} from '../world/interior'
import {Materials} from './materials'
import {Surfaces} from './surfaces'
import {BounceField} from './bounce'
import {disposeTree} from './kit'
import {ContactLight} from './contact'
import {Follow} from './follow'
import {crossingCamera,sideAvailable} from './crossing-camera'
import {PaneReflection} from './pane'
import {wearer,wearerLayer,eyeOffset,inspectionObject,standingYaw} from './body-view'
import {PortalCulling} from './portals'
import {ReflectedDetail} from './reflected-detail'
import {separateRigs} from './zones'
import {RingLight} from './night'
import {Finish,type Preset} from './finishing'
import {placeCamera,type CameraFit} from './cameras'

export class Stage {
 readonly scene=new T.Scene()
 readonly camera=new T.PerspectiveCamera(61,1,.036,370)
 readonly visitor=createVisitor()
 readonly body=wearer(this.visitor)
 readonly projection=new Projection()
 private materials=new Materials()
 readonly interior=buildInterior(this.scene,this.materials,this.projection)
 readonly panes=new PaneReflection(this.interior.root,this.materials.laminates,this.interior.lab.instrument)
 readonly outside=exterior(this.scene,this.materials)
 readonly rings=new RingLight(this.outside.land.root)
 night=false
 private portals=new PortalCulling(this.scene,this.outside.root,
  [this.interior.chamber.root,this.interior.cube,this.interior.lab.root,this.interior.transit.root])
 readonly surfaces=new Surfaces(this.scene,this.materials)
 readonly lightField=new BounceField([this.interior.root,this.visitor.root],()=>this.surfaces.ready,this.interior.lab.bounce.setBackstop)
 readonly finish:Finish
 private contact=new ContactLight(this.visitor)
 private follow=new Follow()
 private sunDirection=new T.Vector3()
 private readonly foliage=this.outside.land
 readonly ready:Promise<string[]>
 readonly startup:{pass:string,calls:number,triangles:number,cpuMs:number}[]=[]
 private cached=false
 private orientation=new T.Euler(0,0,0,'YXZ')
 private detailed:T.Mesh[]=[]
 private reflected=new ReflectedDetail(this.outside.land.root,this.detailed,this.interior.chamber.leaf.coarse,this.interior.lab.instrument)
 private prepared=new Set<string>()
 private sunReady=false
 private mirrorBody=false
 private sunIntensity=0
 private skyIntensity=0
 scan=-1
 bob=false
 side=false
 reduced=false
 constructor(public renderer:T.WebGLRenderer,readonly journey:Journey){
  this.finish=new Finish(renderer,this.rings)
  const {outside,interior,scene,projection}=this
  journey.walker.trees(outside.land.obstacles)
  scene.background=new T.Color(0x110d08)
  scene.environment=interior.env
  scene.environmentIntensity=.89
  scene.add(this.contact.actors,this.body.mesh)
  this.camera.layers.enable(wearerLayer)
  for(const mirror of [interior.mirror,interior.vanity,this.panes.mirror,outside.roof.mesh])
   mirror.getReflectionCamera(this.camera).layers.disable(wearerLayer)
  this.contact.install(scene)
  this.ready=Promise.all([this.foliage.ready,this.surfaces.ready,this.lightField.ready]).then(x=>x.flat().sort())
  this.sunDirection.subVectors(outside.sun.position,outside.sun.target.position).normalize()
  separateRigs(interior.root,outside.root,this.visitor.root,outside.env,this.sunDirection,this.rings)
  projection.scene.environment=interior.env
  projection.stamp=interior.chamber.leaf.mat.uniforms.relief.value
  for(const mirror of [interior.vanity,interior.mirror]){
   const reflect=mirror.onBeforeRender.bind(mirror)
   mirror.onBeforeRender=(...args)=>{
    const was=this.visitor.root.visible
    if(this.mirrorBody)this.visitor.root.visible=true
    this.panes.suspend()
    this.reflected.begin(mirror===interior.mirror)
    try{reflect(...args)}finally{this.reflected.end();this.visitor.root.visible=was;this.panes.resume()}
   }
  }
  renderer.shadowMap.enabled=true
  renderer.shadowMap.type=T.PCFShadowMap
  outside.sun.shadow.autoUpdate=false
  // Use one light layout throughout the open path. Moving through a doorway
  // then changes uniforms, without creating another family of GPU programs.
  this.sunIntensity=outside.sun.intensity;this.skyIntensity=outside.hemi.intensity
  const staticLights:T.Light[]=[]
  interior.lab.root.traverse(o=>{if(o instanceof T.Light)staticLights.push(o)})
  scene.add(outside.sun,outside.sun.target,outside.hemi,...staticLights)
  scene.fog=outside.fog
  outside.sun.intensity=outside.hemi.intensity=outside.fog.density=0
  renderer.info.autoReset=false
  this.visitor.root.visible=outside.root.visible=false
  interior.chamber.root.traverse(m=>{
   if(m instanceof T.Mesh&&m.geometry===interior.chamber.leaf.detail)this.detailed.push(m)
   if(m instanceof T.Mesh&&m.material===interior.chamber.leaf.mat)m.renderOrder=30
  })
  interior.update(journey)
 }
 resize(w:number,h:number,preset:Preset){
  this.finish.resize(Math.max(1,w),Math.max(1,h),preset)
  this.panes.resize(preset)
  const cinematic=preset==='Cinematic',oxide=this.interior.mirror.getRenderTarget()
  oxide.setSize(cinematic?1056:704,cinematic?594:396)
  const canvas=this.renderer.domElement
  this.interior.vanity.getRenderTarget().setSize(...vanitySize(canvas.width,canvas.height,preset))
  this.camera.aspect=Math.max(1,w)/Math.max(1,h)
  this.camera.updateProjectionMatrix()
  const low=preset==='Low'
  this.outside.land.setLow(low)
  this.outside.sun.castShadow=!low
  this.projection.quality(preset,Math.min(4,this.renderer.capabilities.maxSamples))
 }
 /** Record cold capture work apart from subsequent camera frames.
  * CPU time covers submission and shader setup, without a GPU fence. */
 private record(pass:string,start:number){
  const {calls,triangles}=this.renderer.info.render
  this.startup.push({pass,calls,triangles,cpuMs:+(performance.now()-start).toFixed(2)})
 }
 refreshLighting(){
  this.cached=this.sunReady=false
  this.foliage.invalidate()
  this.projection.lastFrame=-1
 }
 private lighting(night:boolean){
  const {sun,hemi}=this.outside
  if(!!this.rings.night.value!==night){
   this.sunReady=false
   this.foliage.invalidate()
   this.rings.night.value=Number(night)
  }
  sun.color.set(night?0xb7d8ff:0xffe7bd)
  sun.intensity=night?.103:this.sunIntensity
  hemi.intensity=night?.188:this.skyIntensity
 }
 /** Prime the lab floor pass and middle level of detail before entering
  * walking mode. No simulation advance, input or movement happens here. */
 async warmup(paint:(step:'room'|'woodland'|'shaders')=>Promise<boolean>){
  if(this.finish.preset!=='Low'){
   if(!await paint('room'))return
   this.lighting(this.night)
   this.primeLighting(true)
   if(!await paint('woodland'))return
   this.primeLighting()
  }
  if(await paint('shaders'))this.prepare()
 }
 prepare(){
  const mode=this.finish.preset==='Low'?'low':'high'
  if(this.prepared.has(mode))return
  this.prepared.add(mode)
  const c=this.camera
  c.position.set(0,1.41,6.7);c.fov=81;c.lookAt(-1.5,1.5,0)
  c.updateProjectionMatrix();c.updateMatrixWorld()
  this.lighting(this.night)
  this.primeLighting()
  this.renderer.info.reset()
  const print=performance.now()
  this.projection.prepareCrossing(this.renderer)
  this.record('replay warm-up',print)
  const t=performance.now()
  this.render()
  this.record('shader warm-up',t)
 }
 private primeLighting(roomsOnly=false){
  if(this.finish.preset==='Low')return
  const {outside,interior,scene,renderer}=this
  if(!this.cached){
   renderer.info.reset()
   const start=performance.now()
   for(const mesh of this.detailed)mesh.geometry=interior.chamber.leaf.coarse
   this.environmentMap()
   this.record('room probes',start)
  }
  if(!roomsOnly&&!this.sunReady){
   renderer.info.reset()
   const start=performance.now()
   const omit=[interior.cube,interior.chamber.root,interior.lab.root,interior.transit.root,
    interior.mirror,interior.vanity,this.visitor.root,outside.roof.mesh]
   const flags=omit.map(o=>o.visible)
   for(const node of omit)node.visible=false
   outside.root.visible=true
   const night=!!this.rings.night.value
   this.lighting(night)
   outside.dome.position.set(0,1.6,plan.bunker.face+14)
   outside.sky.frame(0,false,night)
   outside.sun.shadow.needsUpdate=true
   this.foliage.update(0,0,startZ,true)
   try{this.foliage.capture(renderer,scene,night)}
   finally{omit.forEach((o,i)=>o.visible=flags[i])}
   this.sunReady=true
   this.record('sun + meadow',start)
  }
 }
 private environmentMap(){
  const {scene,interior,visitor,projection,outside,renderer}=this
  outside.root.visible=false
  visitor.root.visible=false
  this.contact.disable()
  scene.environment=interior.env;scene.environmentIntensity=.89
  outside.sun.intensity=outside.hemi.intensity=outside.fog.density=0
  for(const g of [interior.cube,interior.lab.root,interior.chamber.root,interior.transit.root])g.visible=true
  projection.spill.intensity=interior.fill.intensity=0;interior.mirror.visible=interior.vanity.visible=false
  interior.probes(renderer)
  this.cached=true
 }
 private locate(figure:boolean,pose:boolean,walking:boolean){
  const j=this.journey,seat=j.seated,a=this.visitor.root
  a.visible=figure
  if(pose){
   const m=walking&&j.transfer
   if(m){
    a.position.set(m.root.x,0,m.root.z)
    a.rotation.y=m.yaw
    this.visitor.pose({time:j.time,speed:m.velocity,strafe:m.strafe,distance:j.distance,phase:m.phase,live:true,
     turn:0,reach:0,seated:m.sit!==null,seatKind:m.seat.kind,sit:m.sit??undefined,pad:m.pad,tap:j.tap,grip:m.grip})
    return
   }
   a.position.set(seat?.x??j.pos.x,seat?0:j.pos.y,seat?.z??j.pos.z)
   a.rotation.y=seat?.yaw??(walking?standingYaw(j):j.yaw)
   this.visitor.pose({time:j.time,speed:j.speed,strafe:j.strafe,distance:j.distance,phase:j.gaitPhase,live:walking,
    turn:j.turn,reach:seat?0:Math.sin(Math.PI*j.reach),seated:!!seat,seatKind:seat?.kind,pad:j.pad,tap:j.tap})
  }
 }
 walk(seconds:number){
  const j=this.journey,c=this.camera,at=j.transfer,eye=at?.eye??j.eye
  if(this.side&&sideAvailable(j.pod)){
   if(c.view?.enabled)c.clearViewOffset()
   this.follow.reset()
   crossingCamera(c,j.pod,this.reduced)
   this.render(true,undefined,true)
   return
  }
  this.side=false
  // Inspect in place. Looking at an object never changes the walker's aim
  // or the saved view. The room behind a panel still responds to its controls.
  const target=inspectionObject(j)
  const third=j.third&&!target
  const motion=Math.min(1,Math.hypot(j.speed,j.strafe)/2.4)
  const bob=this.bob&&!this.reduced&&!third?.023*motion*Math.sin(j.gaitPhase*4*Math.PI):0
  c.position.set(eye.x,eye.y+bob,eye.z)
  this.orientation.set(at?.pitch??j.pitch,at?.face??j.viewYaw,0)
  c.quaternion.setFromEuler(this.orientation)
  let visible=false
  if(third)visible=this.follow.place(j,c,seconds,this.reduced)
  else this.follow.reset()
  if(!visible)eyeOffset(c,j)
  let focusFov=Math.min(102,Math.max(64,78/c.aspect))
  let frameTarget=target?1:0
  if(target){
   const beside=innerWidth>949&&innerHeight>480&&c.aspect>1.10
   const desk=j.panel==='terminal'&&j.seated?.kind==='office'
   // In a wide view keep the hand and the physical screen in the clear
   // part of the frame. A bottom sheet leaves room for the monitor above.
   const middle=desk?(beside?1.18-.175*j.pad:1.223):1.18
   const y=j.panel==='scan'?1.02:j.panel==='terminal'?middle:1.6
   // Follow the hand before moving attention to the live monitor. The
   // panel can be dismissed in mid pull without changing the approach.
   if(desk&&at&&at.pull<1){
    const dx=c.position.x-target.x,dz=c.position.z-target.z
    const delta=Math.atan2(dx,dz)-this.orientation.y
    const up=Math.atan2(y-c.position.y,Math.hypot(dx,dz))
    frameTarget=at.pull
    this.orientation.x=T.MathUtils.lerp(this.orientation.x,up,frameTarget)
    this.orientation.y+=Math.atan2(Math.sin(delta),Math.cos(delta))*frameTarget
    c.quaternion.setFromEuler(this.orientation)
   }else c.lookAt(target.x,y,target.z)
   const offset=desk&&at?Math.max(frameTarget,T.MathUtils.smoothstep(at.progress,0,.245)):1
   if(beside){
    const shift=(455+innerWidth*.04)*.5
    if(desk)focusFov=Math.max(66,2*Math.atan(.54*innerHeight/(innerWidth-shift*2))*180/Math.PI)
    c.setViewOffset(innerWidth,innerHeight,shift*offset,0,innerWidth,innerHeight)
   }else{
    if(desk)focusFov=Math.max(66,Math.min(119,2*Math.atan(.51/c.aspect)*180/Math.PI))
    c.setViewOffset(innerWidth,innerHeight,0,innerHeight*offset*(desk?.269:.232),innerWidth,innerHeight)
   }
  }else if(c.view?.enabled)c.clearViewOffset()
  const sat=at?.progress??Number(!!j.seated)
  const seatKind=(at?.seat??j.seated)?.kind
  // Reserve horizontal room for the nearest corners of both real screens.
  // Ease the width constraint with the same pose as the seated eye.
  const frame=(halfAngleTangent:number)=>2*Math.atan(halfAngleTangent/c.aspect)*180/Math.PI
  const base=Math.min(92,Math.max(61,62/Math.pow(c.aspect,.52)))+this.follow.lens
  const seated=seatKind==='projection'?Math.min(140,Math.max(54,frame(.94))):
   seatKind==='office'?Math.max(base*.81,Math.min(118,frame(.47))):base*.81
  const fov=T.MathUtils.lerp(T.MathUtils.lerp(base,seated,sat),focusFov,frameTarget)
  if(c.fov!==fov){c.fov=fov;c.updateProjectionMatrix()}
  this.render(visible,undefined,true)
 }
 snapshot(def:CameraFit){
  if(this.camera.view?.enabled)this.camera.clearViewOffset()
  placeCamera(this.camera,def,this.camera.aspect)
  this.render(def.visitor??false,def)
 }
 render(avatar=false,def?:CameraFit,walking=false,photo=false){
  const {outside,interior,renderer,scene,journey:j,camera,projection}=this
  const low=this.finish.preset==='Low',eye=camera.position
  // Increase depth precision when the inspector pulls back above the
  // canopy. At 120 metres, a 35 mm near plane aliases the casting seams.
  const near=walking?.036:.035+.31*T.MathUtils.smoothstep(eye.y,16,28)
  if(camera.near!==near){camera.near=near;camera.updateProjectionMatrix()}
  const behind=eye.z< -plan.chamber.radius||Math.abs(eye.x)>plan.chamber.radius||eye.y>plan.chamber.centreY+plan.chamber.radius
  const leaf=interior.chamber.leaf
  const night=def?.night??this.night
  this.lighting(night)
  if(!low&&(!this.cached||!this.sunReady))this.primeLighting()
  const detailed=!low&&eye.z>10.57&&eye.z<plan.entry.door&&eye.y<9&&eye.y> -6
  for(const mesh of this.detailed)mesh.geometry=detailed?leaf.detail:leaf.coarse
  for(const m of this.materials.laminates)m.uniforms.valid.value=!low&&this.cached?1:0
  outside.root.visible=true
  const daylightFactor=behind?1:T.MathUtils.smoothstep(eye.z,plan.entry.door-.67,30.25)
  outside.dome.position.copy(eye)
  outside.sky.frame(this.reduced||def?0:j.time,low,night)
  outside.roof.mesh.visible=false
  this.lighting(night)
  scene.environment=interior.env
  scene.environmentIntensity=.89
  // Cool air within the understory falls away on leaving the tree line.
  const shade=(1-T.MathUtils.smoothstep(eye.y,3.72,10))*T.MathUtils.smoothstep(eye.z,startZ-29.5,startZ-10.5)
  if(night)outside.fog.color.setRGB(.012-.009*shade,.018-.014*shade,.034-.026*shade)
  else outside.fog.color.setRGB(.449-.37*shade,.45-.347*shade,.381-.278*shade)
  outside.fog.density=(night?.0098+.018*shade:.00195+.0155*shade)*daylightFactor
  const deep=!behind
  interior.chamber.root.visible=interior.transit.root.visible=interior.lab.root.visible=interior.cube.visible=deep
  const inLab=Math.max(Math.abs(eye.x),Math.abs(eye.z))<10.08&&eye.y>0&&eye.y<3.58
  const theatre=inLab&&eye.x>3.30&&eye.z< -3.3
  const playing=theatre||(eye.z<.5&&eye.x>3.32&&eye.x<6.8)
  const service=inLab&&Math.abs(eye.x)<plan.lab.cell&&eye.z<rear.front
  const wash=service&&eye.x<0
  const insidePassage=eye.y>.06&&eye.y<3.68&&Math.abs(eye.x)<2.36&&eye.z>9.7&&eye.z<26.03
  interior.mirror.visible=!low&&(inLab||insidePassage)&&!theatre&&!wash
  const reflection=(interior.mirror.material as T.ShaderMaterial).uniforms
  reflection.span.value=def?.spanStudy?1:0
  reflection.cabinZ.value=def?.spanStudy?(plan.cube.radius+plan.chamber.radius)*.5:def?.pod??j.pod.z
  interior.vanity.visible=!low&&wash
  const bay=j.services.bay,open=wash||!bay?0:T.MathUtils.smoothstep(j.services.amount,.23,1)
  interior.fill.position.x=wash?rear.washX:T.MathUtils.lerp(rear.barX,bay?.x??rear.barX,open)
  interior.fill.position.z=wash?-8.85:-8.275
  interior.fill.position.y=wash?2.26:1.89
  interior.fill.color.setRGB(1-.21*open,.776+.12*open,.552+.448*open)
  interior.fill.intensity=service?T.MathUtils.smoothstep(rear.front-eye.z,0,.97)*(2.38+open*.68):0
  interior.update(j,def?.pod,def?.open,def?.redStudy,def?.spanStudy)
  this.mirrorBody=(walking||photo)&&!avatar&&(interior.vanity.visible||interior.mirror.visible)
  // A photograph holds the exact skeleton pose, including a half stride.
  if(!photo)this.locate(avatar,walking||avatar||this.mirrorBody,walking)
  else this.visitor.root.visible=avatar
  if(def?.visitor&&(def.id==='visitor'||def.pod!==undefined)){
   const z=def.id==='visitor'?startZ:def.pod!
   const [side,along]=def.stance??[0,0]
   this.visitor.root.position.set(side,0,z+along)
   this.visitor.root.rotation.y=0
   this.visitor.pose({time:1.12,speed:0,turn:0,distance:0,seated:false,reach:0})
  }
  interior.furniture.update(j.time,eye.x<-3.2||j.area==='DESKS',this.scan<0?-1:j.time-this.scan,eye)
  interior.furniture.swivel(walking||photo?j.transfer:undefined,j.seated)
  this.foliage.update(def?0:j.time,j.pos.x,j.pos.z,this.reduced)
  this.body.update(walking&&!avatar)
  renderer.info.reset()
  if(avatar||walking||photo)this.contact.render(renderer,this.finish.preset,this.rings.direction(this.visitor.root.position,this.sunDirection),daylightFactor)
  else this.contact.disable()
  // Prime the isolated display once. It remains frozen outside its zone.
  projection.frame(renderer,playing||projection.lastFrame<0)
  projection.spill.intensity=deep&&playing?projection.lightLevel:0
  outside.roof.place(eye,this.finish.preset)
  this.portals.start(eye,deep)
  try{
   if(!low&&deep&&eye.y>-.65&&eye.y<4.29&&eye.z<27.8&&!theatre&&!wash){
    this.reflected.begin(false)
    try{this.panes.capture(renderer,scene,camera,this.visitor.root,avatar||walking||photo,interior.mirror,interior.vanity,walking||photo)}
    finally{this.reflected.end()}
   }else this.panes.reset()
   this.finish.draw(scene,camera,outside.sun,daylightFactor,shade,night)
  }finally{this.portals.end()}
 }
 dispose(){
  this.panes.dispose()
  this.lightField.dispose()
  this.surfaces.dispose()
  this.contact.dispose()
  this.foliage.dispose()
  this.rings.dispose()
  this.body.dispose()
  this.visitor.dispose()
  this.interior.dispose()
  this.interior.chamber.leaf.detail.dispose();this.interior.chamber.leaf.coarse.dispose()
  this.projection.dispose()
  this.outside.sun.shadow.dispose()
  this.outside.sky.dispose();this.outside.roof.dispose()
  this.outside.env.dispose()
  this.finish.dispose()
  disposeTree(this.scene)
  this.renderer.dispose()
 }
}
