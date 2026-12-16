import * as T from 'three'
import {plan as p,outerDock} from './plan'
import {Batch,canvas,flat,group,mesh,metal,pi} from '../visual/kit'
import {Materials} from '../visual/materials'
import {statusFace,switchPanel} from './transport'

import {makeDial} from './filigree'

// A concealed strip at either end of each copper liner produces a
// narrow return at grazing incidence. Use a small luminance ramp on
// the real side walls and soffits, with the baked field for room light.
function revealSurface(m:Materials,overhead:boolean){
 const {ctx,t}=canvas(256,256)
 const ends=ctx.createLinearGradient(0,0,overhead?0:256,overhead?256:0)
 for(const [where,level] of [[0,233],[.036,170],[.13,94],[.35,58],[.50,48],[.65,58],[.87,94],[.964,170],[1,233]]){
  ends.addColorStop(where,`rgb(${level},${level},${level})`)
 }
 ctx.fillStyle=ends;ctx.fillRect(0,0,256,256)
 const shade=ctx.createLinearGradient(0,0,overhead?256:0,overhead?0:256)
 shade.addColorStop(0,'rgba(0,0,0,.37)')
 shade.addColorStop(.3,'rgba(0,0,0,.015)')
 shade.addColorStop(.69,'rgba(0,0,0,.015)')
 shade.addColorStop(1,'rgba(0,0,0,.28)')
 ctx.fillStyle=shade;ctx.fillRect(0,0,256,256)
 t.name=overhead?'Cove return on the soffit':'Cove return on the lining'
 const material=metal(0x906641,.43,.57,{bumpMap:m.micro,bumpScale:.00064,emissiveMap:t,emissive:0xffb060,emissiveIntensity:overhead?.36:.49})
 material.name=t.name
 return material
}

