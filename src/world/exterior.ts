import * as T from 'three'
import {buildGrove} from './grove'
import {plan} from './plan'
import {fluteRise,profile} from './profile'
import {Batch,group,metal,pi,rng} from '../visual/kit'
import {skyDome,roofReturn,solarFocus,solarPosition} from '../visual/daylight'
import {Materials,studio} from '../visual/materials'
const P=plan.bunker
// A narrow fin receives little sky where it meets the wall. Bake a
// smooth occlusion gradient into the two cheeks, retaining a brighter
// exposed edge. The normal remains available for direct illumination.
function cast<TGeometry extends T.BufferGeometry>(g:TGeometry,depth:number,closed=.235,edge=.545){
 const a=g.getAttribute('position'),n=g.getAttribute('normal')
 const shade=[]
 for(let i=0;i<a.count;i++){
  const reach=T.MathUtils.clamp(.5-a.getX(i)/depth,0,1)
  const contact=closed+(edge-closed)*reach
  const tint=T.MathUtils.lerp(1,contact,Math.abs(n.getZ(i)))
  shade.push(tint,tint,tint)
 }
 g.setAttribute('color',new T.Float32BufferAttribute(shade,3))
 return g
}
/** Triangular side cheek, broad end toward the soil. */
function wedge(depth:number,h:number,thickness:number,foot=-.19){
 const a=new T.Shape()
 a.moveTo(-depth/2,foot);a.lineTo(depth/2,foot);a.lineTo(depth/2,h);a.lineTo(depth/2-.19,h);a.closePath()
 return cast(new T.ExtrudeGeometry(a,{depth:thickness,bevelSegments:1,bevelSize:.015,bevelThickness:.015}),depth)
}
export function buildBunker(m:Pick<Materials,'concrete'|'concreteMap'|'micro'|'low'|'amber'|'black'>){
 const g=group('BUNKER')
 const b=new Batch(g,true)
 const seam=metal(0x5a5142,.93,.04,{map:m.concreteMap})
 const concrete=m.concrete,shade=metal(0x73644f,.94,.04,{map:m.concreteMap,bumpMap:m.concreteMap,bumpScale:.013})
 const dry=metal(0x897c68,.88,.02,{roughnessMap:m.micro,map:m.concreteMap})
 const steel=metal(0x847557,.41,.81)
 const polished=metal(0x68827a,.17,.72,{roughnessMap:m.micro})
 const fin=concrete.clone();fin.vertexColors=true
 const fascia=concrete.clone();fascia.color.multiplyScalar(1.44)
 const a=rng(56)
 const F=P.face,B=F-P.depth,hw=P.shell,R=P.portico/2,D=plan.entry.door,h=profile.front,head=profile.mouth
 const tone=(v=1)=>{const n=(.92+.08*a())*v;return new T.Color(n*.963,n,n)}
 // The reflected plate stops at the last broad side fin. The stepped
 // canopy continues over the reveal, independently of the entry door.
 const {roofEnd,step,fluteDepth}=profile
 b.box('ROOF-PLENUM',dry,0,P.height-.93,(B+roofEnd)/2,hw*2-.42,1.82,P.roofLength-.26)
 b.box('ROOF-SKIN',polished,0,P.height-.009,(B+roofEnd)/2,hw*2-.55,.062,P.roofLength-.49)
 b.box('BACK',shade,0,P.height*.5,B+.923,hw*2-.108,P.height-.02,1.78)
 b.box('ROOF-L-B',concrete,0,P.height,B+.16,40.2,.27,.32)
 b.box('ROOF-L-F',concrete,0,P.height,roofEnd-.16,40.2,.27,.32)
 b.box('ROOF-TURN',concrete,0,P.height-.95,roofEnd-.106,2*hw-.04,1.90,.212)
 b.box('RECESS-CEILING',shade,0,head+.31,(D+F)/2-.042,2*R+.088,.62,F-D+.088)
 b.box('RECESS-REAR',shade,0,(head+plan.entry.height)/2,D-.124,2*R+.032,head-plan.entry.height+.074,.262)
 // GR10 resolves six light edges running across the top and down each
 // outside cheek. The undersides share a continuous structural backing.
 const relief=.75
 const blade=cast(new T.BoxGeometry(),1,.093,.29)
 b.box('FLUTES-SUPPORT',shade,0,h-.003,(roofEnd+F)/2,hw*2-2*relief,.256,F-roofEnd)
 for(let k=0;k<P.flutes;k++){
  const z=F-.01-(k+.5)*step
  const extent=fluteRise(k)
  const face=F-k*step
  b.box('SOFFIT-RIB-'+k,fascia,0,h+extent*.5,face-fluteDepth/2,hw*2-.01,extent,fluteDepth,0,0,0,0xfff5dd)
  b.box('SOFFIT-CUT-'+k,dry,0,h+(extent-.19)*.5,z-fluteDepth*.5,hw*2-2*relief,extent-.19,step-fluteDepth+.024)
  for(const s of [-1,1]){
   const id='FORE-FIN-'+(s>0?'E':'W')+k
   b.put(blade,fin,id,s*(hw-relief*.5),h*.5,face-fluteDepth/2,relief+.01,h,fluteDepth,s>0?pi:0)
   if(k>0)b.box(id+'-SEAM',seam,s*(hw-relief-.01),h*.5,face+.044,.053,h,.1)
  }
 }
 const cheek=wedge(3.42,h,fluteDepth)
 const sidePitch=(P.roofLength-2*P.finInset)/(P.finCount-1)
 const sideRibs=Array.from({length:P.finCount},(_,i)=>{
  const end=i===0||i===P.finCount-1
  const dim=end?3.35:.96,thick=end?1.02:.74
  const z=B+P.finInset+i*sidePitch
  return {dim,thick,z,geo:wedge(dim,P.finHeight,thick,(F-z)*P.grade-.28)}
 })
 const backRibs=[2.96,4.61].map(d=>wedge(d,P.finHeight,.68,(F-B)*P.grade-.25))
 b.box('RECESS-SLAB',dry,0,-.108,(D+F)/2-.031,2*R+.068,.21,F-D+.103)
 for(let n=0;n<12;n++)for(let k=0;k<4;k++){
  b.box('RECESS-JOINT-'+n+'.'+k,shade,-R+(n+.5)*2*R/12,-.013,D+(k+.5)*(F-D)/4,2*R/12-.006,.026,(F-D)/4-.007,0,0,0,tone())
 }
 for(const s of [-1,1]){
  const tag=s<0?'W':'E'
  b.box('SHELL-'+tag,concrete,s*(hw-.74),P.height/2,(B+roofEnd)/2,1.48,P.height,P.roofLength)
  b.box('CAP-'+tag,concrete,s*(hw-.16),P.height,(B+roofEnd)/2,.34,.27,P.roofLength)
  b.box('FORE-WALL-'+tag,shade,s*(hw-relief-.36),h/2,(roofEnd+D)/2,.72,h,D-roofEnd+.042)
  b.box('SPLAY-'+tag,shade,s*(R+hw-relief)/2,h/2,(D+F)/2-.055,hw-R-relief,h,F-D-.038)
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
   b.box('BUTTRESS-'+tag+i,concrete,s*x,9.79,F+.083,half*2,19.72,.196,0,0,0,new T.Color(.57,.55,.51))
   b.box('JOINT-'+tag+i,seam,s*x,9.8,F+.031,half*2+.092,19.65,.08)
   b.box('BUTTRESS-FOOT-'+tag+i,dry,s*x,.35,F+.161,half*2+.077,.7,.31)
  }
  // Recessed blades sit on a narrow cast sill. It follows the grade
  // and closes the reveal down to the terrain's existing cut edge.
  const run=F-roofEnd
  b.box('FORE-SILL-'+tag,dry,s*(hw-relief*.5),P.grade*run*.5-.18,(F+roofEnd)*.5,
   relief+.15,.61,run*Math.hypot(1,P.grade),0,Math.atan(P.grade))
  // Two rear fins on either side of the return, then seven along
  // each flank. All the heads follow one datum above the rising meadow.
  for(const [k,x] of [12.2,18.53].entries()){
   const depth=k===0?2.96:4.61
   b.put(backRibs[k],fin,'BACK-FIN-'+tag+k,s*x+.34,0,B-depth*.5+.052,1,1,1,-pi/2,0,0,0xb6aa9d)
   b.box('BACK-REGLET-'+tag+k,seam,x*s,P.finHeight/2,B+.025,.754,P.finHeight-.05,.06)
  }
  b.put(cheek,concrete,'CHEEK-'+tag,s*(hw+1.71),0,s===-1?F-fluteDepth:F,1,1,1,s===-1?0:pi)
  for(const [i,{dim,thick,z,geo}] of sideRibs.entries()){
   b.put(geo,fin,'RIB-'+tag+i,s*(hw+dim/2-.03),0,z+s*thick/2,1,1,1,s===-1?0:pi,0,0,0xc5b29e)
   b.box('RIB-REGLET-'+tag+i,seam,s*(hw+.006),P.finHeight*.5,z,.014,P.finHeight-.047,thick+.047)
  }
  for(const y of [8.43,12.83,17.15]){
   b.box('FLANK-LIFT-'+tag+y,seam,s*(hw+.003),y,(B+roofEnd)/2,.013,.021,P.roofLength-.02)
   b.box('REAR-LIFT-'+tag+y,seam,s*(hw/2),y,B+.033,hw-.091,.033,.014)
  }
 }
 b.box('ENTRANCE-OVER',steel,0,3.635,D+.016,4.06,.16,.129)
 b.box('BEAM',m.amber,0,3.537,D+.065,3.74,.023,.042)
 b.box('FACADE',concrete,0,(h+head+.082)/2,(F+D)/2,hw*2-2*relief-.033,h-head-.082,F-D-.109)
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
 // GR07 and GR10. A continuous folded spine joins a shorter
 // cantilever to the raked return behind the main curtain wall.
 const {crown,toe,backPlane,toeY:exposedBottom,slope,cos,end,thickness}=profile
 const castBottom=exposedBottom-1.1
 const span=P.ridge-exposedBottom
 const width=P.footHalf+(P.footHalf-P.crownHalf)*1.10/span
 b.box('SPINE',concrete,0,P.ridge-thickness*.5,(backPlane+end)/2,P.crownHalf*2,thickness,end-backPlane)
 b.box('RIDGE',dry,0,P.ridge+.119,crown+P.bridge/2,6.8,.24,P.bridge-4.12)
 for(const s of [-1,1]){
  b.box('RIDGE-LIP-'+s,concrete,3.4*s,P.ridge+.16,crown+P.bridge/2,.18,.32,P.bridge-4.12)
  b.box('RIDGE-SEAL-'+s,seam,3.28*s,P.ridge+.24,crown+P.bridge/2,.076,.013,P.bridge-4.12)
 }
 const taper=new T.Shape()
 taper.moveTo(-width,castBottom);taper.lineTo(width,castBottom)
 taper.lineTo(P.crownHalf,P.ridge);taper.lineTo(-P.crownHalf,P.ridge);taper.closePath()
 // Circular on the sloping face, so the local vertical radius in XY is
 // shortened by cos(theta). The cuts continue to dark recessed backs.
 const vent=new T.Path()
 vent.absellipse(0,P.ventY,P.ventRadius,P.ventRadius*cos,0,2*pi,true)
 taper.holes.push(vent)
 const slot=new T.Path(),r=P.slotRadius
 slot.moveTo(-r,P.slotBottom)
 slot.absellipse(0,P.slotBottom,r,r*cos,pi,0,false)
 slot.lineTo(r,P.slotTop);slot.absellipse(0,P.slotTop,r,r*cos,0,pi,false)
 slot.closePath();taper.holes.push(slot)
 const depth=backPlane-toe
 const back=new T.ExtrudeGeometry(taper,{depth,curveSegments:32,bevelSegments:2,bevelSize:.043,bevelThickness:.032})
 const pos=back.getAttribute('position'),uv=back.getAttribute('uv')
 const color=[]
 for(let i=0;i<pos.count;i++){
  const y=pos.getY(i),z=pos.getZ(i)
  const c=(back.getAttribute('normal').getZ(i)<-.9?.31:1)*(.72+.28*y/P.ridge)
  pos.setZ(i,z+(y-exposedBottom)*slope*(1-z/depth))
  uv.setXY(i,uv.getX(i)*.13,uv.getY(i)*.13)
  const hole=Math.abs(pos.getX(i))<P.ventRadius+.075
  const shadow=(hole&&Math.abs(back.getAttribute('normal').getZ(i))<.25?.19:1)*(1-(hole?.92:.24)*Math.min(1,Math.max(0,z/depth)))
  color.push(c*shadow,c*shadow,c*shadow)
 }
 back.setAttribute('color',new T.Float32BufferAttribute(color,3))
 back.computeVertexNormals()
 const skin=concrete.clone();skin.vertexColors=true;skin.metalness=0;skin.roughness=.98
 b.put(back,skin,'REAR-RETURN',0,0,toe)
 b.box('BACK-WEB',shade,0,P.height*.5,(B+backPlane)/2,P.crownHalf*1.94,P.height-.03,P.reveal+.11)
 b.box('BACK-OCCLUSION',m.black,0,(castBottom+P.ridge-thickness)*.5,backPlane-.068,2*P.crownHalf-.04,
  P.ridge-thickness-castBottom,.10)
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
 // The solar camera looks across the clearing. Its positive horizontal
 // extent includes the walkable return and the trees behind the visitor.
 const returnEdge=plan.bunker.face+plan.path.end+4-solarFocus.z
 sun.shadow.intensity=.81
 Object.assign(sun.shadow.camera,{left:-78,right:Math.max(78,returnEdge),bottom:-59,top:59,near:3,far:190})
 sun.shadow.camera.updateProjectionMatrix();sun.shadow.bias=-.00017;sun.shadow.normalBias=.014
 root.add(sun,sun.target,hemi)
 return {root,env,dome:sky.dome,sky,roof,fog,land,building,sun,hemi}
}
