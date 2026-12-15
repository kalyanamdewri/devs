/**
 * Offline diffuse-light bake. Read the very same Three meshes as the web app.
 * Canvas labels are not light sources. Geometry needs a canvas interface to
 * construct, but no pixels from an image, a page, or a GPU are ever read.
 */
import * as T from 'three'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {gzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import {availableParallelism} from 'node:os'
import {Materials} from '../src/visual/materials'
import {plan,outerDock} from '../src/world/plan'
import {projector} from '../src/world/layout'
import {buildCube} from '../src/world/chamber'
import {laboratory} from '../src/world/laboratory'
import {furnishings} from '../src/world/furniture'
import {threshold} from '../src/world/threshold'
const noop=()=>{}
const drawing=new Proxy<Record<string,unknown>>({},{
 get:(obj,k:string)=> k==='createLinearGradient'||k==='createRadialGradient'?()=>({addColorStop:noop}):obj[k]??noop
})
Object.assign(globalThis,{document:{createElement:(tag:string)=>{
 if(tag!=='canvas')throw Error(tag)
 return {getContext:()=>drawing}
}}})
const output='public/lighting',scratch='output/playwright/scratch/irradiance'
for(const folder of [output,scratch])mkdirSync(folder,{recursive:true})
const draft=process.argv.includes('--draft')
const hash=(data:Buffer)=>createHash('sha256').update(data).digest('hex')
type RGB=[number,number,number]
const m=new Materials()
const lab=laboratory(m)
furnishings(lab.root,m)
const cube=buildCube(m),hall=threshold(m)
const scene=new T.Scene()
scene.add(lab.root,cube.root,hall.root)
scene.updateMatrixWorld(true)
const counts:Record<string,number>={}
const tri:number[]=[]
const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),w=new T.Matrix4()
const {radius}=plan.cube
const {ceiling}=plan.lab
const maxHeight=plan.entry.height
const instance=new T.Color()
let lights=0
function append(u:T.Vector3,v:T.Vector3,t:T.Vector3,base:RGB,emission:RGB){
 tri.push(u.x,u.y,u.z,v.x,v.y,v.z,t.x,t.y,t.z,...base,...emission)
 if(emission[0]>0)lights++
}
function extract(o:T.Object3D,part:string){
 if(o instanceof T.LOD){
  // Preserve the measured discs and major cable bundles, leave out the
  // repeated machining inside the array that doesn't affect the room.
  extract(o.levels[o.levels.length-1].object,'instrument')
  return
 }
 if(o instanceof T.Mesh&&!Array.isArray(o.material)){
  const mat=o.material as T.Material
  const emits=mat instanceof T.MeshBasicMaterial
  const surface=mat instanceof T.MeshStandardMaterial
  if(!mat.transparent&&(emits||surface)&&o.geometry.attributes.position){
   const positions=o.geometry.getAttribute('position'),idx=o.geometry.index
   const n=idx?idx.count:positions.count
   const count=o instanceof T.InstancedMesh?o.count:1
   if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
   const bbox=new T.Box3(),length=new T.Vector3()
   for(let i=0;i<count;i++){
    const id:string=o.userData.ids?.[i]??o.name
    if(/^TILE\/.*\/(slab|roof)$|^SHADOW-VOLUME|^F\d\/.*\/(gold|lamp)$|^ACCESS-|^LOUVRE|^RACK-|^INSET-|^LENS-[01-]|^WELL-INSERT-/.test(id))continue
    instance.set(0xffffff)
    if(o instanceof T.InstancedMesh){
     o.getMatrixAt(i,w);w.premultiply(o.matrixWorld)
     if(o.instanceColor)o.getColorAt(i,instance)
    }else w.copy(o.matrixWorld)
    bbox.copy(o.geometry.boundingBox!).applyMatrix4(w)
    if(bbox.max.y<-.58||bbox.min.y>ceiling+.51||bbox.min.z>plan.entry.door+.15)continue
    bbox.getSize(length)
    if(Math.max(length.x,length.y,length.z)<.027)continue
    const colour=mat.color
    const shade=(x:number)=>Math.min(.76,.052+.61*Math.sqrt(Math.max(0,x)))
    const albedo:RGB=[shade(colour.r*instance.r),shade(colour.g*instance.g),shade(colour.b*instance.b)]
    let emission:RGB=[0,0,0]
    if(emits){
     const power=mat.map instanceof T.CanvasTexture ? .085 : colour.r>1?2.3:.31
     emission=[colour.r*power,colour.g*power,colour.b*power]
    }else if(mat.emissiveIntensity){
     emission=[mat.emissive.r,mat.emissive.g,mat.emissive.b].map(x=>x*mat.emissiveIntensity) as RGB
    }
    if(/^PERIMETER|^GUTTER|^CORE-DOOR-STRIP|^CORE-OVER/.test(id))emission=[15,8.7,3.18]
    if(/^LIGHT-BASE|^LIGHT-HEAD|^WELL-OVER/.test(id))emission=[10.8,8.9,6.55]
    if(/^VEST-(COVE|HEAD)/.test(id))emission=[2.8,1.68,.65]
    if(/\/pixels$/.test(id))emission=[.025,.063,.084]
    if(/^LENS-BED/.test(id))emission=[.79,.365,.121]
    const at=(v:T.Vector3,k:number)=>v.fromBufferAttribute(positions,idx?idx.getX(k):k).applyMatrix4(w)
    for(let k=0;k<n;k+=3)append(at(a,k),at(b,k+1),at(c,k+2),albedo,emission)
    counts[part]=(counts[part]??0)+n/3
   }
  }
 }
 for(const child of o.children)extract(child,part)
}
extract(cube.root,'cube')
extract(lab.root,'laboratory')
extract(hall.root,'threshold')
// Uniform emission planes just outside the real holes and reveals. They
// integrate the gold wall and rail light arriving from the isolation space.
// These are lighting estimates. No visible quad is added to the walkthrough.
function source(side:number,z:number,x:number,width:number,lo:number,hi:number,emission:RGB){
 const p=(u:number,y:number)=>new T.Vector3(x+u,y,z).applyAxisAngle(new T.Vector3(0,1,0),side*Math.PI/2)
 const a=p(-width/2,lo),b=p(width/2,lo),c=p(width/2,hi),d=p(-width/2,hi)
 append(a,b,c,[0,0,0],emission)
 append(c,d,a,[0,0,0],emission)
}
for(let side=0;side<4;side++){
 const d=radius+.16
 for(const x of [-6.75,6.75])source(side,d,x,6.75,-.5,4.1,[6.3,3.44,1.08])
 // ART13 and ART15. The two broad side windows carry the strongest
 // return from the illuminated facets. Keep the entry as a dim opening.
 const centre:RGB=side===0?[.54,.293,.098]:side%2?[7.63,4.36,1.49]:[5.22,2.84,.9]
 source(side,d,0,6.75,0,ceiling,centre)
}
source(0,plan.entry.door+.17,0,4,0,maxHeight,[.52,.46,.344])
source(0,outerDock-.11,0,4,0,maxHeight,[1.68,.871,.282])
// Low fixed pedestal behind the screen, independent of live picture spill.
source(0,projector.z+.19,projector.x,plan.screen.width,.39,2.81,[.155,.124,.104])
const payload=Buffer.from(new Float32Array(tri).buffer)
const input=join(scratch,'world.f32'),raw=join(scratch,'lighting.bin'),binary=join(scratch,'trace')
writeFileSync(input,payload)
console.log('Extracted',counts,tri.length/15,'triangles, including',lights,'emitting faces')
if(!process.argv.includes('--export')){
 const jobs=Math.min(12,Math.max(1,Number(process.env.BAKE_JOBS)||Math.ceil(availableParallelism()*.70)))
 const field=[64,12,116],pixels=draft?320:768
 const rays=draft?[64,24]:[1024,224]
 const args=[input,raw,jobs,...field,pixels,...rays,radius,ceiling,outerDock,plan.entry.door,plan.entry.width]
 execFileSync(process.env.CXX||'c++',['-std=c++17','-O3','-ffp-contract=off','-pthread','scripts/trace.cpp','-o',binary],{stdio:'inherit'})
 execFileSync(binary,args.map(String),{stdio:'inherit'})
 const bytes=readFileSync(raw)
 const file=gzipSync(bytes,{level:9})
 const stats={
  revision:2,method:'CPU ray integration over the closed visual mesh in metres. Uniform-sphere L1 field, cosine-weighted ground, two diffuse bounces. Glass transmits. Static beam intensities, effective albedos and window radiance are inferred.',
  geometrySha256:hash(payload),triangles:tri.length/15,groups:counts,emitting:lights,field,
  floor:[pixels,pixels],raysPerProbe:rays[0],raysPerFloorTexel:rays[1],
  rights:'distributable',source:'scripts/bake.ts and scripts/trace.cpp',rawBytes:bytes.length,compressedBytes:file.length,sha256:hash(file)
 }
 const dest=draft&&!process.argv.includes('--use-draft')?scratch:output
 writeFileSync(join(dest,'diffuse.bin'),file)
 writeFileSync(join(dest,'bake.json'),JSON.stringify(stats,null,2)+'\n')
 console.log('Wrote',file.length,'compressed bytes to',dest)
}
