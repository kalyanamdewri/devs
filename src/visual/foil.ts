import * as T from 'three'
import {plan} from '../world/plan'
import {tau} from './kit'

const R=plan.chamber.radius
const P=plan.chamber.centreY
const {sheetsX,sheetsY,cellsX,cellsY}=plan.chamber
const fold=(k:number,n:number)=>(k%n+n)%n
const sat=(x:number)=>Math.min(1,Math.max(0,x))
/** C07 shows a narrow double rail crossing a field of scalloped depressions.
 * Die spacing, foil variation, join thickness and the split of the two
 * highlights are estimates. Construction batches still follow the portal. */
function press(hash:(x:number,y:number)=>number){
 const size=512,nx=cellsX,ny=cellsY
 const z=new Float32Array(size*size)
 const seeds=Array.from({length:nx*ny},(_,i)=>[
  .27+(Math.floor(i/nx)%2)*.5+.47*(hash(i,3)-.5),
  .50+.455*(hash(i,17)-.5),.928+.072*hash(i,27)])
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  const u=x*nx/size+.051*Math.sin((y*4+x*2)*tau/size)+.016*Math.cos(y*17*tau/size)
  const v=y*ny/size+.046*Math.cos((y*2-x*5)*tau/size)+.013*Math.sin(x*18*tau/size)
  let a=99,b=99,gain=1
  for(let j=Math.floor(v)-1;j<=Math.floor(v)+1;j++)
   for(let i=Math.floor(u)-1;i<=Math.floor(u)+1;i++){
    const seed=seeds[fold(j,ny)*nx+fold(i,nx)]
    const d=(u-i-seed[0])**2+((v-j-seed[1])*nx/ny)**2
    if(d<a){b=a;a=d;gain=seed[2]}else if(d<b)b=d
   }
  const r=Math.sqrt(a),edge=Math.sqrt(b)-r
  // A narrow break between almost planar bottoms. Avoid a hard jump in
  // height across dies with different depth. Shared edges have zero lift.
  const ridge=edge/(.063+edge)
  const shape=1-Math.pow(2*r/(2*r+edge),1.51)
  z[y*size+x]=gain*(.057*shape+.943*Math.exp(-2.72*a))*(.797+.203*ridge)
 }
 const get=(x:number,y:number)=>z[fold(y,size)*size+fold(x,size)]
 const encoded=new Uint8Array(size*size*4)
 for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i++){
  const dx=get(x+1,y)-get(x-1,y),dy=get(x,y+1)-get(x,y-1)
  // A bounded arctangent slope preserves even the fast changes at the lip.
  encoded[i*4]=255*sat(.5+.295*Math.atan(5.7*dx))
  encoded[i*4+1]=255*sat(.5+.295*Math.atan(5.7*dy))
  encoded[i*4+2]=255*sat(z[i])
  encoded[i*4+3]=255*hash(i,17)
 }
 const map=new T.DataTexture(encoded,size,size)
 map.name='Pressed gold relief'
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true;map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter;map.anisotropy=4;map.needsUpdate=true
 return map
}

const mapping=`
 const vec2 pitch=vec2(${(2*R/sheetsX).toFixed(7)},${(2*R/sheetsY).toFixed(7)});
 const float datum=${P.toFixed(3)};
 varying vec3 wp,du,dv;
 varying vec2 st;
 uniform sampler2D relief;
 float coin(vec2 p){return fract(51.927*fract(dot(p,vec2(.35719,.13931))));}
 vec2 dieUV(vec2 sheet,vec2 uv){
  vec2 signs=step(vec2(.5),vec2(coin(sheet),coin(sheet.yx+4.46)))*2.-1.;
  return uv*signs+vec2(coin(sheet+.165),coin(sheet.yx-.381));
 }
`
const vertexShader=mapping+`
 attribute float pressed;
 void main(){
  mat4 m=modelMatrix*instanceMatrix;
  du=normalize(m[0].xyz);dv=normalize(m[1].xyz);
  wp=(m*vec4(position,1.)).xyz;
  vec3 p=wp-vec3(0.,datum,0.);
  st=vec2(dot(p,du),dot(p,dv))/pitch+vec2(.0,.5);
  if(pressed>.5){
   vec2 local=fract(st),edge=min(local,1.-local)*pitch;
   vec2 cut=min(uv,1.-uv);
   float border=smoothstep(.0,.028,min(min(edge.x,edge.y),min(cut.x,cut.y)));
   float d=textureLod(relief,dieUV(floor(st),local),0.).b;
   wp-=cross(du,dv)*(.021*d*border);
  }
  gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
 }`
