import * as T from 'three'
import {screenVertex,print,displayTransform} from './light-shaders'

const clamp=T.MathUtils.clamp
const maxDistance=160
export const focusBounds=[.20,maxDistance] as const
export const metres=(slider:number)=>focusBounds[0]*(maxDistance/focusBounds[0])**clamp(slider/1000,0,1)
export const sliderAt=(z:number)=>1000*Math.log(clamp(z,focusBounds[0],maxDistance)/focusBounds[0])/Math.log(maxDistance/focusBounds[0])

/** Thin lens on a 24 mm high film gate. The return value is the signed
 * circle radius at infinity, in pixels. Multiply by (1 - focus / depth)
 * at the sample. Negative means nearer than the plane of best focus. */
export function lensRadius(height:number,vertical:number,aperture:number,focus:number){
 if(!(aperture>0&&height>0&&vertical>0&&vertical<180&&focus>0))return 0
 const f=.012/Math.tan(vertical*Math.PI/360)
 return height*f*f/(.048*aperture*Math.max(.01,focus-f))
}

const frag=`
 varying vec2 coord;
 uniform sampler2D film;
 uniform vec2 pixel;
 uniform float grade,exterior,cap,preview;
 float randomAt(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
 const mat2 advance=mat2(-.7373689,.6754903,-.6754903,-.7373689);

 vec3 photograph(){
  vec4 base=texture2D(film,coord);
  float cone=base.a;
  // A foreground object can cover a sharp point beyond its silhouette.
  // Search three widening rings. Isolated subpixel detail is approximate.
  float radius=abs(cone);
  vec2 wave=vec2(.4531,.8915);
  for(int i=0;i<18;i++){
   float r=cap*(.079+.91*float(i)/17.);
   float nearDisc=-texture2D(film,coord+wave*pixel*r).a;
   if(nearDisc+1.5>r)radius=max(radius,nearDisc);
   wave=advance*wave;
  }
  if(radius<.72)return base.rgb;
  radius=min(cap,radius+.46);
  float taps=preview>.5?28.:mix(36.,118.,smoothstep(1.1,15.,radius));
  float theta=6.2831853*randomAt(gl_FragCoord.xy+94.);
  vec2 v=vec2(cos(theta),sin(theta));
  float pupil=max(1.,radius*radius/taps);
  vec4 nearSum=vec4(0.);
  vec4 farSum=vec4(0.);
  for(int i=0;i<118;i++){
   if(float(i)>=taps)break;
   float r=radius*sqrt((float(i)+.26)/taps);
   // A rounded nine blade iris. Keep the reflected highlights in HDR
   // until after the average, so small bright circles retain their energy.
   float blade=.952+.024*cos((theta+float(i)*2.3999632)*9.);
   vec2 uv=coord+pixel*v*r*blade;
   vec4 s=texture2D(film,uv);
   v=advance*v;
   float cover=1.-smoothstep(abs(s.a)-.65,abs(s.a)+.65,r);
   float mass=cover/max(pupil,s.a*s.a);
   if(s.a<-.61){
    nearSum+=vec4(s.rgb,1.)*mass;
   }else if(cone>0.){
    // Reject in-focus layers lying in front of the distant disc.
    float same=smoothstep(-.55,.85,s.a);
    farSum+=vec4(s.rgb,1.)*mass*same;
   }
  }
  vec3 sharp=base.rgb;
  if(farSum.w>.000001)sharp=mix(sharp,farSum.rgb/farSum.w,smoothstep(.65,1.75,cone));
  if(nearSum.w>.000001){
   float mask=clamp(nearSum.w*radius*radius/taps,0.,1.);
   mask=max(mask,smoothstep(.71,2.,-cone));
   sharp=mix(sharp,nearSum.rgb/nearSum.w,mask);
  }
  return sharp;
 }
 void main(){
  gl_FragColor=vec4(photograph(),1.);
  ${displayTransform}
 }
`
const depthRead=`
 varying vec2 coord;
 uniform sampler2D sceneDepth;
 uniform vec2 planes,uv;
 void main(){
  float z=texture2D(sceneDepth,uv).r;
  float m=planes.x/(1.-z*(1.-planes.x/planes.y));
  float mm=floor(min(161.,m)*1000.+.5);
  gl_FragColor=vec4(mod(mm,256.),mod(floor(mm/256.),256.),floor(mm/65536.),255.)/255.;
 }`

const quad=(fragmentShader:string,uniforms:Record<string,T.IUniform>)=>new T.ShaderMaterial({
 vertexShader:screenVertex,fragmentShader,depthTest:false,depthWrite:false,uniforms
})
type Pass=(program:T.ShaderMaterial,buffer:T.WebGLRenderTarget|null)=>void

/** Extra allocation exists only while a photograph uses an aperture. */
export class PhotoLens{
 aperture=0
 distance=3.4
 preview=false
 private film?:T.WebGLRenderTarget
 private dot?:T.WebGLRenderTarget
 private sample:T.ShaderMaterial
 private negative:T.ShaderMaterial
 private develop:T.ShaderMaterial
 constructor(positive:T.ShaderMaterial){
  const {planes,sceneDepth,grade,exterior}=positive.uniforms
  this.negative=quad('#define NEGATIVE\n'+print,{...positive.uniforms,lens:{value:new T.Vector3()}})
  this.develop=quad(frag,{film:{value:null},pixel:{value:new T.Vector2()},grade,exterior,cap:{value:0},preview:{value:0}})
  this.sample=quad(depthRead,{planes,sceneDepth,uv:{value:new T.Vector2()}})
 }
 get bytes(){return this.film?this.film.width*this.film.height*8:0}
 focus(u:number,v:number,renderer:T.WebGLRenderer,pass:Pass){
  // A single RGBA8 read only when the photographer taps or presses E.
  // Use actual view-space depth, including alpha-tested leaves. Translucent
  // glazing has no depth write, so the focus falls on the object beyond.
  this.dot??=new T.WebGLRenderTarget(1,1,{depthBuffer:false})
  this.sample.uniforms.uv.value.set(clamp(u,0,1),clamp(v,0,1))
  const bytes=new Uint8Array(4)
  const prior=renderer.getRenderTarget()
  try{
   pass(this.sample,this.dot)
   renderer.readRenderTargetPixels(this.dot,0,0,1,1,bytes)
  }finally{renderer.setRenderTarget(prior)}
  const mm=bytes[0]+256*bytes[1]+65536*bytes[2]
  this.distance=clamp(mm*.001,...focusBounds)
  return this.distance
 }
 draw(w:number,h:number,camera:T.PerspectiveCamera,pass:Pass){
  const c=lensRadius(h,camera.getEffectiveFOV(),this.aperture,this.distance)
  const cap=clamp(.025*h,10,32)
  this.film??=new T.WebGLRenderTarget(w,h,{type:T.HalfFloatType,depthBuffer:false})
  this.film.setSize(w,h)
  this.negative.uniforms.lens.value.set(this.distance,c,cap)
  pass(this.negative,this.film)
  const u=this.develop.uniforms
  u.film.value=this.film.texture
  u.cap.value=cap;u.preview.value=Number(this.preview)
  u.pixel.value.set(1/w,1/h)
  pass(this.develop,null)
 }
 reset(){
  this.aperture=0;this.preview=false
  this.develop.uniforms.film.value=null
  this.film?.dispose();this.film=undefined
  this.dot?.dispose();this.dot=undefined
 }
 dispose(){
  this.reset()
  this.sample.dispose();this.negative.dispose();this.develop.dispose()
 }
}
