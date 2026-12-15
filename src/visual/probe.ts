import * as T from 'three'
import type {Stage} from './stage'

/** A single cursor sample on demand, with a second hit through glazing.
 * Coordinates and distances describe generated geometry in this study.
 * Ignore view-space effects and the backs of invisible groups. */
export function surfaceProbe(stage:Stage,x:number,y:number){
 const {scene,camera,renderer}=stage
 const rect=renderer.domElement.getBoundingClientRect()
 const pos=new T.Vector2((x-rect.left)*2/rect.width-1,1-(y-rect.top)*2/rect.height)
 const ray=new T.Raycaster()
 ray.near=camera.near
 ray.far=160
 ray.setFromCamera(pos,camera)
 const candidates:T.Mesh[]=[]
 scene.traverseVisible(node=>{
  if(!(node instanceof T.Mesh)||node===stage.outside.dome||node.name==='CONTACT')return
  if(!Array.isArray(node.material)&&!node.material.visible)return
  candidates.push(node)
 })
 const points=ray.intersectObjects(candidates,false)
 const hits=[]
 const seen=new Set<string>()
 for(const p of points){
  if(!(p.object instanceof T.Mesh))continue
  const material=Array.isArray(p.object.material)?p.object.material[p.face?.materialIndex??0]:p.object.material
  if(!material?.visible)continue
  const id:string=(p.instanceId!==undefined&&p.object.userData.ids?.[p.instanceId])||p.object.name||p.object.parent?.name
  if(!id||seen.has(id))continue
  seen.add(id)
  const tag=p.object instanceof T.InstancedMesh&&!p.object.userData.ids&&p.instanceId!==undefined?id+' ['+p.instanceId+']':id
  hits.push({id:tag,distance:p.distance,point:p.point.toArray(),material:material.name as string})
  if(!material.transparent||hits.length>=4)break
 }
 return hits
}
