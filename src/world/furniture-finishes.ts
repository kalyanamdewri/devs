import * as T from 'three'
import {plan} from './plan'
import {extend} from '../visual/local'
import {canvas,metal,rng,tau} from '../visual/kit'

type Pixel=(x:number,y:number,jitter:number)=>number
const {abs,cos,sin,exp,min,max}=Math
const sq=(v:number)=>v*v

/** Linear, monochrome maps. The same sample drives albedo, roughness
 * and relief where the surface finish and the microgeometry coincide. */
function swatch(label:string,w:number,h:number,seed:number,pixel:Pixel,wrap=true){
 const data=new Uint8Array(w*h*4),rand=rng(seed)
 for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
  const c=Math.round(255*min(1,max(.018,pixel((x+.5)/w,(y+.5)/h,rand()-.5))))
  data[k]=c;data[k+1]=c;data[k+2]=c;data[k+3]=255
 }
 const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.UnsignedByteType)
 map.name=label
 if(wrap)map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.anisotropy=4;map.needsUpdate=true
 return map
}

function hide(){
 return swatch('Pressed hide with recessed stitching',256,256,882,(u,v,j)=>{
  let wrinkle=.013*cos(tau*(6*u+sin(3*tau*v)))+.009*sin(tau*(13*u+7*v))
  if(v<.418){
   // A few shallow lines radiate from the curved corners. Offset the
   // tension at each edge so neither pair reads as a mirrored stamp.
   const x=min(u,1-u),y=min(v-.023,.417-v)
   const lift=(u<.5?.9:1.12)*(v<.22?1.3:.83)
   const strain=y-(x-.03)*.39*lift
   const falloff=exp(-sq((x-.13)*13)-sq((y-.04)*24))
   const crease=(d:number)=>exp(-sq((strain-d)*141))
   wrinkle+=falloff*(.047*crease(.008)-.071*crease(0)-.049*crease(.027))
  }
  const edge=abs(v-.5)
  const a=(u*32)%1
  const stitch=abs(a-.5)<.375&&edge<.004
  const hole=abs(abs(a-.5)-.38)<.09&&edge<.009
  return (stitch?.993:hole?.12:.799-.295*exp(-sq(edge*90)))+j*.057+wrinkle
 })
}
// Fine, irregular valleys between the pressed grains. The periodic
// nearest-pair calculation allows the same relief tile on all cushions.
function leatherGrain(){
 const count=56,rand=rng(9147)
 const marks=Array.from({length:count*count},()=>[rand(),rand()])
 const map=swatch('Seat grain, 204 mm repeat',384,384,827,(u,v,j)=>{
  const x=u*count,y=v*count
  let nearest=10,next=10
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
   const i=Math.floor(x)+a,k=Math.floor(y)+b
   const mark=marks[((k+count)%count)*count+(i+count)%count]
   const dist=sq(x-i-mark[0])+sq(y-k-mark[1])
   if(dist<nearest){next=nearest;nearest=dist}
   else if(dist<next)next=dist
  }
  return .845-.19*exp(-(next-nearest)*9)+j*.29
 })
 map.channel=1
 return map
}
function taskKnit(){
 return swatch('Task chair, tensioned knit',384,384,242,(u,v,j)=>{
  const edge=min(min(u,1-u),min(v,1-v)*1.28)
  const course=v*114+.41*sq(u-.5)
  const thread=cos(tau*86*u)*sin(tau*course)*.25+.069*cos(tau*course)
  if(edge<.024)return .41+j*.09
  if(edge<.031)return .94
  if(edge<.042)return .24
  const hem=1-.23*exp(-sq((edge-.058)*104))
  return hem*(.747+thread+j*.17+.033*cos(tau*(u*3.6+.41*v)))
 },false)
}
function grain(){
 const rand=rng(391)
 const hair=Array.from({length:512},()=>rand()-.5)
 return swatch('Station brushed metal',512,256,760,(u,v,j)=>{
  const haze=.011*sin(tau*(v*5+cos(u*tau)))+.009*cos(tau*(u*3-v*7))
  const ring=Math.hypot(u-.56,v-.72)
  const pass=.028*sin(1060*ring+4*sin(tau*v))*max(0,1-abs(ring-.296)*14)
  return .857+.061*hair[Math.floor(u*512)]+j*.076+haze+pass
 })
}
function rugMap(){
 // +Y plane of the rug, UV (0,0) toward the entry at the rear left.
 return swatch('Projection floor, woven pile',512,512,1871,(u,v,j)=>{
  const x=abs(u-.5)*6.28,z=(.5-v)*6.16
  const shadow=exp(-Math.pow((x-1.04)/.68,6)-Math.pow((z-.985)/.62,6))
  const nap=.075*cos(2*tau*u)*cos(4*tau*v)+.068*cos(254*tau*u+4*sin(4*tau*v))
  return (.73+nap+.255*j)*(1-.82*shadow)
 },false)
}
// Share the same physical values between the aluminium castings and
// their soft silhouette in the worktop. All coordinates here are metres.
export const consoleGeometry={height:.744,caseY:1.223,caseWidth:.861,caseHeight:.512,
 caseDepth:.084,legPitch:.405,legWidth:.043,legY:.879,legHeight:.254}

