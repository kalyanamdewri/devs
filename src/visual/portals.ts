import * as T from 'three'
import {EntryVolume} from './entry-volume'
import {outerDock,plan} from '../world/plan'

const {door,width,height}=plan.entry
const opening=(z:number,extra:number)=>new T.Box3(
 new T.Vector3(-width/2-extra,-extra,z-extra),
 new T.Vector3(width/2+extra,height+extra,z+extra)
)
const entry=opening(door,.18),dock=opening(outerDock,.34)
// A side window cannot see round the corner of the bore. Project the far
// aperture back to the near one, expanding each to include the returns.
export function throughPassage(x:number,z:number,near:number,far:number){
 const t=(near-z)/(far-z)
 if(!(t>0&&t<1))return true
 return Math.abs(x)*(1-t)<(width*.5+.38)*(1+t)
}

/** Test each view separately, including the floor's reflected eye and the
 * current pane. In the sealed corridor a group beyond either end cannot
 * contribute if the entire aperture is outside the frustum. The padded
 * apertures include trim and both possible positions of the sliding leaves.
 * Cube capture, free inspection from above/below and sun shadow renders
 * are left alone. Bins never change a light or a collision shape. */
export class PortalCulling{
 private matrix=new T.Matrix4()
 private frustum=new T.Frustum()
 private states:number[]=[]
 private volume:EntryVolume
 private observer=new T.Vector3()
 private towardLab=false
 private towardGrove=false
 constructor(scene:T.Scene,exterior:T.Group,interior:T.Object3D[]){
  this.volume=new EntryVolume(interior)
  scene.onBeforeRender=(_r,_s,camera)=>{
   if(!this.towardLab&&!this.towardGrove)return
   // A mirror camera can see an end hidden in the primary view. Each
   // nested render tests against the original visibility, then restores.
   const state=(exterior.visible?1:0)|(interior[0].visible?2:0)
   const source=this.states[0]??state
   this.states.push(state)
   this.frustum.setFromProjectionMatrix(this.matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   const {x,z}=camera.position
   exterior.visible=!!(source&1)&&(!this.towardGrove||
    this.frustum.intersectsBox(entry)&&throughPassage(x,z,outerDock,door))
   const deep=!!(source&2)&&(!this.towardLab||
    this.frustum.intersectsBox(dock)&&throughPassage(x,z,door,outerDock))
   for(const node of interior)node.visible=deep
   // A nested reflection traverses a fresh render list. Never carry the
   // trail camera's mask over to that eye, or onto a later frame.
   if(this.states.length>1)this.volume.end()
   if(deep){
    const primary=this.states.length===1&&camera.position.equals(this.observer)
    this.volume.start(camera.position,this.frustum,this.towardLab&&primary)
   }
  }
  scene.onAfterRender=()=>{
   const state=this.states.pop()
   if(state===undefined)return
   this.volume.end()
   exterior.visible=!!(state&1)
   for(const node of interior)node.visible=!!(state&2)
  }
 }
 start(eye:T.Vector3,active:boolean){
  this.observer.copy(eye)
  this.towardLab=active&&eye.z>outerDock+.4
  this.towardGrove=active&&eye.z<door-.2
 }
 end(){this.volume.end();this.towardLab=this.towardGrove=false}
}
