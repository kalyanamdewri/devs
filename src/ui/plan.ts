import {sectionView} from './section'
import {parkedShift,blocks,doors,sections,seats} from '../world/layout'
import {innerDock,outerDock,plan} from '../world/plan'
import type {Journey} from '../systems/journey'
import {el,label} from './dom'

const routes:Record<string,string>={
 GROVE:'Follow the lit trees into the clearing. Walk between the gold posts to the recessed entrance.',
 BUNKER:'Use the reader beside the sliding doors. Follow the circular lights into the entrance tunnel.',
 THRESHOLD:'Walk between the two circular lights. Board at the far end or use the dock to call the capsule.',
 POD:'Stand clear of the doors. Travel to the opposite dock with E, then step out once the doors open.',
 LAB:'Enter the computer enclosure from either side. To reach the visualization chamber from the dock, take the right aisle past the scanner.',
 PROJECTOR:'Use a chair to sit or press P to watch standing. Leave through the opening near the left seat.',
 WELL:'Both glass side doors lead to the aisles. The capsule is on the side marked below.',
 SCANNER:'The table is behind the low bench. The screen is through the door facing the bench. Exit to the side for the return dock.',
 DESKS:'At any desk, hold a result, read the code or compare sounds. The central aisle leads back to the capsule.',
 WASHROOM:'Leave through the sliding partition and follow either side of the computer to the dock.',
 PANTRY:'Step out to the rear aisle. The visualization chamber is on the right side of the plan.'
}
// Map to a fixed study of the nearest subject. Keep the traveler's
// physical position and the door and capsule state entirely separate.
const study:Record<string,[string,string]>={
 GROVE:['forest','T1-GUESSES'],BUNKER:['bunker','T1-LAYERS'],THRESHOLD:['threshold','T7-TUNNEL'],
 POD:['traverse','T1-GAP'],LAB:['office','T1-OPEN'],PROJECTOR:['projection','T8-ROOM'],
 WELL:['instrument','T1-CORE'],SCANNER:['scanner','T5-SUGAR'],DESKS:['workstations','T1-READ'],
 WASHROOM:['wash','T1-FLUSH'],PANTRY:['pantry','SET-ROOMS']
}
export function localStudy(j:Journey){
 if(j.area==='DESKS'&&j.seated?.id==='STOOL-DESK-R2')return ['phones','T4-PHONES'] as const
 if(j.seated?.kind==='bench')return ['seatline','BENCH'] as const
 if(j.area==='PROJECTOR'&&j.seated)return ['seated','T8-SEAT'] as const
 return study[j.area]??study.LAB
}
const outline='#a69981',highlight='#f3c278',gray='#635d50',white='#f4ecda'
/** Read-only orientation aid. Negative Z points up the page. The approach
 * outside the chamber is an explicit off-sheet distance, never a scaled room. */
export function mapPage(j:Journey,camera:import('three').PerspectiveCamera){
 sectionView(j.pod.z)
 const svg=el('lab-plan')
 svg.replaceChildren()
 const add=(tag:string,attrs:Record<string,string|number>,s?:string)=>{
  const e=document.createElementNS('http://www.w3.org/2000/svg',tag)
  for(const [k,v] of Object.entries(attrs))e.setAttribute(k,String(v))
  if(s)e.textContent=s
  svg.appendChild(e)
 }
 const {lab:{wall:W,cell:C},pod,entry}=plan
 const unit=13
 const x=(m:number)=>170+m*unit,y=(m:number)=>145+m*unit
 function box(cx:number,cz:number,w:number,d:number,fill:string,border='none',rw=1){
  add('rect',{x:x(cx-w/2),y:y(cz-d/2),width:w*unit,height:d*unit,fill,stroke:border,'stroke-width':rw})
 }
 function text(s:string,cx:number,cz:number,fill=white,size=11){
  add('text',{x:x(cx),y:y(cz),fill,'font-size':size,'text-anchor':'middle'},s)
 }
 box(0,0,2*W,2*W,'#26241d',outline,1.6)
 box(0,0,2*C,2*C,'#383024')
 for(let n=-2;n<=2;n++){
  box(n*C,0,.023,W*2,'#484034')
  box(0,n*C,2*W,.023,'#484034')
 }
 for(const s of sections)box(s.x,s.z,s.axis==='x'?s.length:.105,s.axis==='x'?.105:s.length,s.kind==='glass'?outline:'#cdbea5')
 for(const d of doors.filter(d=>d.auto)){
  box(d.x,d.z,d.axis==='x'?d.width:.27,d.axis==='x'?.27:d.width,'#252418')
  for(const k of [-1,1])box(d.x+k*(d.axis==='x'?d.width/2:0),d.z+k*(d.axis==='z'?d.width/2:0),.25,.25,highlight)
 }
 for(const b of blocks){
  if(/^(DESK-|SOFA-|BENCH-|STANDS-|SCANNER|WELL|BASIN|SERVING|SCREEN)/.test(b.id))box(b.x,b.z,b.w,b.d,b.id==='WELL'?'#a47e4b':'#4a4336',gray)
 }
 for(const s of seats){
  add('circle',{cx:x(s.x+parkedShift(s)),cy:y(s.z),r:s.kind==='projection'?4:3,fill:outline})
 }
 text('Wash',-1.63,-7.33,white,9)
 text('Break',1.63,-7.33,white,9)
 text('Visualization',6.53,-7.25,white,10)
 text('Desks',plan.lab.desks.x,.25)
 text('Computer',0,2.41)
 text('Scanner',6.73,5.0)
 text('Laboratory',0,7.14)
 text('N',-11.48,-8.62,highlight,10)
 add('path',{d:'M17 39V62 M13 46L17 39L21 46',stroke:highlight,fill:'none'})
 box(0,(outerDock+innerDock)/2,pod.side,outerDock-innerDock,'#201e1a',gray)
 box(0,j.pod.z,pod.side-.12,pod.side-.12,'#483920',highlight)
 box(0,outerDock+.68,entry.width,1.4,'#393428')
 for(const d of [innerDock,outerDock])box(0,d,pod.aperture,.16,highlight)
 text('Capsule',4.68,j.pod.z+.25,highlight)
 text('Tunnel',-4.88,outerDock+.45)
 const {x:u,z:v}=j.eye
 const outdoors=v>outerDock+.77
 const a=outdoors?170:x(u),b=outdoors?402:y(v)
 add('circle',{cx:a,cy:b,r:10,fill:'#100f0d',stroke:highlight,'stroke-width':1.2})
 // Match the last presented camera, including a free orbit, the shoulder
 // offset and damping. Pointer release while paused must not drift the map.
 const r=camera.matrixWorld.elements
 const heading=Math.atan2(r[8],r[10])
 add('path',{id:'you',d:'M0 -7L5 5L0 3L-5 5Z',fill:highlight,transform:'translate('+a+' '+b+') rotate('+(-heading*180/Math.PI)+')'})
 label('map-location',outdoors?'Outside the plan · '+Math.round(v-outerDock)+' m to the outer dock':'The arrow shows your position and view.')
 label('map-advice',routes[j.area]??routes.LAB)
}
