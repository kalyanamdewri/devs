import {BufferGeometry,Float32BufferAttribute,IcosahedronGeometry,Quaternion,Vector3} from 'three'
import {rng} from '../visual/kit'

// An enlarged geometric proxy. All dimensions refer to the model in metres.
export const halfSide=.096
export const sampleRadius=halfSide*Math.sqrt(3)
const facets=31

/** Build one welded skin and closed, inward-facing voids. The renderer and
 * plane cutter share the very same quantized coordinates and triangle order.
 * The mount, loose grains and sub-pixel finish are outside the scan volume.
 */
function generate(){
 const random=rng(505381),r=.010
 const xyz:number[]=[],tri:number[]=[],rgb:number[]=[],uv:number[]=[]
 function add(p:Vector3,tone:number){
  const {x,y,z}=p
  xyz.push(x,y,z)
  rgb.push(tone,tone,tone)
  // Project obliquely to keep the grain continuous around the bevels.
  uv.push((x+.78*z+.13*y)*15,(y+.92*z-.14*x)*15)
  return xyz.length/3-1
 }
 const cache=new Map<number,number>()
 function vertex(i:number,j:number,k:number){
  const key=(i*(facets+1)+j)*(facets+1)+k
  const prior=cache.get(key)
  if(prior!==undefined)return prior
  const ordinates=[i,j,k].map(n=>{
   const jitter=n===0||n===facets?0:(random()-.5)*.38
   return halfSide*(2*(n+jitter)/facets-1)
  })
  const p=new Vector3(...ordinates)
  const core=p.clone().clampScalar(r-halfSide,halfSide-r)
  const normal=p.clone().sub(core).normalize()
  const chip=random()<.07?.0028*random():0
  const recess=j===0?0:random()**2*.0019+chip
  p.copy(core).addScaledVector(normal,r-recess)
  const tone=(.85+.15*random()-recess*90)*(.74+.26*Math.min(1,(p.y+halfSide)/.012))
  const n=add(p,tone)
  cache.set(key,n)
  return n
 }
 for(let axis=0;axis<3;axis++)for(const side of [0,facets]){
  function at(u:number,v:number){
   const a=side?u:v,b=side?v:u
   return axis===0?vertex(side,a,b):axis===1?vertex(b,side,a):vertex(a,b,side)
  }
  for(let u=0;u<facets;u++)for(let v=0;v<facets;v++){
   const a=at(u,v),b=at(u+1,v),c=at(u+1,v+1),d=at(u,v+1)
   if(random()<.5)tri.push(a,b,c,c,d,a)
   else tri.push(a,b,d,d,b,c)
  }
 }
 // Faceted air pockets cut visible holes through the measured cross sections.
 // Reserve disjoint boxes so none break the skin or open into another pocket.
 const base=new IcosahedronGeometry(1,0),shape=base.getAttribute('position')
 const corners:Vector3[]=[],face:number[]=[]
 for(let i=shape.count-1;i>=0;i--){
  const v=new Vector3().fromBufferAttribute(shape,i)
  const k=corners.findIndex(c=>c.equals(v))
  face.push(k<0?corners.push(v)-1:k)
 }
 base.dispose()
 const pockets:{center:Vector3,radii:Vector3}[]=[]
 const span=(a:number)=>(2*random()-1)*(.0905-a)
 for(let attempt=0;pockets.length<164&&attempt<3000;attempt++){
  const a=.006+.011*random(),b=.003+.007*random(),c=.003+.007*random()
  const center=new Vector3(span(a),span(b),span(c))
  if(pockets.some(({center:p,radii:q})=>
   Math.abs(p.x-center.x)<q.x+a+.001&&Math.abs(p.y-center.y)<q.y+b+.001&&Math.abs(p.z-center.z)<q.z+c+.001))continue
  const radii=new Vector3(a,b,c)
  pockets.push({center,radii})
  const rotation=new Quaternion().setFromAxisAngle(new Vector3(random(),random(),random()).normalize(),random()*Math.PI*2)
  const start=xyz.length/3
  for(const v of corners)add(v.clone().applyQuaternion(rotation).multiply(radii).add(center),.67)
  for(const i of face)tri.push(start+i)
 }
 const g=new BufferGeometry()
 g.setIndex(tri)
 g.setAttribute('position',new Float32BufferAttribute(xyz,3))
 g.setAttribute('color',new Float32BufferAttribute(rgb,3))
 g.setAttribute('uv',new Float32BufferAttribute(uv,2))
 g.computeVertexNormals()
 return g
}

let sample:BufferGeometry|undefined
function source(){return sample??=generate()}
export function sampleMesh(){return source().clone()}

/** Half-open triangle cuts. Always interpolate from low x so adjacent
 * triangles share identical endpoints irrespective of winding.
 */
export function section(x:number){
 const cuts:Vector3[][]=[]
 if(!Number.isFinite(x)||Math.abs(x)>=halfSide)return cuts
 const g=source(),p=g.getAttribute('position'),indices=g.index!.array
 for(let i=0;i<indices.length;i+=3){
  const a=indices[i],b=indices[i+1],c=indices[i+2]
  const ax=p.getX(a)<=x
  if(ax===(p.getX(b)<=x)&&ax===(p.getX(c)<=x))continue
  const points:Vector3[]=[]
  for(let k=0;k<3;k++){
   let u=indices[i+k],v=indices[i+(k+1)%3]
   const reverse=p.getX(u)>p.getX(v)
   if(reverse)[u,v]=[v,u]
   if(p.getX(u)>x||x>=p.getX(v))continue
   const t=(x-p.getX(u))/(p.getX(v)-p.getX(u))
   const e=new Vector3().fromBufferAttribute(p,u).lerp(new Vector3().fromBufferAttribute(p,v),t)
   points[reverse?1:0]=e
  }
  if(points.length===2&&!points[0].equals(points[1]))cuts.push(points)
 }
 return cuts
}
