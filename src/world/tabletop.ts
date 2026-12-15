/**
 * Two original views of the same experiment. Scale and motion belong to the
 * isolated replay scene. Neither the mechanism nor these props are set claims.
 */
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {Batch,box,group,mesh,metal,plane} from '../visual/kit'

const {PI,sin,cos,atan2,hypot}=Math
const reach=.98,offset=.225,hinge=1.34,radius=.124,pitch=.25
const span=hypot(reach,offset),tilt=atan2(offset,reach)
const rest=(i:number)=>(i-2)*pitch
const rounded=(w:number,h:number,d:number,r:number)=>new RoundedBoxGeometry(w,h,d,1,r)
const record=(id:string)=>'REPLAY/'+id

/** A turned bushing, crimp, filament, clamp and pin on a single line.
 * Local +Y is the bridge axle and local -Y the center of the sphere. */
function suspension(){
 const L=span
 const shape=[
  [.007,0,.26],[.007,.112,.31],[.014,.121,.23],[.014,.127,.89],
  [.012,.129,.88],[.012,.134,.49],[.009,.137,.83],[.009,.154,.79],
  [.006,.157,.53],[.004,.161,.28],[.0032,.163,.15],[.0032,L-.047,.15],
  [.005,L-.046,.52],[.005,L-.043,.69],[.007,L-.041,.71],[.007,L-.029,.87],
  [.008,L-.027,.56],[.008,L-.012,.46],[.009,L-.008,.84],[.009,L,.68]
 ]
 const geo=new T.LatheGeometry(shape.map(([r,h])=>new T.Vector2(r,h-L*.5)),12)
 const tint=new Float32Array(geo.attributes.position.count*3)
 for(let i=0;i<tint.length/3;i++){
  const c=shape[i%shape.length][2]
  tint.set([c*1.08,c,c*.88],i*3)
 }
 geo.setAttribute('color',new T.BufferAttribute(tint,3))
 return geo
}

function cradle(scene:T.Scene,b:Batch,paint:Paint){
 const {patina,brass,wire,steel,lace}=paint
 box(scene,'Plinth',paint.ebony,0,.063,0,1.85,.098,.71,.013)
 box(scene,'Plinth inlay',brass,0,.05,0,1.852,.006,.712,.0021)
 box(scene,'Plinth foot',patina,0,.012,0,1.795,.024,.659,.007)
 const posts=new T.CylinderGeometry(.021,.024,1.193,24)
 const rail=rounded(1.59,.036,.048,.008)
 const plate=rounded(.052,.039,.058,.008)
 for(const z of [-offset,offset]){
  const side=Math.sign(z)
  b.put(rail,brass,record('Bridge.'+z),0,1.378,z)
  b.box(record('Rib.'+z),patina,0,1.380,z+side*.0241,1.55,.002,.0008)
  for(const x of [-.77,.77]){
   const tag=z+'.'+x
   b.put(posts,brass,record('Stanchion.'+tag),x,.749,z)
   for(const [j,[y,r,h,m]] of ([
    [.118,.045,.012,patina],[.128,.042,.009,brass],[.146,.034,.029,brass],
    [.158,.035,.004,patina],[.166,.028,.013,brass],
    [1.332,.026,.009,patina],[1.343,.031,.016,brass],
    [1.356,.035,.014,brass],[1.398,.021,.006,patina],[1.402,.014,.006,brass],
   ] as const).entries()){
    b.cyl(record('Recess.'+tag+'.'+j),m,x,y,z,r,h)
   }
   b.box(record('Slot.'+tag),patina,x,1.405,z,.013,.001,.002)
  }
  for(let i=0;i<5;i++){
   const x=rest(i),tag=i+'.'+side
   b.put(plate,patina,record('Clamp.'+tag),x,1.377,z)
   b.cyl(record('Pivot.'+tag),brass,x,hinge,z,.014,.056,PI/2)
   b.cyl(record('Nut.'+tag),patina,x,hinge,z+side*.029,.010,.004,PI/2)
   b.cyl(record('Axle.'+tag),brass,x,hinge,z+side*.032,.005,.0028,PI/2)
   for(const sign of [-1,1])b.box(record('Fork.'+tag+'.'+sign),brass,
    x,1.35,z+sign*.019,.026,.042,.008)
  }
 }
 const sphere=new T.SphereGeometry(radius,56,40),line=suspension()
 const bobs:T.Group[]=[]
 for(let i=0;i<5;i++){
  const g=group('BOB-'+i,scene,rest(i),hinge,0)
  mesh(g,record('Steel.'+i),sphere,steel,0,-reach,0)
  for(const side of [-1,1]){
   const filament=mesh(g,record('Suspension.'+i+'.'+side),line,wire,0,-reach*.5,side*offset*.5)
   filament.rotation.x=side*tilt
  }
  bobs.push(g)
 }
 // Four recessed brass seats sit under the frame feet.
 for(const x of [-.77,.77])for(const z of [-offset,offset]){
  b.cyl(record('Seat.'+x+'.'+z),lace,x,.1123,z,.051,.0012)
 }
 return bobs
}

