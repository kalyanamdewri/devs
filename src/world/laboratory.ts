import * as T from 'three'
import {plan as p,innerDock} from './plan'
import {sections,projector,rear,doors} from './layout'
import {Batch,flat,group,metal,pi,rng} from '../visual/kit'
import {extend} from '../visual/local'
import {bakeRoom} from '../visual/irradiance'
import {Materials,type ChamberMaterials} from '../visual/materials'
import {buildInstrument} from './instrument'
import {fitWell,lineWell,grating} from './well'
import {equipmentStands} from './stands'
import {architectureDoors} from './transport'

export function laboratory(m:Materials){
 const root=group('LAB')
 const {ceiling:H,wall:W,well:Q,cell:C,grid:G}=p.lab
 const instrument=buildInstrument();instrument.position.y=p.lab.base;root.add(instrument)
 const b=new Batch(root),a=rng(191)
 const floor=metal(0x423120,.46,.64,{map:m.patina,bumpMap:m.patina,bumpScale:.003,roughnessMap:m.patina})
 const grille=grating(m),slots=flat(0xffccb4,.642)
 const panel=metal(0x2b2421,.52,.56,{bumpMap:m.concreteMap,bumpScale:.0016})
 // The open grid looks much darker from the desk aisle than the
 // large soffit over the landing. Separate the painted sides from the
 // burnished bottom lips without changing the pitch or heights.
 const ribs=metal(0x181311,.48,.78,{envMapIntensity:.22,roughnessMap:m.micro})
 const soffit=metal(0x231913,.56,.62,{envMapIntensity:.50,bumpMap:m.concreteMap,bumpScale:.0016})
 // Avoid treating the inner faces of the grid as polished strips.
 // At grazing angles narrow beams can dominate an entire reflected row.
 extend(ribs,'coffer-black',s=>{s.fragmentShader=s.fragmentShader.replace(
  '#include <opaque_fragment>',`
   vec3 dir=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
   vec3 axis=inverseTransformDirection(normal,viewMatrix);
   float trim=smoothstep(.48,.94,abs(dir.z))*smoothstep(.5,.95,-axis.y);
   outgoingLight*=mix(vec3(.262,.239,.222),vec3(.709,.62,.52),trim);
   outgoingLight+=vec3(.078,.039,.015)*trim*pow(max(0.,1.-abs(dir.y)),3.);
   #include <opaque_fragment>`)})
 const bounce=bakeRoom()
 bounce.apply(floor,.29)
 bounce.apply(panel,.112)
 // Lateral illumination from the long openings catches the powder
 // coat inside the coffer before the dark rib webs. Separate the two.
 bounce.apply(soffit,.295)
 const paleGold=flat(0xffe1ad,2.55)
 for(let u=-9;u<9;u++)for(let v=-9;v<9;v++){
  const x=G*(u+.5),z=G*(v+.5),d=Math.max(Math.abs(x),Math.abs(z))
  const id='TILE/'+(u+9)+'.'+(v+9)
  const core=d<C
  if(d<G)continue
  const gray=.84+a()*.16,tint=new T.Color(gray,gray,gray)
  b.box(id+'/slab',m.dark,x,-.109,z,G,.181,G)
  b.box(id+'/floor',core?grille:floor,x,-.01,z,G-.004,.02,G-.004,0,0,0,tint)
  b.box(id+'/roof',panel,x,H+.141,z,G,.16,G)
  const grid=!core&&(x< -C||x>C&&z> -C)
  b.box(id+'/ceiling',core?grille:grid?soffit:panel,x,H+(grid?.05:.015),z,G-.004,.027,G-.004)
  if(grid){
   b.box(id+'/rib',ribs,x-G/2,H-.035,z,.047,.189,G)
   b.box(id+'/flange',ribs,x-G/2,H-.117,z,.091,.019,G)
   b.box(id+'/span',ribs,x,H-.035,z-G/2,G,.183,.05)
   b.box(id+'/flangeB',ribs,x,H-.116,z-G/2,G,.016,.092)
  }
 }
 lineWell(b,m)
 equipmentStands(b,m)
 for(const k of [0,1,2,3]){
  const r=pi*k/2,dx=Math.sin(r),dz=Math.cos(r)
  function rail(id:string,mat:T.Material,rad:number,y:number,len:number,height:number,thick:number){
   b.box(id+'-'+k,mat,dx*rad,y,dz*rad,len,height,thick,r)
  }
  // The glass sleeve meets two lined openings. Their far joints are inferred.
  b.face('WELL-PANE-'+k,m.caseGlass,dx*Q,H/2,dz*Q,2*Q,H,r)
  rail('WELL-BEAD',m.dark,Q,.015,2*Q,.035,.023)
  rail('WELL-LIP',m.champagne,Q,H-.012,2*Q,.023,.023)
  // ART15 shows a break at each end of the floor source. Leave the
  // glazing foot clear so it can also return the near luminous band.
  const rad=C+.187,gap=.116,span=.762,reach=rad-.06
  rail('CORE-DOOR-STRIP',m.white,rad,.003,2*(reach-span-gap),.008,.12)
  for(const side of [-1,1]){
   const arm=reach-span*.5
   b.box('CORE-DOOR-STRIP-END'+side+'-'+k,m.white,dx*rad+dz*side*arm,.003,dz*rad-dx*side*arm,span,.008,.12,r)
   b.box('CROSS-TIE-'+side+'-'+k,m.dark,dx*rad+dz*side*(reach-span-gap*.5),.003,dz*rad-dx*side*(reach-span-gap*.5),gap,.008,.12,r)
  }
  b.box('CORE-DOOR-STRIP-ELBOW-'+k,m.white,(dx+dz)*rad,.003,(dz-dx)*rad,.12,.008,.12,r)
  rail('CORE-GASKET',m.dark,C+.077,.004,2*C,.01,.021)
  rail('CORE-OVER',m.dark,C+.054,H-.015,2*C+.15,.027,.074)
  const sx=dx+dz,sz=dz-dx
  b.box('CORNER-'+k,m.bronze,C*sx,H/2,C*sz,.146,H,.146)
  // The red return is visible from the workstation end of the near
  // post in DESK22. The opposite faces in ART15 are bronze.
  if(k===3){
   const enamel=metal(0x6f1e15,.35,.34,{roughnessMap:m.micro})
   b.box('CORNER-3/RETURN',enamel,-C-.074,H/2,C,.006,H-.028,.143)
   b.box('CORNER-3/NOSING',enamel,-C-.054,H/2,C+.074,.045,H-.028,.006)
  }
  b.box('EDGE-'+k,m.dark,Q*sx,H/2,Q*sz,.014,H,.014)
 }
 // Recessed illumination in small groups behind the lattice.
 for(const i of [-2])for(const j of [-1,1]){
  for(const y of [.0015,H-.002])for(const u of [-1,1])for(const v of [-1,1]){
   const x=i*1.31+u*.082,z=j*1.31+v*.082
   b.box('WELL-ESCUTCHEON-'+i+'.'+j+'-'+u+'.'+v+'.'+y,m.dark,x,y,z,.109,.003,.122)
   b.box('WELL-INSERT-'+i+'.'+j+'-'+u+'.'+v+'.'+y,slots,x,y,z,.062,.004,.063)
  }
 }
 fitWell(b,m)
 for(const s of [-1,1]){
  b.box('VISTA-'+s,m.dark,s*1.83,H/2,W+.05,.14,H,.37)
  b.box('VISTA-CAP-'+s,paleGold,s*1.78,H/2,W-.138,.023,H,.012)
  for(const k of [0,1]){
   const y=k===0?.057:H-.136
   b.box('AISLE-'+s+k,m.bronze,s*C,y,6.64,.038,.068,6.63)
   b.box('GUTTER-'+s+k,k?paleGold:m.white,s*(C-.083),k?H-.024:.007,6.64,.045,.014,6.59)
  }
  b.box('LANDING-SIDE-'+s,m.bronze,s*2.6,.035,innerDock-.21,1.53,.07,.114)
 }
 partitionFrames(b,m,panel)
 // Opaque backing in occupied corners and services. Preserve long through-lines across desks.
 b.box('PROJ-BLACKOUT',m.black,projector.x,H/2,-W+.035,W-C,H,.08)
 b.box('PROJ-BLACKOUT-E',m.black,W-.042,H/2,-projector.x,.092,H,W-C)
 b.box('SERVICES-BACK',m.wall,0,H/2,-W+.065,C*2,H,.14)
 for(let i=0;i<4;i++){
  const r=i*pi/2
  b.box('SHOE-'+i,m.bronze,Math.sin(r)*W,.039,Math.cos(r)*W,i===0?.01:W*2,.078,.083,r)
  // Stop the perimeter light at the acoustic lining in the dark room.
  const short=i===1||i===2
  b.box('PERIMETER-'+i,paleGold,Math.sin(r)*(W-.063)-(i===2?(W-C)*.5:0),.079,Math.cos(r)*(W-.063)+(i===1?(W-C)*.5:0),i===0?.01:short?W+C:W*2,.023,.025,r)
  b.box('HIGH-'+i,m.dark,Math.sin(r)*W,H-.11,Math.cos(r)*W,2*W,.22,.11,r)
 }
 // A fine recessed border returns above the workstation bays (DESK22).
 for(const side of [-1,1]){
  const z=side*(W-.083),x=-(W+C)/2
  b.box('PERIMETER-CEILING-'+side,paleGold,x,H-.235,z,W-C,.019,.031)
  b.box('PERIMETER-KICK-'+side,m.white,x,.078,z,W-C,.018,.012)
 }
 // The landing floor terminates at the shared sill.
 b.box('DOCK-BRIDGE',m.bronze,0,-.006,(p.cube.radius+innerDock)*.5,3.68,.012,innerDock-p.cube.radius)
 b.finish()
 const updateDoors=architectureDoors(root,m)
 const key=new T.PointLight(0xffe4d5,4.75,5.9,2)
 key.position.set(.1,3.46,.81);root.add(key)
 const pool=new T.PointLight(0xffc8a6,1.59,4.7,2)
 pool.position.set(-.79,.06,.75);root.add(pool)
 return {root,updateDoors,instrument,floor,bounce}
}

