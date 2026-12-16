import * as T from 'three'
import {Reflector} from 'three/addons/objects/Reflector.js'
import {plan} from '../world/plan'
import {mesh,rng} from './kit'
import type {Preset} from './finishing'
const P=plan.bunker
export const solarFocus=new T.Vector3(0,2,18)
export const solarPosition=new T.Vector3(-80,55,29)
export const solarVector=solarPosition.clone().sub(solarFocus).normalize()

/** Gradual haze near the skyline and two distant banks of cloud.
 * Only sky pixels which survive early depth are evaluated. */
function turbulence(){
 const n=256,raw=new Uint8Array(4*n*n),random=rng(8206)
 for(let i=0;i<n*n;i++){
  raw[i*4]=random()*256
  raw[i*4+1]=random()*256
  raw[i*4+2]=random()*256
  raw[i*4+3]=255
 }
 const t=new T.DataTexture(raw,n,n)
 t.name='Sky turbulence'
 t.wrapS=t.wrapT=T.RepeatWrapping
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.generateMipmaps=true;t.needsUpdate=true
 return t
}
const atmosphere=`
 varying vec3 ray;
 uniform sampler2D field;
 uniform vec3 sunlight;
 uniform vec2 drift;
 uniform float detail;
 uniform float night;
 vec2 cloud(vec2 s){return texture2D(field,(s+vec2(.5))/256.).rg;}
 void main(){
  vec3 d=normalize(ray);
  float mu=dot(d,sunlight),h=max(.0,d.y),path=exp(-4.4*h);
  vec3 blue=vec3(.153,.329,.655)*(1.19+.245*mu*mu);
  vec3 mist=mix(vec3(.808,.892,1.02),vec3(1.47,1.096,.723),.32+.62*max(0.,mu));
  vec3 c=mix(blue,mist,path);
  vec2 p=d.xz*3.73/(h+.115)+drift;
  vec2 front=cloud(p*.386+vec2(5.,11.));
  mat2 knot=mat2(.74,-.6726,.6726,.74);
  p+=2.39*(front-.47);
  vec2 a=cloud(p*.97);
  vec2 b=cloud(knot*p*2.01+17.);
  vec2 e=cloud(p*4.34+6.);
  float v=.43*a.r+.25*b.g+.151*e.r+.169*front.g;
  if(detail>.5){
   v+=.051*cloud(p*10.86).g+.019*cloud(knot*p*24.91).r;
  }else{v+=.035;}
  float shore=smoothstep(.497,.697,v)*smoothstep(-.02,.23,h);
  float crest=smoothstep(.49,.61,v)*(1.-smoothstep(.56,.75,v));
  float cirrus=smoothstep(.54,.85,dot(cloud(knot*p*vec2(.42,3.08)+.235*front),vec2(.56,.44)))*.23;
  vec3 white=mix(vec3(.651,.714,.784),vec3(1.47,1.45,1.374),crest*.72+.21*front.r);
  c=mix(c,white,clamp(shore*.785+cirrus*.75,.0,1.));
  float l=max(mu,0.);
  float disk=smoothstep(.999969,.999991,mu);
  float warmth=.51*pow(l,3.)+1.031*pow(l,15.)+1.72*pow(l,99.);
  float spike=8.71*pow(l,1712.)+59.*disk;
  c+=vec3(1.,.772,.465)*warmth;
  c+=vec3(1.,.896,.724)*spike*(1.-.69*shore);
  if(night>.5){
   vec3 cool=mix(vec3(.0028,.0043,.0147),vec3(.0221,.033,.0571),path);
   float band=shore*.034+cirrus*.022+.021*pow(l,6.)+.041*pow(l,74.);
   c=cool+vec3(.42,.647,.891)*band;
  }
  gl_FragColor=vec4(c,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }
`
export function skyDome(root:T.Group){
 const field=turbulence(),wind=new T.Vector2()
 const mat=new T.ShaderMaterial({
  name:'Ridgeline daylight',side:T.BackSide,depthWrite:false,
  uniforms:{field:{value:field},drift:{value:wind},sunlight:{value:solarVector},detail:{value:1},night:{value:0}},
  vertexShader:`varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w*.999998;}`,
  fragmentShader:atmosphere
 })
 const dome=mesh(root,'SKY',new T.SphereGeometry(314,36,18),mat)
 dome.renderOrder=99;dome.frustumCulled=false
 return {dome,frame(time:number,low:boolean,night=false){
  wind.set(time*.0031,time*.00067)
  mat.uniforms.detail.value=low?0:1
  mat.uniforms.night.value=Number(night)
 },dispose(){field.dispose()}}
}

