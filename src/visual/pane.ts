import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import type {Preset} from './finishing'

interface Pane {
 object:T.Mesh
 matrix:T.Matrix4
 index:number
 version:number
 width:number
 height:number
 id:string
}
const axis=new T.Vector3(0,0,1)
/** A reflecting sheet returns objects on the observer's side only. The
 * stock frustum tests spheres, which overestimate the width of a tall,
 * narrow object. Test the corner nearest the observer's half-space and
 * keep a margin around the actual clip plane. */
export function behindPane(bounds:T.Box3,origin:T.Vector3,normal:T.Vector3){
 const {min,max}=bounds,{x,y,z}=normal
 return x*((x<0?min.x:max.x)-origin.x)+y*((y<0?min.y:max.y)-origin.y)+
  z*((z<0?min.z:max.z)-origin.z)<-.03
}
/** Select a single plane from the real glass mesh transforms, including the
 * two sliding leaves of a portal. Changing a cabin transform moves the plane.
 * Scoring uses a small cone and the closest point on each visible rectangle.
 * The existing plane has hysteresis while turning the camera during a walk. */
export class PaneFinder{
 private panes:Pane[]=[]
 private transform=new T.Matrix4()
 private center=new T.Vector3()
 private normal=new T.Vector3()
 private u=new T.Vector3()
 private v=new T.Vector3()
 private delta=new T.Vector3()
 private line=new T.Vector3()
 private ray=new T.Vector3()
 readonly origin=new T.Vector3()
 readonly facing=new T.Vector3()
 active=''
 strength=0
 constructor(root:T.Object3D,materials:T.Material[]){
  root.traverse(o=>{
   if(!(o instanceof T.Mesh)||!materials.includes(o.material)||!(o.geometry instanceof T.PlaneGeometry))return
   const {width,height}=o.geometry.parameters
   const count=o instanceof T.InstancedMesh?o.count:1
   for(let i=0;i<count;i++){
    const matrix=new T.Matrix4()
    if(o instanceof T.InstancedMesh)o.getMatrixAt(i,matrix)
    this.panes.push({object:o,matrix,index:i,version:o instanceof T.InstancedMesh?o.instanceMatrix.version:-1,width,height,id:o.userData.ids?.[i]??o.name})
   }
  })
 }
 select(camera:T.PerspectiveCamera,history=true){
  const eye=camera.position
  this.ray.set(0,0,-1).applyQuaternion(camera.quaternion)
  const {ray,center,normal,u,v,delta,line,transform}=this
  let rank=0,best=''
  this.strength=0
  for(const pane of this.panes){
   const node=pane.object
   // A sliding member of an instance batch has no Object3D transform
   // of its own. Invalidate its saved matrix on instance buffer writes.
   if(node instanceof T.InstancedMesh&&pane.version!==node.instanceMatrix.version){
    node.getMatrixAt(pane.index,pane.matrix)
    pane.version=node.instanceMatrix.version
   }
   transform.multiplyMatrices(node.matrixWorld,pane.matrix)
   center.setFromMatrixPosition(transform)
   if(Math.abs(center.y-eye.y)>3.71)continue
   delta.subVectors(center,eye)
   if(delta.lengthSq()>141)continue
   normal.setFromMatrixColumn(transform,2).normalize()
   const projected=ray.dot(normal),dist=delta.dot(normal)
   if(dist*projected<=0||Math.abs(dist)<.067||Math.abs(projected)<.12)continue
   const range=dist/projected
   if(range>9.75)continue
   u.setFromMatrixColumn(transform,0);v.setFromMatrixColumn(transform,1)
   const dx=u.length()*pane.width*.50,dy=v.length()*pane.height*.5
   line.copy(ray).multiplyScalar(range).sub(delta)
   const a=Math.max(0,Math.abs(line.dot(u.normalize()))-dx)
   const b=Math.max(0,Math.abs(line.dot(v.normalize()))-dy)
   const miss=Math.sqrt(a*a+b*b)
   const footprint=range*Math.tan(camera.fov*Math.PI/360)
   const cone=1-T.MathUtils.smoothstep(miss,.012,Math.min(.97,footprint*.68)+.19)
   if(cone<.04)continue
   const fade=cone*(1-T.MathUtils.smoothstep(range,5.1,9.75))
   const quality=fade*Math.min(1,dx*1.75)*Math.min(1,dy*1.83)/(range+.48)
   const score=quality*(history&&pane.id===this.active?1.23:1)
   if(score<=rank)continue
   let visible=true
   for(let n:T.Object3D|null=node;n;n=n.parent)if(!n.visible){visible=false;break}
   if(!visible)continue
   rank=score;best=pane.id
   this.strength=fade
   this.facing.copy(normal).multiplyScalar(dist<0?1:-1)
   this.origin.copy(center)
  }
  this.active=best
  return best
 }
}

