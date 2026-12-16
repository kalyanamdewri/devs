/** Draw from collision and scene datums. The SVGs remain editable offline. */
import {writeFileSync as write} from 'node:fs'
import {plan as p,innerDock,outerDock,cabinHalf,startZ,berth} from '../src/world/plan'
import {profile} from '../src/world/profile'
import {sections,doors,seats,stations,stands,lowTables,parkedShift,blocks,rear,projector,scanner} from '../src/world/layout'
import {cameras} from '../src/visual/cameras'

const {bunker:B,lab:L,cube:Q,chamber:H,pod:P,entry:E}=p
const f=(n:number)=>+n.toFixed(3)
const white='#faf8f1',ink='#242e2d',muted='#53605f',rule='#cecabb',gold='#b17931',pale='#ead7af',moss='#367369',teal='#d5e8e1',sand='#ede9dd',red='#a8492e'
const r=(x:number,y:number,w:number,h:number,fill=white,color='none',weight=1,angle=0)=>'<rect x="'+f(x)+'" y="'+f(y)+'" width="'+f(w)+'" height="'+f(h)+'" fill="'+fill+'" stroke="'+color+'" stroke-width="'+weight+'" transform="rotate('+angle+' '+f(x+w/2)+' '+f(y+h/2)+')"/>'
const l=(a:number,b:number,c:number,d:number,color=ink,weight=1.35,dash='')=>'<path d="M'+f(a)+' '+f(b)+'L'+f(c)+' '+f(d)+'" stroke="'+color+'" stroke-width="'+weight+'" stroke-dasharray="'+dash+'"/>'
const t=(x:number,y:number,label:string,size=20,color=ink,anchor='start',family='Arial, sans-serif',extra='')=>'<text x="'+f(x)+'" y="'+f(y)+'" font-family="'+family+'" font-size="'+size+'" fill="'+color+'" text-anchor="'+anchor+'" '+extra+'>'+label+'</text>'
const dot=(x:number,y:number,rad:number,fill:string,c='none',weight=1.4)=>'<circle cx="'+f(x)+'" cy="'+f(y)+'" r="'+f(rad)+'" fill="'+fill+'" stroke="'+c+'" stroke-width="'+weight+'"/>'
const cap=(x:number,y:number,s:string,c=muted,size=15,anchor='start')=>t(x,y,s,size,c,anchor,'Menlo, monospace','letter-spacing="1"')
const header=(n:number,title:string,subtitle:string)=>'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 1060" width="1440" height="1060" role="img" aria-label="'+title+'"><title>'+title+'</title>'+r(0,0,1440,1060)+cap(60,52,'AMAYA     /     SPATIAL STUDY     0'+n,gold,16)+t(58,113,title,53,ink,'start','Georgia, serif')+t(1380,103,subtitle,19,muted,'end')+l(60,142,1380,142,rule,1.5)
const save=(name:string,s:string,note:string)=>write('research/'+name+'.svg',s+l(60,989,1380,989,rule)+t(60,1028,note,18,muted)+cap(1380,1028,'DEVS    /    INTERPRETIVE MODEL',gold,14,'end')+'</svg>\n')
const label=(x:number,y:number,id:string,title:string,inferred=false)=>cap(x,y,id,inferred?red:moss,14,'middle')+t(x,y+24,title,19,ink,'middle')
const scale=(x:number,y:number,v:number)=>l(x,y,x+v*5,y,ink,4)+[0,1,2,3,4,5].map(i=>l(x+i*v,y-6,x+i*v,y+6)+t(x+i*v+(i===5?8:0),y+26,i===5?'5 m':String(i),15,muted,'middle')).join('')
function plan(){
 let s=header(1,'Occupied level','Y = 0 m     /     −Z towards the service rooms')
 const v=36,X=(x:number)=>455+x*v,Z=(z:number)=>558+z*v
 const box=(cx:number,z:number,w:number,d:number,fill=white,c='none',weight=1)=>r(X(cx-.5*w),Z(z-.5*d),w*v,d*v,fill,c,weight)
 const b=(id:string,fill:string,c:string)=>{const a=blocks.find(e=>e.id===id)!;return box(a.x,a.z,a.w,a.d,fill,c)}
 s+=box(0,0,Q.radius*2,Q.radius*2,ink)+box(0,0,2*L.wall,2*L.wall,white)
 const corner=(L.wall+L.cell)/2,span=L.wall-L.cell
 s+=box(corner,-corner,span,span,sand)+box(corner,corner,span,span,sand)
 s+=box(-corner,0,span,2*L.wall,'#f3f0e6')+box(0,(rear.front-L.wall)/2,L.cell*2,rear.front+L.wall,sand)
 s+=box(0,0,L.cell*2,L.cell*2,'#f3ead7')+box(0,9.99,3.65,.43,teal)
 for(let i=-8;i<=8;i++)s+=l(X(-L.wall),Z(i*L.grid),X(L.wall),Z(i*L.grid),rule,.46)+l(X(i*L.grid),Z(-L.wall),X(i*L.grid),Z(L.wall),rule,.46)
 for(const a of sections){
  const dx=a.axis==='x'?a.length/2:0,dz=a.axis==='z'?a.length/2:0
  s+=l(X(a.x-dx),Z(a.z-dz),X(a.x+dx),Z(a.z+dz),a.kind==='glass'?moss:ink,a.kind==='glass'?3:5)
 }
 for(const d of doors)if(d.auto){
  const dx=d.axis==='x'?d.width/2:0,dz=d.axis==='z'?d.width/2:0
  s+=l(X(d.x-dx),Z(d.z-dz),X(d.x+dx),Z(d.z+dz),gold,3,'5 4')+dot(X(d.x),Z(d.z),4.5,white,gold)
 }
 for(const st of stations)s+=b(st.id,pale,muted)+box(st.x-Math.sign(st.yaw)*L.desks.offset,st.z,.084,.861,ink)
 s+=b('BENCH-BASE',pale,ink)+b('SCREEN',ink,ink)+b('BASIN',pale,muted)+b('WASH-CABINET',pale,muted)+b('SERVING',pale,muted)
 s+=b('SCANNER',pale,muted)+dot(X(scanner.x),Z(scanner.z),17,'none',gold)
 for(const table of lowTables)s+=b(table.id,pale,muted)
 for(const rack of stands){
  s+=b(rack.id,pale,muted)
  for(const i of [-1,0,1])s+=box(rack.x,rack.z+i*L.equipment.pitch,.496*L.equipment.housingScale,.31*L.equipment.housingScale,ink)
 }
 for(const a of seats){
  if(a.kind==='projection')s+=box(a.x,a.z+.145,1.15,1.02,pale,ink)
  if(a.kind!=='bench')s+=dot(X(a.x+parkedShift(a)),Z(a.z),a.kind==='projection'?8:10.4,white,ink)
 }
 s+=b('WELL',white,moss)
 for(const radius of [.79,.62,.31])s+=dot(X(0),Z(0),radius*v,white,gold,3)
 s+=l(X(-1.38),Z(0),X(1.38),Z(0),muted,.85)+l(X(0),Z(-1.38),X(0),Z(1.38),muted,.85)
 s+=label(X(0),Z(-2.35),'WELL','Computer')+label(X(-6.5),Z(-.52),'DESKS','Workstations')
 s+=label(X(7.34),Z(1.60),'STANDS','Equipment')
 s+=label(X(corner),Z(-7.98),'PROJECTOR','Visualization',true)+label(X(corner),Z(4.15),'SCANNER','Scan bay',true)
 s+=label(X(-1.85),Z(-8.12),'WASHROOM','Washroom',true)+label(X(1.68),Z(-8.12),'PANTRY','Coolers',true)
 s+=label(X(0),Z(6.61),'LAB','Landing')+cap(455,956,'TO CAPSULE   /   +Z',gold,14,'middle')
 s+=l(X(-Q.radius),175,X(Q.radius),175,muted)+t(455,170,'20.25 m',16,muted,'middle')
 for(const side of [-1,1])s+=l(X(side*Q.radius),168,X(side*Q.radius),183,muted)
 s+=l(863,167,863,953,rule)
 s+=cap(910,191,'APPROACH AND SECTION LINE',moss)
 const vz=Math.min(4.44,554/(B.face+p.path.end+21)),y0=344
 s+=r(1084-B.width*vz/2,y0+(B.face-B.depth)*vz,B.width*vz,B.depth*vz,sand,ink)
 s+=r(1084-H.radius*vz,y0-H.radius*vz,H.radius*2*vz,H.radius*2*vz,pale,gold)
 s+=r(1084-Q.radius*vz,y0-Q.radius*vz,Q.radius*2*vz,Q.radius*2*vz,white,ink,2)
 s+=r(1084-cabinHalf*vz,y0+((berth[0]+berth[1])/2-cabinHalf)*vz,P.side*vz,P.side*vz,teal,moss)
 s+=r(1084-E.width*vz/2,y0+outerDock*vz,E.width*vz,(E.door-outerDock)*vz,white,muted)
 s+=r(1084-p.path.width*vz,y0+B.face*vz,p.path.width*2*vz,p.path.end*vz,'#f1eee4')
 s+=l(1084,y0-37*vz,1084,y0+startZ*vz,red,2,'6 6')+dot(1084,y0+startZ*vz,6,red)
 for(const [z,text] of [[-17,'Isolation chamber'],[0,'Lab floor'],[(berth[0]+berth[1])/2,'Capsule'],[22,'Tunnel'],[29.5,'Front lip'],[46,'Clearing'],[startZ-16.5,'Woodland'],[startZ,'Start · '+startZ+' m']] as const){
  const y=y0+vz*z
  s+=l(1101,y,1204,y,muted,1)+t(1214,y+6,text,18)
 }
 s+=cap(910,824,'PLAN KEY',moss)
 s+=l(910,855,935,855,moss,3)+t(946,861,'Glass',17)+l(1040,855,1076,855,gold,3,'5 4')+t(1085,861,'Sliding door',17)
 s+=dot(1232,855,5,red)+t(1249,861,'Inferred use',17)
 s+=scale(912,922,v)+t(1144,929,'Left plan only',16,muted)
 save('plan',s,'Dimensions belong to this model. The maquette suggests the arrangement. Door offsets and room uses are estimates.')
}


