import * as T from 'three'
import {outerDock,innerDock} from '../world/plan'
import type {createVisitor} from '../player/visitor'
import type {Preset} from './finishing'

type Body=ReturnType<typeof createVisitor>
type Uniforms=Record<string,T.IUniform>
/** One travelling light frustum around the actual posed body.
 * Fixed landscape shadows remain cached. Sample a local depth map in receiver
 * space so the cast follows the sloping path, door sill and moving cabin. */
export class ContactLight {
 readonly actors=new T.Scene()
 private source=new T.OrthographicCamera(-1.56,1.56,1.56,-1.56,.1,6.1)
 private target=new T.WebGLRenderTarget(384,384,{format:T.RedFormat,type:T.UnsignedByteType,
  generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter,magFilter:T.LinearFilter})
 private material=new T.MeshDepthMaterial({side:T.DoubleSide})
 private matrix=new T.Matrix4()
 private weights=new T.Vector4()
 private feet=new T.Vector4()
 private state=new T.Vector4()
 private focus=new T.Vector3()
 private light=new T.Vector3()
 private prev=new T.Color()
 private uniforms:Uniforms={
  soleLocations:{value:this.feet},footPose:{value:this.weights},bodyLight:{value:this.state},
  bodyProjection:{value:this.matrix},bodyDepth:{value:this.target.texture}
 }
 constructor(private body:Body){
  this.actors.add(body.root)
  // Omit the traveller from the stationary sun map. This local depth pass
  // renders all of the actor meshes irrespective of their castShadow flags.
  body.root.traverse(o=>{if(o instanceof T.Mesh)o.castShadow=false})
  this.actors.background=new T.Color(0)
  this.actors.name='VISITOR-SHADOW'
 }
 /** A material can be shared by hundreds of instances. Chain prior hooks,
  * including the grove's relief shader and the room's indirect lighting. */
 install(scene:T.Scene){
  const receivers=new Set<T.MeshStandardMaterial>()
  const floor=/^(?:GROVE\/FLOOR$|GROVE\/FLOOR\/ROOTS|RECESS-(?:SLAB|JOINT)|TILE\/.+\/(?:floor|slab)$|POD-(?:VINYL|PLATE|EDGE)|POD-[01]\/sill|DOCK-.*(?:sill|BRIDGE)|SILL-|FLOOR-|ENTRY-DECK|DOOR-.*-floor|CORE-DOOR-STRIP|PROJ-RUG|[A-Z]+-FLOOR)/
  scene.traverse(obj=>{
   if(!(obj instanceof T.Mesh)||!(obj.material instanceof T.MeshStandardMaterial))return
   const ids:string[]=obj.userData.ids??[obj.name]
   if(ids.some(id=>floor.test(id)||/^DESK-.+\/(?:top|upper-edge|touch-inlay|track|K\d+)$/.test(id)))receivers.add(obj.material)
  })
  for(const mat of receivers){
   const hook=mat.onBeforeCompile,sourceKey=mat.customProgramCacheKey()
   mat.customProgramCacheKey=()=>sourceKey+'-walking-shadows'
   mat.onBeforeCompile=(shader,r)=>{
    hook.call(mat,shader,r)
    Object.assign(shader.uniforms,this.uniforms)
    shader.fragmentShader=shadowShader+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 bodyPos=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
      outgoingLight*=bodyVisibility(bodyPos);
      #include <opaque_fragment>`)
   }
  }
 }
 disable(){this.state.x=0}
 render(r:T.WebGLRenderer,preset:Preset,sun:T.Vector3,day:number){
  const {root,feet}=this.body
  const c=Math.cos(root.rotation.y),s=Math.sin(root.rotation.y)
  const a=feet.left,b=feet.right
  const {x,y,z}=root.position
  this.feet.set(x+c*a.x+s*a.z,z-s*a.x+c*a.z,x+c*b.x+s*b.z,z-s*b.x+c*b.z)
  this.weights.set(c,s,feet.leftLoad,feet.rightLoad)
  this.state.set(preset==='Low'?1:2,y,day,root.position.z)
  if(preset==='Low')return
  const size=preset==='Cinematic'?640:384
  if(this.target.width!==size)this.target.setSize(size,size)
  this.focus.set(x,y+.86,z)
  // The high strip inside each bay produces a shorter, softer return.
  this.light.set(-.24,1,z>innerDock-.045&&z<outerDock+.02?.16:-.25).normalize().lerp(sun,day).normalize()
  const cam=this.source,wasVisible=root.visible
  cam.position.copy(this.focus).addScaledVector(this.light,3.1)
  cam.lookAt(this.focus)
  cam.updateMatrixWorld()
  this.matrix.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse)
  const prevTarget=r.getRenderTarget(),clearAlpha=r.getClearAlpha()
  r.getClearColor(this.prev)
  this.actors.overrideMaterial=this.material
  root.visible=true
  try{
   r.setRenderTarget(this.target)
   r.render(this.actors,cam)
  }finally{
   this.actors.overrideMaterial=null
   root.visible=wasVisible
   r.setRenderTarget(prevTarget)
   r.setClearColor(this.prev,clearAlpha)
  }
 }
 dispose(){this.material.dispose();this.target.dispose()}
}

const shadowShader=`
uniform vec4 soleLocations,footPose,bodyLight;
uniform mat4 bodyProjection;
uniform sampler2D bodyDepth;
float shoe(vec2 d,float load){
 vec2 q=mat2(footPose.x,footPose.y,-footPose.y,footPose.x)*d;
 vec2 drag=vec2(q.x*12.2,(q.y+.006)*6.56);
 vec2 heel=vec2(q.x*17.,(q.y-.065)*15.);
 return load*(.66*exp(-dot(drag,drag))+.24*exp(-dot(heel,heel)));
}
float bodyVisibility(vec3 p){
 if(bodyLight.x<.5||abs(p.z-bodyLight.w)>2.9||abs(p.y-bodyLight.y)>.82)return 1.;
 vec4 f=soleLocations;
 vec2 dl=p.xz-f.xy;
 vec2 dr=p.xz-f.zw;
 float nearFoot=clamp(shoe(dl,footPose.z)+shoe(dr,footPose.w),0.,.89);
 float flatten=1.-smoothstep(.02,.22,abs(p.y-bodyLight.y));
 float contact=1.-flatten*(nearFoot+.117*exp(-dot(dl+dr,dl+dr)*1.13));
 if(bodyLight.x<1.5)return contact;
 vec3 h=(bodyProjection*vec4(p,1.)).xyz*.5+.5;
 if(any(lessThan(h,vec3(.008)))||any(greaterThan(h,vec3(.992))))return contact;
 float dark=0.;
 float indoors=1.-bodyLight.z;
 float dist=textureLod(bodyDepth,h.xy,2.25).r-(1.-h.z);
 float rad=mix(.0025,.013,smoothstep(.0,.24,dist))*(1.+1.7*indoors);
 // With the depth target cleared to zero, the unwritten field is far away.
 for(int k=0;k<12;k++){
  float a=2.4*float(k);
  vec2 uv=h.xy+rad*sqrt((float(k)+.5)/12.)*vec2(cos(a),sin(a));
  float d=textureLod(bodyDepth,uv,1.).r-(1.-h.z);
  dark+=smoothstep(.002,.060,d);
 }
 float shade=.60-.34*indoors;
 return contact*(1.-dark*shade/12.);
}
`
