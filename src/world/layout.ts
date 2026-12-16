import {plan as p, startZ, innerDock,outerDock} from './plan'
export type XYZ={x:number,y:number,z:number}
export type XZ=Pick<XYZ,'x'|'z'>
export type Solid=XYZ & {id:string,w:number,h:number,d:number, yaw?:number, pitch?:number}
export type Segment = {id:string,x:number,z:number,axis:'x'|'z', length:number, kind:'glass'|'opaque'|'lined'|'screen'}
export type Door = {id:string,x:number,z:number,axis:'x'|'z',width:number,auto:boolean}
export type Seat = XZ & {id:string,yaw:number,kind:'projection'|'bench'|'office'}
export type Station = XZ & {id:string,yaw:number,channelIndex:number}
export const sections:Segment[]=[]
export const doors:Door[]=[]
export const stations:Station[]=[]
export const seats:Seat[]=[]
// Individual vacant angles in radians. The occupied frame is aligned with
// the monitor. Angles are estimates informed by DESK22 and ART13–15.
const vacant:Record<string,number>={
 'STOOL-DESK-L4':.214,'STOOL-DESK-R4':-.173,
 'STOOL-DESK-L1':-.281,'STOOL-DESK-L2':.19,'STOOL-DESK-L3':-.23,
 'STOOL-DESK-R1':.189,'STOOL-DESK-R2':-.11,'STOOL-DESK-R3':.243,
}
export function parkedYaw(seat:Seat){return vacant[seat.id]??0}
// Visible empty seats are partly under the front rail (DESK22, ART15).
// The occupied and turning datum stays farther out in the aisle.
const setback:Record<string,number>={
 'STOOL-DESK-L4':.49,'STOOL-DESK-R4':.483,
 'STOOL-DESK-L1':.513,'STOOL-DESK-L2':.47,'STOOL-DESK-L3':.5,
 'STOOL-DESK-R1':.485,'STOOL-DESK-R2':.452,'STOOL-DESK-R3':.488,
}
export function parkedShift(seat:Seat){
 return seat.kind==='office'?-Math.sign(seat.yaw)*(p.lab.seatOffset-setback[seat.id]):0
}
export const blocks:Solid[]=[]
export const block=(id:string,x:number,y:number,z:number,w:number,h:number,d:number,yaw=0,pitch=0):Solid=>({id,x,y,z,w,h,d,yaw,pitch})
const add=(...args:Parameters<typeof block>)=>blocks.push(block(...args))
const {lab:{wall:W,cell:C,ceiling:H,well:Q},entry:{width:B},bunker:{face:F,portico:port}}=p
export const projector={x:(C+W)/2,z:-9.45,y:1.60,seatZ:p.screen.seatZ,seatPitch:p.screen.seatPitch,doorX:5.10}
// The two objects share a corner bay. Apertures in BENCH and the
// pale patch in MODEL10 constrain the bench. The table stays provisional.
export const scanner=p.lab.scanner
// Two open frames with three angled enclosures each. DESK22 locates
// the silhouettes against the east opening. Cabinet depth is estimated.
const equipment=p.lab.equipment
export const stands=[0,1].map(i=>block('STANDS-'+(i+1),equipment.x,equipment.height/2,
 equipment.first+equipment.pitch*(1+3*i)+equipment.gap*i,
 equipment.width+2*equipment.footRadius-equipment.rail,equipment.height,
 equipment.pitch*3+2*equipment.footRadius-.047))
