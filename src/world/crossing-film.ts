import * as T from 'three'
import {createVisitor} from '../player/visitor'
import type {Angle} from '../systems/timeline'
import {Capsule} from '../systems/capsule'
import type {CrossingSample} from '../systems/crossing-record'
import {Batch,canvas,disposeTree,flat,group,pi} from '../visual/kit'
import {ChamberMaterials} from '../visual/materials'
import {buildChamber,buildCube} from './chamber'
import {stations} from './layout'
import {berth,cabinHalf,innerDock,outerDock,plan} from './plan'
import {buildTransport} from './transport'

/** The side camera sees only the first bays through the entrance and the
 * west-facing desk row. Retain the walking floor, ceiling, returns and
 * window rhythm at screen resolution. No recursive view into the cinema. */
function returns(m:ChamberMaterials){
 const root=group('REPLAY-BAYS'),b=new Batch(root)
 const {entry,lab}=plan
 const h=lab.ceiling,w=lab.wall,x=entry.width/2
 const rear=(outerDock+entry.door)/2,d=entry.door-outerDock
 const slit=flat(0xffd195,1.59)
 b.box('ENTRY-DECK',m.bronze,0,-.08,rear,entry.width,.16,d)
 b.box('ENTRY-CROWN',m.dark,0,entry.height+.08,rear,entry.width,.16,d)
 for(const s of [-1,1]){
  b.box('ENTRY-RETURN-'+s,m.bronze,s*(x+.025),entry.height/2,rear,.05,entry.height,d)
  b.box('GROOVE-'+s,slit,s*(x-.017),.138,rear,.012,.012,d)
  b.box('VISTA-'+s,m.dark,s*1.83,h/2,w+.05,.14,h,.37)
  b.box('VISTA-LIT-'+s,slit,s*1.78,h/2,w-.138,.023,h,.012)
  b.box('GUTTER-'+s,slit,s*(lab.cell-.083),.007,6.64,.045,.014,6.59)
 }
 b.box('DECK',m.carbon,0,-.086,0,2*w,.172,2*innerDock)
 b.box('HIGH',m.dark,0,h+.06,0,2*w,.12,2*w)
 b.box('WEST-RETURN',m.black,-w-.24,h/2,0,.07,h,2*w)
 b.box('WEST-LOW',slit,-w+.061,.079,0,.022,.025,2*w)
 for(let i=-8;i<=8;i++){
  const v=i*lab.grid
  b.box('WEST-SEAL-'+i,m.bronze,-w,h/2,v,.119,h,.048)
  b.box('CELL-'+i,m.dark,-6.6,h-.032,v,6.61,.19,.051)
  if(i%3===0)b.box('WEST-SLIT-'+i,slit,-w+.06,h/2,v,.012,h,.017)
 }
 const blue=flat(0x8ecfe9,.42)
 for(const {id,x:desk,z,yaw} of stations){
  const side=Math.sin(yaw),seat=desk+side*lab.seatOffset
  b.box(id+'/top',m.bronze,desk,.744,z,lab.desks.depth,.065,lab.desks.pitch-.01)
  for(const edge of [-1,1])b.box(id+'/leg'+edge,m.dark,desk,.358,z+edge*(lab.desks.pitch/2-.052),.82,.72,.049)
  b.box(id+'/bus',m.dark,desk-side*lab.desks.offset,.866,z,.056,.25,.8)
  b.box(id+'/display',m.dark,desk-side*lab.desks.offset,1.223,z,.097,.51,.88)
  b.box(id+'/pane',blue,desk-side*(lab.desks.offset-.053),1.223,z,.01,.455,.81)
  b.box(id+'/seat',m.black,seat,.463,z,.52,.123,.52)
  b.box(id+'/back',m.black,seat+side*.254,.688,z,.104,.45,.52)
  b.cyl(id+'/pivot',m.steel,seat,.21,z,.043,.42)
 }
 b.finish()
 return root
}

function floorShade(){
 const {ctx,t}=canvas(128,128)
 const g=ctx.createRadialGradient(64,64,0,64,64,63)
 g.addColorStop(0,'rgba(12,5,0,.67)');g.addColorStop(.47,'rgba(16,8,2,.23)');g.addColorStop(1,'rgba(18,9,2,0)')
 ctx.fillStyle=g;ctx.fillRect(0,0,128,128)
 const mat=new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false})
 const shadow=new T.Mesh(new T.PlaneGeometry(1,1),mat)
 shadow.name='RIDER-SHADE';shadow.rotation.x=-pi/2
 return shadow
}

/** A brisk walker can step beyond the sill while the leaves are opening.
 * Carry only the toe contact with the actor after leaving the deck. */
