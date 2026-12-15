import * as T from 'three'
import type {Materials} from '../visual/materials'
import {Batch,canvas,metal,pi,tau} from '../visual/kit'
import {plan} from './plan'

/** VIS03, FX33 and DOCK15 support the radial lamps. The dimensions, turned
 * profiles, floral engraving and number of sockets are original estimates.
 * Coordinates on the dial are metres in XY, with +Z toward the corridor. */
const count=32,R=plan.entry.dialRadius
function engraving(){
 const {ctx,t}=canvas(1536,1536)
 t.name='Etched dial under the bronze fret'
 ctx.translate(768,768)
 ctx.scale(768/R,768/R)
 const ring=(r:number,color:string,w:number)=>{
  ctx.beginPath();ctx.arc(0,0,r,0,tau);ctx.strokeStyle=color;ctx.lineWidth=w;ctx.stroke()
 }
 const p=(r:number,l:number,h:number)=>{
  ctx.beginPath();ctx.moveTo(r,0)
  ctx.bezierCurveTo(r+l*.31,-h,r+l*.7,-h,r+l,0)
  ctx.bezierCurveTo(r+l*.7,h,r+l*.31,h,r,0)
  ctx.closePath();ctx.fill();ctx.stroke()
 }
 ctx.fillStyle='#ae8460';ctx.beginPath();ctx.arc(0,0,R,0,tau);ctx.fill()
 for(const r of [.076,.128,.226,.316,.62,.679,.727,.759,1.02,1.147,1.326,1.48,1.517,1.551])
  ring(r,'#4f3524',.008)
 for(let i=0;i<count;i++){
  ctx.rotate(tau/count)
  ctx.fillStyle='#3f2820';ctx.strokeStyle='#ebbe80';ctx.lineWidth=.006
  p(.694,.826,.133)
  for(let k=0;k<4;k++){
   ctx.strokeStyle=['#cb9b69','#eac583','#a07857','#dab079'][k]
   ctx.fillStyle=k===1?'#7e513b':'#492f24';ctx.lineWidth=.0034
   p(.743+.025*k,.702-.054*k,.107-.013*k)
  }
  ctx.fillStyle='#75513a';ctx.strokeStyle='#dab478'
  p(.095,.208,.028)
  ctx.save();ctx.rotate(pi/count)
  ctx.fillStyle='#815834'
  for(let k=0;k<3;k++)p(.78+k*.163,.184,.031)
  ctx.restore()
  ctx.fillStyle='#e9c389'
  for(let k=-3;k<4;k++){
   ctx.beginPath();ctx.arc(1.536,k*.031,.008,0,tau);ctx.fill()
  }
 }
 const mat=metal(0xd0a875,.44,.69,{map:t,bumpMap:t,bumpScale:.00143,alphaTest:.5,
  emissive:0xffb369,emissiveMap:t,emissiveIntensity:.065})
 mat.name='Recessed copper ground'
 return mat
}

function rim(r:number,width:number,height:number){
 const profile=[[0,-.005],[0,.004],[.11,.005],[.145,.008],[.236,.009],[.285,.014],
  [.41,.011],[.48,.009],[.66,.008],[.78,.014],[.83,.013],[.97,.006],[1,.002],[1,-.005],[0,-.005]]
 return new T.LatheGeometry(profile.map(([u,v])=>new T.Vector2(r+u*width,v*height/.014)),112)
}
function wire(){
 const path:T.Vector3[]=[]
 // Peaked leaves hung between two turned retaining rings.
 for(let j=0;j<36;j++){
  const a=j*tau/36
  const x=1.1-.411*Math.cos(a),z=.019+.011*Math.sin(a)**2
  const y=.107*Math.sin(a)*(.73-.19*Math.cos(a)-.18*Math.cos(a*2))
  path.push(new T.Vector3(x,y,z))
 }
 return new T.TubeGeometry(new T.CatmullRomCurve3(path,true),30,.0076,5,true)
}