function volumes(b:Batch,m:Paint){
 const cover=rounded(1.035,.007,.697,.003),pages=rounded(.997,.052,.665,.004)
 const fold=new T.CylinderGeometry(.032,.032,.693,12)
 const jackets=[0x493028,0x7e5342,0x243036]
 for(let i=0;i<3;i++){
  const angle=.18-.17*i,x=-1.695+.018*i,z=-.401-.036*i,y=.033+.066*i
  const at=(u:number,v:number)=>[x+u*cos(angle)+v*sin(angle),z-u*sin(angle)+v*cos(angle)]
  b.put(pages,m.pages,record('Pages.'+i),x,y,z,1,1,1,angle,0,0,[0xbaa277,0xe4c89c,0xc8af86][i])
  for(const side of [-1,1])b.put(cover,m.book,record('Bound notebook.'+i+'.'+side),
    x,y+.0295*side,z,1,1,1,angle,0,0,jackets[i])
  const [sx,sz]=at(-.485,0)
  b.put(fold,m.book,record('Spine.'+i),sx,y,sz,1,1,1,angle,PI/2,0,jackets[i])
  const [hx,hz]=at(-.429,0)
  b.box(record('Joint.'+i),m.patina,hx,y+.033,hz,.009,.0015,.673,angle)
  // Short, irregular groups of signatures along the fore edge.
  for(let j=0;j<5;j++){
   const [u,v]=at(.499+.00035*(j%2),0)
   b.box(record('Signature.'+i+'.'+j),m.pages,u,y-.020+j*.010,v,.0018,.006,.654,angle,0,0,
     j%2===0?0xaf9675:0xd2b186)
  }
 }
}

function windowBay(scene:T.Scene,b:Batch,m:Paint){
 box(scene,'Table',m.walnut,0,-.106,0,11,.212,6.6,.008)
 plane(scene,'Window',m.sky,0,2.02,-2.53,6.09,3.75)
 box(scene,'Sill',m.casing,0,.142,-2.308,6.38,.284,.518,.014)
 b.box(record('Reveal'),m.patina,0,.289,-2.305,6.48,.015,.534)
 b.box(record('Track'),m.brass,0,.302,-2.294,6.19,.012,.019)
 for(let i=-4;i<=4;i+=2){
  const x=i*.758
  b.box(record('Mullion.'+i),m.casing,x,1.92,-2.454,.036,3.27,.092)
  b.box(record('Window line.'+i),m.patina,x,1.92,-2.402,.012,3.25,.017)
 }
 const slat=rounded(6.05,.017,.147,.005)
 for(let k=0;k<8;k++){
  const y=1.603+k*.129
  b.put(slat,m.casing,record('Louvres.'+k),0,y,-2.292,1,1,1,0,-.34)
 }
 for(const x of [-2.62,-1.19,1.19,2.62])
  b.box(record('Blind tape.'+x),m.book,x,2.072,-2.214,.012,.986,.005,0,0,0,0x523e32)
 // Gathered wool at both limits of the bay. Geometry casts alternating
 // strips of reflected light into the deep end of the room.
 const folded=new T.PlaneGeometry(4.2,4,172,2)
 const p=folded.attributes.position
 for(let i=0;i<p.count;i++){
  const x=p.getX(i),y=p.getY(i),a=18*x+.29*sin(8*x)+y*.084*sin(x*5)
  p.setZ(i,.084*cos(a)+.016*sin(2*a)+.014*cos(3*x))
 }
 folded.computeVertexNormals()
 for(const side of [-1,1])mesh(scene,record('Drape.'+side),folded,m.drape,5.06*side,2,-2.12)
}