export function deckShade(x:number,offset:number){
 const width=T.MathUtils.clamp(2*(cabinHalf-.087-Math.abs(x)),0,1.33)
 const depth=T.MathUtils.clamp(2*(cabinHalf-.092-Math.abs(offset)),0,1.56)
 return {width,depth,visible:Math.min(width,depth)>.002}
}

/** A second set, seen through a narrow travelling lens in the gap. All
 * animated transforms, door controls, lamps, glass and bones are private.
 * Only the immutable pressed-metal texture and studio environment are lent
 * by the main scene. There is no screen, reflection pass or simulation. */
export class CrossingFilm{
 readonly scene=new T.Scene()
 readonly camera=new T.PerspectiveCamera(35,2,.06,42)
 private actor=createVisitor()
 private pod=new Capsule()
 private m=new ChamberMaterials()
 private transit=buildTransport(this.m)
 private facade=buildCube(this.m,true)
 private key=new T.PointLight(0xffe5c6,9.2,5.5,2)
 private shadow=floorShade()
 private chamber:ReturnType<typeof buildChamber>
 constructor(private press:T.DataTexture|undefined,env:T.Texture|null){
  const chamber=this.chamber=buildChamber(this.m,press)
  chamber.leaf.exposure.value=.617
  // The projected wall is distant. Keep its per-pixel die relief and
  // substitute the same coarse grid used in the live reflection passes.
  chamber.root.traverse(o=>{
   if(o instanceof T.Mesh&&o.geometry===chamber.leaf.detail)o.geometry=chamber.leaf.coarse
  })
  for(const g of this.m.laminates)Object.assign(g.uniforms,{
   paneGain:{value:0},paneTexture:{value:null},paneTransform:{value:new T.Matrix4()},
   paneEquation:{value:new T.Vector4()},leaf:chamber.leaf.mat.uniforms.relief
  })
  const fill=new T.HemisphereLight(0xffeed2,0xaf9275,.54)
  const rim=new T.DirectionalLight(0xffdda4,2.21)
  rim.position.set(-3,2,-2)
  this.scene.environment=env
  this.scene.environmentIntensity=.79
  this.scene.background=new T.Color(0x180f0c)
  this.transit.cabin.add(this.shadow)
  this.scene.add(chamber.root,this.facade.root,this.transit.root,returns(this.m),this.actor.root,fill,rim,this.key)
  this.resetPose()
 }
 /** Neutral display pose for compiling the secondary view. No fabricated
  * sample is ever added to the recorder or selectable as a replay. */
 resetPose(){
  this.pod.reset()
  this.set({pos:{x:0,y:0,z:this.pod.z},yaw:0,transit:this.pod.save(),
   pose:{time:0,distance:0,speed:0,turn:0,reach:0,seated:false}},0)
 }
 get state(){
  const a=this.actor.root
  return {z:this.transit.cabin.position.z,phase:this.pod.phase,gap:this.pod.aperture,
   x:a.position.x,riderZ:a.position.z,yaw:a.rotation.y}
 }
 set(frame:CrossingSample,elapsed:number,view:Angle='track'){
  const {pos,yaw,pose,transit}=frame
  if(!this.pod.restore(transit))throw new Error('Invalid ride frame')
  const z=this.pod.z,mid=(berth[0]+berth[1])*.5
  this.actor.root.position.copy(pos)
  this.actor.root.rotation.y=yaw
  this.actor.pose(pose)
  const shade=deckShade(pos.x,pos.z-z)
  this.shadow.position.set(pos.x,.002,pos.z-z)
  this.shadow.visible=shade.visible
  this.shadow.scale.set(shade.width,shade.depth,1)
  this.transit.update(this.pod)
  this.facade.signal(Math.abs(berth[0]-z),Math.abs(z-berth[1]))
  this.key.position.set(1,2.86,z-.58)
  if(view!=='track'){
   // Stay on the side with fully modeled returns. Both cameras are fixed
   // in world space for repeatable screen comparisons.
   const high=view==='high'
   this.camera.position.set(high?8.0:8.68,high?6.37:1.61,mid+(high?1.23:0))
   this.camera.lookAt(0,1.53,mid)
   return
  }
  // A slow track across the line of travel. Bias the aim toward the
  // passenger, leaving both ends of the vehicle in the frame.
  const u=T.MathUtils.smoothstep(elapsed,0,1)
  this.camera.position.set(8.41-1.81*u,2.43-.95*u,mid+(z-mid)*.33+.30-.54*u)
  this.camera.lookAt(pos.x*.38,1.52-.24*u,z+(pos.z-z)*.46)
 }
 dispose(){
  this.actor.root.removeFromParent()
  this.actor.dispose()
  this.scene.environment=null
  if(!this.press)this.chamber.leaf.mat.uniforms.relief.value.dispose()
  this.chamber.leaf.detail.dispose()
  disposeTree(this.scene)
 }
}
