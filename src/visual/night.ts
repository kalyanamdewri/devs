import * as T from 'three'
import {plan,startZ} from '../world/plan'

/** The table stores the nearest four ring indices in each ground cell.
 * It is derived from the transforms of the very same diffuser instances.
 * No textures of the lit scene or camera-relative light placement. */
export const ringGrid={x0:-22,minZ:Math.floor(startZ-34),width:44,depth:64,cols:132,rows:192}
const {minZ,x0,width,depth,cols,rows}=ringGrid
const entries=4
const maxLamps=24

export function localRings(root:T.Group){
 const rings=root.getObjectByName('GROVE/HALO/DIFFUSER')
 if(!(rings instanceof T.InstancedMesh)||rings.count!==maxLamps)throw Error('Expected 24 installed ring lights')
 rings.updateWorldMatrix(true,false)
 const matrix=new T.Matrix4(),centres:T.Vector4[]=[]
 for(let i=0;i<rings.count;i++){
  rings.getMatrixAt(i,matrix)
  matrix.premultiply(rings.matrixWorld)
  const p=new T.Vector3().setFromMatrixPosition(matrix)
  centres.push(new T.Vector4(p.x,p.y,p.z,new T.Vector3().setFromMatrixScale(matrix).x))
 }
 return centres
}
export function ringCells(lamps:T.Vector4[]){
 const data=new Uint8Array(cols*rows*entries)
 const order=lamps.map((_,i)=>i),d=lamps.map(()=>0)
 for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const x=x0+width*(i+.5)/cols,z=minZ+depth*(j+.5)/rows
  for(let k=0;k<lamps.length;k++){
   const c=lamps[k]
   d[k]=(c.x-x)**2+(c.z-z)**2
  }
  order.sort((a,b)=>d[a]-d[b])
  for(let k=0;k<entries;k++)data[(j*cols+i)*entries+k]=order[k]
 }
 const map=new T.DataTexture(data,cols,rows)
 map.name='Four closest diffusers'
 map.magFilter=map.minFilter=T.NearestFilter
 map.needsUpdate=true
 return map
}

const lookup=`
 uniform sampler2D nearbyRings;
 uniform vec4 rings[${maxLamps}];
 ivec4 lampsNear(vec2 p){
  return ivec4(texture2D(nearbyRings,(p-vec2(${x0}.0,${minZ}.0))/vec2(${width}.0,${depth}.0))*255.+.5);
 }
`
/** Short horizontal rays through a layer of low mist. Only sample to the
 * opaque scene depth, never through a tree or an occupied ridge. */
export const diffuserHaze=lookup+`
 uniform mat4 eyeToWorld;
 uniform float nightAir;
 float nightScattering(vec3 ray,float depth,float jitter,float detailLevel){
  vec3 start=eyeToWorld[3].xyz;
  float limit=min(depth*length(ray),27.);
  vec3 march=mat3(eyeToWorld)*normalize(ray);
  float count=detailLevel<.5?14.:24.;
  float sum=0.;
  for(int i=0;i<24;i++){
   if(float(i)>=count)break;
   float t=(float(i)+jitter)*limit/count;
   vec3 p=start+march*t;
   if(p.z>${minZ}.&&p.z<${minZ+depth}.&&abs(p.x)<22.&&p.y<4.3){
    vec4 source=rings[lampsNear(p.xz).x];
    float h=source.y-p.y;
    float gap=abs(length(p.xz-source.xz)-source.w);
    float falloff=.68+.84*gap*gap+.36*h*h;
    sum+=smoothstep(-.5,.1,h)*(1.-smoothstep(2.2,4.6,h))*exp(-.063*t)/falloff;
   }
  }
  return sum*limit/count*nightAir;
 }`