export function deskOptics(top:T.MeshStandardMaterial,glass:T.ShaderMaterial){
 const desk=plan.lab.desks,part=consoleGeometry
 const box=plan.lab.wall.toFixed(4)
 const u=glass.uniforms
 // One existing static probe. The ray meets the local housing, feet
 // or a point on the room perimeter. Small control hardware and active
 // pixels do not appear in this approximation. No recursive captures.
 extend(top,'station-reflection',shader=>{
  Object.assign(shader.uniforms,{deskMap:u.probe,deskReady:u.valid,deskOrigin:u.origin})
  const fields='varying vec3 stationPoint,stationEye;\n'
  shader.vertexShader=fields+shader.vertexShader.replace('#include <worldpos_vertex>',`
   #include <worldpos_vertex>
   mat4 station=modelMatrix;
   #ifdef USE_INSTANCING
    station=station*instanceMatrix;
   #endif
   stationPoint=position;
   stationEye=transpose(mat3(station))*(cameraPosition-station[3].xyz);
  `)
  shader.fragmentShader=fields+`
   uniform samplerCube deskMap;
   uniform vec3 deskOrigin;
   uniform float deskReady;
   float housing(vec2 delta,vec2 size,float feather){
    vec2 rem=abs(delta)-size;
    return 1.-smoothstep(-feather,feather,max(rem.x,rem.y));
   }
  `+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 wn=inverseTransformDirection(normal,viewMatrix);
   if(wn.y>.56){
    vec3 v=normalize(stationEye-stationPoint);
    vec3 reflected=reflect(-v,vec3(0.,1.,0.));
    vec3 point=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    vec3 dir=reflect(normalize(point-cameraPosition),wn);
    vec3 wall=mix(vec3(-${box},0.,-${box}),vec3(${box},${plan.lab.ceiling.toFixed(4)},${box}),step(vec3(0.),dir));
    vec3 crossing=abs(wall-point)/max(abs(dir),vec3(.0001));
    vec3 hit=point+min(min(crossing.x,crossing.y),crossing.z)*dir;
    float slant=1.-abs(v.y);
    vec3 distant=vec3(.094,.073,.051);
    if(deskReady>.5)distant=textureLod(deskMap,normalize(hit-deskOrigin),2.86-.94*slant).rgb;
    float displayX=${desk.offset.toFixed(4)};
    float start=displayX-sign(reflected.x)*${(part.caseDepth*.5).toFixed(4)};
    float t=(start-stationPoint.x)*sign(reflected.x)/max(.0001,abs(reflected.x));
    vec2 k=stationPoint.yz+t*reflected.yz;
    float blur=.005+.053*abs(t);
    vec2 offset=k-vec2(${(part.caseY-part.height).toFixed(4)},0.);
    float hitScreen=housing(offset,vec2(${(part.caseHeight*.5).toFixed(4)},${(part.caseWidth*.5).toFixed(4)}),blur);
    float displayFace=housing(offset,vec2(.2225,.3975),blur)*step(.0,reflected.x);
    float stand=housing(vec2(k.x-${(part.legY-part.height).toFixed(4)},abs(k.y)-${part.legPitch.toFixed(4)}),
       vec2(${(part.legHeight*.5).toFixed(4)},${(part.legWidth*.5).toFixed(4)}),blur);
    float closeUp=max(hitScreen,stand)*smoothstep(.002,.028,t);
    vec3 alloy=mix(vec3(.323,.213,.123),vec3(.026,.027,.029),displayFace);
    vec3 surface=mix(min(distant,vec3(2.32)),alloy,closeUp);
    float fresnel=.074+.28*pow(slant,3.6);
    vec3 brushed=outgoingLight*vec3(.231,.213,.196)+surface*fresnel;
    brushed+=vec3(.028,.021,.015)*smoothstep(.16,.82,v.y);
    outgoingLight=mix(outgoingLight,brushed,smoothstep(.58,.98,wn.y));
   }
   #include <opaque_fragment>`)
 })
}