function opal(small:boolean,gain:T.IUniform<T.Color>){
 const mat=new T.ShaderMaterial({name:small?'Star sockets':'Ribbed amber glass',
  uniforms:{tint:gain},
  vertexShader:`varying vec2 dial;
   void main(){
    dial=position.xy;
    gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
   }`,
  fragmentShader:`varying vec2 dial;uniform vec3 tint;
   void main(){
    float r=length(dial),a=atan(dial.y,dial.x);
    float g=fract(52.982*fract(dot(floor(dial*3200.),vec2(.06711,.005837))));
    ${small?`
    float d=cos(a*8.);
    float z=smoothstep(-.31,-.17,d+.18)*smoothstep(.008,.026,r);
    float petal=(1.-smoothstep(.067,.074,r+.012*(1.-d)))*z;
    float centre=1.-smoothstep(.009,.014,r);
    float energy=(1.69+.61*d)*petal+1.8*centre;
    energy+=.29*exp(-88.*abs(r-.049));
    `:`
    float f=a*${count.toFixed(1)};
    float x=(r-.486)/.155;
    float petal=.5+.5*cos(f);
    float thin=smoothstep(.02,.19,petal-.20*x*x);
    float energy=thin*(1.66-.76*x*x)*(.64+.57*petal);
    energy+=.073+.38*exp(-37.*abs(r-.345));
    `}
    vec3 c=vec3(.022,.012,.004)+tint*energy*(.948+.105*g);
    gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
   }`})
 return mat
}

export function makeDial(m:Materials){
 const disc=new T.CylinderGeometry(1,1,1,112)
 const gilded=metal(0xd2a25a,.292,.81,{roughnessMap:m.micro})
 const base=metal(0x593621,.405,.7,{roughnessMap:m.micro})
 const inscription=engraving(),tint={value:new T.Color(0xffcf82)}
 const band=new T.RingGeometry(.326,.648,144),diffuser=opal(false,tint)
 const socket=new T.CircleGeometry(.079,22),bulb=opal(true,tint)
 const bezel=rim(1.549,.08,.036),outer=rim(.634,.081,.031),inner=rim(.251,.096,.037)
 const eye=rim(.038,.184,.041),bead=new T.TorusGeometry(.079,.009,5,22)
 const leaf=wire()
 function place(b:Batch,side:number,x:number,y:number,z:number){
  const tag='LENS-'+side,mat=new T.Matrix4().makeRotationY(-side*pi/2)
  mat.setPosition(x,y,z)
  const saved=b.basis
  b.basis=mat
  b.put(disc,base,tag+'/casing',0,0,-.058,R+.042,.112,R+.042,0,pi/2)
  b.put(disc,m.dark,tag+'/backing',0,0,-.008,R,.015,R,0,pi/2)
  b.face(tag,inscription,0,0,.003,2*R,2*R)
  b.put(bezel,m.champagne,tag+'/bezel',0,0,.006,1,1,1,0,pi/2)
  b.put(outer,gilded,tag+'/retainer',0,0,.009,1,1,1,0,pi/2)
  b.put(inner,gilded,tag+'/boss',0,0,.011,1,1,1,0,pi/2)
  b.put(eye,m.bronze,tag+'/hub',0,0,.007,1,1,1,0,pi/2)
  b.put(band,diffuser,tag+'/opal',0,0,.009)
  b.cyl(tag+'/hub-cap',m.champagne,0,0,.024,.046,.044,pi/2)
  for(let i=0;i<count;i++){
   const a=pi/count+i*tau/count,x=Math.cos(a),y=Math.sin(a)
   const id=tag+'/segment.'+i
   b.put(leaf,gilded,id+'/fret',0,0,0,1,1,1,0,0,a)
   b.put(bead,gilded,id+'/ring',1.313*x,1.313*y,.038,1,1,1,0,0,a)
   b.put(socket,bulb,id+'/lamp',1.313*x,1.313*y,.036,1,1,1,0,0,a)
   b.box(id+'/rib',m.bronze,.49*x,.49*y,.023,.337,.006,.018,0,0,a)
   b.cyl(id+'/pin',m.champagne,.748*x,.748*y,.018,.014,.017,pi/2)
   if(i%2===0)b.cyl(id+'/screw',m.dark,1.59*x,1.59*y,.035,.009,.004,pi/2)
  }
  b.basis=saved
 }
 return {place,tint:tint.value}
}
