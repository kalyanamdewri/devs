import * as T from 'three'
import type {Materials} from './materials'
import {extend,localTexture,type UniformMap} from './local'

const sources={form:['diff','arm','nor_gl'],oxide:['diff','arm','nor_gl'],alloy:['rough','nor_gl']} as const
type Finish=keyof typeof sources
type Reader=(file:string,signal:AbortSignal)=>Promise<T.Texture>
/** Bind complete sets. If any guide map fails the original material is
 * retained, including its original UVs, colour and programmed roughness. */
export async function materialSet(key:Finish,signal:AbortSignal,read:Reader=localTexture){
 const maps:Record<string,T.Texture>={},failures:string[]=[]
 await Promise.all(sources[key].map(async field=>{
  const file='surfaces/'+key+'-'+field+'.webp'
  try{
   const t=await read(file,signal)
   t.wrapS=t.wrapT=T.RepeatWrapping
   t.anisotropy=4
   maps[field]=t
  }catch{failures.push(file)}
 }))
 if(failures.length||signal.aborted){
  for(const t of Object.values(maps))t.dispose()
  return {maps:null,failures}
 }
 return {maps,failures}
}

// World-aligned projection at architectural scale, with two different
// frequencies for colour and weathering. The finish rotates with the face.
// Batches include parts of very different sizes sharing a unit cube.
const vertex=`
 #include <project_vertex>
 vec4 skinP=vec4(transformed,1.);
 #ifdef USE_INSTANCING
  skinP=instanceMatrix*skinP;
 #endif
 surfaceWorld=(modelMatrix*skinP).xyz;
 surfaceAxis=normalize((vec4(transformedNormal,0.)*viewMatrix).xyz);
`
const varying='varying vec3 surfaceWorld,surfaceAxis;\n'
const coords=`
 vec3 axisN=abs(surfaceAxis);
 vec3 axisU,axisV;
 if(axisN.y>max(axisN.z,axisN.x)){
  axisU=vec3(1.,0.,0.);axisV=vec3(0.,0.,-sign(surfaceAxis.y));
 }else{
  axisU=axisN.x>axisN.z?vec3(0.,0.,-sign(surfaceAxis.x)):vec3(sign(surfaceAxis.z),0.,0.);
  axisV=vec3(0.,1.,0.);
 }
 vec2 finishUV=vec2(dot(surfaceWorld,axisU),dot(surfaceWorld,axisV));
 vec2 skinSlope;
`
const relief=`
 #include <normal_fragment_maps>
 vec3 skinTangent=axisU*skinSlope.x+axisV*skinSlope.y;
 normal=normalize(normal+mat3(viewMatrix)*skinTangent);
`
const apply={
 form:`
  vec2 art=finishUV/2.16;
  // Weather runs down a whole lift while the aggregate is much finer.
  // Combine plates in two bases to break up the square repeat at distance.
  vec2 strata=mat2(.946,.324,-.324,.946)*(art*.371)+vec2(.76,1.43);
  vec3 mineral=texture2D(fieldColour,strata).rgb;
  vec3 grain=mix(texture2D(fieldColour,art).rgb,mineral,.273);
  vec3 orm=texture2D(fieldData,art).rgb;
  float weather=texture2D(fieldColour,art*vec2(.3471,.211)+vec2(.237,.45)).g-.514;
  float run=texture2D(fieldColour,art*vec2(1.873,.109)+.36).r-.545;
  float runoff=1.+min(.13,run*.98)+weather*1.52;
  vec3 pigment=clamp(grain/vec3(.544,.513,.43),vec3(.37),vec3(1.44));
  float foot=exp(-max(0.,surfaceWorld.y)*2.3);
  vec3 tint=mix(vec3(.927,.963,.989),vec3(.339,.367,.314),foot);
  // A darker return under the cantilever and the vertical rear bores.
  // Most of the exposed side faces keep the mineral scan unattenuated.
  float faceBack=smoothstep(.38,.93,-surfaceAxis.z)*smoothstep(21.,25.,-surfaceWorld.z);
  float axial=1.-smoothstep(4.51,7.06,abs(surfaceWorld.x));
  tint*=1.-faceBack*(.173+.53*axial);
  float landing=smoothstep(25.57,29.3,surfaceWorld.z)*max(0.,surfaceAxis.z);
  float upper=smoothstep(3.4,18.3,surfaceWorld.y);
  tint*=1.-landing*(1.-upper)*.21;
  float openRoof=smoothstep(20.5,20.89,surfaceWorld.y);
  tint*=1.+.195*smoothstep(14.2,22.,surfaceWorld.y)+openRoof*(.22+1.07*max(0.,surfaceAxis.y));
  tint*=vec3(1.038,1.027,.955);
  float rain=texture2D(fieldColour,art*vec2(1.71,.064)+.81).g;
  float water=1.-smoothstep(.345,.549,rain+.025*run);
  tint*=1.-water*.24*(1.-abs(surfaceAxis.y));
  diffuseColor.rgb*=mix(pigment,pigment* pigment,.40)*(.51+.51*orm.r)*tint*clamp(runoff,.67,1.23);
  roughnessFactor=clamp(roughnessFactor+1.45*(orm.g-.772)-.17*foot,.54,.999);
  skinSlope=(texture2D(fieldNormal,art).rg-vec2(.50196,.5))*2.15;
 `,
 oxide:`
  vec2 art=finishUV*.5;
  vec3 grain=texture2D(fieldColour,art).rgb;
  vec3 orm=texture2D(fieldData,art).rgb;
  float wipe=texture2D(fieldColour,vec2(art.y,-art.x)*.572+.32).r-.337;
  float burnt=dot(grain-vec3(.337,.239,.161),vec3(.53,.33,.14));
  diffuseColor.rgb*=clamp((1.+burnt*2.95+wipe*.83)*(.66+.39*orm.r),.53,1.6);
  roughnessFactor=clamp(roughnessFactor+1.56*(orm.g-.678)+burnt*.31+wipe*.21,.225,.59);
  skinSlope=(texture2D(fieldNormal,art).rg-vec2(.50196,.498))*1.34;
 `,
 alloy:`
  vec2 art=finishUV*vec2(.74,.91);
  float scuff=texture2D(fieldData,art).r-.035;
  float brush=texture2D(fieldData,art*vec2(.51,4.81)+.46).r-.035;
  float oxidation=clamp(scuff*2.73+brush*.91,-.061,.116);
  diffuseColor.rgb*=1.-oxidation*.83;
  roughnessFactor=clamp(roughnessFactor+oxidation,.105,.93);
  skinSlope=(texture2D(fieldNormal,art).rg-vec2(.50196,.498))*1.38;
 `,
}
function coat(mat:T.MeshStandardMaterial,key:Finish,maps:Record<string,T.Texture>){
 const uniforms:UniformMap={fieldData:{value:maps.arm??maps.rough},fieldNormal:{value:maps.nor_gl}}
 if(key!=='alloy')uniforms.fieldColour={value:maps.diff}
 extend(mat,'physical-'+key,shader=>{
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader=varying+shader.vertexShader.replace('#include <project_vertex>',vertex)
  shader.fragmentShader=varying+'uniform sampler2D fieldData,fieldNormal,fieldColour;\n'+shader.fragmentShader
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+coords+apply[key])
   .replace('#include <normal_fragment_maps>',relief)
 })
}