function section(){
 let s=header(2,'Section through the crossing','X = 0 m     /     +Z to the right')
 const v=16,X=(z:number)=>696+v*z,Y=(y:number)=>607-v*y
 const rect=(a:number,b:number,c:number,d:number,fill:string,stroke='none',weight=1.4)=>r(X(a),Y(d),(b-a)*v,(d-c)*v,fill,stroke,weight)
 const height=(z:number,y:number,txt:string,clr=muted)=>l(X(z)-7,Y(y),X(z)+10,Y(y),clr,1.2)+t(X(z)+16,Y(y)+6,txt,17,clr)
 const a=H.centreY-H.radius,b=H.centreY+H.radius,A=Q.centreY-Q.radius,C=Q.centreY+Q.radius
 const polygon=(points:number[][],fill:string,stroke:string,width=2)=>
  '<path d="M'+points.map(([z,y])=>[f(X(z)),f(Y(y))].join(' ')).join(' L')+' Z" fill="'+fill+'" stroke="'+stroke+'" stroke-width="'+width+'"/>'
 s+=rect(-41,41,-20.6,0,sand)
 for(let k=-40;k<41;k++)s+=l(X(k),Y(-20.6),X(k+1),Y(-19.6),rule,.87)
 const [z1,z2,y1,y2]=profile.bridge
 s+=polygon(profile.shell,sand,ink)+polygon(profile.spine,sand,ink)
 s+=rect(z1,z2,y1,y2,sand,ink)
 for(const cut of profile.bores)s+=polygon(cut,white,muted,1.3)
 s+=polygon([[-41,0],[-41,profile.toeY],[profile.toe,profile.toeY],[B.face,0]],'#ceccb9',rule,0)
 s+=rect(-H.radius,H.radius,a,b,'#f2e7cd',gold,3)
 s+=rect(-Q.radius,Q.radius,A,C,ink,ink)
 s+=rect(-Q.radius+.34,Q.radius-.34,0,L.ceiling,white)
 for(const y of [A+.2,L.ceiling+.26])for(let j=-12;j<=12;j++){
  for(let row=0;row<9;row++)if(j%3!==0||row%3!==0)s+=dot(X(j*.75),Y(y+.59*row),1.15,'#857456')
 }
 const cabin=(berth[0]+berth[1])/2
 s+=rect(cabin-cabinHalf,cabin+cabinHalf,-.2,3.29,white,moss,2)
 for(const k of [outerDock,innerDock]){
  s+=l(X(k),Y(0),X(k),Y(E.height),moss,4)
  s+=l(X(k),Y(1.71),X(cabin),Y(1.71),moss,1.6,'4 4')
 }
 s+=polygon([[outerDock,0],[outerDock,E.height],[E.returns[0].z,E.height],...profile.tunnel,[E.door,0]],white,ink,1.3)
 s+=rect(E.door,B.face+.1,0,profile.mouth,white)
 s+=l(X(E.door),Y(0),X(E.door),Y(E.height),moss,3)
 s+=rect(-L.well,L.well,L.base,4.09,white,moss,1.6)
 s+=rect(-.14,.14,L.base,L.base+4.5,gold)
 for(let i=0;i<11;i++)s+=rect(-.73,.73,L.base+i*.435,L.base+i*.435+.07,gold)
 s+=l(60,Y(0),1378,Y(0),red,1.1,'6 6')
 s+=l(X(0),Y(4.1),X(0),Y(6.3),white)+cap(X(0),Y(7.1),'4.5 M   /   INSTRUMENT',white,14,'middle')
 s+=cap(X(0),Y(-4.5),'SUSPENDED SHELL',white,16,'middle')
 s+=t(X(0),Y(15.8),'Upper separation',22,ink,'middle')
 const u=A-H.cubeCap.centre-.5*H.cubeCap.thickness,floor=a+H.fieldCap.centre+.5*H.fieldCap.thickness
 s+=rect(-1.5,1.5,u,A,gold)+rect(-10.45,10.45,a,floor,ink)
 s+=l(X(0),Y(u),X(0),Y(floor),red,2)+l(X(-.6),Y(u),X(.6),Y(u),red,2)+l(X(-.6),Y(floor),X(.6),Y(floor),red,2)
 s+=t(X(-1.3),Y(-12.7),'8 yd clear',20,ink,'end')+t(X(1.3),Y(-12.7),'between caps',18,ink)
 s+=cap(72,245,'−Z',gold,15)+cap(1377,189,'ENTRY     +Z',gold,15,'end')
 s+=l(X(cabin),Y(3.29),X(cabin),Y(11.5),moss,1.5)+dot(X(cabin),Y(3.29),4,moss)
 s+=cap(X(cabin),Y(12.5),'CAPSULE',moss,15,'middle')
 s+=t(X(23.1),Y(8.8),'Tunnel',18,ink,'middle')+l(X(22),Y(7.9),X(22),Y(3.7),muted)
 s+=t(X(-31.7),Y(27.25),'Rear spine',18,ink,'middle')
 s+=t(X(1),Y(27),'Reflective cap',18,ink,'middle')+l(X(1),Y(26.44),X(1),Y(22.3),muted)
 for(const [y,txt] of [B.height,b,C,L.ceiling,0,A,a].map(h=>[h,h===0?'±0.00 m':(h>0?'+':'−')+Math.abs(h).toFixed(3)] as const)){
  s+=height(36,y,txt,y===0?red:muted)
 }
 s+=l(X(-H.radius),Y(a)-1,X(-H.radius),Y(-18.8),gold)+l(X(H.radius),Y(a)-1,X(H.radius),Y(-18.8),gold)+l(X(-H.radius),Y(-18.6),X(H.radius),Y(-18.6),gold)
 s+=t(X(0),Y(-18.8)+28,(H.radius*2).toFixed(2)+' m   /   chamber span',18,ink,'middle')
 s+=scale(105,904,v)
 save('section',s,'E1 gives 8 yd. Endpoints inferred. A uniform 13 yd concrete layer exceeds the roof. Stack schematic.')
}
const spaces=[
 ['GROVE','Redwood approach',183,257],['BUNKER','Entrance recess',535,257],
 ['THRESHOLD','Entrance tunnel',887,257],['POD','Glass capsule',1236,257],
 ['DESKS','Workstations',183,531],['WELL','Computer well',535,531],
 ['LAB','Open aisles',887,531],['SCANNER','Scanning table',1236,531],
 ['WASHROOM','Washroom',394,815],['PANTRY','Coolers',738,815],
 ['PROJECTOR','Visualization chamber',1080,815],
] as const
const links=[
 [0,1,'Open path'],[1,2,'DOOR-ENTRY'],[2,3,'GATE-0'],[3,6,'GATE-1'],
 [4,5,'DOOR-CORE-W'],[5,6,'DOOR-CORE-E'],[4,6,'Open aisle'],
 [6,7,'DOOR-SCAN-W'],[6,7,'DOOR-SCAN-N'],[6,8,'DOOR-WASH-S'],
 [6,9,'DOOR-BAR-S'],[6,10,'DOOR-CINEMA-S']
] as const
function graph(){
 let s=header(3,'Room connections','Walkable edges only     /     diagrammatic')
 const edge=(d:string,c=muted)=>'<path d="M'+d+'" fill="none" stroke="'+c+'" stroke-width="2.3"/>'
 s+=cap(60,183,'01    ARRIVE',gold)+cap(60,402,'02    CROSS',gold)+cap(60,696,'03    EXPLORE',gold)
 s+=edge('183 257 H1236')+edge('1236 257 V365 H887 V485',gold)
 s+=edge('183 531 H887')+edge('183 531 V441 H815 V494')
 s+=edge('970 500 H1236 V531')+edge('970 560 H1236 V531')
 s+=edge('887 567 V642 H394 V790')+edge('738 642 V790')+edge('887 642 H1080 V790')
 const positions=[[359,241],[711,241],[1062,241],[1061,352],[358,514],[711,514],[511,428],[1062,486],[1062,585],[394,724],[738,724],[1080,724]]
 for(const [i,link] of links.entries()){
  const [x,y]=positions[i]
  const name=link[2]
  if(i>=9)s+=r(x-93,y-17,186,26,white)
  s+=cap(x,y,name,i===3||i===2?gold:muted,13,'middle')
 }
 for(const [i,[id,title,x,y]] of spaces.entries()){
  const inferred=i>=7
  const fill=i===6?ink:inferred?sand:i===3?pale:teal
  s+=r(x-111,y-43,222,86,fill,i===6?ink:inferred?rule:i===3?gold:moss,1.55)
  s+=cap(x,y-9,id,i===6?pale:inferred?red:moss,14,'middle')+t(x,y+19,title,title.length>18?17:20,i===6?white:ink,'middle')
 }
 s+=t(60,935,'Use E at the outer door and on board. Lab partitions open as you approach. Both scanner exits lead to the open aisles.',20)
 save('adjacency',s,'Both gates interlock with the cabin. The amber link requires a crossing. Red room assignments are inferred from the model.')
}
plan();section();graph()
const inventory={version:1,coordinates:{units:'metres',vertical:'+Y',entrance:'+Z',origin:'lab floor under the shaft'},dimensions:p,
 anchors:{profile,startZ,innerDock,outerDock,berth,projector,scanner,rear},rooms:spaces.map(([id,title],i)=>({id,title,inferredLocation:i>=7})),
 links:links.map(([a,b,via])=>({from:spaces[a][0],to:spaces[b][0],via})),partitions:sections,doors,stations,seats,solids:blocks,cameras}
write('research/world.json',JSON.stringify(inventory,null,2)+'\n')
console.log('Updated plans and world inventory for',spaces.length,'spaces and',cameras.length,'camera studies.')
