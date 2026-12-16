import * as T from 'three'
import {plan,outerDock} from '../world/plan'

const margin=.38
const edge=plan.entry.width/2+margin
const top=plan.entry.height+margin

/** All sightlines from the trail to the lab pass through the end of the
 * recessed entry. Extend the four padded edges away from the eye. Reject
 * a box only if both ends of its depth interval miss the same edge. */
export function throughDock(eye:T.Vector3,box:T.Box3){
 if(eye.z<=outerDock||box.max.z>=outerDock)return true
 const scale=1/(eye.z-outerDock)
 const near=(outerDock-box.max.z)*scale,far=(outerDock-box.min.z)*scale
 return box.max.x>=-edge+Math.min((-edge-eye.x)*near,(-edge-eye.x)*far)
  &&box.min.x<=edge+Math.max((edge-eye.x)*near,(edge-eye.x)*far)
  &&box.max.y>=-margin+Math.min((-margin-eye.y)*near,(-margin-eye.y)*far)
  &&box.min.y<=top+Math.max((top-eye.y)*near,(top-eye.y)*far)
}

export class EntryVolume{
 private leaves:T.Mesh[]=[]
 private omitted:T.Mesh[]=[]
 private current=new WeakMap<T.InstancedMesh,{count:number,version:number,geometry:T.BufferGeometry}>()
 private box=new T.Box3()
 constructor(roots:T.Object3D[]){
  for(const node of roots)node.traverse(o=>{
   if(o instanceof T.Mesh&&!(o instanceof T.SkinnedMesh)&&!o.children.length&&
    !o.morphTargetInfluences&&o.frustumCulled)this.leaves.push(o)
  })
 }
 // Three's sphere can intersect the cone even when the entire door track
 // lies outside it. Test the world box too, with room for shader relief.
 // Only use the tunnel edges for the real observer. The reflected eye
 // can see a point via a floor patch *beyond* the aperture. Its virtual
 // sightline would pass below the opening and is invalid for this test.
 start(eye:T.Vector3,frustum?:T.Frustum,throughBore=true){
  const outside=eye.z>plan.bunker.face&&eye.y>=.08&&eye.y<=5&&Math.abs(eye.x)<=16
  const passage=frustum&&eye.z>outerDock+.4&&Math.abs(eye.x)<plan.entry.width/2&&eye.y>.02&&eye.y<top
  const aperture=throughBore&&(outside||passage)
  if(!aperture&&!frustum)return
  for(const mesh of this.leaves){
   if(!mesh.visible||mesh.children.length)continue
   let local:T.Box3|null
   if(mesh instanceof T.InstancedMesh){
    const old=this.current.get(mesh)
    const {count,geometry}=mesh,version=mesh.instanceMatrix.version
    if(!old||old.count!==count||old.version!==version||old.geometry!==geometry||!mesh.boundingBox){
     mesh.computeBoundingBox()
     this.current.set(mesh,{count,version,geometry})
    }
    local=mesh.boundingBox
   }else{
    const g=mesh.geometry
    if(!g.boundingBox)g.computeBoundingBox()
    local=g.boundingBox
   }
   if(!local||local.isEmpty())continue
   this.box.copy(local).applyMatrix4(mesh.matrixWorld).expandByScalar(.08)
   if((frustum&&!frustum.intersectsBox(this.box))||(aperture&&!throughDock(eye,this.box))){
    this.omitted.push(mesh)
    mesh.visible=false
   }
  }
 }
 end(){
  for(const mesh of this.omitted)mesh.visible=true
  this.omitted.length=0
 }
}
