import * as T from 'three'
import {buildGrove} from './grove'
import {plan} from './plan'
import {Batch,group,metal,pi,rng} from '../visual/kit'
import {skyDome,roofReturn,solarFocus,solarPosition} from '../visual/daylight'
import {Materials,studio} from '../visual/materials'
const P=plan.bunker
/** Triangular side cheek, broad end toward the soil. */
function wedge(depth:number,h:number,thickness:number){
 const a=new T.Shape()
 a.moveTo(-depth/2,-.19);a.lineTo(depth/2,-.19);a.lineTo(depth/2,h);a.lineTo(depth/2-.19,h);a.closePath()
 return new T.ExtrudeGeometry(a,{depth:thickness,bevelSegments:1,bevelSize:.015,bevelThickness:.015})
}
function buildBunker(m:Materials){
 const g=group('BUNKER')
 const b=new Batch(g,true)
 const seam=metal(0x5a5142,.93,.04,{map:m.concreteMap})
 const concrete=m.concrete,shade=metal(0x73644f,.94,.04,{map:m.concreteMap,bumpMap:m.concreteMap,bumpScale:.013})
 const dry=metal(0x897c68,.88,.02,{roughnessMap:m.micro,map:m.concreteMap})
 const steel=metal(0x847557,.41,.81)
 const polished=metal(0x68827a,.17,.72,{roughnessMap:m.micro})
 const a=rng(56)
 const F=P.face,B=F-P.depth,hw=P.shell,R=P.portico/2,D=plan.entry.door,h=20.58,head=5.26
 const tone=(v=1)=>{const n=(.92+.08*a())*v;return new T.Color(n*.963,n,n)}
 // Behind the entry, a full shell of side slabs encloses the below-grade isolation chamber.
 b.box('ROOF-PLENUM',dry,0,P.height-.93,(B+D)/2,hw*2-.42,1.82,D-B-.26)
 b.box('ROOF-SKIN',polished,0,P.height-.009,(B+D)/2,hw*2-.55,.062,D-B-.49)
 b.box('BACK',shade,0,P.height*.5,B+.923,hw*2-.108,P.height-.02,1.78)
 b.box('ROOF-L-B',concrete,0,P.height,B+.16,40.2,.27,.32)
 b.box('ROOF-L-F',concrete,0,P.height,D-.16,40.2,.27,.32)
 b.box('RECESS-CEILING',shade,0,head+.31,(D+F)/2-.042,2*R+.088,.62,F-D+.088)
 b.box('RECESS-REAR',shade,0,(head+plan.entry.height)/2,D-.124,2*R+.032,head-plan.entry.height+.074,.262)
 // Eight narrow climbing strips stop inside the canopy. The connecting
 // substrate hides the gap behind a step even at ground-level grazing angles.
 const step=(F-D-.035)/8
 b.box('FLUTES-SUPPORT',shade,0,h-.003,(D+F)/2-.008,hw*2-.066,.256,F-D-.006)
 for(let k=0;k<8;k++){
  const z=F-.01-(k+.5)*step
  const extent=.277+k*.136
  b.box('SOFFIT-RIB-'+k,concrete,0,h+extent*.5,z+.043,hw*2-.068,extent,step-.082,0,0,0,0xfff5dd)
  b.box('SOFFIT-CUT-'+k,dry,0,h+(extent-.061)*.5,z-step*.5+.046,hw*2-.075,extent-.061,.107)
 }
 b.box('RECESS-SLAB',dry,0,-.108,(D+F)/2-.031,2*R+.068,.21,F-D+.103)
 for(let n=0;n<12;n++)for(let k=0;k<4;k++){
  b.box('RECESS-JOINT-'+n+'.'+k,shade,-R+(n+.5)*2*R/12,-.013,D+(k+.5)*(F-D)/4,2*R/12-.006,.026,(F-D)/4-.007,0,0,0,tone())
 }
 for(const s of [-1,1]){
  const tag=s<0?'W':'E'
  b.box('SHELL-'+tag,concrete,s*(hw-.74),P.height/2,(B+D)/2,1.48,P.height,D-B)
  b.box('CAP-'+tag,concrete,s*(hw-.16),P.height,(B+D)/2,.34,.27,D-B)
  b.box('SPLAY-'+tag,concrete,s*(R+hw)/2,h/2,(D+F)/2-.055,hw-R,h,F-D-.038)
  b.box('PORTICO-'+tag,shade,s*(R+.128),head*.5,(D+F)/2-.051,.264,head+.052,F-D+.092)
  b.box('SETBACK-'+tag,shade,s*(R+plan.entry.width/2)/2,head/2,D-.128,R-plan.entry.width/2+.032,head+.081,.251)
  b.box('ENTRY-FRAME-'+tag,steel,s*1.953,1.85,D+.019,.17,3.7,.114)
  b.box('SEAL-LIGHT-'+tag,m.low,s*1.86,1.78,D+.078,.025,3.5,.017)
  for(let j=0;j<5;j++){
   const w=(R-1.99)/5
   b.box('RETURN-'+tag+j,shade,s*(2.00+w*(j+.5)),2.62,D+.012,w-.016,5.20,.03,0,0,0,tone())
   b.box('RECESS-RIB-'+tag+j,dry,s*(R-.025),head*.5,D+.49+j*.697,.056,head,.084)
   b.box('RUNWAY-'+tag+j,m.low,s*(R-.065),.14,D+.49+j*.697,.037,.081,.067)
  }
  b.box('BASE-'+tag,seam,s*(R-.014),.15,(D+F)/2,.044,.3,F-D)
  for(const [i,x] of [11.84,17.56].entries()){
   const half=i===0?.46:.7
   b.box('BUTTRESS-'+tag+i,concrete,s*x,9.79,F+.28,half*2,19.72,.59,0,0,0,new T.Color(.57,.55,.51))
   b.box('JOINT-'+tag+i,seam,s*x,9.8,F+.031,half*2+.092,19.65,.08)
   b.box('BUTTRESS-FOOT-'+tag+i,dry,s*x,.35,F+.38,half*2+.077,.7,.75)
  }
  // The rear curtain has four fin edges in GR07.
  for(const [k,x] of [12.2,18.53].entries()){
   b.put(wedge(k===0?2.96:4.61,19.3,.54),shade,'BACK-FIN-'+tag+k,s*x,0,B-(k===0?1.48:2.305),1,1,1,-pi/2)
  }
  const flank=wedge(3.42,20.54,F-D)
  b.put(flank,concrete,'CHEEK-'+tag,s*(hw+1.71),0,s===-1?D:F,1,1,1,s===-1?0:pi)
  for(let i=0;i<8;i++){
   const end=i===0||i===7
   const dim=end?3.35:1.58
   const z=B+.70+i*(D-B-2.81)/7
   const rib=wedge(dim,end?19.45:18.48,end?1.06:.39)
   b.put(rib,dry,'RIB-'+tag+i,s*(hw+dim/2-.03),0,z+s*(end?.53:.195),1,1,1,s===-1?0:pi)
   const reach=(end?19.45:18.48)-.045
   b.box('RIB-REGLET-'+tag+i,seam,s*(hw+.006),reach*.5,z,.014,reach,end?1.073:.403)
  }
 }
 b.box('ENTRANCE-OVER',steel,0,3.635,D+.016,4.06,.16,.129)
 b.box('BEAM',m.amber,0,3.537,D+.065,3.74,.023,.042)
 b.box('FACADE',concrete,0,(h+head+.082)/2,(F+D)/2,hw*2-.004,h-head-.082,F-D-.109)
 // Casting bays, horizontal lifts and countersunk tie holes.
 const cuts=[-hw,-17.53,-14.69,-11.84,-8.65,-R,-2.79,0,2.79,R,8.65,11.84,14.69,17.53,hw]
 const rows=[-.13,2.65,head,7.91,10.43,13.18,15.73,18.42,20.58]
 for(let i=1;i<cuts.length;i++)for(let k=1;k<rows.length;k++){
  const x=(cuts[i]+cuts[i-1])*.5,y=(rows[k]+rows[k-1])*.5,w=cuts[i]-cuts[i-1],height=rows[k]-rows[k-1]
  if(Math.abs(x)<R&&y<head)continue
  const id='FORM-'+i+'.'+k
  b.box(id,concrete,x,y,F-.014,w-.009,height-.012,.052,0,0,0,tone(.406+.391*y/h))
  for(const sx of [-1,1])for(const sy of [-1,1]){
   b.cyl(id+'-TIE'+sx+sy,seam,x+sx*(w*.5-.30),y+sy*(height*.5-.32),F+.012,.018,.004,pi/2)
   b.cyl(id+'-PLUG'+sx+sy,dry,x+sx*(w*.5-.30),y+sy*(height*.5-.32),F+.015,.012,.003,pi/2)
  }
 }
 for(const y of [10.44,18.42,20.52])b.box('HORIZONTAL-'+y,seam,0,y,F+.008,hw*2,.052,.027)
 // Reflected green-grey roof, projecting spine and round-ended rear recesses.
 const topBehind=B-6.10
 b.box('SPINE',concrete,0,P.ridge-.58,topBehind+P.bridge/2,9.07,1.16,P.bridge)
 b.box('RIDGE',shade,0,P.ridge+.038,topBehind+P.bridge/2,6.8,.084,P.bridge-2.3)
 for(const s of [-1,1]){
  b.box('RIDGE-LIP-'+s,dry,3.4*s,P.ridge+.076,topBehind+P.bridge/2,.14,.16,P.bridge-2.3)
  b.box('RIDGE-SEAL-'+s,seam,3.28*s,P.ridge+.087,topBehind+P.bridge/2,.084,.015,P.bridge-2.3)
 }
 // The upper face of the return joins the short cantilevered roof slab.
 // Shear the front of the concrete solid while keeping its back at the wall.
 // Both round bores continue all the way to the shadowed inset at the rear wall.
 const taper=new T.Shape()
 taper.moveTo(-6.73,0);taper.lineTo(6.73,0);taper.lineTo(4.52,P.ridge);taper.lineTo(-4.52,P.ridge);taper.closePath()
 const vent=new T.Path();vent.absarc(0,6.66,4.10,0,pi*2,true);taper.holes.push(vent)
 const slot=new T.Path();slot.moveTo(-1.08,14.5);slot.absarc(0,14.5,1.08,pi,0,false)
 slot.lineTo(1.08,20.84);slot.absarc(0,20.84,1.08,0,pi,false);slot.closePath();taper.holes.push(slot)
 const depth=P.taper+.09
 const back=new T.ExtrudeGeometry(taper,{depth,curveSegments:32,bevelSegments:2,bevelSize:.043,bevelThickness:.032})
 const pos=back.getAttribute('position'),uv=back.getAttribute('uv')
 const color=[]
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i),z=pos.getZ(i),c=.32+.17*y/P.ridge
  pos.setZ(i,z+(P.taper-6.10)*y/P.ridge*(1-z/depth))
  uv.setXY(i,uv.getX(i)*.13,uv.getY(i)*.13)
  const hole=Math.abs(pos.getX(i))<4.32
  const shadow=(hole&&Math.abs(back.getAttribute('normal').getZ(i))<.25?.19:1)*(1-(hole?.92:.24)*Math.min(1,Math.max(0,z/depth)))
  color.push(c*shadow,c*shadow,c*shadow)
 }
 back.setAttribute('color',new T.Float32BufferAttribute(color,3))
 back.computeVertexNormals()
 const skin=concrete.clone();skin.vertexColors=true
 b.put(back,skin,'REAR-RETURN',0,-.021,B-P.taper)
 b.box('BACK-OCCLUSION',m.black,0,11.31,B-.088,9.08,22.62,.14)
 b.finish()
 return g
}
export function exterior(scene:T.Scene,m:Materials){
 const root=group('GROVE-AND-OUTER-SHELL',scene)
 const land=buildGrove({start:plan.path.spawn,halfWidth:P.width/2,depth:P.depth})
 land.root.position.z=P.face
 const building=buildBunker(m)
 const env=studio(true)
 const fog=new T.FogExp2(0xb3b3a6,.00195)
 const sky=skyDome(root)
 const roof=roofReturn(building)
 root.add(land.root,building)
 const hemi=new T.HemisphereLight(0xd6e6ff,0x74644b,.98)
 const sun=new T.DirectionalLight(0xffe7bd,5.47)
 sun.position.copy(solarPosition)
 sun.target.position.copy(solarFocus)
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-78,right:78,bottom:-59,top:59,near:3,far:190})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00017;sun.shadow.normalBias=.014
 root.add(sun,sun.target,hemi)
 return {root,env,dome:sky.dome,sky,roof,fog,land,building,sun,hemi}
}
