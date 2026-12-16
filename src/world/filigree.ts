import * as T from 'three'
import type {Materials} from '../visual/materials'
import {Batch,canvas,metal,pi,tau} from '../visual/kit'
import {plan} from './plan'

/** Continuous turned copper. The two alternating tracks are resolved in
 * VIS03 and the six intersecting circles and chased outer band in DOCK15.
 * The exact tooling, plant designs, depth and socket interiors are original.
 * Work in XY metres. The lit surface faces +Z before wall placement. */
const {dialRadius:R,dialFace}=plan.entry
const {stations:count,hub,opal,innerTrack,outerTrack}=dialFace
export function socketAt(i:number){
 const angle=tau*i/count,outer=i%2===0
 const r=outer?outerTrack:innerTrack
 return {angle,outer,x:r*Math.cos(angle),y:r*Math.sin(angle),size:outer?.078:.090}
}

function engraving(){
 const size=1536
 const {ctx,t}=canvas(size,size)
 t.name='Counter-relief • tunnel flowers and leaves'
 ctx.translate(size/2,size/2)
 ctx.scale(size/(2*R),-size/(2*R))
 ctx.lineCap='round';ctx.lineJoin='round'
 const circle=(r:number)=>{
  ctx.beginPath();ctx.arc(0,0,r,0,tau)
 }
 const chase=(w:number,shade=false)=>{
  ctx.lineWidth=w
  ctx.strokeStyle=shade?'#806240':'#937553'
  ctx.stroke()
  ctx.lineWidth=w*.39
  ctx.strokeStyle=shade?'#deb98b':'#e7c89f'
  ctx.stroke()
 }
 const leaf=(x:number,y:number,l:number,h:number,tilt:number)=>{
  ctx.save();ctx.translate(x,y);ctx.rotate(tilt)
  ctx.beginPath();ctx.moveTo(0,0)
  ctx.bezierCurveTo(l*.23,h*.66,l*.52,h,l,0)
  ctx.bezierCurveTo(l*.59,-h*.57,l*.34,-h*.52,0,0)
  ctx.closePath();chase(.0045)
  ctx.beginPath();ctx.moveTo(0,0)
  ctx.quadraticCurveTo(l*.4,h*.135,l*.83,0);chase(.002)
  ctx.restore()
 }
 circle(R);ctx.fillStyle='#c6aa85';ctx.fill()
 for(const r of [opal+.019,opal+.066,opal+.088,1.107,1.125,R-.052,R-.026]){
  circle(r);chase(.006,true)
 }
 for(let i=0;i<count*2;i++){
  ctx.save();ctx.rotate(tau*i/(count*2))
  const v=R-.168
  // Cut a pair of fine side shoots and a tight central bud. Repeat
  // across the band, leaving a flat lip for the retaining moulding.
  ctx.beginPath();ctx.moveTo(v,0)
  ctx.bezierCurveTo(v+.009,-.022,v+.039,-.016,v+.064,0)
  ctx.bezierCurveTo(v+.039,.016,v+.009,.022,v,0);chase(.006,true)
  for(const sign of [-1,1]){
   ctx.save();ctx.scale(1,sign)
   ctx.beginPath();ctx.moveTo(v-.037,0)
   ctx.bezierCurveTo(v-.006,.031,v+.02,.013,v+.056,.044);chase(.006)
   leaf(v-.009,.014,.055,.021,.71)
   leaf(v+.011,.021,.039,.016,.045)
   leaf(v-.033,.004,.061,.021,1.22)
   leaf(v+.024,.009,.028,.013,-.24)
   leaf(v+.056,0,.044,.016,.45)
   for(let j=0;j<3;j++){
    ctx.beginPath();ctx.arc(v+.076-j*.008,.027+.006*j,.004,0,tau)
    chase(.003)
   }
   ctx.restore()
  }
  leaf(v+.011,.001,.035,.015,0)
  ctx.restore()
 }
 for(let i=0;i<count;i++){
  const {angle,outer,size,x,y}=socketAt(i)
  ctx.save();ctx.translate(x,y);ctx.rotate(angle)
  // Incised collar with six overlaid arcs on the back plate.
  for(const r of [size+.006,size+.016]){circle(r);chase(.004,true)}
  for(let k=0;k<6;k++){
   ctx.save();ctx.rotate(tau*k/6);ctx.translate(size*.65,0)
   circle(size*.68);chase(.003);ctx.restore()
  }
  ctx.restore()
  ctx.save();ctx.rotate(angle)
  const d=outer?.142:.084
  for(const sign of [-1,1]){
   ctx.save();ctx.scale(1,sign)
   ctx.beginPath();ctx.moveTo(.596,0)
   ctx.bezierCurveTo(.702,.032,.751,.101,.846+d,.076);chase(.004)
   leaf(.598,0,.137,.038,.415)
   leaf(.637,.021,.099,.025,.18)
   leaf(.719,.066,.104,.027,-.046)
   if(!outer)leaf(.768,.06,.058,.018,-.42)
   else leaf(.871,.078,.078,.027,-.61)
   ctx.restore()
  }
  leaf(.619,0,outer?.259:.166,.057,0)
  ctx.restore()
 }
 // A restrained stamped return. The broad bronze surface in VIS03 stays
 // nearly continuous between the luminous sockets at walking distance.
 const mat=metal(0xcab299,.54,.51,{map:t,bumpMap:t,bumpScale:.00192,alphaTest:.5,
  emissive:0xc49b71,emissiveMap:t,emissiveIntensity:.096})
 mat.name='Chased bronze ground'
 return mat
}