/** One oblique mirror pass, shared by every panel coplanar with the chosen
 * pane. The virtual eye sees the rider even when the real eye is first-person.
 * Secondary panes use the localized probe without any recursive rendering. */
export class PaneReflection {
 readonly planes:PaneFinder
 readonly mirror=new Reflector(new T.PlaneGeometry(),{textureWidth:576,textureHeight:324,clipBias:.00013,multisample:0})
 private matrix=new T.Matrix4()
 private inverse=new T.Matrix4()
 private plane=new T.Vector4()
 private source:T.IUniform<T.Texture|null>={value:null}
 private gain={value:0}
 private strength=0
 private ready=false
 private readonly bounds=new T.Box3()
 constructor(root:T.Object3D,glass:T.ShaderMaterial[],private readonly instrument:T.LOD){
  // The complete stack is static. Include all three harnesses and
  // instanced connector batches in this one conservative world box.
  instrument.updateWorldMatrix(true,true)
  this.bounds.setFromObject(instrument)
  this.planes=new PaneFinder(root,glass)
  const shared={paneTransform:{value:this.matrix},paneEquation:{value:this.plane},paneTexture:this.source,paneGain:this.gain}
  for(const g of glass)Object.assign(g.uniforms,shared)
  const rt=this.mirror.getRenderTarget()
  rt.texture.name='Active laminate return'
  rt.texture.generateMipmaps=true
  rt.texture.minFilter=T.LinearMipmapLinearFilter
 }
 resize(preset:Preset){
  const [w,h]=preset==='Cinematic'?[912,512]:[576,324]
  const rt=this.mirror.getRenderTarget()
  if(rt.width!==w||rt.height!==h){
   rt.setSize(w,h);this.reset()
  }
  if(preset==='Low'){this.reset();rt.dispose()}
 }
 /** In a second reflection pass the viewer's texture is never appropriate. */
 suspend(){this.gain.value=0;this.source.value=null}
 reset(){
  this.suspend()
  this.ready=false;this.planes.active=''
 }
 resume(){
  if(this.ready){
   this.source.value=this.mirror.getRenderTarget().texture
   this.gain.value=this.strength
  }
 }
 capture(r:T.WebGLRenderer,scene:T.Scene,camera:T.PerspectiveCamera,body:T.Group,person:boolean,flat:T.Mesh,vanity:T.Mesh,walking:boolean){
  this.suspend();this.ready=false
  camera.updateMatrixWorld();scene.updateMatrixWorld()
  const {planes,mirror}=this
  if(!planes.select(camera,walking))return
  const {facing,origin}=planes
  this.plane.set(facing.x,facing.y,facing.z,-facing.dot(origin))
  mirror.position.copy(origin).addScaledVector(facing,.009)
  mirror.quaternion.setFromUnitVectors(axis,facing)
  mirror.updateMatrixWorld(true)
  const prior=body.visible,hadFloor=flat.visible,hadVanity=vanity.visible
  const machine=this.instrument.visible
  if(machine&&behindPane(this.bounds,origin,facing))this.instrument.visible=false
  const material=mirror.material as T.ShaderMaterial
  flat.visible=vanity.visible=false
  body.visible=person
  try{
   // Reflector computes the oblique near clip plane and restores the target.
   mirror.onBeforeRender(r,scene,camera,mirror.geometry,material,body)
   this.matrix.multiplyMatrices(material.uniforms.textureMatrix.value,this.inverse.copy(mirror.matrixWorld).invert())
   this.ready=true;this.strength=planes.strength
   this.resume()
  }finally{
   this.instrument.visible=machine
   flat.visible=hadFloor;vanity.visible=hadVanity
   body.visible=prior
  }
 }
 dispose(){this.mirror.dispose();this.mirror.geometry.dispose()}
}
