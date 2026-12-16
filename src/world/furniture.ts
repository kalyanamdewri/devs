import {headphones} from './headphones'
import {chairSpoke,chairSurround,chairSwivel} from './swivel'
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {Batch,box,cylinder,canvas,flat,group,metal,pi,rng,tau} from '../visual/kit'
import {contact,Materials} from '../visual/materials'
import {projector,stations,rear,scanner,seats,benchDatum} from './layout'
import {placeSpecimen} from './specimen'
import {sweepSeconds,sweepX} from '../systems/sweep'
import {plan} from './plan'
import {statusFace} from './transport'
import {provisions,slidingPanes} from './provisions'
import {basin,stem,spout,flushKey,casework,coolers} from '../systems/services'
import {caster,flex,keycap,taskBack,upholstery} from './furniture-forms'
import {keyLayout,legends,tray,upholsteryMaterials,consoleGeometry as consolePart,deskOptics} from './furniture-finishes'

import {trace} from '../systems/experiment'
export {trace}
function display(number:number){
 const {t,ctx:g}=canvas(768,432)
 t.name='Station '+number+' · live display'
 const mat=metal(0x171c1e,.201,.36,{emissive:0xf2fcff,emissiveMap:t,emissiveIntensity:1.06})
 let last=-1
 let channel=0,freeze=-1,awake=false,source:string[]|undefined
 function set(line:number,hold:number){channel=line;freeze=hold;awake=true;last=-1}
 function update(now:number,active:boolean){
  const time=freeze<0?now:freeze
  if(!active&&!awake){
   if(last===-2)return
   last=-2;g.fillStyle='#0c0e0d';g.fillRect(0,0,768,432);t.needsUpdate=true;return
  }
  // Awake terminals and paused samples use the same eighth-second
  // tick as instrumentPanel. Idle rows update at half the rate.
  const sample=Math.floor(time*8)
  const k=awake?sample:sample-sample%2
  if(k===last)return
  last=k
  // DESK10 guides the weight of the thin blue-grey gutters. The data and
  // labels are original. The trace is shared with the inspection panel.
  g.fillStyle='#2b4351';g.fillRect(0,0,768,432)
  g.strokeStyle='#597b8b';g.lineWidth=1
  g.fillStyle='#406578';g.fillRect(0,0,768,29)
  g.fillStyle='#c7d6d7';g.font='14px monospace';g.textAlign='left'
  g.fillText('AMAYA   /   STATE REVIEW',15,19)
  g.fillText('0'+number+'     '+['A','B','C'][channel]+(freeze>=0?'   HOLD':'   LIVE'),625,19)
  g.font='12px monospace';g.lineWidth=1
  for(let i=0;i<3;i++){
   const x=[10,174,600][i],w=[154,416,158][i]
   g.strokeRect(x,35,w,361)
   g.fillStyle='#496978';g.fillRect(x,35,w,23)
   g.fillStyle=i===1?'#355461':'#294351';g.fillRect(x+1,59,w-2,336)
   g.fillStyle='#d3ede8';g.fillText(['CHANNELS','PHASE RESIDUAL','SAMPLES'][i],x+10,51)
  }
  for(let i=0;i<12;i++){
   const v=trace(i*10,k*.125+number+channel*2.3)
   g.fillStyle=i===number-1?'#537987':'#aac6ce'
   if(i===number-1){g.fillRect(11,64+i*27,152,25);g.fillStyle='#f3ffff'}
   g.fillText('P'+String(i+1).padStart(2,'0')+'   '+(v>=0?'+':'')+v.toFixed(4),22,80+i*27)
   g.fillStyle='#a3bec8';g.fillText('0'+(348+i*4)+'    '+(Math.abs(v)*700+5).toFixed(2),611,80+i*27)
   g.fillStyle='#558090';g.fillRect(612,86+i*27,Math.round(Math.abs(v)*124),1.7)
  }
  g.strokeStyle='#385768'
  for(let i=0;i<=15;i++){
   g.beginPath();g.moveTo(190+i*25.5,72);g.lineTo(190+i*25.5,249);g.stroke()
   if(i<=12){g.beginPath();g.moveTo(190,72+i*14.75);g.lineTo(573,72+i*14.75);g.stroke()}
  }
  for(let n=0;n<3;n++){
   g.strokeStyle=['#92b8bd','#d9c180','#6990a5'][n]
   g.lineWidth=1.9;g.beginPath()
   for(let i=0;i<125;i++){
    const y=102+59*n+trace(i,k*.125+number+channel*2.3+n*.81)*29
    g.lineTo(190+i*3.08,y)
   }
   g.stroke()
  }
  g.fillStyle='#213c48';g.fillRect(175,260,414,135)
  g.fillStyle='#527784';g.fillRect(175,260,414,19)
  g.font='11px monospace'
  g.fillStyle='#c2e0e1';g.fillText('INDEX     MEASUREMENT       NEIGHBOURS       DELTA',189,274)
  // Use the same source text as the panel. A physical screen remains
  // readable when the overlay is dismissed.
  if(source){
   g.fillStyle='#527784';g.fillRect(175,260,414,19)
   g.fillStyle='#c2e0e1';g.fillText('SHARED    /    experiment.ts',189,274)
   source.forEach((line,i)=>{g.fillStyle=i===4?'#f2cd8b':'#cae6ed';g.fillText(line,189,294+18*i)})
  }else for(let row=0;row<6;row++){
   const phase=k*.125+number+channel*2.3,i=row+52
   const v=trace(i,phase),delta=v-trace(i-1,phase)
   const y=294+18*row
   if(row===3){g.fillStyle='#375365';g.fillRect(175,y-13,414,17)}
   g.fillStyle='#8cb8c8';g.fillText(String(i).padStart(4,'0'),189,y)
   g.fillStyle='#cde0db';g.fillText(v.toFixed(6),255,y)
   g.fillStyle='#dbca8a';g.fillText(trace(i,phase+.81).toFixed(5),343,y)
   g.fillStyle='#8dc3dc';g.fillText(trace(i,phase+1.62).toFixed(5),414,y)
   g.fillStyle='#aec4cf';g.fillText(delta.toFixed(6),488,y)
  }
  g.font='12px monospace'
  g.fillStyle='#41697a';g.fillRect(0,404,768,28)
  g.fillStyle='#90b7c3';g.fillRect(170,31,2,368)
  g.fillStyle='#bed7d9'
  g.fillText('SAMPLE  '+String(k).padStart(6,'0'),15,422)
  g.fillText('P'+String(number).padStart(2,'0')+'     '+trace(55,number+channel*2.3+k*.125).toFixed(6),613,422)
  t.needsUpdate=true
 }
 return {mat,update,set,code(lines?:string[]){source=lines;last=-1},get reading(){return !!source},get channel(){return channel},get freeze(){return freeze}}
}