function rim(r:number,width:number,height:number){
 const profile=[[0,-.005],[0,.004],[.11,.005],[.145,.008],[.236,.009],[.285,.014],
  [.41,.011],[.48,.009],[.66,.008],[.78,.014],[.83,.013],[.97,.006],[1,.002],[1,-.005],[0,-.005]]
 return new T.LatheGeometry(profile.map(([u,v])=>new T.Vector2(r+u*width,v*height/.014)),112)
}
/** A pierced six-circle medallion over each opal lens. Its local position
 * is normalised so the finer fret can be filtered over the final pixel.
 * The larger inner rosettes have a second centre and deeper copper. */
function lamp(style:'hub'|'star'|'bud',gain:T.IUniform<T.Color>){
 return new T.ShaderMaterial({name:'Dial source • '+style,
  uniforms:{tint:gain},
  vertexShader:`varying vec2 dial;
   void main(){
    dial=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec2 dial;uniform vec3 tint;
   void main(){
    float r=length(dial),a=atan(dial.y,dial.x);
    float g=fract(52.982*fract(dot(floor(dial*650.),vec2(.06711,.005837))));
    float fl=0.,lamp=.0;
    ${style==='hub'?`
    float k=(r-${hub.toFixed(5)})/${(opal-hub).toFixed(5)};
    float f=a*${count.toFixed(1)};
    float x=.5+.5*cos(f);
    float soft=mix(.22,.46,smoothstep(.06,.46,k));
    float flute=smoothstep(.02,.43,x-.06*k);
    fl=soft+flute*(1.28+.59*x)*(.81+.33*k);
    fl+=.15+.67*exp(-32.*k)+.37*exp(-32.*(1.-k));
    lamp=.43+.44*flute;
    `:`
    float edge=min(abs(r-.232),abs(r-.918));
    for(int j=0;j<6;j++){
     float turn=float(j)*1.047197551;
     vec2 offset=dial-.466*vec2(cos(turn),sin(turn));
     edge=min(edge,abs(length(offset)-.47));
    }
    float pixel=clamp(.43*fwidth(r),.012,.185);
    float line=smoothstep(.04-pixel,.040+pixel,edge);
    float base=smoothstep(.48,.91,r);
    float petal=.5-.5*cos(6.*a);
    lamp=line*${style==='star'?'1.00':'.75'}*(1.-.32*base);
    fl=lamp*(1.78+.34*petal+.71*(1.-smoothstep(.21,.37,r)));
    fl+=.093+.12*exp(-53.*abs(r-.94));
    `}
    vec3 c=vec3(.098,.047,.018)*(1.-lamp)+tint*fl*(.951+.098*g);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
}
export function makeDial(m:Materials){
 const disc=new T.CylinderGeometry(1,1,1,112)
 const gilded=metal(0xb79967,.44,.74,{roughnessMap:m.micro})
 const base=metal(0x754628,.48,.69,{roughnessMap:m.micro})
 const inscription=engraving(),tint={value:new T.Color(0xffbd6c)}
 const band=new T.RingGeometry(hub,opal,144),diffuser=lamp('hub',tint)
 const socket=new T.CircleGeometry(1,28),star=lamp('star',tint),bud=lamp('bud',tint)
 const bezel=rim(R-.042,.075,.023),outer=rim(opal-.007,.041,.023)
 const inner=rim(hub-.052,.059,.028),eye=rim(.024,hub-.076,.021)
 const bead=new T.TorusGeometry(1,.061,6,28)
 function place(b:Batch,side:number,x:number,y:number,z:number){
  const tag='LENS-'+side,mat=new T.Matrix4().makeRotationY(-side*pi/2)
  mat.setPosition(x,y,z)
  const saved=b.basis
  b.basis=mat
  b.put(disc,base,tag+'/casing',0,0,-.058,R+.034,.112,R+.034,0,pi/2)
  b.put(disc,m.dark,tag+'/backing',0,0,-.008,R,.015,R,0,pi/2)
  b.face(tag,inscription,0,0,.003,2*R,2*R)
  b.put(bezel,m.bronze,tag+'/bezel',0,0,.005,1,1,1,0,pi/2)
  b.put(outer,gilded,tag+'/retainer',0,0,.009,1,1,1,0,pi/2)
  b.put(inner,gilded,tag+'/boss',0,0,.011,1,1,1,0,pi/2)
  b.put(eye,m.bronze,tag+'/hub',0,0,.007,1,1,1,0,pi/2)
  b.put(band,diffuser,tag+'/opal',0,0,.009)
  b.cyl(tag+'/hub-cap',m.champagne,0,0,.024,.033,.038,pi/2)
  for(let i=0;i<count;i++){
   const {angle,x,y,size,outer}=socketAt(i)
   const id=tag+'/segment.'+i
   b.put(bead,gilded,id+'/ring',x,y,.016,size,size,size,0,0,angle)
   b.put(socket,outer?star:bud,id+'/lamp',x,y,.014,size,size,1,0,0,angle)
   const a=angle+pi/count,co=Math.cos(a),si=Math.sin(a)
   const r=(hub+opal)/2
   b.box(id+'/rib',m.bronze,r*co,r*si,.018,opal-hub+.013,.004,.014,0,0,a)
   if(outer)b.cyl(id+'/screw',m.dark,(R-.016)*co,(R-.016)*si,.024,.006,.003,pi/2)
  }
  b.basis=saved
 }
 return {place,tint:tint.value}
}