// The apparatus is the only animated subject in this small room. Resolve its
// contacts and the sharp part of its reflections from the five actual centers,
// without a second scene traversal or a cubemap rebuild during playback.
const roomGLSL=`
 varying vec3 replayPoint;
 uniform vec3 centers[5];
 uniform float cold;
 float sq(float x){return x*x;}
 float hash2(vec2 p){
  vec3 s=fract(p.xyx*vec3(.1031,.103,.0973));
  s+=dot(s,s.yzx+33.33);
  return fract((s.x+s.y)*s.z);
 }
 float soft(vec2 p){
  vec2 i=floor(p),f=fract(p);
  f=f*f*(3.-2.*f);
  return mix(mix(hash2(i),hash2(i+vec2(1.,0.)),f.x),
    mix(hash2(i+vec2(0.,1.)),hash2(i+vec2(1.,1.)),f.x),f.y);
 }
 float boxDist(vec2 d,vec2 halfExtent){
  vec2 v=abs(d)-halfExtent;
  return length(max(v,vec2(0)))+min(max(v.x,v.y),0.);
 }
 vec2 throwDir(){return vec2(mix(.69,-.53,cold),1.23);}
 vec3 daylight(){return mix(vec3(1.,.678,.379),vec3(.41,.659,1.),cold);}
 vec3 ambient(){return mix(vec3(.52,.393,.232),vec3(.164,.266,.432),cold);}
`
const forestGLSL=`
 // Layered distant conifers seen through the diffusing glass of the bay.
 // Far branches break up the light instead of cutting a second sharp grid.
 vec3 glassLight(vec2 p){
  float glow=exp(-.447*sq(p.x-mix(-1.66,1.45,cold))-.624*sq(p.y-1.565));
  float sky=smoothstep(.25,1.69,p.y);
  float haze=sky+.185*soft(p*2.6)+.082*soft(p*7.92);
  vec3 alpine=mix(vec3(.156,.145,.118),vec3(.048,.099,.142),cold);
  vec3 air=daylight()*(.493+.628*glow);
  vec3 color=mix(alpine,air,haze);
  for(int i=0;i<3;i++){
   float k=float(i);
   float depth=.726+.564*k;
   vec2 q=p*vec2(3.39/depth,2.01/depth)+vec2(k*3.71,2.381*k);
   float j=floor(q.x);
   float seed=hash2(vec2(j,k));
   float x=fract(q.x)-.29-.407*seed+.018*sin(q.y*.83+9.01*seed);
   float trunk=.029+.122*hash2(vec2(k+3.64,j));
   float defocus=.077+.046*(2.-k);
   float stem=1.-smoothstep(.0,trunk+defocus,abs(x));
   float distance=smoothstep(.034,.434,abs(x));
   float y=q.y+.783*distance+23.761*seed;
   float canopy=soft(q*vec2(4.13,6.17))*.321+soft(vec2(x*1.567,y*1.111))*.687;
   float gap=smoothstep(.162,.792,canopy);
   vec3 bark=mix(alpine*.572,air,.036+.159*seed);
   float face=(.754+seed*.252)*stem;
   float filigree=(.13+.483*gap)*(1.-.349*sky);
   float pen=1.-smoothstep(.0,.16+seed*.166,abs(x-.25-.067*sin(y*1.316)));
   vec3 tone=mix(bark,alpine,.752*pen);
   color=mix(color,tone,max(face,filigree)*(.773+.093*k));
  }
  // Sunlight scattered around the distant canopy, filtered into small disks.
  vec2 grid=p*vec2(18.,19.);
  float seed=hash2(floor(grid));
  vec2 delta=fract(grid)-.282-.376*vec2(seed,hash2(floor(grid)+21.13));
  float scatter=(1.-smoothstep(.027,.172+.161*seed,length(delta)))*smoothstep(.779,.971,seed);
  float halo=(.723+.053*soft(p*32.))*glow;
  float softness=exp(-sq((p.x-mix(-1.59,1.45,cold))*3.23)-sq((p.y-1.565)*3.62));
  color+=daylight()*(.532*halo+.726*softness+scatter*(.011+.061*glow));
  float bead=1.-smoothstep(.0,.094,abs(fract(p.x/1.516+.5)-.5));
  float falloff=(.673+.327*smoothstep(.32,1.113,p.y))*(.836+.164*sky);
  return (color*(1.-bead*.183)*falloff+ambient()*.042);
 }
`
const lightGLSL=`
 vec3 returnLight(vec3 p,vec3 d){
  float side=abs(d.z);
  float t=(2.47-p.z*sign(d.z))/max(.002,side);
  vec2 w=p.xy+t*d.xy;
  float edge=1.-smoothstep(-.029,.065,boxDist(w-vec2(0.,1.879),vec2(3.048,1.581)));
  float bars=.41+.59*smoothstep(.002,.094,abs(fract(w.x/1.516+.5)-.5));
  float louvers=smoothstep(1.47,1.92,w.y)*(.458+.173*cos(w.y*48.7));
  vec3 glow=edge*bars*(1.-.76*louvers)*daylight();
  float lit=.353+.647*smoothstep(.32,1.36,w.y);
  float irradianceMask=exp(-.354*sq(w.x-mix(-1.539,1.475,cold))-.52*sq(w.y-1.64));
  vec3 color=glow*lit*(.47+2.18*irradianceMask)*mix(1.,.86,cold);
  if(d.z>0.){
   // The darker wall behind the camera has a pair of broad indirect returns.
   float panel=1.-smoothstep(-.131,.128,boxDist(w-vec2(-1.63,1.66),vec2(.72,1.24)));
   float strip=1.-smoothstep(-.08,.082,boxDist(w-vec2(1.151,1.78),vec2(.24,1.288)));
   float lintel=1.-smoothstep(-.058,.085,boxDist(w-vec2(.15,3.43),vec2(2.68,.112)));
   float cove=.24+.76*smoothstep(.23,2.72,w.y);
   float dividers=.25+.75*smoothstep(.008,.148,abs(fract((w.x+1.59)/.69)-.5));
   float bounce=exp(-sq((w.x+.121)*1.38)-sq((w.y-2.89)*.769));
   vec3 ceiling=mix(vec3(.327,.357,.39),vec3(.255,.409,.562),cold);
   color=.014*ambient()+cove*daylight()*(2.08*panel*dividers+.943*strip+.367*lintel)
    +.629*ceiling*bounce;
  }
  vec3 wood=ambient()*(.062+.136*smoothstep(.01,.81,-d.y))*(.38+.62*abs(d.z));
  float horizon=smoothstep(-.033,.027,d.y+p.y*side/2.474);
  return mix(wood,color+ambient()*.034,horizon);
 }
`
const steelGLSL=`
 vec3 steelLight(vec3 p,vec3 d,vec3 n){
  vec3 reflected=returnLight(p,d);
  vec3 silver=mix(vec3(.965,.879,.757),vec3(.717,.811,.934),cold);
  // Intersect the real rectangular footprint of the lacquered plinth.
  float t=(p.y-.112)/max(.001,-d.y);
  vec2 hit=p.xz+d.xz*t;
  float base=1.-smoothstep(-.024,.022,boxDist(hit,vec2(.925,.355)));
  float toe=smoothstep(.185,.322,abs(hit.y));
  vec3 table=mix(ambient()*.015,daylight()*.131,toe);
  table+=.053*daylight()*smoothstep(.17,.288,abs(hit.x));
  reflected=mix(reflected,table,base);
  float nearest=12.,occlusion=1.;
  for(int i=0;i<5;i++){
   vec3 to=centers[i]-p;
   float d2=dot(to,to),q=dot(to,d),b=d2-q*q;
   if(d2<.01544||q<.0001)continue;
   if(q<nearest&&b<.0161){
    float k=sqrt(max(0.,.015376-b));
    vec3 local=(d*(q-k)-to)/.124;
    vec3 ray=reflect(d,normalize(local));
    float mask=1.-smoothstep(.0141,.0161,b);
    reflected=mix(reflected,.77*returnLight(centers[i],ray),mask);
    nearest=q;
   }
   occlusion*=1.-.513*(1.-smoothstep(.015,.047,d2));
  }
  // Four uprights bracket the spheres and track their travel.
  for(int k=0;k<4;k++){
   vec2 axis=vec2(k%2==0?-.77:.77,k<2?-.225:.225)-p.xz;
   float dist=dot(axis,d.xz)/max(.001,dot(d.xz,d.xz));
   float y=p.y+d.y*dist;
   if(dist<0.||dist>nearest||y<.112||y>1.398)continue;
   float miss=length(axis-d.xz*dist);
   float shine=.462+.8*exp(-sq((miss-.014)*293.));
   reflected=mix(reflected,vec3(.802,.422,.145)*shine,1.-smoothstep(.017,.028,miss));
  }
  float sheen=smoothstep(-.054,.11,d.y)*(.16+.84*max(.0,d.y));
  silver+=sheen*vec3(.192,.214,.385);
  reflected=mix(reflected,reflected*silver,.483);
  float rim=pow(1.-clamp(dot(n,normalize(cameraPosition-p)),0.,1.),5.);
  return (reflected*(1.14+.29*rim)+(.009+.043*sheen)*silver)*occlusion;
 }
`
const contactGLSL=`
 // Finite soft shadow on each receiving surface. The same ray stops at
 // the plinth top or reaches the lower wood as its moving source swings out.
 float penumbra(vec3 p){
  float s=1.;
  for(int i=0;i<5;i++){
   vec3 q=centers[i]-p;
   vec2 a=q.xz+throwDir()*q.y;
   float gap=max(.01,q.y-.124);
   float broad=.123+gap*.469;
   float scatter=dot(a,a)/sq(broad);
   float contact=dot(q.xz,q.xz)/sq(.105+gap*.29);
   s*=1.-(.547*exp(-scatter)+.814*exp(-contact))/(1.+gap*1.54);
  }
  return s;
 }
`
const glossGLSL=`
 float gloss(vec3 p,vec3 ray){
  float reflected=0.;
  for(int i=0;i<5;i++){
   vec3 q=centers[i]-p;
   float z=max(0.,dot(q,ray));
   float miss=sqrt(max(0.,dot(q,q)-z*z));
   float f=smoothstep(.0,.21,z);
   float clip=1.-smoothstep(.092,.18+.056*z,miss);
   reflected+=f*clip*(.092+.53*exp(-sq((miss-.081)*36.)))/(1.+1.61*z);
  }
  return min(1.,reflected);
 }
`
const walnutGLSL=`
 vec3 timber(vec3 p,vec3 ray,vec3 under){
  vec2 k=p.xz;
  // Longitudinal walnut fibers, with pore sizes filtered at grazing incidence.
  float slow=soft(k*vec2(.96,6.81));
  float v=k.y+.018*sin(1.9*k.x+4.*k.y)+.013*slow;
  float bands=soft(vec2(k.x*2.613,v*49.));
  float pores=soft(vec2(k.x*4.2,v*196.));
  float fibre=sin(v*750.+8.44*bands)*(1.-smoothstep(.002,.012,fwidth(v)));
  float grain=.759+.266*bands+.259*(pores-.5)+.041*fibre+.153*slow;
  // Light through the bay and a wider penumbra around the standing frame.
  float x=k.x-(k.y+2.471)*throwDir().x/throwDir().y;
  float direct=1.-smoothstep(2.41,3.36,abs(x));
  float section=mix(.42,1.,smoothstep(.039,.29,abs(fract(x/1.516+.5)-.5)));
  float blind=.48+.52*smoothstep(.116,.41,abs(fract(((k.y+2.47)/1.23-1.6)/.129+.5)-.5));
  float foot=boxDist(k,vec2(.899,.331));
  float shade=smoothstep(-.23,.069,boxDist(k-.095*throwDir(),vec2(.946,.386)));
  float edge=smoothstep(-.018,.075,foot);
  float book=boxDist(k+vec2(1.68,.417),vec2(.54,.37));
  float cover=smoothstep(-.14,.079,book);
  float close=(.064+.936*edge)*(.046+.954*cover)*(.151+.849*shade);
  float falloff=.33+.67*exp(-.232*sq(k.x-mix(-.313,.338,cold)));
  float irradianceMask=.5+.5*soft(k*vec2(1.96,1.7));
  vec3 wood=mix(vec3(.332,.156,.068),vec3(.202,.178,.177),cold);
  // Four projected feet and posts, expanding in penumbra with height.
  float postShade=1.;
  vec2 dir=normalize(throwDir());
  for(int i=0;i<4;i++){
   vec2 delta=k-vec2(i%2==0?-.77:.77,i<2?-.225:.225);
   float along=dot(delta,dir);
   float reach=.021+.161*max(.0,along);
   float across=abs(delta.x*dir.y-delta.y*dir.x);
   postShade*=1.-.71*smoothstep(.006,.201,along)*(1.-smoothstep(.018,.812,along))
    *exp(-sq(across/reach));
  }
  vec3 sun=(.15+.85*section*blind)*direct*daylight();
  float lit=.33+.67*smoothstep(-2.27,-1.23,k.y);
  vec3 fill=wood*(ambient()*.218+sun*.55)*lit;
  float fresnel=pow(1.-clamp(ray.y,0.,1.),3.);
  vec3 light=daylight()*(.022+.079*fresnel)*direct*(.56+.44*section);
  return (grain*(fill+.082*under)+light*irradianceMask)*close*penumbra(p)*falloff*postShade;
 }
`
type Params={cold:{value:number},centers:{value:T.Vector3[]}}
type Paint=ReturnType<typeof finishes>
function finishes(u:Params){
 function effect(m:T.MeshStandardMaterial,key:string,code:string,utility=''){
  m.name='REPLAY/'+key
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,u)
   shader.vertexShader='varying vec3 replayPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`
    #include <project_vertex>
    vec4 replayPosition=vec4(transformed,1.);
    #ifdef USE_INSTANCING
     replayPosition=instanceMatrix*replayPosition;
    #endif
    replayPoint=(modelMatrix*replayPosition).xyz;
   `)
   shader.fragmentShader=roomGLSL+utility+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 faceWorld=inverseTransformDirection(normal,viewMatrix);
    vec3 ray=reflect(normalize(replayPoint-cameraPosition),faceWorld);
    ${code}
    #include <opaque_fragment>
   `)
  }
  m.customProgramCacheKey=()=>'tabletop-1-'+key
  return m
 }
 const brass=effect(metal(0xe1ac6c,.221,.865),'brass',`
  vec3 bounce=returnLight(replayPoint,ray);
  float machining=.92+.08*soft(replayPoint.xy*vec2(184.,62.));
  outgoingLight=outgoingLight*.52+bounce*vec3(.789,.468,.204)*machining;
 `,lightGLSL)
 const wire=effect(metal(0xffffff,.243,.78,{vertexColors:true}),'wire',`
  float silhouette=1.-abs(dot(faceWorld,normalize(replayPoint-cameraPosition)));
  vec3 sheen=returnLight(replayPoint,ray)*.51+daylight()*(.031+.54*silhouette);
  outgoingLight+=diffuseColor.rgb*sheen;
 `,lightGLSL)
 const steel=effect(metal(0xd1cfce,.119,.94),'steel',`
  outgoingLight=steelLight(replayPoint,ray,faceWorld)+outgoingLight*.059;
 `,lightGLSL+steelGLSL)
 const ebony=effect(metal(0x332722,.31,.424),'base',`
  vec3 glow=returnLight(replayPoint,ray);
  vec3 slate=ambient()*.021+outgoingLight*.24;
  if(faceWorld.y>.0){
   float feet=smoothstep(.037,.097,length(abs(replayPoint.xz)-vec2(.77,.225)));
   float glint=gloss(replayPoint,ray);
   vec2 k=replayPoint.xz;
   vec2 dir=normalize(throwDir());
   vec2 delta=vec2(abs(k.x)-.77,abs(k.y)-.225);
   delta*=sign(k);
   float shaft=exp(-sq((delta.x*dir.y-delta.y*dir.x)*21.))*smoothstep(-.01,.03,dot(delta,dir));
   float roll=.91+.09*soft(k*vec2(3.19,211.));
   float wear=.76+.24*soft(k*vec2(3.6,127.));
   slate+=daylight()*glint*.176+glow*.066*wear;
   slate*=roll*(1.-shaft*.482);
   slate*=penumbra(replayPoint)*(.12+.88*feet);
  }
  outgoingLight=slate;
 `,lightGLSL+contactGLSL+glossGLSL)
 const sky=effect(metal(0x302317,.95,0),'sky',`
  outgoingLight=glassLight(replayPoint.xy);
 `,forestGLSL)
 const walnut=effect(metal(0x7a4c2a,.428,.093),'table',`
  outgoingLight=timber(replayPoint,ray,outgoingLight);
 `,contactGLSL+walnutGLSL)
 const book=effect(metal(0xffffff,.733,.068),'hide',`
  float hide=.881+.19*soft(replayPoint.xz*302.);
  vec2 p=replayPoint.xz-vec2(-1.659,-.473);
  p=vec2(.987*p.x+.159*p.y,-.159*p.x+.987*p.y);
  float seam=abs(boxDist(p,vec2(.474,.311)));
  float thread=1.-smoothstep(.002,.005,seam);
  float face=smoothstep(.193,.197,replayPoint.y)*(1.-smoothstep(.202,.204,replayPoint.y));
  float crease=1.-smoothstep(.003,.009,abs(p.x+.43));
  outgoingLight=outgoingLight*.532*hide*(1.-.582*crease*face)+.061*daylight()*thread*face;
 `)
 const pages=effect(metal(0xffffff,.832,.04),'paper',`
  float h=replayPoint.y;
  float leaf=soft(vec2(1.,h*381.));
  outgoingLight*=.456+.24*leaf;
 `)
 return {brass,wire,steel,ebony,walnut,pages,sky,lace:metal(0xba7841,.3,.87),
  patina:metal(0x36281e,.293,.59),book,
  casing:effect(metal(0x382c25,.467,.31),'frame',`
   float vertical=smoothstep(.013,.229,replayPoint.y);
   float opening=.332+.668*exp(-.27*sq(replayPoint.x-mix(-1.4,1.4,cold)));
   outgoingLight+=daylight()*vertical*opening*(.024+.016*faceWorld.y);
  `),
  drape:effect(metal(0x483632,.842,.021),'curtain',`
   float light=smoothstep(.13,.98,abs(faceWorld.x));
   float rim=exp(-(abs(replayPoint.x)-2.89)*2.1);
   outgoingLight+=.081*daylight()*rim*light;
  `)}
}

