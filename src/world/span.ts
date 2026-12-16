import * as T from 'three'
import {Batch,flat,group,mesh,metal,pi} from '../visual/kit'
import type {ChamberMaterials} from '../visual/materials'
import {innerDock,outerDock,plan} from './plan'

const {halfWidth:W,anchorZ,hubY:Y,braceHalf:H,height,rise}=plan.span
const center=(outerDock+innerDock)/2
const length=outerDock-innerDock
const rail=length/2-.106

/** An alternate structure visible in C02. The study can be selected while
 * inspecting the chamber. It has no motion or connection to the live trip.
 * A panel shares endpoints with its opposite diagonal. Its two thin rods
 * end at the hub and meet the outside sockets without touching the skin. */
export function spanLayout(){
 return [-1,1].flatMap(side=>[-1,1].map(bay=>{
  const k=bay>0?1:0,L=anchorZ[k+1]-anchorZ[k]
  const z=(anchorZ[k]+anchorZ[k+1])*.5
  return {id:'SPAN/'+(side>0?'E':'W')+(bay>0?'2':'1'),side,bay,
   hub:new T.Vector3(side*W,Y,z),
   anchors:[-1,1].flatMap(u=>[-1,1].map(v=>
    new T.Vector3(side*W,Y+H*v,z+L*.50*u)))}
 }))
}

// Model the translucent sheet as an envelope stretched between rigid edge
// members. Pinches at rod crossings and tension along their diagonals are
// estimates. The centre bulge stays behind the bars on both sides.
function skin(side:number){
 const grid=new T.PlaneGeometry(1,1,96,40)
 const pos=grid.attributes.position,uv=grid.attributes.uv
 for(let i=0;i<pos.count;i++){
  const u=uv.getX(i),v=uv.getY(i),y=2*v-1
  const along=(2*u-1)*(rail-.088)
  const z=center-side*along
  const k=z<anchorZ[1]?0:1
  const x=2*T.MathUtils.clamp((z-anchorZ[k])/(anchorZ[k+1]-anchorZ[k]),0,1)-1
  const frame=Math.sin(v*pi)*Math.sin(u*pi)
  const boundary=Math.cos(x*pi/2)**2*Math.sin(v*pi)
  const pinch=Math.exp(-62*(Math.sqrt(x*x+.004)-Math.sqrt(y*y+.004))**2)
  const pull=1-.625*pinch
  const roll=.0027*Math.sin(u*pi*8+v*3)*Math.sin(v*pi*2)
  const lift=rise*(.34*frame+.66*boundary)*pull+frame*roll
  pos.setXYZ(i,along,(height-.046)*y/2,lift)
 }
 grid.computeVertexNormals()
 return grid
}

/** Sample the chamber probe with a broad footprint. This estimates diffuse
 * transmission and a sharper reflection at the creases. A small direct
 * component from the top rails remains in Low without a cube map. */
function membrane(m:ChamberMaterials){
 const g=m.podGlass.uniforms
 const material=new T.ShaderMaterial({
  name:'Bowed span cover',depthWrite:false,transparent:true,side:T.DoubleSide,
  uniforms:{chamber:g.probe,available:g.valid},
  vertexShader:`varying vec3 point,normalW;varying vec2 sheet;
   void main(){
    point=(modelMatrix*vec4(position,1.)).xyz;
    normalW=normalize(mat3(modelMatrix)*normal);
    sheet=uv;
    gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
   }`,
  fragmentShader:`uniform samplerCube chamber;
   uniform float available;
   varying vec3 point,normalW;varying vec2 sheet;
   float bell(float d){return exp(-d*d);}
   void main(){
    vec3 v=normalize(cameraPosition-point);
    vec3 n=normalize(normalW);
    float inc=abs(dot(v,n));
    vec3 ray=reflect(-v,n);
    float rim=pow(1.-inc,3.);
    vec3 yellow=vec3(1.,.556,.148);
    vec3 transmitted=mix(yellow*.31,textureLod(chamber,-v,4.8).rgb,available);
    vec3 reflected=mix(yellow*.16,textureLod(chamber,ray,1.36).rgb,available);
    float tube=.38*bell((ray.y-.18)*18.)*bell((abs(ray.z)-.39)*8.1);
    tube+=.29*bell((abs(ray.z)-.416)*29.)*bell((ray.y+.027)*9.);
    float clasp=bell((point.z-11.412)*6.92)*smoothstep(.36,.75,point.y)*(1.-smoothstep(2.33,3.04,point.y));
    float lamp=(bell((point.z-15.65)*2.3)+bell((point.z-14.98)*3.5))*
     bell((point.y-2.75+.48*ray.y)*5.9);
    tube+=1.39*clasp+.369*lamp;
    float spill=bell((point.y-3.06)*1.44);
    float centre=bell((point.y-1.84)*.68);
    float fall=1.-smoothstep(12.85,14.62,point.z);
    float low=1.-smoothstep(.61,1.82,point.y);
    float shade=.27+.73*smoothstep(.005,.19,min(sheet.y,1.-sheet.y));
    float membrane=(.047+.222*centre+.092*spill)*shade*(1.-.88*fall);
    vec3 tint=mix(vec3(1.),vec3(1.,.687,.341),.52);
    vec3 glow=yellow*membrane+tint*min(vec3(1.03),transmitted)*.16;
    glow*=.966-.486*low;
    glow+=min(reflected,vec3(1.58))*(.049+.26*rim);
    glow*=1.-.763*fall;
    glow+=(1.-.34*low)*tube*vec3(1.4,.984,.507);
    // Raise opacity on the far side to soften the fine gold stamping.
    float alpha=mix(.728,.936,step(0.,dot(n,-v)))+.054*rim;
    gl_FragColor=vec4(glow,alpha);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`
 })
 material.forceSinglePass=true
 return material
}