export function threshold(m:Materials){
 const root=group('THRESHOLD')
 const b=new Batch(root),dial=makeDial(m)
 const {entry:{width:W,door:D,height:H}}=p
 const mid=(D+outerDock)/2,L=D-outerDock
 const rim=flat(0xf5bb74,.235)
 const wallPanel=metal(0x9f7356,.31,.73,{roughnessMap:m.micro,bumpMap:m.micro,bumpScale:.00032})
 const floor=metal(0x79604b,.34,.84,{bumpMap:m.micro,bumpScale:.001})
 const wall=metal(0x8b6341,.41,.61,{bumpMap:m.micro,bumpScale:.0007})
 const lining=revealSurface(m,false),soffit=revealSurface(m,true)
 const light=statusFace('ACCESS')
 const door=statusFace('PORTAL')
 // FX27 records the light and the stem. The lateral offset keeps the entry
 // path clear. Both faces follow the same fictional permission state.
 const screen=statusFace('ENTRY')
 const {readerX:x,readerZ:z}=p.entry
 const signal=flat(0x66e6ba,2.7)
 const reader=group('ACCESS-READER',root,x,0,z)
 const b2=new Batch(reader)
 b2.box('ACCESS-BASE',m.dark,0,.026,0,.456,.052,.322)
 b2.box('ACCESS-HILT',m.champagne,0,.071,0,.301,.059,.221)
 b2.box('ACCESS-PILLAR',m.bronze,0,.64,0,.122,1.141,.106)
 b2.box('ACCESS-FILLET',m.steel,0,.62,.058,.042,1.04,.012)
 b2.box('ACCESS-BEZEL',m.steel,0,1.358,0,.394,.594,.144)
 b2.box('ACCESS-TRIM',m.carbon,0,1.36,.081,.372,.579,.034)
 b2.face('ACCESS-FACE',screen.mat,0,1.36,.100,.308,.527)
 b2.box('ACCESS-STATUS',signal,0,1.034,.056,.29,.023,.091)
 for(let n=0;n<6;n++)b2.box('ACCESS-VENT-'+n,m.black,0,1.199+n*.024,-.076,.282,.01,.009)
 b2.finish()
 const spill=canvas(128,128)
 const fill=spill.ctx.createRadialGradient(64,64,0,64,64,63)
 fill.addColorStop(0,'#91ffe788');fill.addColorStop(.42,'#65ffcb44');fill.addColorStop(1,'#48ebff00')
 spill.ctx.fillStyle=fill;spill.ctx.fillRect(0,0,128,128)
 const lamp=mesh(reader,'ACCESS-SPILL',new T.PlaneGeometry(.511,.129),new T.MeshBasicMaterial({transparent:true,opacity:.35,blending:T.AdditiveBlending,depthWrite:false,map:spill.t}),0,1.04,.112)
 lamp.renderOrder=4
 reader.rotation.y=-.36
 b.box('ENTRY-DECK',m.bronze,0,-.102,mid,W,.20,L)
 b.box('ENTRY-CROWN',m.dark,0,H+.093,mid,W,.19,L)
 const panels=Math.round(L/1.24)
 for(const s of [-1,1]){
  for(let k=0;k<panels;k++){
   const v=outerDock+(k+.5)*L/panels
   b.box('LINING-'+s+k,wall,s*(W/2+.025),H/2,v,.05,H,L/panels-.006)
   b.box('FLOOR-'+s+k,floor,s*W/4,-.016,v,W/2-.005,.032,L/panels-.004)
   b.box('SOFFIT-'+s+k,m.bronze,s*W/4,H-.013,v,W/2-.004,.037,L/panels-.007)
  }
  dial.place(b,s,s*(W/2-.132),p.entry.dialFace.y,outerDock+p.entry.dialOffset)
  // Flush metal lining supporting the call pad in DOCK15.
  const controlZ=outerDock+.40
  b.box('CALL-TRIM-'+s,m.dark,s*(W/2-.011),H*.5,controlZ,.026,H,.693)
  b.box('CALL-FASCIA-'+s,wallPanel,s*(W/2-.024),H*.5,controlZ,.016,H-.01,.681)
  for(const edge of [-1,1]){
   b.box('CALL-REVEAL-'+s+'-'+edge,m.dark,s*(W/2-.033),1.72+edge*.328,controlZ,.003,.007,.674)
  }
  switchPanel(b,'LIFT-CONTROL-'+s,m,door.mat,s*(W/2-.051),1.72,outerDock+.40,-s*pi/2,.20)
  // VIS03 resolves nested lit heads beyond the two dials. These
  // reductions also govern collisions. No extra corridor is assumed.
  for(const [k,{z,half,head}] of p.entry.returns.entries()){
   const length=(p.entry.returns[k+1]?.z??D)-z,mid=z+length*.5,side=W/2-half
   const id='VEST-'+s+'-'+k
   b.box(id+'/rib',wall,s*(half+side*.5),H*.5,mid,side,H,length-.003)
   b.face(id+'/liner',lining,s*(half-.0016),head*.5,mid,length-.006,head,-s*pi/2)
   b.box(id+'/shadow',m.dark,s*(half+.019),head*.5,z-.005,.053,head,.011)
   b.box(id+'/reveal',m.champagne,s*(half+.058),head*.5,z-.008,.028,head,.016)
   b.box(id+'/cove',rim,s*(half+.038),head*.5,z-.013,.011,head-.02,.008)
   if(s===1){
    b.box('HEAD-RIB-'+k,wall,0,(head+H)*.5,mid,2*half,H-head,length-.003)
    b.face('HEAD-LINER-'+k,soffit,0,head-.0016,mid,2*half,length-.006,0,pi/2)
    b.box('HEAD-SHADOW-'+k,m.dark,0,head+.019,z-.005,2*half+.087,.053,.011)
    b.box('HEAD-COVE-'+k,rim,0,head+.038,z-.013,2*half+.088,.011,.008)
   }
  }
  b.box('DOOR-ENTRY-BACK-'+s,m.bronze,1.48*s,H/2,D,.939,H,.175)
  const exit=p.entry.returns[1]
  switchPanel(b,'EXIT-'+s,m,light.mat,s*(exit.half-.018),1.38,exit.z+.74,-s*pi/2,.192)
  b.box('VESTIBULE-REVEAL-'+s,m.dark,s*(W/2-.012),H/2,outerDock+.04,.09,H,.35)
  const base=p.entry.returns[0].z-outerDock
  b.box('GROOVE-'+s,m.dark,s*(W/2-.033),.08,outerDock+base*.5,.054,.155,base)
  b.box('GROOVE-LIGHT-'+s,rim,s*(W/2-.064),.138,outerDock+base*.5,.012,.009,base)
 }
 b.box('RETURN-HEADER',m.bronze,0,3.39,outerDock+.166,W,.4,.261)
 for(let i=0;i<8;i++)b.box('LOUVRE-'+i,m.dark,0,3.28+i*.035,outerDock-.08,2.83,.016,.048)
 b.finish()
 const glow=new T.PointLight(0xffbd78,7,5,2);glow.position.set(0,2.61,outerDock+p.entry.dialOffset);root.add(glow)
 return {root,signal:(unlocked:boolean,active:boolean,alert=false,red=alert)=>{
  screen.paint(unlocked?'OPEN':'READY',true)
  light.paint(unlocked?'ACCESS OPEN':'STANDBY',unlocked)
  door.paint(alert?'STEP CLEAR':active?'AVAILABLE':'IN TRANSIT',active)
  dial.tint.set(red?0xffad69:0xffbd6c)
  rim.color.set(red?0xff3120:0xf5bb74).multiplyScalar(red?1.35:.235)
  lining.emissive.set(red?0xff3826:0xffb060)
  soffit.emissive.copy(lining.emissive)
  wallPanel.emissive.set(red?0xff1c30:0).multiplyScalar(.112)
  floor.emissive.set(red?0xff0c23:0).multiplyScalar(.013)
  floor.roughness=red?.58:.34
  glow.position.set(0,red?2.54:2.61,outerDock+(red?.58:p.entry.dialOffset))
  glow.color.set(red?0xff1428:0xffc686)
  glow.intensity=red?17.5:6.45
  signal.color.set(unlocked?0x61ffc2:0x97b7ca).multiplyScalar(unlocked?3.12:1.03)
  if(lamp.material instanceof T.MeshBasicMaterial)lamp.material.opacity=unlocked?.65:.06
 }}
}