// Two low open frames below the small north apertures in DESK22.
export const lowTables=[-8.61,-4.46].map((x,i)=>block('STANDS-LOW-'+(i+1),x,.27,-9.214,1.445,.54,.586))
blocks.push(...stands,...lowTables)
export const rear={front:-6.47,barX:1.65,washX:-1.65}
export const entryWidth=B/2
export const portal=port/2
const span=(id:string,axis:'x'|'z',k:number,start:number,end:number,kind:Segment['kind'],gap?:[number,number])=>{
 const pos=(v:number)=>axis==='x'?{x:v,z:k}:{x:k,z:v}
 if(gap){
  const [at,width]=gap
  span(id+'-A',axis,k,start,at-width/2,kind)
  span(id+'-B',axis,k,at+width/2,end,kind)
  doors.push({id:'DOOR-'+id,axis,...pos(at),width,auto:true})
  return
 }
 sections.push({id,axis,...pos((start+end)/2),length:end-start,kind})
}
span('CORE-N','x',-C,-C,C,'glass')
span('CORE-S','x', C,-C,C,'glass')
// Both openings are in the rear half. The maquette and the two
// fitted glass seams support the alignment, not the exact clear width.
const coreDoor=p.lab.coreDoor
span('CORE-W','z',-C,-C,C,'glass',[coreDoor.z,coreDoor.width])
span('CORE-E','z', C,-C,C,'glass',[coreDoor.z,coreDoor.width])
span('CINEMA-W','z',C,-W,-C,'lined')
span('CINEMA-S','x',-C,C,W,'lined',[projector.doorX,1.45])
span('SCAN-W','z',C,C,W,'glass',[p.lab.scanDoorZ,1.55])
span('SCAN-N','x',C,C,W,'glass',[5.10,1.55])
span('SERVICE-W','z',-C,-W,rear.front,'opaque')
span('WASH-E','z',0,-W,rear.front,'opaque')
span('WASH-S','x',rear.front,-C,0,'opaque',[rear.washX,1.25])
span('BAR-S','x',rear.front,0,C,'glass',[rear.barX,1.3])
doors.push({id:'DOOR-ENTRY',axis:'x',x:0,z:p.entry.door,width:p.entry.aperture,auto:false})
for(const part of sections){
 const {axis,x,z,id,length}=part
 add(id,x,H/2,z,axis==='x'?length:.115,H,axis==='z'?length:.115)
}
for(const sign of [-1,1]){
 const side=sign<0?'W':'E'
 add('LAB-'+side,sign*(W+.1),H/2,0,.2,H,W*2+.2)
 add('LAB-S-'+side,sign*(W+1)/2,H/2,W+.20,W-1,H,.44)
 add('FOYER-'+side,sign*(B/2+.15),H/2,(outerDock+p.entry.door)/2,.30,H,p.entry.door-outerDock)
 add('LIGHT-RELIEF-'+side,sign*(B/2-.074),p.entry.dialFace.y,outerDock+p.entry.dialOffset,.168,2*p.entry.dialRadius+.068,2*p.entry.dialRadius+.068)
 for(const [i,{z,half,head}] of p.entry.returns.entries()){
  const depth=(p.entry.returns[i+1]?.z??p.entry.door)-z
  add('VEST-'+sign+'-'+i,sign*(B/2+half)*.5,p.entry.height*.5,z+depth*.5,B/2-half,p.entry.height,depth)
  if(sign===1)add('HEAD-RIB-'+i,0,(head+p.entry.height)*.5,z+depth*.5,half*2,p.entry.height-head,depth)
 }
 add('RECESS-'+side,sign*(portal+.15),3,(F+p.entry.door)/2,.30,6,F-p.entry.door+.1)
 add('ENTRY-'+side,sign*(portal+1)/2,H/2,p.entry.door,portal-1,H,.32)
 add('FACE-'+side,sign*(portal+5),2,F,10,4,.3)
 add('TRAIL-'+side,sign*(p.path.width+.14),1.7,F+p.path.end/2,.22,3.6,p.path.end)
}
add('TRAIL-LIMIT',0,2,F+p.path.end,p.path.width*2,4,.2)
add('LAB-N',0,H/2,-W-.1,W*2,H,.2)
add('GROVE-GROUND',0,-.26,F+p.path.end/2,port+.4,.50,p.path.end+1.0)
add('ACCESS-READER',p.entry.readerX,.75,p.entry.readerZ,.445,1.5,.284)
add('SILL-ENTRY',0,.025,p.entry.door,3,.05,.40)
add('PORTICO-FLOOR',0,-.13,(F+p.entry.door)/2,port,.26,F-p.entry.door+.06)
add('FOYER-FLOOR',0,-.12,(outerDock+p.entry.door)/2,B,.24,p.entry.door-outerDock)
add('FOYER-CEILING',0,p.entry.height+.12,(outerDock+p.entry.door)/2,B,.24,p.entry.door-outerDock)
add('LAB-FLOOR',0,-.12,(innerDock-W)/2,W*2,.24,W+innerDock)
add('LAB-CEILING',0,H+.1,0,W*2,.20,W*2)
add('WELL',0,H/2,0,Q*2,H,Q*2)
add('SCANNER',scanner.x,.49,scanner.z,2.65,.98,1.48)
add('SCREEN',projector.x,1.60,projector.z,5.15,3,.42+2*p.screen.edgeReturn)
add('BASIN',rear.washX,.53,-9.41,2.6,1.06,.75)
add('WASH-CABINET',-.47,.46,-8.02,.83,.92,1.08)
add('SERVING',rear.barX,1.19,-9.34,3.12,2.38,.9)
export const benchDatum={x:p.lab.bench.x,z:p.lab.bench.z}
add('BENCH-BASE',benchDatum.x,.24,benchDatum.z,3.86,.48,.85)
for(const s of [-1,1]){
 const side=s===-1?'L':'R'
 const loungeX=projector.x+s*projector.seatPitch/2
 seats.push({id:'SEAT-'+side,x:loungeX,z:projector.seatZ-.145,yaw:0,kind:'projection'})
 add('SOFA-'+side,loungeX,.43,projector.seatZ,1.15,.86,1.02)
 seats.push({id:'BENCH-'+side,x:benchDatum.x+s*.87,z:benchDatum.z-.21,yaw:0,kind:'bench'})
 // Keep the six established reconstruction IDs and signal numbers.
 // Add R4 at the central aisle and L4 at the far end. Both banks
 // alternate continuously when followed along the entire west wall.
 const {x,edge,pitch,count}=p.lab.desks
 for(let i=0;i<count;i++){
  const z=s*(edge-pitch*(count-.5-i)),slot=s<0?i+1:(i+count-1)%count+1
  const id='DESK-'+side+slot,channelIndex=slot===count?(s<0?7:8):slot+(s<0?0:3)
  const yaw=(slot%2?-1:1)*Math.PI/2,cx=x+Math.sin(yaw)*p.lab.seatOffset
  stations.push({id,x,z,yaw,channelIndex})
  const seat={id:'STOOL-'+id,x:cx,z,yaw,kind:'office' as const}
  seats.push(seat)
  add(id,x,.69,z,p.lab.desks.depth+.006,1.38,pitch-.035)
  add(seat.id,cx+parkedShift(seat),.46,z,.68,.92,.67)
 }
}
export const spawn:XYZ={x:0,y:0,z:startZ}
export function room(pos:XZ):string{
 const {x,z}=pos
 if(z>F)return 'GROVE'
 if(z>p.entry.door)return 'BUNKER'
 if(z>outerDock)return 'THRESHOLD'
 if(z>innerDock)return 'POD'
 if(x>C&&z<-C)return 'PROJECTOR'
 if(x>C&&z>C)return 'SCANNER'
 if(Math.abs(x)<C&&z<rear.front)return x>0?'PANTRY':'WASHROOM'
 if(Math.abs(x)<C&&Math.abs(z)<C)return 'WELL'
 return x<-C?'DESKS':'LAB'
}