export function buildSpan(m:ChamberMaterials){
 const root=group('SPAN'),b=new Batch(root)
 const railMetal=metal(0xaf906c,.243,.84,{roughnessMap:m.micro}),
  rodMetal=metal(0xa38a64,.164,.91,{emissive:0x6c441a,emissiveIntensity:.118}),
  frame=metal(0x28201c,.393,.67),lamp=flat(0xffedcb,4.8),
  floor=metal(0x513e2b,.384,.59,{roughnessMap:m.micro})
 const cloth=membrane(m)
 const width=(W-.085)*2
 b.box('SPAN/DECK',frame,0,-.076,center,width,.139,length-.208)
 b.box('SPAN/TREAD',floor,0,-.007,center,width-.071,.014,length-.251)
 b.box('SPAN/CROWN',frame,0,height-.021,center,width,.043,length-.204)
 for(const s of [-1,1]){
  const p='SPAN/'+(s>0?'E':'W'),x=s*(W-.116)
  const surface=mesh(root,p+'/PANEL',skin(s),cloth,s*(W-.139),height/2,center)
  surface.rotation.y=s*pi/2
  for(const h of [-1,1]){
   const y=h<0?.031:height-.04,k=p+'/EDGE'+h
   b.box(k,railMetal,x,y,center,.112,.081,rail*2)
   b.box(k+'/SEAL',m.rubber,x+s*.052,y+h*.036,center,.032,.027,rail*2)
   b.box(k+'/INSET',m.bronze,x-s*.065,y,center,.023,.046,rail*2)
   b.box(k+'/STOP',frame,s*W,y-h*.035,center,.083,.07,rail*2)
  }
  for(const t of [-1,1]){
   const z=center+t*(rail-.074)
   b.box(p+'/POST'+t,m.bronze,x,height/2,z,.124,height-.08,.143)
   b.box(p+'/JOIN'+t,m.dark,x+.069*s,height/2,center+t*(rail-.058),.038,height-.075,.107)
   b.box(p+'/LINER'+t,railMetal,x-.064*s,height/2,z-.059*t,.018,height-.132,.033)
   b.box(p+'/LIGHT'+t,lamp,x-.071*s,3.054,z,.036,.196,.146)
   for(const a of [-1,1]){
    const za=anchorZ[t+1],y=Y+H*a,span=Math.abs(za-z)
    const id=p+'/TIE'+t+'-'+a
    b.cyl(id,rodMetal,s*W,y,(z+za)*.5,.018,span,pi/2)
    b.box(id+'/CLIP',m.champagne,s*W,y,z,.163,.181,.072)
   }
  }
  // Three pairs of anchor plates per side. Adjacent diagonals share
  // a common pair in the middle.
  for(const offset of [-1,0,1])for(const t of [-1,1]){
   const z=anchorZ[offset+1],y=Y+H*t,k=p+'/LUG'+offset+'-'+t
   const edge=t<0?.074:height-.071
   b.box(k,railMetal,s*W,(y+edge)/2,z,.069,Math.abs(y-edge)+.039,.102)
   b.cyl(k+'/PIN',rodMetal,s*W,y,z,.065,.121,0,pi/2)
   b.cyl(k+'/CAP',m.steel,s*(W+.069),y,z,.039,.018,0,pi/2)
   b.cyl(k+'/BOLT',m.dark,s*(W+.08),y,z,.014,.009,0,pi/2)
  }
  const z=center+s*(rail-.272)
  b.box('SPAN/SOFFIT'+s,m.champagne,0,height-.102,z,width,.159,.16)
  for(const n of [-1,1])
   b.box('SPAN/SOURCE'+s+'-'+n,lamp,n*.897,height-.194,z,.358,.03,.117)
 }
 for(const {id,side,hub,anchors} of spanLayout()){
  b.cyl(id+'/BOSS',m.bronze,hub.x,hub.y,hub.z,.098,.082,0,pi/2)
  b.cyl(id+'/RING',rodMetal,hub.x+side*.046,hub.y,hub.z,.084,.019,0,pi/2)
  b.cyl(id+'/CAP',railMetal,hub.x+side*.061,hub.y,hub.z,.065,.014,0,pi/2)
  for(const [i,tip] of anchors.entries()){
   const delta=tip.clone().sub(hub),run=delta.length(),angle=Math.atan2(delta.z,delta.y)
   const k=id+'/ARM'+i
   const rod=(part:string,mat:T.Material,a:number,d:number,r:number)=>{
    const p=hub.clone().addScaledVector(delta,(a+.5*d)/run)
    b.cyl(k+part,mat,p.x,p.y,p.z,r,d,angle)
   }
   rod('',rodMetal,.084,run-.142,.021)
   rod('/COLLAR',m.steel,.079,.053,.028)
   rod('/SLEEVE',m.bronze,run-.224,.188,.031)
   rod('/STOP',m.champagne,run-.213,.022,.038)
  }
 }
 b.finish()
 return root
}