/** GR02, GR07 and GR10 show a broad reflected horizon. Material is unknown.
 * Treat it as a lightly weathered polished cap. Only an inspection camera
 * above the assembly renders this pass. */
export function roofReturn(parent:T.Group){
 const B=P.face-P.depth,D=B+P.roofLength,level=P.height+.024
 const shader={
  name:'Roof return',uniforms:{tDiffuse:{value:null},textureMatrix:{value:null},color:{value:null}},
  vertexShader:`
   uniform mat4 textureMatrix;
   varying vec4 project;varying vec3 wp;
   void main(){
    wp=(modelMatrix*vec4(position,1.)).xyz;
    project=textureMatrix*vec4(position,1.);
    gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
   }`,
  fragmentShader:`
   uniform sampler2D tDiffuse;
   varying vec4 project;varying vec3 wp;
   float hash(vec2 p){vec3 a=fract(p.xyx*vec3(.181,.1637,.155));a+=dot(a,a.zxy+13.67);return fract(a.x*(a.y+a.z));}
   float trail(vec2 p){
    vec2 a=floor(p),b=smoothstep(vec2(.0),vec2(1.),fract(p));
    return mix(mix(hash(a),hash(a+vec2(1,0)),b.x),mix(hash(a+vec2(0,1)),hash(a+1.),b.x),b.y);
   }
   void main(){
    vec3 view=normalize(cameraPosition-wp);
    vec2 uv=project.xy/project.w;
    float s=trail(wp.xz*vec2(.33,1.1)),b=trail(wp.xz*vec2(1.218,2.73));
    uv+=(vec2(s,b)-.5)*.00174;
    float rough=1.02+.75*s+.23*b;
    vec3 c=textureLod(tDiffuse,uv,rough).rgb;
    float v=pow(clamp(1.-abs(view.y),0.,1.),3.);
    // The rough film over the mirror returns a broader band of sky. Cap the
    // sharp sun glint so a tiny hot spot cannot light a whole coarse mip.
    vec3 overcast=textureLod(tDiffuse,uv,4.4).rgb;
    // Grazing views in GR10 carry a green cast in the broad horizon.
    // Let more of the red sky through above the ridge in GR02 and GR07.
    float green=1.-smoothstep(.08,.19,abs(view.y));
    vec3 reflected=min(c,vec3(4.77))*mix(vec3(.97,.993,.954),vec3(.61,.855,.784),green)*(.82+.28*v);
    reflected+=vec3(.31,.299,.245)*sqrt(clamp(overcast,vec3(0.),vec3(1.24)))*(.76+.61*s)*(1.-.44*green);
    // A low sky reflection lies over the dark trees on the mirror.
    // Keep the colour of the water-green glass at grazing incidence.
    reflected+=vec3(.247,.321,.271)*(.32+.68*green)*v;
    gl_FragColor=vec4(reflected,clamp(.61+.38*v,.0,.98));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 }
 const roof=new Reflector(new T.PlaneGeometry(2*P.shell-.56,D-B-.50),{textureWidth:706,textureHeight:396,clipBias:.0001,multisample:0,shader})
 roof.name='ROOF-RETURN';roof.rotation.x=-Math.PI/2
 roof.position.set(0,level,(B+D)/2);roof.visible=false
 const target=roof.getRenderTarget()
 target.texture.name='Roof and ridge mirror'
 target.texture.generateMipmaps=true
 target.texture.minFilter=T.LinearMipmapLinearFilter
 const mat=roof.material as T.ShaderMaterial
 mat.transparent=true;mat.depthWrite=false;mat.polygonOffset=true;mat.polygonOffsetUnits=-2
 parent.add(roof)
 let initialized=false
 return {mesh:roof,place:(eye:T.Vector3,preset:Preset)=>{
  roof.visible=eye.y>level+.02&&preset!=='Low'
  if(roof.visible)initialized=true
  if(initialized&&preset==='Low'){target.dispose();initialized=false}
 },dispose:()=>roof.dispose()}
}