const field=lookup+`
 uniform float nightAmount;
 vec3 ringExposure(vec3 p,vec3 n){
  vec3 sum=vec3(0.);
  if(p.y<4.16 && abs(p.x)<22. && p.z>${minZ}. && p.z<${minZ+depth}.){
   ivec4 index=lampsNear(p.xz);
   for(int i=0;i<4;i++){
    vec4 lamp=rings[index[i]];
    float h=lamp.y-p.y;
    vec2 delta=lamp.xz-p.xz;
    float r=length(delta);
    if(h<-.055||r>6.5)continue;
    // Nearest arc of a finite circular emitter. The upper reflector stops
    // the direct contribution just above the diffuser. The softer component
    // represents light reaching the surface from farther around the rim.
    vec2 offset=delta*(1.-lamp.w/max(.08,r));
    vec3 nearRay=vec3(offset.x,h,offset.y);
    float d2=max(.002,dot(nearRay,nearRay));
    float alpha=dot(n,nearRay)*inversesqrt(d2);
    float facing=.18+.76*max(.0,alpha)+.13*max(0.,n.y);
    float edge=smoothstep(-.04,.32,h);
    float falloff=1.-smoothstep(2.67,6.5,r);
    float wrap=.39+.61*smoothstep(.0,.77,h);
    float energy=falloff*edge*wrap*2.46/(1.19+.59*d2);
    sum+=vec3(1.,.712,.359)*energy*facing;
   }
  }
  // A shallow pool escaping the threshold is centred on the two leaves.
  // The concrete reveal and the inside of the box remain solid occluders.
  if(p.z>25.58&&p.z<36.8&&abs(p.x)<6.){
   vec3 door=vec3(0.,2.2,${plan.entry.door})-p;
   vec3 aperture=max(abs(door)-vec3(1.0,1.2,0.),vec3(0.));
   float line=1.-smoothstep(2.71,6.,abs(p.x));
   float az=max(.0,dot(n,door)*inversesqrt(max(.03,dot(door,door))));
   sum+=vec3(1.,.525,.166)*line*(.088+.55*az)*1.37/(.8+.194*dot(aperture,aperture));
  }
  return sum;
 }
`

export class RingLight{
 readonly night={value:0}
 private directionSum=new T.Vector3()
 readonly lamps:T.Vector4[]
 readonly map:T.DataTexture
 constructor(root:T.Group){
  this.lamps=localRings(root)
  this.map=ringCells(this.lamps)
 }
 /** Cast the walker's short contact shadow towards the nearest physical
  * emitter. Outside the lit strip the moon key remains the only source. */
 direction(eye:T.Vector3,moon:T.Vector3){
  if(!this.night.value||eye.z<minZ||eye.z>minZ+depth)return moon
  const sum=this.directionSum.set(0,0,0)
  let strength=0
  for(const q of this.lamps){
   const dx=q.x-eye.x,dz=q.z-eye.z
   const d=dx*dx+dz*dz
   if(d>64)continue
   const ring=1-q.w/Math.max(.24,Math.sqrt(d))
   const w=(1-T.MathUtils.smoothstep(d,20,64))/(2+d)**2
   sum.x+=dx*w*ring;sum.z+=dz*w*ring;sum.y+=w*(q.y-eye.y)
   strength+=w
  }
  return sum.normalize().lerp(moon,1-T.MathUtils.smoothstep(strength,.00004,.00145)).normalize()
 }
 bind(shader:T.WebGLProgramParametersWithUniforms,name:string,actor:boolean){
  Object.assign(shader.uniforms,{nightAmount:this.night,rings:{value:this.lamps},nearbyRings:{value:this.map}})
  const tag=name==='GROVE/forest-floor'?'// grove-light-return':'#include <aomap_fragment>'
  if(!shader.fragmentShader.includes(tag))throw Error('Missing rig lighting point on '+name)
  const gain=name==='GROVE/bark'?'vec3(.53,.71,.89)':actor?'vec3(1.57)':name==='GROVE/forest-floor'?'vec3(1.04,1.43,1.31)':'vec3(1.)'
  const specular=shader.uniforms.meadowCube?'vec3(.723,.705,.681)':'aerial*1.26'
  shader.fragmentShader=field+shader.fragmentShader.replace(tag,`
    if(nightAmount>.5&&outdoorLight>.0){
     vec3 v=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
     vec3 nw=normalize((vec4(normal,0.)*viewMatrix).xyz);
     vec3 pool=ringExposure(v,nw)*${gain};
     float clearing=1.-smoothstep(${minZ+6}.,${minZ+19}.,v.z);
     float skyView=.68+.32*nw.y;
     vec3 bounce=mix(vec3(.031,.043,.066),vec3(.061,.086,.145),clearing)*skyView;
     ${actor?'bounce+=vec3(.039,.048,.064);':''}
     vec3 aerial=vec3(.031,.047,.084)*(.51+.49*clearing);
     reflectedLight.indirectDiffuse*=mix(vec3(1.),aerial,outdoorLight);
     reflectedLight.indirectSpecular*=mix(vec3(1.),${specular},outdoorLight);
     reflectedLight.directDiffuse+=diffuseColor.rgb*(pool+bounce)*outdoorLight;
     totalEmissiveRadiance*=1.-.83*outdoorLight;
    }
    ${tag}`)
 }
 dispose(){this.map.dispose()}
}
