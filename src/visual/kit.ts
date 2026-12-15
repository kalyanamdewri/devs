import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'

export type Mat=T.Material
export const pi=Math.PI, tau=pi*2
export function metal(color:T.ColorRepresentation,roughness=.32,metalness=.78,other:T.MeshStandardMaterialParameters={}){
 return new T.MeshStandardMaterial({color,metalness,roughness,...other})
}
export function flat(color:T.ColorRepresentation,brightness=1){
 return new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(brightness)})
}
export function group(name:string,parent?:T.Object3D,x=0,y=0,z=0){
 const g=new T.Group();g.name=name;g.position.set(x,y,z);parent?.add(g);return g
}
export function mesh(parent:T.Object3D,id:string,geo:T.BufferGeometry,mat:Mat,x=0,y=0,z=0){
 const m=new T.Mesh(geo,mat);m.name=id;m.position.set(x,y,z);parent.add(m);return m
}
export function box(par:T.Object3D,id:string,mat:Mat,x:number,y:number,z:number,w:number,h:number,d:number,r=0){
 return mesh(par,id,r>0?new RoundedBoxGeometry(w,h,d,1,Math.min(r,w/2,h/2,d/2)):new T.BoxGeometry(w,h,d),mat,x,y,z)
}
export function cylinder(par:T.Object3D,id:string,mat:Mat,x:number,y:number,z:number,r:number,h:number,n=24){
 return mesh(par,id,new T.CylinderGeometry(r,r,h,n),mat,x,y,z)
}
export function rod(par:T.Object3D,id:string,mat:Mat,a:number[],b:number[],r:number,n=8){
 const v=new T.Vector3(...a),e=new T.Vector3(...b),dir=e.clone().sub(v)
 const c=cylinder(par,id,mat,0,0,0,r,dir.length(),n)
 c.position.lerpVectors(v,e,.5)
 c.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())
 return c
}
export function plane(par:T.Object3D,id:string,mat:Mat,x:number,y:number,z:number,w:number,h:number,ry=0,rx=0){
 const m=mesh(par,id,new T.PlaneGeometry(w,h),mat,x,y,z);m.rotation.order='YXZ';m.rotation.set(rx,ry,0,'YXZ');return m
}
export function canvas(w:number,h:number){
 const c=document.createElement('canvas');c.width=w;c.height=h
 const ctx=c.getContext('2d')!
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4
 return {c,ctx,t}
}
export function rng(seed=26){return ()=>{seed=Math.imul(1664525,seed)+1013904223|0;return (seed>>>0)/4294967296}}
/** Batch static parts by shape and material, preserving correspondence via the instance index. */
export class Batch{
 private unit=new T.BoxGeometry()
 private round=new T.CylinderGeometry(1,1,1,12)
 private panel=new T.PlaneGeometry()
 private transform=new T.Object3D()
 basis:T.Matrix4|null=null
 private groups=new Map<string,{geo:T.BufferGeometry, material:Mat, matrices:T.Matrix4[],ids:string[],colors:T.Color[]}>()
 constructor(readonly root:T.Object3D,readonly shadows=false){}
 put(geo:T.BufferGeometry,material:Mat,id:string,x:number,y:number,z:number,w=1,h=1,d=1,ry=0,rx=0,rz=0,tint:T.ColorRepresentation=0xffffff){
  const key=geo.uuid+material.uuid
  let entry=this.groups.get(key)
  if(!entry){entry={geo,material,matrices:[],ids:[],colors:[]};this.groups.set(key,entry)}
  const a=this.transform
  a.position.set(x,y,z);a.scale.set(w,h,d);a.rotation.set(rx,ry,rz,'YXZ');a.updateMatrix()
  if(this.basis)a.matrix.premultiply(this.basis)
  entry.matrices.push(a.matrix.clone());entry.ids.push(id);entry.colors.push(new T.Color(tint))
 }
 box(id:string,m:Mat,x:number,y:number,z:number,w:number,h:number,d:number,ry=0,rx=0,rz=0,tint:T.ColorRepresentation=0xffffff){
  this.put(this.unit,m,id,x,y,z,w,h,d,ry,rx,rz,tint)
 }
 cyl(id:string,m:Mat,x:number,y:number,z:number,r:number,h:number,rx=0,rz=0,ry=0){
  this.put(this.round,m,id,x,y,z,r,h,r,ry,rx,rz)
 }
 face(id:string,m:Mat,x:number,y:number,z:number,w:number,h:number,ry=0,rx=0,rz=0,tint:T.ColorRepresentation=0xffffff){
  this.put(this.panel,m,id,x,y,z,w,h,1,ry,rx,rz,tint)
 }
 finish(){
  for(const a of this.groups.values()){
   const parts=new T.InstancedMesh(a.geo,a.material,a.matrices.length)
   const useTint=a.colors.some(c=>c.r!==1||c.g!==1||c.b!==1)
   a.matrices.forEach((m,i)=>{parts.setMatrixAt(i,m);if(useTint)parts.setColorAt(i,a.colors[i])})
   parts.name=a.ids[0];parts.userData.ids=a.ids
   parts.castShadow=parts.receiveShadow=this.shadows&&!a.material.transparent
   parts.computeBoundingSphere()
   this.root.add(parts)
  }
  this.groups.clear()
 }
}
export function disposeTree(root:T.Object3D){
 const done=new Set<unknown>()
 function drop(item:{dispose():void}){if(!done.has(item)){done.add(item);item.dispose()}}
 root.traverse(o=>{
  const m=o as T.Mesh
  if(m.isMesh){
   drop(m.geometry)
   if((m as T.InstancedMesh).isInstancedMesh)drop(m as T.InstancedMesh)
   if((m as T.SkinnedMesh).isSkinnedMesh)drop((m as T.SkinnedMesh).skeleton)
   for(const mat of Array.isArray(m.material)?m.material:[m.material]){
    for(const v of Object.values(mat))if(v instanceof T.Texture&&!v.isRenderTargetTexture)drop(v)
    drop(mat)
   }
  }
 })
 root.clear()
}
