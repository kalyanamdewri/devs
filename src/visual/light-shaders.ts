import {diffuserHaze} from './night'
// All intermediate targets are linear half floats. Only the display transform maps HDR
// radiance to display white. All sampling is deterministic at a fixed pose.
export const screenVertex='varying vec2 coord;void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}'
const header=`varying vec2 coord;
uniform vec2 pixel;
uniform sampler2D imageMap;
`
export const scatterDown=header+`
 uniform float selectBright;
 vec3 readTap(vec2 shift){
  vec3 c=texture2D(imageMap,coord+shift*pixel).rgb;
  float l=dot(c,vec3(.32,.58,.10));
  // Soft threshold, compress outliers only for the bloom pyramid.
  float energy=smoothstep(.37,1.44,l)*max(0.,1.-.4/(l+.001));
  return mix(c,c*energy/(1.+l*.065),selectBright);
 }
 void main(){
  vec3 c=readTap(vec2(-1.,1.))+readTap(vec2(1.,-1.))
        +readTap(vec2(-1.,-1.))+readTap(vec2(1.,1.));
  gl_FragColor=vec4(.25*c,1.);
 }
`
export const scatterUp=header+`
 uniform sampler2D wideMap;
 uniform float carry;
 void main(){
  vec2 a=vec2(pixel.x,0.),b=vec2(0.,pixel.y);
  vec3 wide=texture2D(wideMap,coord).rgb*4.;
  wide+=(texture2D(wideMap,coord-a).rgb+texture2D(wideMap,coord+a).rgb+
         texture2D(wideMap,coord-b).rgb+texture2D(wideMap,coord+b).rgb)*2.;
  wide+=texture2D(wideMap,coord-a-b).rgb+texture2D(wideMap,coord+a+b).rgb+
        texture2D(wideMap,coord-a+b).rgb+texture2D(wideMap,coord+a-b).rgb;
  gl_FragColor=vec4(mix(texture2D(imageMap,coord).rgb,wide*.0625,carry),1.);
 }`
const space=`
 uniform sampler2D sceneDepth;
 uniform vec2 planes;
 float rangeAt(vec2 uv){
  float z=texture2D(sceneDepth,uv).r;
  return planes.x/(1.-z*(1.-planes.x/planes.y));
 }
 float randomAt(vec2 p){
  return fract(52.982*fract(dot(p,vec2(.06711,.005837))));
 }
`
/** Recover slope from the closest depth neighbours and integrate short
 * hemispherical occlusion. A separate integral projects each view ray into
 * the stationary light frustum, only in the air of the exterior clearing. */
export const traceLight=header+space+diffuserHaze+`
 uniform vec4 inverseLens;
 uniform highp sampler2DShadow sunDepth;
 uniform vec3 sunInView;
 uniform mat4 viewToSun;
 uniform vec3 air;
 uniform float detail;
 vec3 rayAt(vec2 uv){return vec3((uv*2.-1.+inverseLens.zw)*inverseLens.xy,-1.);}
 vec2 gridCenter(vec2 uv){
  vec2 size=vec2(textureSize(sceneDepth,0));
  return (clamp(floor(uv*size),vec2(.0),size-1.)+.5)/size;
 }
 vec3 positionAt(vec2 uv){
  vec2 at=gridCenter(uv);
  return rayAt(at)*rangeAt(at);
 }
 vec3 tangentAt(vec2 at,vec3 p,vec2 offset){
  vec3 a=positionAt(at+offset)-p,b=p-positionAt(at-offset);
  return abs(a.z)<abs(b.z)?a:b;
 }
 float occlusion(vec3 p,float jitter){
  float depth=-p.z;
  if(depth>31.||depth<.059)return 1.;
  vec2 center=gridCenter(coord);
  vec3 u=tangentAt(center,p,vec2(pixel.x,0.)),v=tangentAt(center,p,vec2(0.,pixel.y));
  vec3 N=normalize(cross(u,v)+vec3(.0,.0,.000000001));
  float r=mix(.25,.64,smoothstep(.25,6.,depth));
  vec2 extent=min(vec2(.22),r*.5/(depth*inverseLens.xy));
  float a=jitter*6.283185;
  vec2 dir=vec2(sin(a),cos(a));
  float sum=0.;
  float steps=detail<.5?10.:17.;
  for(int i=0;i<17;i++){
   if(float(i)>=steps)break;
   float f=(float(i)+.68)/steps;
   vec2 screenPos=center+dir*extent*(.047+.953*f*f);
   vec3 delta=positionAt(screenPos)-p;
   float d2=dot(delta,delta)+.00001;
   float w=1.-smoothstep(.0001,r*r,d2);
   float signal=max(0.,dot(N,delta)*inversesqrt(d2)-.104);
   sum+=signal*w*smoothstep(.000001,.000094,d2);
   dir=mat2(-.7373689,.6754903,-.6754903,-.7373689)*dir;
  }
  return clamp(1.-sum*(2.57/steps)*(1.-smoothstep(14.,31.,depth)),.34,1.);
 }
 float shafts(vec3 ray,float depth,float jitter){
  if(nightAir>0.)return nightScattering(ray,depth,jitter,detail);
  if(air.x<.001)return 0.;
  float lengthOfRay=length(ray);
  float range=min(depth*lengthOfRay,air.y);
  vec3 slope=mat3(viewToSun)*(ray/lengthOfRay);
  vec3 start=viewToSun[3].xyz;
  float sum=0.;
  float steps=detail<.5?14.:24.;
  for(int i=0;i<24;i++){
   if(float(i)>=steps)break;
   float t=(float(i)+jitter)/steps*range;
   vec3 at=start+slope*t;
   float ok=step(.0,min(at.x,at.y))*step(max(at.x,at.y),1.);
   sum+=texture(sunDepth,at)*ok*exp(-t*air.z);
  }
  float mu=clamp(dot(normalize(ray),sunInView),-1.,1.);
  float phase=.42+.58*pow(max(0.,mu),2.)+2.11*pow(max(0.,mu),12.);
  return air.x*phase*sum*range/steps;
 }
 void main(){
  vec2 center=gridCenter(coord);
  float z=rangeAt(center);
  vec3 ray=rayAt(center);
  float seed=randomAt(gl_FragCoord.xy);
  gl_FragColor=vec4(occlusion(ray*z,seed),shafts(ray,z,seed),0.,z);
 }
`
export const displayTransform=`
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  float h=randomAt(gl_FragCoord.xy);
  float h2=randomAt(gl_FragCoord.yx*.37+1.);
  gl_FragColor.rgb+=(h+h2-1.)*mix(.018,.012,exterior)*grade;`
