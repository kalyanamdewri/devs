import {foil} from './foil'
import * as T from 'three'
import {plan as P} from '../world/plan'
import {canvas, flat, metal, pi, rng, tau} from './kit'
const frac=(x:number)=>x-Math.floor(x)
const mix=(a:number,b:number,t:number)=>a+(b-a)*t
const sat=(n:number)=>Math.min(1,Math.max(0,n))
const wrap=(i:number,n:number)=>(i%n+n)%n
function hash(x:number,y:number){
 let h=Math.imul(x,3812015801)^Math.imul(y,1597334677)
 h=Math.imul(h^(h>>>16),2246822519)
 return ((h^(h>>>13))>>>0)/4294967296
}
function noise(x:number,y:number,n:number){
 const u=frac(x*n),v=frac(y*n)
 const a=Math.floor(x*n),b=Math.floor(y*n)
 const h=(i:number,j:number)=>hash(wrap(a+i,n),wrap(b+j,n))
 const k=u*u*(3-2*u),l=v*v*(3-2*v)
 return mix(mix(h(0,0),h(1,0),k),mix(h(0,1),h(1,1),k),l)
}
function sampled(size:number,f:(u:number,v:number,i:number)=>[number,number,number]){
 const data=new Uint8Array(size*size*4)
 for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i++){
  const [r,g,b]=f(x/size,y/size,i)
  data.set([sat(r)*255,sat(g)*255,sat(b)*255,255],i*4)
 }
 const t=new T.DataTexture(data,size,size)
 t.wrapS=t.wrapT=T.RepeatWrapping;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=4;t.needsUpdate=true
 return t
}
export function repousse(press?:T.DataTexture){return foil(hash,press)}
/** A low-frequency HDR lighting rig for metal BRDFs. No downloaded HDRI. */
export function studio(outdoor=false,well=false){
 const w=512,h=256
 const data=new Uint16Array(w*h*4)
 for(let y=0,i=0;y<h;y++)for(let x=0;x<w;x++,i+=4){
  const u=x/w,v=y/h,k=Math.cos((u-.1)*tau*4),height=Math.sin((v-.5)*pi)
  const horizon=Math.exp(-(((v-.505)*9.1)**2))
  const lightBand=Math.abs(height-.58)<.033||Math.abs(height+.53)<.018
  const fixture=lightBand&&k>-.35?3.2:0
  const patch=Math.abs(height)<.32&&(k>.59||Math.abs(k+.5)<.069)
  const r=(fixture+.024+(patch?.95:.025)*(.89+Math.cos(x*1.6)*.09)+(k>.93&&v>.75?.72:0))
  const s=.239+.18*horizon+.53*Math.max(0,height)
  const soft=.47*Math.exp(-(((v-.50)*6.4)**2))*Math.pow(.5+.5*Math.sin((u+.032)*tau*4),4)
    +3.52*(Math.abs(height)<.687&&Math.abs(height)>.59&&k>-.27?1:0)
    +.019*Math.exp(-(((v-.5)*2.2)**2))
  const thin=1.9*Math.exp(-(((v-.52)*4.)**2))*Math.pow(.5+.5*Math.cos((u-.08)*tau*7),27)
  const a=well?[.77*r+soft+thin,.55*r+.823*soft+thin*.83,.48*r+.766*soft+thin*.79]:outdoor?[s*.95,s,s*1.02]:[r,r*(fixture?.79:.625)+.007,r*(fixture?.67:.34)+.013]
  for(let j=0;j<3;j++)data[i+j]=T.DataUtils.toHalfFloat(a[j])
  data[i+3]=T.DataUtils.toHalfFloat(1)
 }
 const t=new T.DataTexture(data,w,h,T.RGBAFormat,T.HalfFloatType)
 t.mapping=T.EquirectangularReflectionMapping;t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
/** The strongest pane uses a live oblique capture. Other faces use localized
 * probes and the nearest chamber wall. Front and back share the same coating. */
export function glazing(name:string){
 const screen=name==='Monitor coating'
 const inner=screen||name==='Office lamination'||name==='Instrument coating'
 const d=inner?P.lab.wall:P.chamber.radius
 const low=inner?0:P.chamber.centreY-d
 const high=inner?P.lab.ceiling:P.chamber.centreY+d
 const mat=new T.ShaderMaterial({name,transparent:true,side:T.DoubleSide,depthWrite:false,
  uniforms:{diffusion:{value:screen?1:0},probe:{value:null as T.CubeTexture|null},valid:{value:0},amount:{value:1},
    leaf:{value:null as T.Texture|null},coating:{value:name==='Berth glazing'?1:name==='Outer glazing'?.91:0},
    veil:{value:name==='Instrument coating'?.105:name==='Berth glazing'?.088:name==='Office lamination'?.052:0},origin:{value:new T.Vector3()},lower:{value:new T.Vector3(-d,low,-d)},upper:{value:new T.Vector3(d,high,d)}},
  vertexShader:`varying vec3 w; varying vec3 n; varying vec2 tex;
  void main(){
   mat4 m=modelMatrix;
   #ifdef USE_INSTANCING
    m=m*instanceMatrix;
   #endif
   tex=uv;w=(m*vec4(position,1.)).xyz;
   n=normalize(mat3(m)*normal);
   gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);
  }`,
  fragmentShader:`uniform samplerCube probe;uniform sampler2D leaf;uniform float valid,amount,veil,coating,diffusion;uniform vec3 origin,lower,upper;
  uniform sampler2D paneTexture;uniform mat4 paneTransform;uniform vec4 paneEquation;uniform float paneGain;
  varying vec3 w; varying vec3 n;varying vec2 tex;
  void main(){
   vec3 v=normalize(cameraPosition-w);
   vec3 norm=normalize(n);
   float facing=abs(dot(norm,v));
   vec3 bounce=reflect(-v,norm);
   // Box projection makes the reflected boundary respond to lateral motion.
   vec3 boxEdge=mix(lower,upper,step(vec3(0.),bounce));
   vec3 delta=abs(boxEdge-clamp(w,lower,upper))/max(abs(bounce),vec3(.0001));
   vec3 hit=w+bounce*min(min(delta.x,delta.y),delta.z);
   vec3 projected=normalize(hit-origin);
   float fresnel=.015+veil+.73*pow(1.-facing,4.1);
   vec3 image=mix(vec3(.15,.122,.092),textureCube(probe,projected,.76+diffusion*3.52).rgb,valid);
   vec2 edges=min(tex,1.-tex);
   float band=1.-smoothstep(.00025,.00195,min(edges.x,edges.y));
   float op=min(.74,(fresnel+.003)*amount+.225*band);
   vec3 reflectance=clamp(image*(.79+veil*1.9),0.,2.92)+vec3(.004,.006,.007);
   // The outward-facing glass over the occupied level also resolves
   // relief smaller than a probe texel. Reproject onto the measured wall
   // plane and keep the real gap clear across the entry axis.
   if(coating>0. && max(abs(w.x),abs(w.z))<10.5 && dot(norm,w)*dot(norm,v)>0.){
    float along=abs(hit.x)>abs(hit.z)?hit.z:hit.x;
    vec2 pitch=vec2(${(2*P.chamber.radius/P.chamber.sheetsX).toFixed(4)},${(2*P.chamber.radius/P.chamber.sheetsY).toFixed(4)});
    vec3 detail=texture2D(leaf,vec2(along,hit.y-${P.cube.centreY.toFixed(5)})/pitch).rgb;
    float y=hit.y-${P.cube.centreY.toFixed(5)};
    float bandLight=1./(1.+.091*y*y);
    // Keep a clear return in the real aperture. Moving the chamber
    // must not coat the entrance reflection with the gold wall.
    float gate=step(upper.z-.04,hit.z)
      *(1.-smoothstep(${(P.entry.width*.5-.23).toFixed(4)},${(P.entry.width*.5+.10).toFixed(4)},abs(hit.x)))
      *smoothstep(-.065,.10,hit.y)
      *(1.-smoothstep(${(P.entry.height-.1).toFixed(4)},${(P.entry.height+.05).toFixed(4)},hit.y));
    float response=max(.009,(detail.g-.5)*5.48+.277)*(detail.b+.172);
    float k=coating*(1.-gate)*smoothstep(.35,.76,facing);
    float gloss=1.-smoothstep(.35,1.44,abs(w.x));
    float r=.003+bandLight*bandLight*(1.91*response+.007);
    vec3 layer=mix(image*.19,r*vec3(.83,.48,.124),.73);
    // Reflected light across an occupied sightline. A smoked inner
    // laminate picks up the darker tread of the berth near the sill.
    float tread=step(.98,coating)*smoothstep(.55,.86,facing)*
     (1.-smoothstep(.29,1.42,w.y))*smoothstep(.045,.59,abs(w.x));
    layer*=1.-.92*tread;
    layer*=1.+.46*step(.98,coating)*smoothstep(1.31,2.24,abs(w.x));
    layer*=1.+1.75*(1.-step(.98,coating))*smoothstep(.48,.625,facing)*(1.-smoothstep(.715,.829,facing));
    layer*=.24+.76*smoothstep(.32,.82,facing);
    reflectance=mix(reflectance,layer,min(1.,2.*k));
    op=mix(op,.828+.151*tread,k);
    // A vertical specular return of the narrow threshold fixture.
    float strip=exp(-abs(hit.x)*3.33);
    float floorLobe=1.-smoothstep(.44,1.51,w.y);
    float seamLight=strip*(.93+.91*response)+.042*exp(-abs(hit.x)*1.6);
    seamLight+=.157*floorLobe*response*exp(-abs(w.x)*1.39);
    float directed=gate*gloss*smoothstep(.49,.94,facing);
    // Continue the reflected column over the floor portion of the
    // panes. w.x is local to the whole dock, not to either moving leaf.
    float lower=gloss*floorLobe*smoothstep(.77,.95,facing);
    reflectance+=directed*(vec3(1.,.616,.212)*seamLight*3.1+.34*layer)
      +lower*exp(-abs(w.x)*9.8)*(.63+response)*vec3(1.17,.723,.201);
    op+=directed*(.079+.37*strip);
    reflectance*=1.-.67*tread;
   }
   // The plane equation and the facing test reject even a parallel sheet
   // in the next seal. The offset return models the second laminate skin.
   float planeError=abs(dot(paneEquation.xyz,w)+paneEquation.w);
   float live=paneGain*(1.-smoothstep(.012,.018,planeError))*step(.995,abs(dot(paneEquation.xyz,norm)));
   if(live>.001){
    vec4 projectedPane=paneTransform*vec4(w,1.);
    vec2 at=projectedPane.xy/projectedPane.w;
    float fade=smoothstep(.001,.017,min(min(at.x,1.-at.x),min(at.y,1.-at.y)));
    float lod=.19+.56*(1.-facing)+diffusion*3.56;
    vec3 close=textureLod(paneTexture,at,lod).rgb;
    vec3 under=textureLod(paneTexture,at+vec2(.00054,.00083)*(1.4-facing),lod+.61).rgb;
    vec3 reflection=min(vec3(3.92),mix(close,under,.19));
    // A narrow, bright strip remains discernible through the reflection.
    // Compress the strongest returns without shifting their hue.
    float energy=max(reflection.r,max(reflection.g,reflection.b));
    reflection/=1.+.22*max(0.,energy-1.1)*(1.-coating);
    float glaze=mix(.94,.32,coating);
    reflectance=mix(reflectance,reflection*vec3(.94,.987,.972),live*fade*glaze);
    float density=.094+.029*coating+.051*veil+.67*pow(1.-facing,4.1)+.22*band;
    op=mix(op,max(op*.79,min(.79,density*amount)),live*fade);
   }
   // Corner-to-centre views through the front reveal have a very
   // dark return in C07. Centre-to-corner views in C08 catch the
   // adjacent foil instead. A directional bronze film is an estimate.
   if(coating>.85 && abs(norm.y)<.1){
    float skin=max(abs(w.x),abs(w.z));
    float outward=step(0.,dot(norm,w)*dot(norm,v));
    float tangent=dot(w.xz-norm.xz*dot(norm,w),v.xz);
    float side=smoothstep(.48,2.4,tangent);
    float obscured=(1.-smoothstep(.74,.97,facing))*outward;
    float portal=step(upper.z-.4,w.z)*(1.-smoothstep(.36,.69,facing));
    float inBay=smoothstep(-.47,.31,w.y)*(1.-smoothstep(3.23,3.98,w.y));
    float veil2=skin<10.5?obscured*side:portal;
    // The outward oblique return of a glazed office reveal catches
    // light from the adjacent foil wall. Keep the view from inside clear.
    if(skin<10.5&&coating<.98){
     // At the corner an oblique ray can pass right through an
     // opening in the adjacent elevation. The lit trapezoid in C08
     // has its own pair of vanishing lines. Preserve the second jamb
     // and its dark surround instead of coating the entire aperture.
     float reach=abs(dot(w.xz,vec2(-norm.z,norm.x)));
     float doubleWindow=1.-step(${(P.cube.third / 6).toFixed(6)},abs(reach-${P.cube.third.toFixed(6)}));
     float unoccupied=outward*(1.-inBay);
     reflectance*=1.-.83*unoccupied;
     float bright=outward*inBay*smoothstep(.27,.51,facing)*(1.-smoothstep(.72,.90,facing))*(1.-side);
     reflectance=mix(reflectance,reflectance*vec3(2.62,2.27,1.93)+vec3(.21,.109,.022),bright);
     op=mix(op,.58,bright);
     float reveal=doubleWindow*outward*inBay*(1.-side);
     // Across the double glazing the two returns in C08 are not
     // equally bright. Approximate the extra loss in the dark east bay
     // at grazing incidence. Never replace the transmitted ray.
     float east=smoothstep(.0,2.,w.x);
     float rake=1.-smoothstep(.57,.89,facing);
     float absorption=(.452+.09*east)*rake;
     float tint=smoothstep(1.01,1.48,w.y);
     reflectance*=1.-(.403+.491*east+tint*(.339-.268*east))*reveal;
     op=mix(op,.322+absorption+.27*pow(1.-facing,4.),reveal);
    }
    reflectance=mix(reflectance,vec3(.0028,.0034,.0027)+.027*reflectance,veil2);
    op=mix(op,.997,veil2);
    if(skin<10.5&&coating>=.98){
     // A dim floor return with a narrow, unattenuated centre line.
     // Keep the lower transmission light when walking through a gate.
     float sole=outward*smoothstep(.70,.955,facing)*
       (1.-smoothstep(.47,1.19,w.y))*smoothstep(.092,.42,abs(w.x))*
       (1.-smoothstep(.71,1.08,abs(w.x)));
     reflectance*=1.-.76*sole;
     op=mix(op,.951,sole*.91);
    }
    // Multi-pane transmission along the outer tunnel. DOCK15 and
    // VIS03 preserve the finer details behind the glass. Trim the
    // overlapping specular returns at normal incidence, retaining
    // grazing reflections and the edge of each real sliding leaf.
    float seal=step(upper.z-.4,w.z)*smoothstep(.62,.95,facing);
    op*=1.-.752*seal*(1.-band);
   }

   // Light arrives at both surfaces of a laminated case. A weak
   // return from the adjoining glass gives the case its own edge
   // colour. The room probe omits the live image and the machine.
   if(veil>.03&&coating<.1&&diffusion<.1){
    float shield=step(.089,veil);
    float facingEdge=pow(1.-facing,1.62);
    float layering=1.-.932*smoothstep(.81,.992,facing);
    reflectance=mix(reflectance,image*vec3(1.15,1.07,.92),.27*valid*layering);
    reflectance+=vec3(.005,.008,.006)+min(vec3(1.35),.16*image)*valid*layering;
    op=min(.82,op+(.028+.043*shield+.047*facingEdge)*layering);
    // The laminated side returns darken at an oblique angle. Preserve
    // views straight through them and the clearer well panes.
    if(veil<.06){
     float deeper=1.-smoothstep(.45,.80,facing);
     reflectance*=1.-.72*deeper;
     op=mix(op,.495,deeper);
    }
   }
   // Pebbled monitor covers show the broad return of the luminous
   // external windows. Retain the emissive pixels at reading angles.
   float skim=1.-smoothstep(.38,.93,facing);
   if(diffusion>.5){
    float rake=skim*skim;
    float aperture=1.-smoothstep(1.2,4.6,abs(hit.z));
    float room=.65+.35*aperture;
    op=min(.28,.028+.186*skim+.18*band);
    reflectance=image*vec3(.68,.60,.56)+vec3(.84,.506,.118)*room*(.49+.51*rake);
   }
   // The clear pane laid across the cabin has a much lighter coating.
   // At a shallow angle a strong return used to read as an opaque lintel.
   if(abs(norm.y)>.95&&w.z>9.8)op*=.145;
   // The dark laminate on the outside sliding pair softens daylight at
   // the end of the passage. The centre split moves with the actual door.
   if(w.z>25.1&&coating>.85){
    reflectance*=vec3(.43,.293,.198);
    op=min(.76,op+.283+.175*smoothstep(.4,5.,length(cameraPosition-w)));
   }
   float polish=.021*(1.-smoothstep(.0018,.006,min(edges.x,edges.y)));
   gl_FragColor=vec4(mix(reflectance,vec3(.021,.067,.048),band)+vec3(.74,.97,.81)*polish,op);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`})
 mat.forceSinglePass=true
 return mat
}
export class ChamberMaterials{
 micro=sampled(256,(u,v,i)=>{
  const streak=hash(0,Math.floor(v*256))-.5,k=hash(i,51)-.5
  return [.53+k*.12+streak*.18,.84+k*.17+streak*.10,1]
 })
 bronze=metal(0x79604b,.35,.84,{bumpMap:this.micro,bumpScale:.001,roughnessMap:this.micro})
 champagne=metal(0xd1af80,.31,.84,{roughnessMap:this.micro,bumpMap:this.micro,bumpScale:.001})
 gold=metal(0xf0ba5a,.27,.96,{roughnessMap:this.micro})
 steel=metal(0xb2aca5,.36,.84,{roughnessMap:this.micro})
 dark=metal(0x302e2a,.4,.71,{roughnessMap:this.micro})
 carbon=metal(0x1c1a19,.53,.42,{bumpMap:this.micro,bumpScale:.002})
 black=metal(0x0d0b0b,.67,.11)
 rubber=metal(0x242120,.82,.03)
 wall=metal(0x4a2821,.54,.42,{bumpMap:this.micro,bumpScale:.002})
 white=flat(0xffebd5,3.4)
 amber=flat(0xffca71,3.3)
 low=flat(0xffc37a,1.38)
 blue=flat(0x8ecfe9,1.4)
 glass=glazing('Office lamination')
 podGlass=glazing('Cabin lamination')
 outerGlass=glazing('Outer glazing')
 caseGlass=glazing('Instrument coating')
 gateGlass=glazing('Berth glazing')
 get laminates(){return [this.glass,this.podGlass,this.outerGlass,this.caseGlass,this.gateGlass]}
 constructor(){this.glass.uniforms.amount.value=.78;this.podGlass.uniforms.amount.value=.87;this.outerGlass.uniforms.amount.value=1.23}
}
export class Materials extends ChamberMaterials{
 displayGlass=glazing('Monitor coating')
 override get laminates(){return [...super.laminates,this.displayGlass]}
 concreteMap=sampled(512,(u,v,i)=>{
  const grain=hash(i,81)
  const f=.90+.18*(noise(u,v,5)-.5)+.15*(noise(u,v,16)-.5)+.13*(noise(u,v,64)-.5)+.12*(grain-.5)
   -.17*Math.max(0,(noise(u,0,58)-.78)*3)*noise(u,v,4)-(grain>.99?.16:0)
  return [f,f,f*.97]
 })
 patina=sampled(512,(u,v,i)=>{
  const edge=Math.min(u,v,1-u,1-v)
  const v1=noise(u,v,6),v2=noise(u,v,21),v3=noise(u,v,45)
  const speckle=hash(i,72)-.5,brushed=hash(0,Math.floor(v*512))-.5
  const cloudy=.31*v1+.27*v2+.21*v3+.079*speckle+.066*brushed
  const join=.24*Math.exp(-edge*164)-.087*Math.exp(-((edge-.007)**2)*83112)
  const body=.32+cloudy-join
  return [body,body,body]
 })
 leatherMap=sampled(256,(u,v,i)=>{
  const a=.78+.24*hash(i,31)-.12*noise(u,v,82);return [a,a,a]
 })
 concrete=metal(0xaca18a,.89,.005,{map:this.concreteMap,bumpMap:this.concreteMap,bumpScale:.014})
 leather=metal(0x242020,.64,.04,{map:this.leatherMap,bumpMap:this.leatherMap,bumpScale:.002})
}
export function contact(){
 const {ctx,t}=canvas(96,96)
 const gradient=ctx.createRadialGradient(48,48,0,48,48,48)
 gradient.addColorStop(0,'rgba(18,10,5,.77)');gradient.addColorStop(.57,'rgba(18,9,2,.27)');gradient.addColorStop(1,'rgba(15,8,1,0)')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,96,96)
 return new T.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1})
}
