import * as T from 'three'
import {Batch,box,canvas,flat,group,mesh,metal,pi,plane} from '../visual/kit'
import {ChamberMaterials} from '../visual/materials'
import {extend} from '../visual/local'
import {reflectedHeaders} from '../visual/cabin-optics'
import {cabinHalf as A,plan as p} from './plan'
import {doors,type Door} from './layout'
import {type Capsule,type Side,docking} from '../systems/capsule'
import type {Journey} from '../systems/journey'

/** Original status graphic, with no biometric data or copied lettering. */
export function statusFace(title:string){
 const {t,ctx}=canvas(200,344)
 const mat=new T.MeshBasicMaterial({map:t,side:T.DoubleSide})
 let current=''
 function paint(sub:string,go=true){
  if(current===sub+go)return
  current=sub+go
  const g=ctx.createLinearGradient(0,0,0,344)
  g.addColorStop(0,'#1a3745');g.addColorStop(1,'#486879')
  ctx.fillStyle=g;ctx.fillRect(0,0,200,344)
  ctx.strokeStyle='#badfe260';ctx.lineWidth=2
  ctx.beginPath();ctx.moveTo(14,58);ctx.lineTo(186,58);ctx.moveTo(14,270);ctx.lineTo(186,270);ctx.stroke()
  ctx.fillStyle='#e0f3f3';ctx.font='16px monospace';ctx.textAlign='left';ctx.fillText(title,13,36)
  ctx.fillStyle=go?'#baffdf':'#ffc0a4';ctx.fillRect(166,24,12,12)
  ctx.textAlign='center'
  for(let i=0;i<9;i++)if(i!==4){
   ctx.fillStyle=go?'#b4dcee':'#94b7ca'
   ctx.fillRect(54+(i%3)*32,112+Math.floor(i/3)*32,26,26)
  }
  ctx.font='bold 18px monospace';ctx.fillStyle='#eee';ctx.fillText(sub,100,245)
  ctx.fillStyle='#d9e6ec';ctx.font='13px monospace';ctx.fillText('AMAYA',100,312)
  t.needsUpdate=true
 }
 paint('READY')
 return {mat,paint}
}
export function switchPanel(b:Batch,id:string,m:ChamberMaterials,face:T.Material,x:number,y:number,z:number,yaw=0,w=.21){
 const h=w*1.72
 b.box(id+'-casing',m.dark,x,y,z,w+.033,h+.033,.028,yaw)
 b.box(id+'-lip',m.steel,x+Math.sin(yaw)*.016,y,z+Math.cos(yaw)*.016,w+.019,h+.019,.009,yaw)
 b.face(id,face,x+Math.sin(yaw)*.023,y,z+Math.cos(yaw)*.023,w,h,yaw)
}
/** All leaves slide apart in the same tangent direction. Track geometry stays put. */
export function sliding(parent:T.Group,m:ChamberMaterials,id:string,width:number,height:number,material:T.Material,thick=false,track=0){
 const parts=[-1,1].map(sign=>{
  const g=group(id+'/'+(sign>0?'E':'W'),parent)
  g.position.z=track
  const x=sign*width*.25
  const lift=track?.032:0,trim=track?.009:0
  const mid=(height+lift-trim)*.5
  if(!thick)plane(g,g.name+'/laminate',material,x,mid,0,width*.5-.009,height-.018-lift-trim)
  else box(g,g.name+'/leaf',material,x,height*.5,0,width*.5-.006,height-.01,.041,.005)
  const transit=/^(GATE|POD)-[01]$/.test(id)
  // DOCK15 and C08 show three dark lines through the closed glass.
  // Carry the two secondary seams on the leaves. The stills constrain
  // their closed interval, not the mechanical travel or hidden overlap.
  // C09 has a dark centre on the far shutter, with a nearly clear
  // middle on the near one. Both halves still meet when closed.
  const inner=id==='POD-1'
  const meeting=inner?.002:transit?.0105:.007
  if(transit){
   const u=sign*p.pod.glassSpan/2
   const bead=box(g,g.name+'/edge-bead',m.bronze,u,mid,0,.014,height-.022,.014)
   bead.renderOrder=2
   box(g,g.name+'/edge-seal',m.dark,u-sign*.003,mid,0,.008,height-.022,.015)
  }
  const edge=box(g,g.name+'/meeting',inner?m.podGlass:m.dark,sign*meeting*.5,mid,0,meeting,height-lift-trim,.026)
  edge.renderOrder=2
  box(g,g.name+'/shoe',m.bronze,x,track?.039:.022,0,width/2,.039,track?.029:.036)
  if(thick)box(g,g.name+'/reveal',m.champagne,sign*.047,height*.5,.023,.009,height,.004)
  return g
 })
 return (v:number)=>{
  const gap=width*.5*v
  parts[0].position.x=-gap;parts[1].position.x=gap
 }
}