export function upholsteryMaterials(){
 const skin=hide(),pores=leatherGrain(),back=taskKnit(),satin=grain(),pile=rugMap()
 const covered=(color:number,roughness:number)=>metal(color,roughness,.025,{
   map:skin,roughnessMap:pores,bumpMap:pores,bumpScale:.00046,vertexColors:true,
 })
 return {
  bench:covered(0x5c2230,.785),
  theater:covered(0x66524c,.561),
  seat:covered(0x202225,.596),
  shell:metal(0x24282b,.739,.04,{vertexColors:true,map:back,bumpMap:back,bumpScale:.00064}),
  molded:metal(0x282b2d,.688,.052,{vertexColors:true,map:back,bumpMap:back,bumpScale:.00046,roughnessMap:back}),
  work:metal(0x201a16,.193,.875,{envMapIntensity:.307,map:satin,roughnessMap:satin,bumpMap:satin,bumpScale:.00012}),
  polished:metal(0xd7dce1,.132,.96,{envMapIntensity:1.13,roughnessMap:satin}),
  casting:metal(0xd7dce1,.145,.96,{envMapIntensity:1.07,roughnessMap:satin,vertexColors:true}),
  frame:metal(0xb5b7b6,.23,.9,{envMapIntensity:.85,map:satin,bumpMap:satin,bumpScale:.000047,roughnessMap:satin}),
  silver:metal(0xb6a99b,.229,.883,{envMapIntensity:.674,map:satin,bumpMap:satin,bumpScale:.000066,roughnessMap:satin}),
  floor:metal(0x423734,.97,.01,{map:pile,bumpMap:pile,bumpScale:.0029}),
 }
}

/** The visible layout is inferred. Retain all 69 original reconstruction
 * IDs, including K10, and center the wide space key in its own socket. */
export const tray={x:plan.lab.pad.along,z:0,width:.143,length:.426}
const keyboard=[
 [[0,'CTRL',1.3],[1,'ALT',1.2],[2,'FN',1],[3,'SYS',1],[10,'',6.4],[11,'ALT',1.2],[12,'CTRL',1.2],[13,'←',1],[14,'→',1]],
 [[0,'SHIFT',1.8],...[...'ZXCVBNM,./'].map((v,i)=>[i+1,v,1]),[11,'SHIFT',1.6],[12,'↑',1],[13,'↓',1],[14,'END',1]],
 [[0,'CAPS',1.65],...[..."ASDFGHJKL;'"].map((v,i)=>[i+1,v,1]),[12,'RETURN',2.04],[13,'INS',1],[14,'PGDN',1]],
 [[0,'TAB',1.47],...[...'QWERTYUIOP[]'].map((v,i)=>[i+1,v,1]),[13,'\\',1],[14,'PGUP',1]],
 [[0,'ESC',1.06],...[...'1234567890-='].map((v,i)=>[i+1,v,1]),[13,'DEL',1.42],[14,'HOME',1.25]],
] as [number,string,number][][]

export const keyLayout=keyboard.flatMap((row,j)=>{
 const pitch=(tray.length-.012)/row.reduce((a,b)=>a+b[2],0)
 let z=-(tray.length-.012)/2
 return row.map(([col,text,size])=>{
  const width=size*pitch
  z+=width
  return {id:'K'+(j*15+col),x:tray.x+(j-2)*.026,z:tray.z+z-width/2,text,width:width-.0026}
 })
})

export function legends(){
 const {ctx:g,t}=canvas(1024,344)
 g.fillStyle='#d1cbb9'
 g.textAlign='center'
 g.textBaseline='middle'
 for(const k of keyLayout){
  const x=512+(k.z-tray.z)*1024/tray.length
  const y=172-(k.x-tray.x)*344/tray.width
  g.font=k.text.length>1?'500 11px monospace':'500 16px monospace'
  g.fillText(k.text,x,y,k.width/tray.length*662)
  if(k.text==='F'||k.text==='J')g.fillRect(x-6,y+15,12,2)
 }
 t.name='Workstation key legends'
 return new T.MeshBasicMaterial({map:t,transparent:true,opacity:.76,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
}