export function buildTabletop(scene:T.Scene){
 const background=scene.background,scope=scene.environmentIntensity
 const u:Params={cold:{value:0},centers:{value:Array.from({length:5},()=>new T.Vector3())}}
 const paint=finishes(u),b=new Batch(scene)
 const shade=new T.Color(0x0d0b09)
 scene.background=shade
 scene.environmentIntensity=.35
 const sky=new T.HemisphereLight(0xffe7d5,0xaa7853,.93)
 const daylight=new T.DirectionalLight(0xffe1b8,2.31)
 scene.add(sky,daylight)
 windowBay(scene,b,paint)
 volumes(b,paint)
 const bobs=cradle(scene,b,paint)
 b.finish()
 function update(angles:number[],future:boolean,time:number){
  u.cold.value=future?1:0
  daylight.position.set(future?1.06:-1.38,2,-2.46)
  daylight.color.set(future?0xaacfff:0xffdcc0)
  daylight.intensity=(future?1.56:2.49)*(.99+.01*cos(time*.529))
  sky.color.set(future?0xa4bdf5:0xfce2cc)
  sky.groundColor.set(future?0x7b86a2:0xaa7853)
  sky.intensity=future?.642:.85
  for(let i=0;i<bobs.length;i++){
   const a=angles[i]
   bobs[i].rotation.z=a
   u.centers.value[i].set(rest(i)+reach*sin(a),hinge-reach*cos(a),0)
  }
 }
 update([0,0,0,0,0],false,0)
 return {bobs,update,dispose(){
  // All GPU allocations belong to the scene and are released by disposeTree.
  if(scene.background===shade)scene.background=background
  scene.environmentIntensity=scope
 }}
}