export function architectureDoors(parent:T.Group,m:ChamberMaterials){
 // Share only the fixed, opaque hardware on the lab floor. Keep the
 // moving leaves and sorted glass in their door's frame. The bunker
 // entrance is reparented separately when the passage is assembled.
 const hardware=new Batch(group('LAB-DOOR-HARDWARE',parent))
 const moves=doors.map((door:Door)=>{
  const {id,axis,width,x,z}=door,entry=id==='DOOR-ENTRY',projection=id==='DOOR-CINEMA-S'
  const dark=projection||id==='DOOR-WASH-S'
  const H=entry?p.entry.height:p.lab.ceiling,h=entry?p.entry.returns.at(-1)!.head:2.6
  const g=group(id,parent,x,0,z)
  if(axis==='z')g.rotation.y=-pi/2
  g.updateMatrix()
  const local=new Batch(g)
  const b=entry?local:hardware
  if(!entry)hardware.basis=g.matrix
  // Thin room leaves slide on an offset guide inside the 100 mm collision
  // strip. Keep both floating seals and the pocket doors on their own datum.
  const track=entry||dark?0:p.lab.glassTrack
  const metal=track?m.bronze:m.champagne
  for(const s of [-1,1]){
   const offset=s*(width/2+.033)
   b.box(id+'-JAMB'+s,metal,offset,h/2,track?-.019:0,.068,h,track?.068:.106)
   b.box(id+'-CHANNEL'+s,m.dark,offset-s*.023,h/2,track?-.022:0,.026,h,track?.072:.116)
   if(track){
    b.box(id+'-STOP'+s,metal,offset,h/2,.055,.066,h,.012)
    b.box(id+'-INSET'+s,m.dark,offset+s*.019,h/2,.0615,.0055,h-.043,.002)
    b.box(id+'-RUBBER'+s,m.dark,offset-s*.028,h/2,.054,.006,h-.009,.013)
   }
   b.box(id+'-EYE'+s,m.low,offset,1.45,track?.061:.055,.012,.034,.009)
  }
  b.box(id+'-head',metal,0,h+.042,0,width+.132,.092,.116)
  b.box(id+'-return',m.dark,0,h-.012,track?-.018:0,width,.025,track?.064:.105)
  if(dark||entry)b.box(id+'-transom',entry?m.bronze:m.wall,0,(H+h)/2,0,width,H-h,.133)
  else local.face(id+'-fan',m.glass,0,(H+h)/2,0,width,H-h)
  b.box(id+'-floor',m.steel,0,.009,0,width+.13,.017,.105)
  if(track){
   for(const s of [-1,1]){
    b.box(id+'-TRACK'+s,m.dark,0,.018,track+.017*s,width+.13,.002,.004)
    b.box(id+'-HEAD-SEAL'+s,m.dark,0,h+.051,.0586*s,width+.103,.004,.002)
   }
  }
  if(entry)b.box('SILL-ENTRY',m.steel,0,.025,0,3,.05,.40)
  local.finish()
  const move=sliding(g,m,id,width,h,entry?m.outerGlass:dark?m.wall:m.glass,dark,track)
  return (j:Journey)=>move(j.open.get(id)??0)
 })
 hardware.finish()
 return (j:Journey)=>moves.forEach(f=>f(j))
}
export function buildTransport(m:ChamberMaterials){
 const root=group('TRANSIT'),cabin=group('POD',root)
 const panel=statusFace('TRANSFER'),signal=statusFace('CAPSULE')
 const lit=flat(0xffe3a9,5.5)
 const pilot=flat(0x5fdcc6,3.4)
 const filament=flat(0xffcf8a,.62),rim=flat(0xffe3a6,2.35)
 const revealLamp=flat(0xffdaa4,.35)
 const header=metal(0x5a3728,.48,.85,{roughnessMap:m.micro,emissive:0xff1236,emissiveIntensity:0})
 // A red diffuser with a dark return and a narrow, brighter rim. The
 // fall-off is local to each individual panel, including reflected views.
 extend(header,'edge-fed-red',shader=>{
  shader.vertexShader='varying vec2 panelSpot;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   panelSpot=uv*2.-1.;`)
  shader.fragmentShader='varying vec2 panelSpot;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
   #include <emissivemap_fragment>
   vec2 edge=panelSpot*panelSpot;
   float line=exp(-abs(abs(panelSpot.x)-.798)*72.);
   float falloff=.94-.32*edge.x-.23*edge.y+.52*edge.x*edge.x*edge.x;
   totalEmissiveRadiance*=falloff+line*vec3(1.75,38.,11.);`)
 })
 // Broad, red-lined lip. Its narrow highlights align with the two
 // recessed light boxes. Keep the response tied to the physical car.
 const hoodFinish=metal(0x4c3730,.6,.49,{roughnessMap:m.micro,emissive:0xf71835,emissiveIntensity:0})
 extend(hoodFinish,'hood-spill',shader=>{
  shader.vertexShader='varying vec2 hoodSpot;\n'+shader.vertexShader.replace('#include <begin_vertex>',`
   #include <begin_vertex>
   hoodSpot=uv*2.-1.;`)
  shader.fragmentShader='varying vec2 hoodSpot;\n'+shader.fragmentShader.replace('#include <emissivemap_fragment>',`
   #include <emissivemap_fragment>
   vec2 rel=vec2((abs(hoodSpot.x)-.463)*16.,hoodSpot.y*.89);
   float band=exp(-dot(rel,rel));
   totalEmissiveRadiance*=vec3(.13,.09,.11)+band*vec3(.76,2.,1.25);`)
 })
 const paired=flat(0xffda8d,.7)
 const sidePanel=metal(0x492c22,.463,.85,{roughnessMap:m.micro})
 const blade=metal(0xc4a276,.41,.58,{roughnessMap:m.micro})
 const diffuserBack=metal(0x5a4639,.39,.61)
 // C09 resolves individual vanes from straight ahead. In VP02 the
 // aperture shines across the cabin. Approximate the directional diffuser
 // using each point's own direction to the eye, including mirror eyes.
 const scatter={value:lit.color}
 for(const surface of [blade,diffuserBack])extend(surface,'vent-light',shader=>{
  shader.uniforms.recessLight=scatter
  shader.fragmentShader='uniform vec3 recessLight;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
   vec3 sight=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
   float through=smoothstep(.31,.82,abs(sight.x));
   outgoingLight+=recessLight*(.023+through*.98);
   #include <opaque_fragment>`)
 })
 // Bright extruded fascia at the receiving dock. Headlight and returns
 // share this finish. C08 has a broad, warm cap above the seam.
 const receiver=metal(0xe8bd82,.31,.68,{roughnessMap:m.micro,emissive:0x744629,emissiveIntensity:.41})
 const sillMetal=metal(0x43382f,.29,.82,{roughnessMap:m.micro})
 const seam=metal(0x49423c,.37,.72)
 const rail=flat(0xffac54,.53)
 const f=new Batch(cabin),fixed=new Batch(group('DOCKS',root))
 const {side:W,aperture:D,head:H,clear:B,cheekTop:top,cheekFoot:foot,returnDepth:tail}=p.pod
 const flare=top-foot,span=W-top-tail
 const deck=metal(0x79533d,.38,.76,{bumpMap:m.micro,bumpScale:.0014,roughnessMap:m.micro,
  emissive:0x8f5511,emissiveIntensity:.26})
 const optics=reflectedHeaders(m.podGlass,deck)
 // Recess the outer corners of the sill under the raked cheeks. The
 // centre remains flush with the dock and supports the full walking strip.
 const plate=(id:string,mat:T.Material,margin:number,y:number,depth:number)=>{
  const w=A-margin
  const s=new T.Shape()
  s.moveTo(-w,w);s.lineTo(w,w);s.lineTo(w,-w+flare)
  s.lineTo(w-.286,-w+flare);s.lineTo(w-.286,-w)
  s.lineTo(-w+.286,-w);s.lineTo(-w+.286,-w+flare);s.lineTo(-w,-w+flare);s.closePath()
  const geometry=new T.ExtrudeGeometry(s,{depth:depth-.006,bevelThickness:.003,bevelSize:.003,bevelSegments:2})
  geometry.rotateX(-pi/2)
  mesh(cabin,id,geometry,mat,0,y-depth+.003,0)
 }
 plate('POD-PLATE',sillMetal,.006,-.012,.174)
 plate('POD-SOLE',m.dark,.084,-.181,.035)
 plate('POD-VINYL',deck,.025,0,.014)
 f.face('POD-ROOF',m.podGlass,0,H-.017,(tail-top)*.5,W-.074,span+.008,0,pi*.5)
 for(const s of [-1,1]){
  f.box('POD-KEEL-'+s,sillMetal,s*(A-.017),-.077,-flare/2,.043,.151,W-flare)
  f.box('POD-EDGE-'+s,sidePanel,s*(A-.031),-.006,-flare/2,.038,.017,W-flare-.017)
  f.box('POD-GASKET-'+s,m.rubber,s*(A-.052),.018,(tail-top)*.5,.032,.032,span)
  f.box('POD-SPLICE-'+s,m.carbon,s*(A+.005),-.083,0,.002,.172,.007)
  for(let j=0;j<4;j++){
   f.box('POD-RETAINER-'+s+'.'+j,m.bronze,s*(A-.045),-.169,(j-1.5)*.756-flare*.5,.081,.046,.684)
   for(const end of [-1,1]){
    const y=H-.115-.052*(j%2),z=end*(A-(end>0?top:tail)+.086+.07*Math.floor(j/2))
    f.cyl('POD-CAP-FIX-'+s+'.'+j+'.'+end,m.steel,s*(A-.004),y,z,.009,.018,0,pi/2)
   }
  }
  f.box('POD-RAIL-'+s,seam,s*(A-.046),H-.014,(tail-top)/2,.013,.008,span)
  f.box('POD-CAP-'+s,m.steel,s*(A-.041),H-.005,(tail-top)/2,.006,.005,span)
  f.face('POD-VIEW-'+s,m.podGlass,s*(A-.052),H/2,(tail-top)/2,span+.009,H,s*pi/2)
  for(let i=-5;i<=5;i++)
   f.cyl('POD-FIX-'+s+'-'+i,m.steel,s*(A-.101),.002,i*.292,.012,.006)
 }
 const movers:Array<(s:Capsule)=>void>=[]
 const cut=new T.Shape()
 cut.moveTo(0,0);cut.lineTo(foot,0);cut.lineTo(top,H);cut.lineTo(0,H);cut.closePath()
 const fin=new T.ExtrudeGeometry(cut,{depth:.084,bevelThickness:.005,bevelSize:.006,bevelSegments:2})
 for(const i of [0,1] as Side[]){
  const sign=i===0?1:-1
  const z=sign*(A-p.pod.sealInset[i])
  const part='POD-'+i
  const machine=group(part,cabin,0,0,z)
  const slide=sliding(machine,m,part,D,B,m.podGlass)
  const portal=group('GATE-'+i,root,0,0,docking[i])
  const gates=sliding(portal,m,'GATE-'+i,D,3.02,i===1?m.gateGlass:m.outerGlass)
  movers.push(s=>{slide(s.door(i));gates(s.door(i))})
  // The two ends carry the roof. Keep the central glass clear across the
  // full width. The angled end and shorter return use different cap depths.
  const cap=i===0?top:tail,inner=sign*(A-cap)
  const front=(inset:number)=>inner-sign*inset
  // The reverse photograph places the paired lamps behind the
  // flared lip. The infill ends just over the moving pane.
  const hood=i===0?p.pod.sealInset[0]-.015:0
  const face=sign*(A-hood-.021)
  f.box(part+'/header',header,0,(H+B)/2,sign*(A-(cap+hood)*.5-.009),W-.201,H-B,cap-hood-.026)
  f.box(part+'/reveal-lip',seam,0,H-.03,face,W-.197,.022,.017)
  f.box(part+'/rail',m.dark,0,H-.041,front(.008),W-.24,.051,.044)
  f.box(part+'/under',sillMetal,0,B+.009,sign*(A-(cap+hood)/2),W-.211,.019,cap-hood-.031)
  f.box(part+'/channel',m.black,0,B-.002,z,D*1.8,.012,.091)
  if(!i){
   f.box(part+'/hood',hoodFinish,0,H-.014,A-hood*.5,W-.108,.025,hood)
   f.box(part+'/hood-lip',m.bronze,0,H-.008,A-.005,W-.101,.016,.011)
  }
  for(const side of [-1,1]){
   if(i===0){
    // Small rectangular lamps above the seam, facing back to the tunnel.
    const u=side*.822
    f.box(part+'/bezel'+side,m.champagne,u,B+.298,face+.001,.247,.124,.012)
    f.box(part+'/inlay'+side,m.dark,u,B+.298,face+.009,.234,.112,.008)
    f.box(part+'/paired'+side,paired,u,B+.298,face+.015,.215,.098,.006)
    f.box(part+'/return-strip'+side,header,side*(A-.208),B/2,face+.004,.244,B,.035)
    f.box(part+'/hood-trim'+side,m.bronze,side*(A-.105),H-.018,A-hood*.5,.01,.031,hood)
   }
   f.box(part+'/separator'+side,seam,side*.943,3.06,face,.019,.427,.009)
   f.box(part+'/soffit'+side,i?paired:lit,side*1.104,B-.011,front(-.123),.176,.015,.048)
   for(const e of [-1,1])f.box(part+'/lensTrim'+side+e,seam,side*1.104,B-.01,front(-.123+e*.037),.22,.018,.013)
   // A short bevel at the light aperture catches an oblique side view.
   f.box(part+'/light-return'+side,i?lit:blade,side*(A-.202),3.06,front(.041),.188,.27,.034,sign*side*.47)
   f.box(part+'/return-bead'+side,m.champagne,side*(A-.103),3.035,front(.009),.014,.414,.044)
  }
  f.box(part+'/diffuser',lit,0,3.062,front(.015),i?W-.501:2.80,.267,.015)
  if(!i){
   f.box(part+'/louvre-back',diffuserBack,0,3.06,front(.035),2.82,.31,.014)
   for(let k=0;k<6;k++)f.box(part+'/louvre'+k,blade,0,2.952+.046*k,front(.056),2.801,.019,.054,0,sign*.59)
   for(let k=-1;k<=2;k++)f.box(part+'/light-stop'+k,blade,(k-.5)*.945,3.064,front(.08),.017,.303,.015)
  }else{
   for(let k=-2;k<=2;k++)f.box(part+'/light-stop'+k,m.bronze,k*.627,3.062,front(.025),.012,.28,.009)
  }
  f.box(part+'/reveal',m.steel,0,B-.015,front(.017),W-.205,.043,.034)
  const lipWidth=W-(i?.079:.608)
  f.box(part+'/sill',m.champagne,0,-.017,z,lipWidth,.05,.18)
  for(let k=-1;k<2;k++)f.box(part+'/sill-cut'+k,m.dark,0,.0084,z+k*.053,lipWidth-.10,.002,.007)
  f.box(part+'/sill-base',sillMetal,0,-.122,sign*(A-.012),lipWidth,.126,.028)
  for(const side of [-1,1]){
   const x=side*((A+D/2)*.5)
   f.box(part+'/post'+side,header,side*(A-.154),H/2,front(-.166),.133,H,.32)
   f.box(part+'/slider'+side,m.dark,side*(A-.163),B/2,front(-.096),.042,B,.117)
   f.face(part+'/return'+side,m.podGlass,x,B/2,z+sign*.056,A-D/2,B)
   f.box(part+'/gasket'+side,m.dark,side*(D/2+.012),B/2,z+sign*.05,.022,B,.05)
   f.box(part+'/finger'+side,m.champagne,side*1.394,B/2,z-.014*sign,.087,B,.117)
   switchPanel(f,part+'/panel'+side,m,panel.mat,side*1.40,1.32,z-sign*.084,i===0?pi:0,.137)
   for(let l=0;l<3;l++)f.box(part+'/pilot'+side+l,pilot,side*1.39,.17+l*.081,z-sign*.08,.026,.042,.026)
   if(i===0){
    // The two flared fins have a plumb inside and an outward-raked nose.
    // Both extrusions face +Z. Their depths run toward -X from opposite starts.
    const edge=side*(A-.047)
    const cheek=mesh(cabin,part+'/wedge'+side,fin,sidePanel,edge+.042,0,inner)
    cheek.rotation.y=-pi/2
    f.box(part+'/slope'+side,sillMetal,edge,H/2,A-flare*.5,.099,Math.hypot(H,flare),.012,0,Math.atan2(flare,H))
    f.box(part+'/edge'+side,m.bronze,edge,H/2,inner,.101,H,.021)
    f.box(part+'/edge-lit'+side,rail,edge,H/2,front(.014),.062,H-.19,.007)
   }else{
    f.box(part+'/side'+side,sidePanel,side*(A-.052),H/2,-A+tail*.5,.096,H,tail)
    f.box(part+'/nose'+side,header,side*(A-.041),H/2,inner,.105,H,.029)
    f.box(part+'/side-trim'+side,m.champagne,side*(A-.103),.88,-A+tail*.5,.007,.019,tail-.015)
    f.box(part+'/lining'+side,seam,side*(A-.102),.42,-A+tail*.5,.004,.816,tail-.017)
   }
   for(let k=0;k<3;k++){
    f.box(part+'/ankle'+side+k,m.carbon,side*(A-.022),.177+k*.096,front(.026),.049,.091,.058)
    f.box(part+'/ankle-lit'+side+k,pilot,side*(A+.006),.177+k*.096,front(.026),.007,.024,.021)
   }
   fixed.box('DOCK-'+i+'/jamb'+side,i?receiver:m.champagne,side*(A-.061),1.7,docking[i],.19,3.42,.17)
   fixed.box('DOCK-'+i+'/seal'+side,m.dark,side*(A-.158),1.62,docking[i],.029,3.25,.18)
   fixed.face('DOCK-'+i+'/fixed'+side,i===1?m.gateGlass:m.outerGlass,x,1.53,docking[i]+sign*.04,A-D/2,3.06)
   // DOCK15 shows the outer call pads in the side lining. Their faint
   // doubles on the glass do not require a second pair of terminals.
   if(i===1){
    fixed.box('DOCK-'+i+'/control'+side,m.bronze,side*1.54,1.49,docking[i]+sign*.034,.245,3.01,.083)
    switchPanel(fixed,'DOCK-'+i+'/call'+side,m,signal.mat,side*1.54,1.35,docking[i]+sign*.086,pi,.18)
   }
  }
  fixed.box('DOCK-'+i+'/header',i?receiver:m.champagne,0,3.275,docking[i],W,.49,.198)
  fixed.box('DOCK-'+i+'/headlight',i?filament:revealLamp,0,3.01,docking[i],W-.3,.031,.211)
  fixed.box('DOCK-'+i+'/sill',m.bronze,0,-.058,docking[i],W,.116,.256)
  fixed.box('DOCK-'+i+'/lip',i?filament:rim,0,-.026,docking[i],W-.27,.027,.261)
  for(const s of [-1,1])fixed.box('DOCK-'+i+'/lamp'+s,i?filament:revealLamp,s*(A-.143),1.51,docking[i]-sign*.08,.027,3.05,.062)
 }
 f.finish();fixed.finish()
 return {root,cabin,update(s:Capsule,redStudy=false){
  cabin.position.z=s.z
  for(const fn of movers)fn(s)
  const ready=s.idle,stalled=s.phase==='recovery',red=stalled||redStudy
  lit.color.set(red?0xff9186:0xffe3a9).multiplyScalar(red?5.2:5.5)
  paired.color.set(red?0xffad99:0xffda8d).multiplyScalar(red?8:1.23)
  rim.color.set(red?0xff2132:0xffe3a6).multiplyScalar(red?7:2.35)
  filament.color.set(red?0xff2534:0xffcf8a).multiplyScalar(red?4.3:.62)
  rail.color.set(red?0xff3743:0xffac54).multiplyScalar(red?5.3:.53)
  revealLamp.color.set(red?0xff1a2f:0xffdaa4).multiplyScalar(red?4.4:.35)
  receiver.emissive.set(red?0xff0d2b:0x744629)
  receiver.emissiveIntensity=red?1.05:.41
  header.emissiveIntensity=red?1.52:0
  hoodFinish.emissiveIntensity=red?.88:0
  sidePanel.emissive.set(red?0xff0d28:0).multiplyScalar(.74)
  pilot.color.set(ready?0x46e3ae:0xff5a25).multiplyScalar(ready?2.2:2.8)
  optics(s.z,lit.color,pilot.color)
  panel.paint(ready?(s.dock===0?'LAB':'EXIT'):s.phase.toUpperCase(),ready)
  signal.paint(ready?(s.dock===0?'OUTER':'LAB'):stalled?'STEP CLEAR':'IN TRANSIT',ready)
 }}
}