const fragmentShader=mapping+`
 uniform float warmth;
 float sq(float x){return x*x;}
 float gaussian(float x){return exp(-x*x);}
 float peak(float x){return 1./(1.+x*x);}
 void main(){
  vec3 V=normalize(cameraPosition-wp);
  vec3 face=normalize(cross(du,dv));
  float inc=abs(dot(face,V));
  float d=length(cameraPosition-wp);
  float facing=smoothstep(.67,.99,inc);
  float across=smoothstep(11.,27.,d);
  vec2 local=fract(st),cell=floor(st);
  vec2 edge=min(local,1.-local)*pitch;
  float border=min(edge.x,edge.y);
  vec2 pattern=dieUV(cell,local);
  vec2 signXY=dieUV(cell,vec2(1.))-dieUV(cell,vec2(.0));
  vec2 xStep=dFdx(st)*signXY,yStep=dFdy(st)*signXY;
  // The apparent relief rapidly loses contrast across the gap. Band-limit
  // the normals by the footprint on the stamped sheet. Preserve the folds
  // on the jamb where parallax still resolves the recessed lips.
  float depth=smoothstep(6.2,28.,d);
  // East and west office bays light the facing leaves across the gap.
  // A strip reflected back towards the windows picks out smaller facets
  // than the oblique perimeter rail does along the dock.
  float lateral=abs(face.x)*smoothstep(.36,.84,inc)*
    gaussian(wp.z*.107)*gaussian((wp.y-datum-.15)*.266);
  float footprint=(.87+.86*depth+.17*(1.-inc))*(1.-.42*lateral);
  vec4 h=textureGrad(relief,pattern,xStep*footprint,yStep*footprint);
  vec2 slopes=(h.rg-.49804)*signXY;
  float wrinkle=texture2D(relief,st*vec2(5.1,4.1)).r-.5;
  float hair=texture2D(relief,st*vec2(1.45,7.67)).a-.5;
  float crease=(h.a-.5)*.095+.113*wrinkle+.036*hair;
  vec3 N=normalize(face+du*(slopes.x*2.29+crease)+dv*(slopes.y*2.42+.67*crease));
  vec3 R=reflect(-V,N);
  float vertical=1.-abs(face.y);
  float y=wp.y-datum;
  float height=y+.034*wrinkle;
  float verticalTilt=dot(N,dv);
  float ridge=clamp(.48+1.29*verticalTilt+.051*dot(N,du),.015,.99);
  float polish=smoothstep(.013,.987,ridge);
  // Light on the bottom arc is preserved even when the main reflected
  // ribbon is above eye level. C07 reads darker above each individual arc.
  float band=gaussian((height-1.85+.41*R.y)*.610);
  float arc=gaussian((height-2.13+2.43*R.y)*.57);
  float smoothBand=peak((height-1.44)*.684);
  float mid=gaussian((height-.27)*.47);
  float nearLight=.015+.063*smoothBand+.53*band;
  nearLight*=.35+.65*smoothstep(.24,1.48,height);
  float lobe=mix(5.4,1.55,smoothstep(-.3,1.93,height));
  float glint=(.51*band+.38*arc+.59*mid)*pow(polish,lobe);
  float oblique=(nearLight*(.196+1.14*polish)+glint)*(.23+.77*smoothstep(-1.75,.81,height));
  oblique+=.095*mid*pow(ridge,4.15);
  oblique*=.13+.87*smoothstep(-2.61,-.35,height);
  // Soft return of the lower lamps on the opposite face. Keep it strongest
  // directly across from the occupied volume, fading towards the corners.
  float spine=abs(dot(wp,du));
  float scatter=(.17+.83*gaussian(spine*.067))*(.18+.82*pow(polish,1.35));
  oblique+=.038*scatter*gaussian((height+2.27-.42*R.y)*.419);
  oblique+=.061*gaussian((height+2.11)*.51)*pow(polish,4.43);
  // Approximate the solid angle of the rail across the gap. A second,
  // wider reflection is strongest across the occupied window level.
  float axis=max(facing*facing*facing,across);
  float edgeFade=1.-smoothstep(13.4,18.46,min(abs(wp.x),abs(wp.z)));
  float straight=(.16+1.34*polish)*(.021+.94*mid)*(.55+.45*edgeFade);
  straight+=.69*gaussian((height+.46+3.96*R.y)*.61)*(.11+polish);
  straight+=.34*gaussian((height-.64)*.95)*(.67+polish);
  straight*=.24+.76*gaussian((height-.44)*.433);
  oblique+=.057*peak((height+1.31)*1.04)*(.151+1.53*polish);
  // The low part of the opposite wall catches the return from the dock.
  // Let its small folds read through the car along with the darker bands.
  straight+=.207*peak((height+1.56)*.67)*(.12+polish);
  straight+=.29*scatter*gaussian((height+1.29)*.47);
  straight+=.481*gaussian((height+1.82)*.38)*gaussian(spine*.154)*(.62+.54*polish);
  float light=mix(oblique,straight,axis);
  // Lower magnetic array, dark top returns and a weak secondary belt.
  light+=.052*gaussian((abs(y)-9.8)*.24)*(.15+1.25*polish);
  light+=.037*gaussian((height+13.1)*.31)*(.15+1.67*polish);
  light*=.868+.274*h.b+.158*wrinkle+.31*crease;
  float deck=.012+.083*gaussian((length(wp.xz)-12.04)*.32)*(.27+1.65*polish);
  light=mix(deck,light,vertical);
  float wash=gaussian(height*.17)*(.009+.021*across);
  light=mix(light,.85*light+gaussian(height*.32)*.159,depth*vertical*.76);
  float glow=light+wash+.0022;
  float flash=gaussian((height-.58+5.8*R.y)*.521)*(.22+.78*polish);
  // The reflected source runs along the upper shoulder of each depression.
  // Avoid lifting the recess itself when a bright source turns into view.
  float skim=smoothstep(.35,.74,ridge+.27*wrinkle-.59*dot(N,du)*R.x);
  float bright=.011+.091*mid+.097*polish+1.105*flash;
  float facet=skim*skim*(1.86+3.21*polish);
  glow=mix(glow,glow*(.415+.77*skim)+bright+facet,lateral);
  vec3 leaf=mix(vec3(.926,.483,.085),vec3(1.,.612,.116),smoothstep(.02,.49,glow));
  leaf=mix(leaf,vec3(1.,.727,.186),smoothstep(.32,1.96,glow));
  vec3 color=leaf*glow;
  // Parallel rolled seams. World-space width with a derivative guard avoids
  // a high-contrast grid or a moving line in distant rows of gold.
  float aa=clamp(fwidth(border),.0007,.037);
  float join=1.-smoothstep(.019-aa*.46,.020+aa*.46,border);
  float lip=gaussian((border-.009)/(.003+aa*.48));
  float seal=(.032+.88*lip+.055*float(border<.003))*smoothBand*(.33+.67*smoothstep(-2.9,-.24,height));
  vec3 trim=vec3(.99,.706,.244)*seal;
  color=mix(color,trim,join*(1.-smoothstep(.012,.052,aa))*.96);
  gl_FragColor=vec4(color*warmth,1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
 }`

export function foil(hash:(x:number,y:number)=>number,stamp?:T.DataTexture){
 const exposure={value:1},map=stamp??press(hash)
 const make=(count:number)=>{
  const p=new T.PlaneGeometry(1,1,count,count)
  p.setAttribute('pressed',new T.Float32BufferAttribute(new Float32Array((count+1)**2).fill(count>1?1:0),1))
  p.computeBoundingSphere()
  return p
 }
 const mat=new T.ShaderMaterial({name:'Hand-formed leaf',vertexShader,fragmentShader,
  uniforms:{relief:{value:map},warmth:exposure}})
 return {mat,exposure,detail:make(32),coarse:make(1)}
}