export function partitionFrames(b:Batch,m:ChamberMaterials,panel:T.Material){
 const H=p.lab.ceiling
 for(const part of sections){
  const {id,axis,x,z,kind,length}=part, ry=axis==='z'?pi/2:0
  const glass=kind==='glass'
  const n=(id==='CORE-N'||id==='CORE-S')?3:glass?Math.ceil(length/1.78):Math.ceil(length/.91)
  const step=length/n
  for(let i=0;i<n;i++){
   const tx=x+(axis==='x'?1:0)*((i+.5)*step-length/2)
   const tz=z+(axis==='z'?1:0)*((i+.5)*step-length/2)
   if(glass){
    b.face(id+'/GL'+i,m.glass,tx,H/2,tz,step-.006,H-.02,ry)
   }else{
    b.box(id+'/P'+i,kind==='lined'?m.wall:panel,tx,H/2,tz,step-.004,H,.12,ry)
   }
   const u=tx-(axis==='x'?step/2:0),v=tz-(axis==='z'?step/2:0)
   b.box(id+'/SEAL'+i,m.dark,u,H/2,v,glass?.004:.016,H,glass?.012:.11,ry)
  }
  for(const k of [0,1]){
   // Offset the fixed shoe opposite the room leaves. The glazing stays
   // in the partition plane. Leave space to run the moving shoe past it.
   const shim=glass&&k===0&&doors.some(d=>d.id==='DOOR-'+id.slice(0,-2))?.0175:0
   const a=x+(axis==='z'?shim:0),b0=z-(axis==='x'?shim:0)
   const core=id.startsWith('CORE-')
   b.box(id+'/CAP'+k,m.bronze,a,k?H-.06:core?.008:.033,b0,length,k?.114:core?.016:.056,glass?.057:.133,ry)
   b.box(id+'/KEY'+k,m.dark,a,k?H-.092:core?.0165:.062,b0,length,core&&!k?.003:.009,glass?.063:.137,ry)
  }
 }
}