export function furnishings(parent:T.Group,m:Materials){
 const root=group('FURNITURE',parent)
 const b=new Batch(root)
 // Fine hardware shares the station transform but can be omitted beyond
 // walking distance. Its geometry and IDs never change from view to view.
 const fittings=group('WORKSTATION-FITTINGS',root),detail=new Batch(fittings)
 const shade=contact(),finish=upholsteryMaterials(),alloy=finish.silver
 const plastic=metal(0x1d2022,.396,.11)
 const keyMaterial=metal(0x343638,.55,.07,{vertexColors:true,roughnessMap:m.leatherMap})
 const lettering=legends(),displays=stations.map(st=>display(st.channelIndex))
 const {pitch,offset:displayOffset,depth}=plan.lab.desks
 deskOptics(finish.work,m.glass)
 const table=new RoundedBoxGeometry(depth,.059,pitch-.005,1,.004)
 const leg=new RoundedBoxGeometry(.038,.708,.047,1,.0028)
 const stand=new RoundedBoxGeometry(.078,consolePart.legHeight,consolePart.legWidth,1,.0032)
 const monitor=new RoundedBoxGeometry(consolePart.caseDepth,consolePart.caseHeight,consolePart.caseWidth,1,.009)
 const lid=new RoundedBoxGeometry(.012,.464,.815,1,.0044)
 const key=keycap(),wheel=caster()
 const spoke=chairSpoke(),surround=chairSurround()
 const trim=metal(0x161a1e,.281,.09)
 const armrest=new RoundedBoxGeometry(.231,.035,.051,1,.014)
 const wheelAxle=new T.CylinderGeometry(.012,.012,.048,8)
 const fastener=new T.CylinderGeometry(1,1,1,7)
 const pin=(id:string,m:T.Material,x:number,y:number,z:number,r:number,h:number,rx=0,rz=0)=>
  detail.put(fastener,m,id,x,y,z,r,h,r,0,rx,rz)
 const front=taskBack(false),back=taskBack(true)
 const pad=upholstery('task')
 const clevis=flex([[-.002,.372,0],[-.163,.37,0],[-.238,.396,0],[-.259,.454,0],
  [-.248,.608,0],[-.269,.71,0],[-.298,.787,0],[-.270,.807,0]],.018,3)
 const bow=flex([[-.214,.858,-.212],[-.248,.836,-.161],[-.276,.822,-.122],
  [-.291,.802,-.072],[-.298,.797,0],[-.291,.802,.072],[-.276,.822,.122],
  [-.248,.836,.161],[-.214,.858,.212]],.013,3)
 const conduit=flex([[.126,1.076,.356],[.157,1.057,.361],[.148,.966,.386],
  [.123,.914,.401],[.121,.831,.402],[.138,.778,.402]],.0042)
 const trunk=flex([[.138,.721,.402],[.174,.666,.364],[.191,.642,.247],
  [.218,.631,.111],[.270,.611,.037],[.332,.606,.035]],.006)
 const variations=rng(289)
 for(const [n,st] of stations.entries()){
  const {x,z,id}=st
  const mount=x+displayOffset-.065
  // Each alternate operator faces the other aisle. Keep the keyboard,
  // chair and interaction pad full scale when reducing table length.
  b.basis=detail.basis=st.yaw>0?new T.Matrix4().makeRotationY(pi).setPosition(2*x,0,2*z):null
  displays[n].update(0,st.channelIndex===2||st.channelIndex===5)
  const grain=.918+variations()*.082
  b.face(id+'/shade',shade,x,.006,z,2.25,pitch+.32,0,-pi/2)
  b.put(table,finish.work,id+'/top',x,consolePart.height,z,1,1,1,0,0,0,new T.Color(grain,grain,grain))
  b.box(id+'/upper-edge',m.dark,x-.477,.772,z,.011,.011,pitch-.011)
  b.box(id+'/inner-edge',alloy,x+.468,.74,z,.022,.055,pitch-.01,0,0,0,0xc1c6c9)
  b.box(id+'/spline',m.steel,x+.42,.775,z,.017,.005,pitch-.016)
  b.box(id+'/fascia',alloy,x-.467,.738,z,.035,.056,pitch-.008,0,0,0,0xe1e6eb)
  b.box(id+'/beam',m.steel,x+.31,.638,z,.145,.089,pitch-.114,0,0,0,0x77797b)
  b.box(id+'/carrier',m.dark,x+.31,.7,z,.087,.039,pitch-.18)
  b.box(id+'/bus',m.dark,x+.352,.32,z,.136,.62,.051)
  b.box(id+'/port',m.black,x+.352,.029,z,.161,.041,.166)
  detail.face(id+'/door-shadow',shade,x+.352,.006,z,.56,.68,0,-pi/2)
  detail.box(id+'/bus-cover',alloy,x+.419,.326,z,.006,.532,.041,0,0,0,0x82868a)
  detail.box(id+'/bus-lock',m.dark,x+.423,.567,z,.006,.008,.015)
  // Leads run down the rear face into a flush rubber eyelet. The second
  // section enters the under-table raceway before it meets the floor feed.
  detail.put(conduit,m.rubber,id+'/loom',mount,0,z)
  detail.put(trunk,m.rubber,id+'/duct',mount,0,z)
  pin(id+'/gland',m.dark,mount+.138,.776,z+.402,.019,.005)
  detail.box(id+'/socket',m.dark,mount+.12,1.083,z+.356,.027,.046,.033)
  detail.box(id+'/boot',m.rubber,mount+.136,1.076,z+.356,.012,.025,.018)
  for(let j=0;j<3;j++)
   detail.box(id+'/ridge'+j,plastic,mount+.135+j*.0036,1.076,z+.356,.0019,.026,.019)
  detail.box(id+'/stay',plastic,mount+.11,.898,z+.402,.029,.014,.014)
  detail.box(id+'/guide',m.dark,mount+.189,.656,z+.244,.015,.075,.021,0,0,.08)
  detail.box(id+'/clip',alloy,mount+.193,.633,z+.244,.012,.011,.026)
  for(const side of [-1,1]){
   const q=z+side*(pitch/2-.052)
   // Folded end trims return over a dark top. The thin aluminium
   // faces leave a narrow reveal between adjacent modules.
   b.box(id+'/end-band'+side,alloy,x,.741,z+side*(pitch/2-.002),depth-.004,.051,.002,0,0,0,0xd6dbde)
   b.box(id+'/end-lip'+side,m.dark,x,.77,z+side*(pitch/2-.002),depth-.007,.006,.002)
   b.box(id+'/angle'+side,alloy,x,.718,q,.91,.038,.049,0,0,0,0xb5b9bd)
   b.box(id+'/stretcher'+side,alloy,x,.575,q,.854,.033,.022,0,0,0,0xdddedf)
   b.box(id+'/foot-rail'+side,m.steel,x,.013,q,.889,.014,.032,0,0,0,0x7b7c7d)
   // Recess the runner under the operator. The casters roll over its
   // exposed face. The opposite side can keep the taller closing rail.
   b.box(id+'/ankle'+side,m.steel,x+side*.442,side<0?-.006:.013,z,.024,side<0?.01242:.013,pitch-.105,0,0,0,0x878889)
   for(const s of [-1,1]){
    const xx=x+s*.433
    b.put(leg,finish.frame,id+'/leg'+side+s,xx,.372,q)
    b.box(id+'/bead'+side+s,m.steel,xx+.018,.373,q+side*.024,.004,.652,.003)
    b.face(id+'/leg-ao'+side+s,shade,xx,.006,q,.41,.38,0,-pi/2)
    b.cyl(id+'/adjuster'+side+s,finish.polished,xx,.017,q,.022,.029)
    b.cyl(id+'/foot'+side+s,m.rubber,xx,.0065,q,.027,.013)
    pin(id+'/pin'+side+s,m.dark,xx,.575,q+side*.025,.0047,.002,pi/2)
   }
   const center=z+side*consolePart.legPitch
   b.put(stand,alloy,id+'/stand'+side,mount+.06,consolePart.legY,center)
   b.box(id+'/flange'+side,m.dark,mount+.06,.777,center,.119,.009,.069)
   detail.box(id+'/sole'+side,m.steel,mount+.06,.783,center,.116,.006,.066)
   detail.face(id+'/mount-shadow'+side,shade,mount+.054,.774,center,.342,.20,0,-pi/2)
   detail.box(id+'/pivot'+side,plastic,mount+.061,.990,center,.084,.06,.037)
   pin(id+'/boss'+side,m.dark,mount+.061,.99,z+side*.435,.013,.006,pi/2)
   pin(id+'/boss-cap'+side,alloy,mount+.061,.99,z+side*.438,.010,.003,pi/2)
  }
  b.put(monitor,alloy,id+'/display',x+displayOffset,consolePart.caseY,z)
  b.put(lid,m.champagne,id+'/back',mount+.108,1.223,z)
  // Inset louvres share a fine highlight on the trailing edge.
  b.box(id+'/inlet',m.dark,mount+.114,1.036,z,.001,.028,.753)
  for(let k=-24;k<=24;k++)b.box(id+'/vent'+k,alloy,mount+.115,1.036,z+.015*k,.002,.027,.009)
  b.box(id+'/back-lip',alloy,mount+.116,1.417,z,.005,.009,.795)
  b.box(id+'/base-seal',m.steel,mount+.068,.924,z,.061,.043,.788)
  b.box(id+'/rail-stop',m.dark,mount+.071,.903,z,.063,.005,.775)
  for(const s of [-1,1]){
   b.box(id+'/side-rail'+s,m.champagne,mount+.049,1.221,z+s*.426,.066,.506,.016)
   detail.box(id+'/side-groove'+s,m.dark,mount+.079,1.227,z+s*.4342,.0022,.461,.0012)
   detail.box(id+'/rebate-side'+s,plastic,mount+.014,1.223,z+s*.402,.008,.453,.008)
   detail.box(id+'/rebate-end'+s,plastic,mount+.014,1.223+s*.226,z,.008,.007,.803)
   for(const edge of [-1,1]){
    pin(id+'/plug'+s+edge,m.dark,mount+.114,1.223+s*.219,z+edge*.388,.0048,.002,0,pi/2)
    pin(id+'/hinge'+s+edge,alloy,mount+.1147,1.223+s*.219,z+edge*.388,.0036,.001,0,pi/2)
   }
  }
  b.box(id+'/rim',m.black,mount+.021,1.223,z,.012,.479,.827)
  b.face(id+'/pixels',displays[n].mat,mount+.0137,1.223,z,.795,.445,-pi/2)
  b.face(id+'/cover',m.displayGlass,mount+.012,1.223,z,.795,.445,-pi/2)
  b.box(id+'/LED',m.blue,mount+.013,.995,z+.359,.004,.0025,.009)
  const kx=x+tray.x,padZ=z+plan.lab.pad.across
  b.box(id+'/track',m.rubber,kx,.7742,z,tray.width,.003,tray.length)
  for(const keyData of keyLayout){
   const {x:offset,z:along,id:code,width}=keyData
   const use=.91+variations()*.09
   b.put(key,keyMaterial,id+'/'+code,x+offset,.7756,z+along,.0237,.0066,width,0,0,0,new T.Color(use,use,use))
  }
  detail.face(id+'/legends',lettering,kx,.78245,z,tray.length,tray.width,-pi/2,-pi/2)
  for(const s of [-1,1]){
   detail.box(id+'/tray-edge'+s,m.steel,kx+s*(tray.width+.002)/2,.774,z,.002,.002,tray.length+.004)
   detail.box(id+'/tray-end'+s,m.steel,kx,.774,z+s*(tray.length+.002)/2,tray.width,.002,.002)
  }
  b.box(id+'/sensor',m.dark,kx,.774,padZ,.134,.003,.109)
  detail.box(id+'/touch-edge',plastic,kx,.7756,padZ,.131,.0016,.106)
  detail.box(id+'/touch-inlay',m.carbon,kx+.001,plan.lab.pad.height-.00065,padZ,.124,.0013,.099)
  // Five-spoke black task chair. Rolling orientations vary by a few degrees
  // while the hub, seat datum and interaction center stay on the survey axis.
  const cx=x-plan.lab.seatOffset
  const clothTone=.86+variations()*.14
  b.face(id+'/chair-shadow',shade,cx,.006,z,1.28,1.32,0,-pi/2)
  b.cyl(id+'/gas',finish.polished,cx,.246,z,.033,.349)
  b.cyl(id+'/sleeve',alloy,cx,.185,z,.04,.177)
  b.cyl(id+'/collar',m.dark,cx,.272,z,.042,.014)
  b.box(id+'/tilt',m.dark,cx,.343,z,.242,.063,.183)
  b.put(pad,finish.seat,id+'/pad',cx,.4095,z,1,1,1,-pi/2,0,0,new T.Color(clothTone,clothTone,clothTone))
  b.put(front,finish.shell,id+'/shell',cx,0,z,1,1,1,-pi/2)
  b.put(back,finish.molded,id+'/backing',cx,0,z,1,1,1,-pi/2)
  b.put(surround,trim,id+'/surround',cx,0,z,1,1,1,-pi/2)
  b.put(clevis,plastic,id+'/backrest',cx,0,z,1,1,1.51)
  b.put(bow,plastic,id+'/back-bow',cx,0,z)
  b.box(id+'/lever',m.dark,cx-.002,.353,z-.146,.164,.022,.119,0,0,-.16)
  b.box(id+'/strut',m.dark,cx-.153,.352,z,.128,.033,.092,0,0,.04)
  b.box(id+'/lift',m.dark,cx-.043,.347,z+.18,.102,.017,.092,0,0,.09)
  const offset=(variations()-.5)*.76
  for(let k=0;k<5;k++){
   const angle=k*tau/5+offset,dx=Math.sin(angle),dz=Math.cos(angle)
   const xx=cx+dx*.295,zz=z+dz*.295,swivel=angle+(variations()-.5)*.96
   b.put(spoke,finish.casting,id+'/spoke'+k,cx+dx*.155,.107,z+dz*.155,1,1,1,angle,.186)
   b.box(id+'/cap'+k,alloy,cx+dx*.136,.123,z+dz*.136,.010,.0035,.226,angle,.186,0,0xb5bcc1)
   b.cyl(id+'/fork'+k,m.dark,xx,.066,zz,.014,.049)
   b.put(wheel,m.rubber,id+'/caster'+k,xx,.0323,zz,1,1,1,swivel,0,pi/2)
   detail.put(wheelAxle,plastic,id+'/bearing'+k,xx,.0323,zz,1,1,1,swivel,0,pi/2)
   b.face(id+'/tread'+k,shade,xx,.005,zz,.147,.151,0,-pi/2)
  }
  for(const s of [-1,1]){
   b.box(id+'/arm'+s,plastic,cx-.036,.542,z+.236*s,.034,.217,.025)
   b.put(armrest,m.rubber,id+'/arm-pad'+s,cx+.027,.657,z+.247*s)
   pin(id+'/bow-pin'+s,m.dark,cx-.273,.827,z+s*.123,.012,.011,0,pi/2)
   detail.box(id+'/pad-stay'+s,m.dark,cx+.02,.638,z+s*.247,.161,.009,.031)
   detail.box(id+'/post-tube'+s,m.dark,cx-.037,.534,z+s*.236,.037,.104,.028)
  }
 }
 headphones(fittings,m,shade)
 detail.finish()
 b.basis=new T.Matrix4().makeRotationY(pi/2).setPosition(benchDatum.x,0,benchDatum.z)
 // BENCH. Thicker plinth and cushion from the end view. Preserve the
 // sitting height, top seam and the small overlap around the turned edge.
 const seat=plan.lab.bench
 const lip=seat.top-seat.cushion+seat.overlap,base=lip-seat.plinth
 const legHeight=base-.0215
 b.box('BENCH-BASE',m.bronze,0,lip-seat.plinth/2,0,seat.width,seat.plinth,seat.length,0,0,0,0xae95c7)
 b.face('BENCH-SHADE',shade,0,.006,0,1.47,4.43,0,-pi/2)
 for(const z of [-1.62,1.62]){
  b.box('BENCH-BRACKET'+z,m.dark,0,base-.0105,z,.714,.028,.032)
  b.box('BENCH-STUD'+z,m.bronze,0,base-.0205,z,.712,.007,.025)
  for(const side of [-1,1]){
   const x=side*.336
   b.box('BENCH-LEG'+z+'.'+side,m.dark,x,.002+legHeight/2,z,.021,legHeight,.024)
   b.box('BENCH-LIP'+z+'.'+side,m.bronze,x+.010,.001+legHeight/2,z,.003,legHeight-.011,.009)
   b.box('BENCH-GLIDE'+z+'.'+side,m.rubber,x,.005,z,.031,.01,.032)
   b.face('BENCH-CONTACT'+z+'.'+side,shade,x,.005,z,.31,.31,0,-pi/2)
  }
  b.face('BENCH-FOOT'+z,shade,-.02,.008,z,1.22,.396,0,-pi/2)
 }
 b.put(upholstery('bench'),finish.bench,'BENCH',.008,seat.top-seat.cushion/2,0)
 for(const side of [-1,1]){
  b.box('BENCH-TRIM-'+side,alloy,side*.421,lip-.0085,0,.005,.013,3.79)
  b.box('BENCH-REVEAL-'+side,m.dark,side*.421,lip-.0225,0,.005,.006,3.79)
 }
 b.basis=null
 // Restrained acoustic lining around the independent projection surface.
 const fabric=metal(0x342c2b,.87,.01,{map:m.leatherMap,bumpMap:m.leatherMap,bumpScale:.0009})
 const yH=plan.lab.ceiling
 const {x:X,z:Z}=projector
 for(const side of [-1,1]){
  b.box('PROJ-WALL-'+side,fabric,X+side*3.13,yH/2,-6.56,.036,yH,6.21)
  b.box('PROJ-CANT-'+side,fabric,X+side*2.844,yH/2,-9.24,.056,yH,.887,side*pi/4)
  b.box('PROJ-KICK-'+side,m.dark,X+side*3.06,.065,-6.56,.067,.13,6.21)
  for(let i=0;i<31;i++){
   const c=.84+variations()*.16
   b.box('PROJ-VANE-'+side+'.'+i,fabric,X+side*3.084,yH/2,-8.916+i*.176,.061,yH-.01,.075,
    .33*side,0,0,new T.Color(c,c,c))
  }
  b.box('AISLE-FLUTE-'+side,m.black,X+side*3.018,.062,-6.56,.021,.027,5.036)
  b.box('AISLE-LIGHT-'+side,m.low,X+side*3.008,.061,-6.56,.011,.006,5.01)
  b.box('AISLE-STOP-'+side,m.bronze,X+side*3.014,.076,-6.56,.031,.0035,5.045)
  b.box('PROJ-PELMET-'+side,m.dark,X+side*3.031,yH-.118,-6.56,.147,.067,6.21)
  const ew=plan.screen.width,eh=plan.screen.height
  b.box('PROJ-THROAT-'+side,m.dark,X+side*(ew/2+.014),projector.y,Z+.202,.019,eh+.043,.013)
  b.box('PROJ-HEM-'+side,m.dark,X,projector.y+side*(eh/2+.012),Z+.202,ew+.021,.016,.013)
 }
 b.box('PROJ-SCREEN-FRAME',m.black,X,1.6,Z,5.09,2.65,.398)
 b.box('PROJ-APRON',fabric,X,.139,Z+.081,5.43,.274,.203)
 b.box('PROJ-APRON-REVEAL',m.black,X,.268,Z+.177,5.43,.021,.017)
 for(const side of [-1,1]){
  const w=(5.43-plan.screen.width)*.5
  b.box('PROJ-WING-'+side,fabric,X+side*(5.43-w)*.5,1.6,Z+.1,w-.012,2.65,.253)
 }
 b.box('PROJ-CEILING',fabric,X,yH-.071,-6.6,6.22,.11,6.39)
 b.box('PROJ-RUG',finish.floor,X,.006,-6.505,6.28,.011,6.16)
 // Inferred chair construction. The datum remains .46 m above finished
 // floor. Runners sit against the rug and the arms clear the central pad.
 const lower=upholstery('seat')
 const upper=upholstery('back')
 const bolster=upholstery('arm')
 for(const {id,x} of seats.filter(s=>s.kind==='projection')){
  const z=projector.seatZ
  const c=.925+variations()*.075,clothing=new T.Color(c,c,c)
  b.face(id+'/shade',shade,x,.015,z,1.88,1.72,0,-pi/2)
  b.box(id+'/base',m.dark,x,.177,z,.923,.159,.742)
  b.box(id+'/welt',m.bronze,x,.262,z,.988,.018,.757)
  b.box(id+'/underpan',plastic,x,.274,z,1.11,.026,.762)
  b.put(lower,finish.theater,id+'/cushion0',x,.37,z-.10,1,1,1,0,0,0,clothing)
  b.put(upper,finish.theater,id+'/cushion1',x,.634,z+.328,1,1,1,0,-pi/2+.136,0,clothing)
  b.put(upper,finish.theater,id+'/rear-shell',x,.632,z+.422,.981,.361,.958,0,pi/2+.136,0,0xbeb8b4)
  for(const side of [-1,1]){
   b.put(bolster,finish.theater,id+'/arm-'+side,x+side*.508,.42,z-.095,1,1,1,0,0,0,clothing)
   b.box(id+'/feet'+side,m.dark,x+side*.399,.056,z,.062,.084,.766)
   b.box(id+'/shoe'+side,m.rubber,x+side*.399,.016,z,.071,.008,.777)
   b.box(id+'/pivot'+side,m.dark,x+side*.389,.30,z+.366,.078,.161,.049,0,.136)
   b.face(id+'/rail-contact'+side,shade,x+side*.399,.016,z,.32,1.27,0,-pi/2)
   b.box(id+'/back-dart'+side,m.bronze,x+side*.399,.071,z,.063,.007,.768)
  }
 }
 // Inlaid scanning table. The scan marker follows the local sample only.
 const {x,z}=scanner
 b.face('SCAN-SHADOW',shade,x,.011,z,3.8,2.65,0,-pi/2)
 b.box('SCANNER-BASE',m.dark,x,.072,z,2.11,.132,1.06)
 b.box('SCANNER-STAND',m.bronze,x,.433,z,1.937,.62,.924)
 b.box('SCANNER-GIRTH',m.gold,x,.805,z,2.49,.132,1.373)
 b.box('SCANNER-BOARD',m.dark,x,.908,z,2.65,.121,1.48)
 b.box('SCANNER-STRIP',m.amber,x,.862,z,2.574,.018,1.43)
 for(const s of [-1,1]){
  b.box('SCAN-FRET-'+s,m.champagne,x+s*1.26,.976,z,.01,.016,1.36)
  b.box('SCAN-FRET-L-'+s,m.champagne,x,.976,z+s*.678,2.536,.016,.01)
 }
 const unit=new T.TorusGeometry(1,.013,6,48)
 for(let i=0;i<9;i++){
  const r=.124+i*.053
  b.put(unit,i%3===0?m.low:m.gold,'SCAN-ORBIT-'+i,x,.974,z,r,r,r,0,-pi/2)
 }
 for(let i=0;i<36;i++)
  b.box('SCAN-INDEX-'+i,m.gold,x+.57*Math.sin(tau*i/36),.974,z+.57*Math.cos(tau*i/36),.008,.013,i%3===0?.105:.044,tau*i/36)
 placeSpecimen(b,m,x,z)
 const bar=box(root,'SCAN-BEAM',flat(0xffc475,2.43),x,.983,z,.012,.007,1.18)
 bar.visible=false
 const t=statusFace('DENSITY')
 b.face('SCAN-CONTROL',t.mat,x-.969,.977,z,.292,.49,0,-pi/2)
 // Ancillary bays are inferred from the physical model and WIRED set visit.
 const bx=rear.barX,sx=rear.washX
 const bone=metal(0xe6dfd0,.23,.022),ceramic=metal(0xa59683,.32,.05)
 const ribbed=metal(0x968875,.29,.75,{roughnessMap:m.micro})
 const shelfGlow=flat(0xffedce,.97)
 const stock=provisions(b,m,alloy)
 for(const [i,{id:unit,x:xx,sign}] of coolers.entries()){
  b.box(unit+'/liner',m.steel,xx,1.26,-9.46,.972,2.44,.437)
  b.box(unit+'/interior',m.black,xx,1.36,-9.21,.871,1.90,.07)
  b.box(unit+'/header',m.white,xx,2.271,-9.091,.77,.031,.12)
  for(let j=0;j<5;j++){
   const id=unit+'/shelf-'+j,y=.503+.356*j
   b.box(id,ribbed,xx,y,-9.077,.867,.026,.287)
   b.box(id+'/lamp',shelfGlow,xx,y-.017,-8.998,.807,.009,.013)
   b.box(id+'/lip',m.dark,xx,y+.004,-8.937,.864,.042,.01)
   b.box(id+'/tag',bone,xx+.26,y+.004,-8.929,.124,.024,.005)
   stock.shelf(id,i,j,xx,y)
  }
  for(let k=0;k<15;k++)b.box(unit+'/slit'+k,m.carbon,xx+.050*(k-7),.245,-9.227,.022,.21,.03)
  const face=casework.z
  b.face(unit+'/glass',m.glass,xx,1.39,face,.887,1.853)
  b.box(unit+'/mullion',m.bronze,xx+.471,1.39,-8.946,.035,1.93,.033)
  b.box(unit+'/jamb',m.dark,xx-.471,1.39,-8.946,.035,1.93,.033)
  for(const s of [-1,1]){
   b.box(unit+'/rim'+s,m.bronze,xx+.439*s,1.39,face+.0035,.012,1.854,.007)
   b.box(unit+'/trim'+s,m.dark,xx,1.39+s*.921,face+.0035,.864,.012,.007)
   b.box(unit+'/track'+s,m.dark,xx,1.39+s*.941,-8.926,.991,.019,.056)
  }
  b.box(unit+'/pull',m.champagne,xx-sign*.394,1.34,face+.006,.031,.398,.012)
  b.box(unit+'/grip',m.dark,xx-sign*.376,1.34,face+.005,.005,.398,.01)
  b.box(unit+'/crown',m.dark,xx,2.92,-9.254,.964,.854,.106)
 }
 stock.finish()
 b.box('SERVE-LIGHT',m.white,bx,2.667,-9.19,2.91,.041,.077)
 // Porcelain section includes the returned rim, inside of the bowl and drain.
 box(root,'SINK-VANITY',m.wall,sx,.44,-9.439,2.74,.806,.622,.018)
 box(root,'SINK-DECK',ceramic,sx,.874,-9.404,2.86,.068,.736,.012)
 for(let j=0;j<4;j++){
  const x=sx+(j-1.5)*.678
  b.box('SINK-FRONT-'+j,ribbed,x,.462,-9.111,.67,.687,.042)
  b.box('SINK-PULL-'+j,m.dark,x,.789,-9.091,.51,.021,.013)
 }
 b.box('SINK-PLINTH',m.dark,sx,.065,-9.389,2.62,.13,.52)
 const bowl=new T.LatheGeometry([[.146,0],[.182,.009],[.243,.051],[.269,.122],[.267,.133],[.254,.135],[.248,.124],[.215,.069],[.161,.04],[.026,.025]].map(([x,y])=>new T.Vector2(x,y)),48)
 b.put(bowl,bone,'BOWL',sx,basin.deck,basin.z,basin.scale,1,1)
 b.cyl('DRAIN',m.dark,sx,.932,-9.329,.033,.006)
 b.cyl('DRAIN-CAP',alloy,sx,.935,-9.329,.029,.008)
 const dx=spout.x-stem.x,dz=spout.z-stem.z
 b.cyl('TAP-FOOT',m.steel,stem.x,.914,stem.z,.046,.012)
 b.cyl('TAP',alloy,stem.x,(stem.y+basin.deck)/2,stem.z,.028,stem.y-basin.deck)
 b.cyl('TAP-BELT',m.dark,stem.x,1.141,stem.z,.0285,.005)
 b.cyl('TAP-ELBOW',alloy,stem.x,stem.y,stem.z,.029,.047)
 b.cyl('TAP-ARM',alloy,stem.x+dx/2,stem.y,stem.z+dz/2,.018,Math.hypot(dx,dz),pi/2,0,Math.atan2(dx,dz))
 b.cyl('TAP-LIP',m.steel,spout.x,(stem.y+spout.y)/2+.009,spout.z,.019,stem.y-spout.y+.018)
 b.cyl('TAP-NOZZLE',alloy,spout.x,spout.y+.006,spout.z,.020,.012)
 b.cyl('TAP-MESH',m.dark,spout.x,spout.y-.0004,spout.z,.014,.001)
 b.box('MIRROR-FRAME',m.champagne,sx,1.753,-9.625,2.262,1.194,.075)
 b.box('MIRROR-PLATE',m.steel,sx,1.753,-9.575,2.134,1.12,.047)
 b.box('MIRROR-DAWN',m.white,sx,2.36,-9.552,2.1,.041,.1)
 b.face('TAP-AO',shade,stem.x,.909,stem.z,.165,.156,0,-pi/2)
 b.face('SOAP-AO',shade,sx+.736,.909,-9.466,.249,.239,0,-pi/2)
 b.face('LINEN-AO',shade,sx-.849,.909,-9.366,.71,.592,0,-pi/2)
 b.face('BOWL-AO',shade,sx,.909,-9.329,.91,.76,0,-pi/2)
 const terry=metal(0xf4ede2,.929,.009,{bumpMap:finish.floor.map,bumpScale:.00048})
 const linen=new RoundedBoxGeometry(.475,.040,.362,1,.017)
 for(let i=0;i<3;i++){
  const x=sx-.849+Math.sin(5*i)*.008,y=.928+i*.040,z=-9.366+.004*i
  b.put(linen,terry,'LINEN-'+i,x,y,z)
  b.box('LINEN-'+i+'/hem',terry,x,y,z+.181,.432,.002,.0018,0,0,0,0xc7bba8)
 }
 b.cyl('SOAP-BASE',m.steel,sx+.736,.912,-9.466,.059,.008)
 b.cyl('SOAP',ceramic,sx+.736,1.018,-9.466,.063,.206)
 b.cyl('PUMP-BASE',alloy,sx+.736,1.119,-9.466,.036,.011)
 b.cyl('PUMP-BAND',m.dark,sx+.736,1.126,-9.466,.031,.004)
 b.cyl('PUMP',alloy,sx+.736,1.134,-9.466,.021,.052)
 b.box('LEVER',alloy,sx+.736,1.166,-9.431,.028,.015,.118)
 for(const a of [-1,1]){
  const x=a*1.687
  b.box('SERVICE-RAIL-'+a,m.dark,x,.068,-9.58,3.288,.138,.212)
  b.box('SERVICE-BORDER-'+a,m.champagne,x,3.22,-9.562,3.287,.061,.197)
  b.box('SERVICE-FOOT-'+a,m.dark,x,.011,-8.98,3.26,.01,.035)
  for(const side of [-1,1]){
   const near=x+side*1.582
   b.box('SERVICE-TRIM-'+a+'.'+side,m.bronze,near,1.722,-9.5,.044,3.44,.074)
   b.box('SERVICE-LAMP-'+a+'.'+side,shelfGlow,near,1.654,-9.455,.012,3.118,.013)
   b.box('SERVICE-KICK-'+a+'.'+side,m.bronze,near,.064,-8.14,.052,.084,3.156)
  }
 }
 b.box('WC-RECESS',m.dark,-.092,1.36,-8.02,.053,2.62,1.84)
 for(let n=0;n<11;n++)b.box('WC-FLUTE-'+n,m.wall,-.132,1.36,-8.81+n*.157,.034,2.62,.146)
 box(root,'WC-CISTERN',bone,-.235,.459,-8.02,.269,.918,.594,.054)
 const wcBowl=new T.LatheGeometry([[.06,0],[.105,.017],[.113,.187],[.176,.266],[.204,.33],[.212,.431],[.202,.445],[0,.445]].map(([x,y])=>new T.Vector2(x,y)),36)
 b.put(wcBowl,bone,'WC',-.569,.028,-8.02,1.41,.96,1)
 b.cyl('WC-TRAP',bone,-.523,.128,-8.02,.142,.256)
 b.put(new T.CylinderGeometry(1,1,.024,36),bone,'WC-COVER',-.569,.474,-8.02,.30,1,.217)
 b.cyl('WC-KEY-SOCKET',m.dark,flushKey.x,.918,flushKey.z,.046,.0015)
 const button=cylinder(root,'WC-KEY',alloy,flushKey.x,flushKey.y,flushKey.z,.042,.013)
 b.face('WC-AO',shade,-.481,.009,-8.02,1.15,1.006,0,-pi/2)
 b.finish()
 return {root,swivel:chairSwivel(root),panes:slidingPanes(root),
  depress(amount:number){button.position.y=flushKey.y-amount},
  display(id:string){return displays[stations.findIndex(s=>s.id===id)]},
  update(time:number,near:boolean,scanTime:number,eye:T.Vector3){
  fittings.visible=eye.x<-1.75
  if(near)displays.forEach((d,n)=>{
   const station=stations[n]
   d.update(time,station.channelIndex===2||station.channelIndex===5||(eye.x-station.x)**2+(eye.y-1.4)**2+(eye.z-station.z)**2<4.84)
  })
  bar.visible=scanTime>=0&&scanTime<sweepSeconds
  if(bar.visible){bar.position.x=x+sweepX(scanTime);t.paint('SAMPLING')}
  else t.paint(scanTime>=sweepSeconds?'COMPLETE':'READY')
 }}
}