export class Surfaces {
 readonly textures:T.Texture[]=[]
 readonly ready:Promise<string[]>
 private controller=new AbortController()
 constructor(scene:T.Scene,source:Materials){
  const targets=new Map<T.MeshStandardMaterial,Finish>()
  scene.traverse(o=>{
   if(!(o instanceof T.Mesh)||!(o.material instanceof T.MeshStandardMaterial))return
   const mat=o.material,ids:string[]=o.userData.ids??[o.name]
   if(mat.map===source.concreteMap)targets.set(mat,'form')
   else if(mat.map===source.patina)targets.set(mat,'oxide')
   else if(mat.roughnessMap===source.micro||mat.bumpMap===source.micro||ids.includes('POD-VINYL'))targets.set(mat,'alloy')
  })
  this.ready=Promise.all((Object.keys(sources) as Finish[]).map(async key=>{
   const {maps,failures}=await materialSet(key,this.controller.signal)
   if(maps){
    if(this.controller.signal.aborted)Object.values(maps).forEach(t=>t.dispose())
    else{
     this.textures.push(...Object.values(maps))
     for(const [mat,kind] of targets)if(kind===key)coat(mat,key,maps)
    }
   }
   return failures
  })).then(results=>results.flat().sort())
 }
 dispose(){
  this.controller.abort()
  for(const t of this.textures)t.dispose()
  this.textures.length=0
 }
}
