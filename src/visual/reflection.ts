import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {cabinHalf,innerDock,outerDock,plan} from '../world/plan'

const R=plan.lab.wall,L=plan.entry.door
/** One horizontal capture. Read the reflected scene's own depth to recover
 * the distance from a point on the oxide to the corresponding reflected
 * object. The lobe widens with that separation. Shoes and feet keep a much
 * sharper return at floor contact than windows on the far side of the lab. */
export function polishedFloor(){
 const shader={
  name:'Worn oxide return',
  uniforms:{textureMatrix:{value:null},tDiffuse:{value:null},color:{value:null},
   reflectionDepth:{value:null},worldFromClip:{value:new T.Matrix4()},cabinZ:{value:0},span:{value:0},
   pixel:{value:new T.Vector2()},focal:{value:0}},
  vertexShader:`
   uniform mat4 textureMatrix;
   varying vec4 project; varying vec3 wp;
   void main(){
    project=textureMatrix*vec4(position,1.);
    wp=(modelMatrix*vec4(position,1.)).xyz;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
   }`,
  fragmentShader:`uniform sampler2D tDiffuse,reflectionDepth;
   uniform mat4 worldFromClip;
   uniform float cabinZ,focal,span;
   uniform vec2 pixel;
   varying vec4 project;varying vec3 wp;
   float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
   float field(vec2 p){
    vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
   }
   void main(){
    float dist=max(abs(wp.x),abs(wp.z));
    bool core=dist<${plan.lab.cell.toFixed(4)};
    bool corridor=wp.z>${outerDock.toFixed(4)};
    bool cabin=wp.z>${R.toFixed(4)}&&!corridor;
    if(dist<1.12||wp.x>3.37&&wp.z< -3.37)discard;
    if(corridor&&abs(wp.x)>${(plan.entry.width*.5-.03).toFixed(3)})discard;
    if(cabin){
     float width=mix(${(cabinHalf-.063).toFixed(4)},${(plan.span.halfWidth-.124).toFixed(4)},span);
     float lengthZ=mix(${(cabinHalf-.103).toFixed(4)},${((outerDock-innerDock)/2-.115).toFixed(4)},span);
     if(abs(wp.x)>width||abs(wp.z-cabinZ)>lengthZ)discard;
    }
    vec2 uv=project.xy/project.w;
    vec3 V=normalize(cameraPosition-wp);
    vec2 local=wp.xz-vec2(0.,cabin?cabinZ:0.);
    float fine=field(local*vec2(14.,61.))-.5;
    float cloud=field(local*3.14)*.52+field(local.yx*7.1)*.27+field(local*1.7)*.21-.5;
    float scuff=field(vec2(local.y*68.,local.x*13.))-.5;
    vec2 ripple=vec2(cloud+.34*fine,.6*scuff+.3*cloud)*vec2(.0037,.0031);
    vec2 here=uv+ripple*(core?.15:1.);
    float depth=texture2D(reflectionDepth,uv).r;
    vec4 point=worldFromClip*vec4(uv*2.-1.,depth*2.-1.,1.);
    float separation=depth>.99999?15.:length(point.xyz/max(.0001,point.w)-wp);
    float distanceToFloor=length(wp-cameraPosition);
    float ratio=separation/(.02+distanceToFloor+separation);
    // The roughness varies independently of the optical distance. Sampling
    // mips and a short vertical kernel avoids repeated hard bloom discs.
    float roughness=(core?.037:cabin?.039:corridor?.052:.049)*clamp(1.+cloud*.8+fine*.29,.6,1.39);
    float radius=clamp(roughness*ratio*focal,.8,30.);
    float lod=clamp(log2(radius*.83),0.,4.52);
    vec2 dy=vec2(.0,pixel.y)*radius*mix(.91,.56,abs(V.y));
    vec3 glow=textureLod(tDiffuse,here,lod).rgb*.34;
    glow+=(textureLod(tDiffuse,here+dy*.64,lod).rgb+textureLod(tDiffuse,here-dy*.64,lod).rgb)*.229;
    glow+=(textureLod(tDiffuse,here+dy*1.35,lod+.44).rgb+textureLod(tDiffuse,here-dy*1.35,lod+.44).rgb)*.101;
    float edge=pow(1.-abs(V.y),3.4);
    float alpha=core?.044:((corridor?.104:cabin?.112:.19)+.372*edge)*(.94+.29*cloud-.18*fine);
    float wet=1.-.32*abs(scuff)*smoothstep(1.,8.,separation);
    if(!core&&!cabin&&!corridor){
     // Rough oxide catches the more distant illuminated apertures at
     // grazing incidence. Preserve occlusion from chairs in the pass.
     float skim=smoothstep(.66,.94,1.-abs(V.y))*smoothstep(.8,3.8,separation);
     // DESK22. The window opposite the desk row has a wide amber
     // return on the brushed aisle. Boost the distant contribution
     // without lifting the dark feet of the chairs and partitions.
     float aisle=smoothstep(5.5,8.15,-wp.x);
     float lengthwise=aisle*smoothstep(.46,.88,abs(V.z));
     float scatter=lengthwise*smoothstep(1.3,4.1,separation);
     glow*=1.+1.46*skim+scatter*(1.18+1.42*skim);
     glow+=scatter*vec3(.267,.182,.066)*(1.-smoothstep(2.4,8.,abs(wp.z-1.)));
     alpha=mix(alpha,alpha+.105,scatter*(.39+.61*skim));
    }
    gl_FragColor=vec4(min(glow,vec3(5.4))*vec3(1.,.911,.772),alpha*wet);
   }`
 }
 const mirror=new Reflector(new T.PlaneGeometry(R*2,R+L),{textureWidth:704,textureHeight:396,multisample:0,clipBias:.00013,shader})
 mirror.name='LAB-FLOOR-REFLECTION';mirror.rotation.x=-Math.PI/2;mirror.position.set(0,.002,(L-R)/2)
 const mat=mirror.material as T.ShaderMaterial
 mat.transparent=true;mat.depthWrite=false
 const target=mirror.getRenderTarget()
 target.texture.generateMipmaps=true
 target.texture.minFilter=T.LinearMipmapLinearFilter
 target.texture.name='Oxide return'
 const depth=new T.DepthTexture(target.width,target.height,T.UnsignedIntType)
 depth.magFilter=depth.minFilter=T.NearestFilter;depth.name='Oxide reflected depth'
 target.depthTexture=depth
 mat.uniforms.reflectionDepth.value=depth
 const capture=mirror.onBeforeRender.bind(mirror)
 mirror.onBeforeRender=(renderer,scene,camera,geo,material,group)=>{
  capture(renderer,scene,camera,geo,material,group)
  const virtual=mirror.getReflectionCamera(camera),u=mat.uniforms
  u.worldFromClip.value.copy(virtual.projectionMatrix).invert().premultiply(virtual.matrixWorld)
  u.pixel.value.set(1/target.width,1/target.height)
  u.focal.value=target.height*.5*camera.projectionMatrix.elements[5]
 }
 mirror.renderOrder=-2;mirror.visible=false
 return mirror
}

/** A reflected eye projects the entire view through the mirror. A fixed
 * landscape target undersamples faces badly, especially in portrait. */
export function vanitySize(w:number,h:number,quality:'Low'|'High'|'Cinematic'){
 if(quality==='Low')return [1,1] as const
 const limit=quality==='High'?2_100_000:3_550_000
 const scale=Math.min(1.34,Math.sqrt(limit/(w*h)),4096/Math.max(w,h))
 return [Math.max(1,Math.floor(w*scale)),Math.max(1,Math.floor(h*scale))] as const
}

/** The washroom uses the inset vanity in place of the polished floor. */
export function vanityGlass(x:number){
 const glass=new Reflector(new T.PlaneGeometry(2.124,1.110),{
  color:0xadaaa6,textureWidth:1,textureHeight:1,multisample:0,clipBias:.001
 })
 glass.name='MIRROR-RETURN'
 glass.position.set(x,1.753,-9.544)
 glass.visible=false
 return glass
}
