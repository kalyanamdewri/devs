import * as T from 'three'
import {plan as p,outerDock} from './plan'
import {Batch,canvas,flat,group,mesh,metal,pi} from '../visual/kit'
import {Materials} from '../visual/materials'
import {statusFace,switchPanel} from './transport'

import {makeDial} from './filigree'

export function threshold(m:Materials){
 const root=group('THRESHOLD')
 const b=new Batch(root),dial=makeDial(m)
 const {entry:{width:W,door:D,height:H}}=p
 const mid=(D+outerDock)/2,L=D-outerDock
 const rim=flat(0xf5bb74,.235)
 const wall=metal(0x8b6341,.41,.61,{bumpMap:m.micro,bumpScale:.0007})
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
 for(const s of [-1,1]){
  for(let k=0;k<6;k++){
   const v=outerDock+(k+.5)*L/6
   b.box('LINING-'+s+k,wall,s*(W/2+.025),H/2,v,.05,H,L/6-.006)
   b.box('FLOOR-'+s+k,m.bronze,s*W/4,-.016,v,W/2-.005,.032,L/6-.004)
   b.box('SOFFIT-'+s+k,m.bronze,s*W/4,H-.013,v,W/2-.004,.037,L/6-.007)
  }
  dial.place(b,s,s*(W/2-.11),1.73,outerDock+p.entry.dialOffset)
  switchPanel(b,'LIFT-CONTROL-'+s,m,door.mat,s*(W/2-.051),1.39,outerDock+.51,-s*pi/2,.23)
  for(let k=0;k<4;k++){
   const q=outerDock+4.24+k*.92
   b.box('VEST-RIB-'+s+k,m.champagne,s*(W/2-.077),H/2,q,.154,H,.19)
   b.box('VEST-INSET-'+s+k,m.dark,s*(W/2-.062),H/2,q-.113,.121,H,.027)
   b.box('VEST-COVE-'+s+k,rim,s*(W/2-.108),H/2,q-.148,.053,H-.11,.022)
   if(s===1){
    b.box('HEAD-RIB-'+k,m.champagne,0,H-.085,q,W,.17,.19)
    b.box('HEAD-SHADOW-'+k,m.dark,0,H-.069,q-.113,W,.13,.03)
    b.box('HEAD-COVE-'+k,rim,0,H-.097,q-.15,W-.19,.035,.02)
   }
  }
  b.box('DOOR-ENTRY-BACK-'+s,m.bronze,1.48*s,H/2,D,.939,H,.175)
  switchPanel(b,'EXIT-'+s,m,light.mat,s*1.41,1.36,D-.117,pi,.232)
  b.box('VESTIBULE-REVEAL-'+s,m.dark,s*(W/2-.012),H/2,outerDock+.04,.09,H,.35)
  b.box('GROOVE-'+s,m.dark,s*(W/2-.033),.08,mid,.054,.155,L)
  b.box('GROOVE-LIGHT-'+s,m.amber,s*(W/2-.064),.138,mid,.012,.012,L)
 }
 b.box('RETURN-HEADER',m.bronze,0,3.39,outerDock+.166,W,.4,.261)
 for(let i=0;i<8;i++)b.box('LOUVRE-'+i,m.dark,0,3.28+i*.035,outerDock-.08,2.83,.016,.048)
 b.finish()
 const glow=new T.PointLight(0xffbd78,7,5,2);glow.position.set(0,2.61,20.65);root.add(glow)
 return {root,signal:(unlocked:boolean,active:boolean,alert=false)=>{
  screen.paint(unlocked?'OPEN':'READY',true)
  light.paint(unlocked?'ACCESS OPEN':'STANDBY',unlocked)
  door.paint(alert?'STEP CLEAR':active?'AVAILABLE':'IN TRANSIT',active)
  dial.tint.set(alert?0xff5033:0xffcf82)
  rim.color.set(alert?0xff3120:0xf5bb74).multiplyScalar(alert?1.35:.235)
  glow.color.set(alert?0xff321b:0xffc686)
  glow.intensity=alert?14:6.45
  signal.color.set(unlocked?0x67ffc2:0x5dcec0).multiplyScalar(unlocked?3.12:1.98)
  if(lamp.material instanceof T.MeshBasicMaterial)lamp.material.opacity=unlocked?.65:.37
 }}
}
