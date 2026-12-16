import * as T from 'three'
import {assetPath,extend} from './local'
import {plan,outerDock} from '../world/plan'

const file='lighting/diffuse.bin'
const X=64,Y=12,Z=116
const R=plan.cube.radius,H=plan.lab.ceiling
const stride=X*Y*Z*4

/** Decoding is bounded, including the inflated data. Keep the hand-authored
 * room response available if this optional asset is absent or corrupt. */
export function decodeField(bytes:Uint8Array){
 const head=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength)
 const at=(i:number)=>head.getUint32(i*4,true)
 const n=at(4)
 if(at(0)!==0x32474c44||at(1)!==X||at(2)!==Y||at(3)!==Z||n<128||n>1024||
    at(5)!==2*stride+n*n*4||bytes.length!==24+at(5))throw Error('Unexpected lighting layout')
 const volume=(offset:number,name:string)=>{
  const t=new T.Data3DTexture(bytes.subarray(offset,offset+stride),X,Y,Z)
  t.name=name;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
  return t
 }
 const floor=new T.DataTexture(bytes.subarray(24+2*stride),n,n)
 floor.name='Ground radiance and visibility'
 floor.minFilter=T.LinearMipmapLinearFilter;floor.magFilter=T.LinearFilter
 floor.generateMipmaps=true;floor.anisotropy=4;floor.needsUpdate=true
 return {ambient:volume(24,'Static radiance'),direction:volume(24+stride,'Directional first moment'),floor}
}
type Data=ReturnType<typeof decodeField>
async function load(signal:AbortSignal){
 if(typeof DecompressionStream==='undefined')throw Error('Inflation unavailable')
 const res=await fetch(assetPath(file),{signal})
 if(!res.ok||!res.body)throw Error('Lighting unavailable')
 const reader=res.body.pipeThrough(new DecompressionStream('gzip')).getReader(),chunks:Uint8Array[]=[]
 let size=0
 while(true){
  const {done,value}=await reader.read()
  if(done)break
  size+=value.length
  if(size>24+2*stride+1024*1024*4){await reader.cancel();throw Error('Lighting exceeds limit')}
  chunks.push(value)
 }
 const data=new Uint8Array(size)
 let offset=0
 for(const c of chunks){data.set(c,offset);offset+=c.length}
 return decodeField(data)
}
const header=`
uniform highp sampler3D roomMean,roomMoment;
uniform sampler2D roomFloor;
`
const bounce=`
 #include <aomap_fragment>
 vec3 lightPoint=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
 vec3 lightN=(vec4(normal,0.)*viewMatrix).xyz;
 vec2 roomXZ=abs(lightPoint.xz);
 float roomBound=max(roomXZ.x,roomXZ.y);
 bool labBounce=roomBound<=${R.toFixed(3)};
 bool entryBounce=roomXZ.x<${(plan.entry.width/2+.12).toFixed(3)}&&lightPoint.z>${(outerDock-.05).toFixed(3)}&&lightPoint.z<${(plan.entry.door+.03).toFixed(3)};
 if((labBounce||entryBounce)&&lightPoint.y>-.18&&lightPoint.y<3.83){
  vec3 p=lightPoint+lightN*.156;
  vec3 coord=(p+vec3(${R.toFixed(3)},0.,${R.toFixed(3)}))/vec3(${(2*R).toFixed(3)},${H.toFixed(3)},${(2*R*Z/X).toFixed(5)});
  vec4 ambientField=texture(roomMean,coord);
  vec3 orientation=texture(roomMoment,coord).rgb*2.-1.;
  float side=clamp(1.+1.87*dot(lightN,orientation),.14,2.62);
  vec3 diffuseLight=ambientField.rgb*ambientField.rgb*4.*side;
  float access=ambientField.a;
  if(labBounce&&lightPoint.y<.033&&lightN.y>.71){
   vec4 groundField=texture2D(roomFloor,lightPoint.xz/${(2*R).toFixed(3)}+.5);
   diffuseLight=groundField.rgb*groundField.rgb*4.;
   access=groundField.a;
   // The end apertures in DESK22 send warm light across the floor.
   // Account for their broad contribution separately from the sharp
   // floor reflection. Suppress it in the opaque projection corner.
   float side=abs(lightPoint.x);
   float distanceToEnd=max(.0,${plan.lab.wall.toFixed(4)}-abs(lightPoint.z));
   float lateral=max(.0,abs(side-${plan.cube.third.toFixed(4)})-1.09);
   float transmitted=(1.-smoothstep(0.,1.7+.62*distanceToEnd,lateral))*
     (1.-smoothstep(.6,5.3,distanceToEnd))*smoothstep(3.78,4.77,side);
   if(lightPoint.x<.0||lightPoint.z>.0)
    diffuseLight+=vec3(4.5,3.04,1.7)*transmitted*access*access;
  }
  float facing=clamp(dot(normal,normalize(vViewPosition)),.0,1.);
  float coating=metalnessFactor;
  // Separate the low-frequency returned light from the environment's
  // sharp reflection. Never add a uniform emissive layer over dark metals.
  float atten=mix(.32,1.,sqrt(access));
  vec3 dye=diffuseColor.rgb;
  vec3 lightResponse=mix(dye*.98,dye*.56+vec3(.019),coating);
  float interior=entryBounce?.73:.88;
  vec3 colorReturn=diffuseLight*lightResponse*(entryBounce?.72:.84);
  reflectedLight.indirectDiffuse*=atten*interior;
  reflectedLight.indirectSpecular*=atten*mix(.76,1.,pow(1.-facing,3.));
  reflectedLight.directDiffuse*=mix(.38,1.,access);
  reflectedLight.directSpecular*=mix(.55,1.,access);
  reflectedLight.indirectDiffuse+=colorReturn*atten;
  reflectedLight.indirectSpecular+=diffuseLight*(1.-facing)*(.007+.029*coating)*atten;
 }
`

export class BounceField {
 private controller=new AbortController()
 readonly ready:Promise<string[]>
 readonly textures:T.Texture[]=[]
 constructor(roots:T.Object3D[],prior:()=>Promise<unknown>,setBackstop:(gain:number)=>void){
  const timer=setTimeout(()=>this.controller.abort(),42000)
  this.ready=load(this.controller.signal).then(async data=>{
   await prior()
   if(this.controller.signal.aborted){
    for(const map of Object.values(data))map.dispose()
    return [file]
   }
   this.install(roots,data)
   setBackstop(.19)
   return []
  }).catch(()=>[file]).finally(()=>clearTimeout(timer))
 }
 private install(roots:T.Object3D[],data:Data){
  this.textures.push(...Object.values(data))
  const mats=new Set<T.MeshStandardMaterial>()
  for(const root of roots)root.traverse(o=>{
   if(o instanceof T.Mesh&&o.material instanceof T.MeshStandardMaterial)mats.add(o.material)
  })
  const set={roomMean:{value:data.ambient},roomMoment:{value:data.direction},roomFloor:{value:data.floor}}
  for(const mat of mats)extend(mat,'irradiance-3',shader=>{
   Object.assign(shader.uniforms,set)
   shader.fragmentShader=header+shader.fragmentShader.replace('#include <aomap_fragment>',bounce)
  })
 }
 dispose(){this.controller.abort();this.textures.forEach(t=>t.dispose());this.textures.length=0}
}
