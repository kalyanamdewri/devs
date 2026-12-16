import * as T from 'three'
import {cabinHalf,plan} from '../world/plan'
import {extend} from './local'

const {cheekTop,returnDepth,side,sealInset}=plan.pod
// Coordinates live in the car, using its travelling centre. The visible
// header is divided into different widths at each end. A ray from inside
// the car may reach the opposite header via either cheek or the roof.
// No source photographs, extra cameras, or copied images are involved.
const edge=[cabinHalf-cheekTop-.015,-cabinHalf+returnDepth+.015]
const width=[1.4,(side-.501)/2]
const pair=(v:number[])=>'vec2('+v.map(f=>f.toFixed(5)).join(',')+')'

export function reflectedHeaders(glass:T.ShaderMaterial,deck:T.MeshStandardMaterial){
 const origin={value:0},warm={value:new T.Color()}
 glass.uniforms.carCentre=origin
 glass.uniforms.headerTint=warm
 // Keep office, gate and screen laminates on the cheaper program.
 glass.fragmentShader='uniform float carCentre;uniform vec3 headerTint;\n'+glass.fragmentShader.replace(
   'float polish=',`
   // A reflection in the far pane can be seen through the near one.
   // Do not reflect a lamp behind the reflecting surface.
   if((abs(norm.x)>.98 && (cameraPosition.x-w.x)*w.x<0.)||
      (abs(norm.y)>.98 && w.y>cameraPosition.y)){
    vec2 faces=${pair(edge)};
    vec2 spans=${pair(width)};
    vec2 t=(faces-vec2(w.z-carCentre))/(abs(bounce.z)>.0001?bounce.z:.0001);
    vec2 x=vec2(w.x)+t*bounce.x;
    vec2 y=vec2(w.y)+t*bounce.y;
    vec2 blur=clamp(fwidth(x)+fwidth(y),vec2(.011),vec2(.09));
    vec2 extent=max(abs(x)-spans,abs(y-vec2(3.062))-.1335);
    vec2 lamp=step(vec2(.005),t)*(1.-smoothstep(-blur,blur,extent));
    vec2 bars=abs(fract(x/vec2(.945,.627)+vec2(0.,.5))-.5)*vec2(.945,.627);
    vec2 dividers=smoothstep(.012-blur*.34,.021+blur*.34,bars);
    float imageWeight=dot(lamp*dividers,vec2(.35,.67));
    // Looking up at the thin horizontal lamination, the header seen
    // nearly head-on in C09 is much fainter than its echo in the side.
    imageWeight*=1.-.968*abs(norm.y)*smoothstep(.39,.89,abs(bounce.z));
    float glint=(.36+.64*pow(1.-facing,2.))*imageWeight;
    vec3 numerator=reflectance*op+headerTint*glint;
    op=min(.92,op+.29*imageWeight);
    reflectance=numerator/max(op,.001);
   }
   float polish=`)
 glass.needsUpdate=true
 // Rough vinyl preserves broad highlights. Mirror the same diffusers
 // and the low status lights in the deck with a widening footprint.
 const status={value:new T.Color()}
 extend(deck,'vinyl-returns',shader=>{
  shader.uniforms.headerTint=warm
  shader.uniforms.lowLamp=status
  shader.vertexShader='varying vec3 cabinVec,cabinP;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   cabinP=position;
   cabinVec=vec3(modelMatrix*vec4(position,1.))-cameraPosition;`)
  shader.fragmentShader='varying vec3 cabinVec,cabinP;uniform vec3 headerTint,lowLamp;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   // On the upper skin the local Y is about 11 mm. Drop the edge bevel.
   if(cabinP.y>.0095 && cabinVec.y<0.){
    vec3 b=normalize(cabinVec)*vec3(1.,-1.,1.);
    float k=b.z>0.?0.:1.;
    float z=mix(${edge[0].toFixed(5)},${edge[1].toFixed(5)},k);
    float reach=(z-cabinP.z)/(abs(b.z)>.0001?b.z:.0001);
    vec2 p=vec2(cabinP.x,0.)+b.xy*reach;
    float h=abs(p.y-3.062);
    float w=mix(${width[0].toFixed(5)},${width[1].toFixed(5)},k);
    float blur=.134+.089*max(0.,reach);
    float f=step(.01,reach)*(1.-smoothstep(w-blur,w+blur,abs(p.x)));
    float c=exp(-h*h/(blur*blur));
    float mirror=.027+.21*pow(1.-b.y,3.);
    outgoingLight+=headerTint*f*c*mirror;
    float foot=mix(${(cabinHalf-sealInset[0]-.08).toFixed(5)},${(-cabinHalf+sealInset[1]+.08).toFixed(5)},k);
    float r=(foot-cabinP.z)/(abs(b.z)>.0001?b.z:.0001);
    vec2 q=vec2(cabinP.x,0.)+b.xy*r;
    vec2 d=vec2(abs(q.x)-1.39,q.y-.251)/vec2(.061,.32);
    float markers=step(.01,r)*exp(-dot(d,d));
    outgoingLight+=lowLamp*markers*.154;
    // Edge reception from the luminous wall on either open side.
    float edge=pow(clamp(abs(cabinP.x)/1.8,0.,1.),4.);
    float direct=1.-smoothstep(.02,.38,max(cabinP.z-${edge[0].toFixed(5)},${edge[1].toFixed(5)}-cabinP.z));
    outgoingLight+=direct*vec3(.158,.084,.018)*edge;
   }
   #include <opaque_fragment>`)
 })
 return (z:number,header:T.Color,indicator:T.Color)=>{
  origin.value=z
  warm.value.copy(header).multiplyScalar(.67)
  status.value.copy(indicator)
 }
}