export const print=header+space+`
 uniform sampler2D scatter,screenField,glare;
 #ifdef NEGATIVE
  uniform vec3 lens;
 #endif
 uniform vec2 fieldPixel;
 uniform float grade,exterior,chamber;
 vec2 lighting(float z){
  // A depth-weighted tent across the half-resolution light integral. Prevent
  // bright air from leaking across tree trunks or wall silhouettes.
  vec2 sum=vec2(.0);float weight=0.;
  for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
   vec2 d=vec2(float(x),float(y));
   vec4 s=texture2D(screenField,coord+fieldPixel*d*.874);
   float diff=abs(s.w-z)/(.037+.023*z);
   float a=1./((1.+diff*diff)*(1.+dot(d,d)));
   sum+=s.rg*a;weight+=a;
  }
  return weight>.001?sum/weight:vec2(1.,0.);
 }
 void main(){
  vec3 c=max(vec3(0.),texture2D(imageMap,coord).rgb);
  float z=rangeAt(coord);
  vec2 light=lighting(z);
  float power=dot(c,vec3(.2126,.7152,.0722));
  float opacity=mix(light.x,1.,smoothstep(.28,.99,power));
  c*=opacity;
  c+=vec3(1.,.829,.563)*light.y;
  vec3 soft=texture2D(scatter,coord).rgb;
  vec3 bloom=soft*mix(vec3(.277,.232,.184),vec3(.229,.211,.19),exterior);
  vec2 q=(coord-.5)*1.76;
  float edge=1.-.252*smoothstep(.21,1.66,dot(q,q));
  vec3 graded=c*edge+bloom;
  // Veiling glare in the lens around the amber rails. The wide component
  // comes from actual highlight energy in this view, never simulated fog
  // in the gap. Read a lower level already present in the bloom pyramid.
  if(chamber>.001){
   vec3 shoulder=texture2D(glare,coord).rgb;
   float rise=dot(shoulder,vec3(.24,.68,.08));
   vec3 halo=soft*vec3(.156,.139,.068)+shoulder*vec3(.193,.133,.067);
   float scatterEnergy=.0137*rise/(.075+rise);
   float returnLight=.0024+.0016*smoothstep(4.2,24.,z);
   vec3 veil=vec3(.98,.67,.30)*(scatterEnergy+returnLight)*(1.-smoothstep(.064,.65,power));
   graded+=chamber*(halo+veil);
  }
  // Characteristic toe. Preserve separation in deep warm surfaces and
  // avoid a yellow wash in shaded foliage or skin.
  float toe=1.-smoothstep(.002,.135,power);
  vec3 low=mix(vec3(.91,.989,.95),vec3(.837,.995,1.124),exterior);
  graded=graded*mix(vec3(1.),low,toe)+vec3(.00065,.00232,.00161)*toe;
  graded=mix(graded,vec3(dot(graded,vec3(.244,.659,.097))),.021+.036*exterior);
  gl_FragColor=vec4(mix(c,graded,grade),1.);
  #ifdef NEGATIVE
   gl_FragColor.a=clamp(lens.y*(1.-lens.x/z),-lens.z,lens.z);
  #else
   ${displayTransform}
  #endif
 }`
