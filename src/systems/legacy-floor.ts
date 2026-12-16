import {blocks,projector,type XYZ} from '../world/layout'
import {cabinHalf,plan} from '../world/plan'
import {radius,inset} from '../player/physics'

// Save format 1 covered two releases with the west door on the opposite
// side and three worktables per bank. Keep the old dimensions independent
// of the current scene, including each vacant chair's side and setback.
const formerX=-6.51,formerDoor=1.63,formerCell=3.375
const newFurniture=blocks.filter(b=>/^(STOOL-)?DESK-/.test(b.id))
function distance(x:number,z:number,cx:number,cz:number,w:number,d:number){
 return Math.hypot(Math.max(0,Math.abs(x-cx)-w/2),Math.max(0,Math.abs(z-cz)-d/2))
}
function oldAisle(x:number,z:number){
 const shifts=z<0?[-.513,.470,-.500]:[-.485,.452,-.488]
 return shifts.every((shift,i)=>{
  const cz=3.12+1.64*i
  return distance(x,Math.abs(z),formerX,cz,.95,1.605)>=radius-.03&&
   distance(x,Math.abs(z),formerX+shift,cz,.68,.67)>=radius-.03
 })
}
const oldMarkers=[[-1.94,6.5],[-4.94,8.34],[1.67,8.72],[4.60,10.63],[-2.54,11.88],[1.71,14.39],
 [4.12,16.91],[-3.67,17.61],[-1.61,19.97],[2.57,21.83]]
/** A previously clear position can touch the deeper hood at the entrance
 * end of the car. Back up inside the same car, including mid-crossing. */
export function refitCabin(p:XYZ,carZ:number,closed:boolean){
 const {x,y,z}=p
 const along=z-carZ,free=radius-.03
 const {aperture,jambDepth,sealDepth,sealInset}=plan.pod
 const before=cabinHalf-.205,now=cabinHalf-sealInset[0]
 if(Math.abs(y)>.05||Math.abs(x)>cabinHalf-.12-free||along<=0||along>before)return
 const side=Math.abs(x)>aperture/2-free
 if(!closed&&!side)return
 if(closed&&along>before-sealDepth/2-free)return
 if(side&&distance(x,along,Math.sign(x)*(cabinHalf+aperture/2)/2,before-.08,cabinHalf-aperture/2,jambDepth)<free)return
 const depth=side?.08+jambDepth/2:sealDepth/2
 return {x,y,z:carZ+now-depth-radius-inset-.024}
}
export function formerScannerClear(p:XYZ){
 return distance(p.x,p.z,6.79,6.35,2.65,1.48)>=radius-.03
}
/** Only called when the original save collides. No new room, transfer
 * across the glass, or stored exit point inside furniture is permitted. */
export function refitFloor(p:XYZ,safe:(p:XYZ)=>boolean):XYZ|undefined{
 const {x,y,z}=p
 if(Math.abs(y)>.05)return
 // Keep the visitor on the same side of the trail and outside all
 // former pillars. Tree-relative migration happens before this test.
 const offset=z-plan.bunker.face
 const posts=plan.path.posts
 const hit=posts.XZ.find(([a,b])=>Math.hypot(x-a,offset-b)<posts.collision+radius)
 if(hit&&Math.abs(x)<plan.path.width-radius+.03){
  if(oldMarkers.some(([a,b])=>Math.hypot(x-a,offset-b)<.184+radius-.03))return
  const [a,b]=hit,r=posts.collision+radius+inset+.02
  const angle=Math.atan2(offset-b,x-a)
  for(const i of [0,1,-1,2,-2,3,-3,4]){
   const u=angle+i*Math.PI/4
   const q={x:a+r*Math.cos(u),y,z:plan.bunker.face+b+r*Math.sin(u)}
   if(safe(q))return q
  }
  return
 }
 // The new scanner and relocated bench share the east bay. Prefer
 // the nearest long side or the walkable strip between them. The back
 // edge has no standing room. Test the shifted glass opening separately.
 const instrument=blocks.find(b=>b.id==='SCANNER')!
 const margin=radius+inset+.021
 if(x>formerCell&&x<plan.lab.wall-radius+.03&&z<plan.lab.wall-radius+.03&&
   distance(x,z,instrument.x,instrument.z,instrument.w,instrument.d)<radius){
  if(!formerScannerClear(p))return
  const choices=[{x,y,z:instrument.z-instrument.d/2-margin},
   ...[-1,1].map(s=>({x:instrument.x+s*(instrument.w/2+margin),y,z}))]
  const step=(a:XYZ)=>Math.hypot(a.x-x,a.z-z)
  return choices.sort((a,b)=>step(a)-step(b)).find(safe)
 }
 if(Math.abs(x-formerCell)<radius+.115/2&&Math.abs(z-5.55)<.775&&
   Math.hypot(Math.max(0,Math.abs(x-formerCell)-.115/2),.775-Math.abs(z-5.55))>=radius-.03){
  const q={x,y,z:Math.max(z,plan.lab.scanDoorZ-.775+margin)}
  if(safe(q))return q
 }
 // The old lining was flat except at four ribs. Preserve the original
 // side of the passage and Z. Never move a save across the door.
 if(z>plan.entry.returns[0].z-radius&&z<plan.entry.door-.16&&Math.abs(x)<plan.entry.width/2-radius+.03){
  if(distance(x,z,Math.sign(x)*3.3,plan.entry.door,4.6,.32)<radius-.03)return
  for(let i=1;i<=42&&i*.025<Math.abs(x);i++){
   const q={x:x-Math.sign(x)*i*.025,y:0,z}
   if(safe(q))return q
  }
 }
 // The former projection chairs left a narrow walkable centre. Only
 // recover valid standing points that the revised pair actually covers.
 const chairs=blocks.filter(b=>b.id.startsWith('SOFA-'))
 if(chairs.some(b=>distance(x,z,b.x,b.z,b.w,b.d)<radius)){
  if([-1,1].some(s=>distance(x,z,projector.x+1.04*s,-5.52,1.15,1.02)<radius-.03))return
  const side=z>=projector.seatZ?1:-1
  const end={x,z:projector.seatZ+side*(.51+radius+inset+.019),y:0}
  return safe(end)?end:undefined
 }
 const jambClearance=Math.hypot(Math.max(0,Math.abs(x+formerCell)-.115/2),
  Math.max(0,.74-Math.abs(z-formerDoor)))
 if(Math.abs(x+formerCell)<radius+.115/2&&Math.abs(z-formerDoor)<.74&&jambClearance>=radius-.03){
  const side=x<=-formerCell?-1:1
  const beside={x:-plan.lab.cell+side*(.115/2+radius+inset+.025),z,y:0}
  return safe(beside)?beside:undefined
 }
 const clear=(a:number,b:number,r:number)=>newFurniture.every(f=>distance(a,b,f.x,f.z,f.w,f.d)>=r)
 if(clear(x,z,radius)||!oldAisle(x,z))return
 const side=Math.sign(x-formerX)||-1
 // Take the smallest local step back into the aisle. Do not cross a
 // desk centreline. A position near a new end may return to the cross aisle.
 for(let i=1;i<=30;i++){
  const step=i*.025
  for(const [dx,dz] of [[side,0],[0,-Math.sign(z)],[0,Math.sign(z)]]){
   const q={x:x+dx*step,z:z+dz*step,y:0}
   if(clear(q.x,q.z,radius+inset)&&oldAisle(q.x,q.z)&&safe(q))return q
  }
 }
}
