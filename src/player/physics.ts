import R from '@dimforge/rapier3d-compat'
import {block,blocks,doors,spawn,type Solid,type XYZ} from '../world/layout'
import {cabinHalf,plan} from '../world/plan'
import {Capsule,docking,type Side} from '../systems/capsule'
export const dt=1/60, radius=.283, half=.847, inset=.012
const panelWidth=cabinHalf-plan.pod.aperture/2
const panelCentre=cabinHalf-panelWidth/2
export type Obstacle={id:string,x:number,z:number,r:number}
let init:Promise<void>|undefined
export function initRapier(){return init??=R.init()}
export class Walker{
 readonly world=new R.World({x:0,y:-9.81,z:0})
 private kcc=this.world.createCharacterController(inset)
 private body:R.Collider
 private mobile=new Map<string,R.Collider>()
 private addedFurniture=new Set<number>()
 private floorIds=new Set<number>()
 private cameraProbe=new R.Ball(.105)
 private readonly levelProbe=new R.Capsule(half-radius,radius)
 private readonly slabs=new Map<number,Solid>()
 private readonly identity={x:0,y:0,z:0,w:1}
 private vy=0
 grounded=false
 position={...spawn}
 constructor(){
  this.world.timestep=dt
  this.kcc.enableAutostep(.17,.18,false)
  this.kcc.enableSnapToGround(.19)
  this.kcc.setMaxSlopeClimbAngle(.52)
  this.kcc.setMinSlopeSlideAngle(.67)
  this.kcc.setSlideEnabled(true)
  this.body=this.world.createCollider(R.ColliderDesc.capsule(half-radius,radius).setTranslation(spawn.x,half+inset,spawn.z))
  for(const b of blocks)this.box(b)
  for(const d of doors)this.moving(d.id,d.axis==='x'?d.width:.1,2.7,d.axis==='z'?d.width:.1)
  this.moving('FLOOR',cabinHalf*2,.16,cabinHalf*2,true)
  this.moving('ROOF',cabinHalf*2,.24,cabinHalf*2)
  for(const i of [0,1] as Side[]){
   this.moving('SIDE'+i,.15,3.5,cabinHalf*2)
   this.moving('SEAL'+i,2*cabinHalf,3.5,plan.pod.sealDepth)
   this.moving('GATE'+i,plan.pod.aperture,3.5,.07)
   // Only the central leaves retract. The fixed panes and call panels
   // in buildTransport stay on the dock even when the cabin leaves.
   const z=docking[i]+(i===0?.04:-.04)
   for(const s of [-1,1]){
    this.box(block('DOCK-'+i+'/fixed'+s,s*panelCentre,1.7,z,panelWidth,3.5,.14))
    this.moving('JAMB'+i+s,panelWidth,3.5,plan.pod.jambDepth)
   }
  }
 }
 box(b:Solid){
  const q=R.ColliderDesc.cuboid(b.w/2,b.h/2,b.d/2).setTranslation(b.x,b.y,b.z)
  if(b.yaw||b.pitch){
   const a=(b.yaw||b.pitch||0)*.5
   q.setRotation({x:b.pitch?Math.sin(a):0,y:b.yaw?Math.sin(a):0,z:0,w:Math.cos(a)})
  }
  const col=this.world.createCollider(q)
  if(b.id.startsWith('STANDS-')||b.id==='BENCH-BASE')this.addedFurniture.add(col.handle)
  if(/FLOOR|GROUND|SILL/.test(b.id)){
   this.floorIds.add(col.handle)
   if(!b.pitch&&!b.yaw)this.slabs.set(col.handle,b)
  }
  return col
 }
 trees(list:Obstacle[]){
  for(const a of list)this.world.createCollider(R.ColliderDesc.cylinder(2,a.r).setTranslation(a.x,1.5,a.z+plan.bunker.face))
 }
 private moving(id:string,w:number,h:number,d:number,floor=false){
  const col=this.world.createCollider(R.ColliderDesc.cuboid(w/2,h/2,d/2))
  this.mobile.set(id,col)
  if(floor)this.floorIds.add(col.handle)
 }
 private move(id:string,x:number,y:number,z:number,enabled=true){
  const c=this.mobile.get(id)!
  if(c.isEnabled()!==enabled)c.setEnabled(enabled)
  if(!enabled)return
  const old=c.translation()
  if(old.x!==x||old.z!==z||old.y!==y)c.setTranslation({x,y,z})
 }
 sync(pod:Capsule,open:Map<string,number>){
  for(const d of doors)this.move(d.id,d.x,1.35,d.z,(open.get(d.id)??0)<.92)
  this.move('FLOOR',0,-.08,pod.z)
  this.move('ROOF',0,3.27,pod.z)
  for(const i of [0,1] as Side[]){
   const sign=i===0?1:-1, z=pod.z+sign*(cabinHalf-plan.pod.sealInset[i]), sealed=pod.door(i)<.92
   this.move('SIDE'+i,sign*(cabinHalf-.045),1.70,pod.z)
   this.move('SEAL'+i,0,1.70,z,sealed)
   this.move('GATE'+i,0,1.70,docking[i],sealed)
   for(const s of [-1,1])this.move('JAMB'+i+s,s*panelCentre,1.7,z-sign*.08)
  }
  this.world.step()
 }
 place(p:XYZ){
  this.position={...p}
  this.body.setTranslation({x:p.x,y:p.y+half+inset,z:p.z})
  this.vy=0
 }
 step(dx:number,dz:number,ride:number,pod:Capsule,open:Map<string,number>){
  if(ride!==0){
   this.position.z+=ride
   this.body.setTranslation({x:this.position.x,y:this.position.y+half+inset,z:this.position.z})
  }
  this.sync(pod,open)
  this.vy=Math.max(-12,this.vy-9.81*dt)
  this.kcc.computeColliderMovement(this.body,{x:dx,y:this.vy*dt,z:dz})
  const v=this.kcc.computedMovement()
  this.grounded=this.kcc.computedGrounded()
  if(this.grounded)this.vy=-.55
  const a=this.body.translation()
  // GJK occasionally reports a tilted contact normal in the middle of a
  // long level slab. Use its known height only when *every* contact belongs
  // to the same slab and both footprints are fully on top. Independently
  // sweep the full shape to confirm a blocked horizontal request. Leave
  // edges, stairs, sloping ground and moving-floor contacts to the KCC.
  const n=this.kcc.numComputedCollisions()
  if(this.grounded&&Math.abs(v.y)<inset*2){
   // The controller can snap to ground without returning a contact. On
   // long boxes this used to eat the entire vertical margin for one tick.
   // Confirm the actual support, including its identity, before levelling.
   const hit=n?this.kcc.computedCollision(0):null
   const probe=()=>this.world.castRay(new R.Ray(a,{x:0,y:-1,z:0}),
     half+inset*2,true,undefined,undefined,this.body)?.collider.handle
   const id=hit?.collider?.handle??(!n&&v.y<-.001?probe():undefined)
   const slab=id===undefined?null:this.slabs.get(id)
   if(slab&&
      Math.abs(a.x-slab.x)+Math.abs(dx)+radius<slab.w/2&&
      Math.abs(a.z-slab.z)+Math.abs(dz)+radius<slab.d/2){
    const level=slab.y+slab.h*.5+half+inset
    let clear=Math.abs(a.y-level)<inset*1.1
    let upward=!!hit&&hit.normal1.y>.94
    for(let i=1;i<n&&clear;i++){
     const q=this.kcc.computedCollision(i)
     clear=q?.collider?.handle===id
     upward||=!!q&&q.normal1.y>.94
    }
    // At an interior point of an axis-aligned slab, multiple contacts
    // can disagree about the normal. Require either a supporting normal
    // or a downward ray to this same slab. No other contact is allowed.
    if(clear&&(n===0||upward||probe()===id)){
     v.y=level-a.y
     if(Math.abs(v.x-dx)+Math.abs(v.z-dz)>.00015){
      // The level plane is parallel to the sweep and both ends are
      // strictly within it. Exclude only that verified support and the
      // body itself. Trees, walls, steps and every other floor still block.
      const stop=this.world.castShape({x:a.x,y:level,z:a.z},this.identity,{x:dx,y:0,z:dz},
        this.levelProbe,.002,1,true,undefined,undefined,this.body,undefined,c=>c.handle!==id)
      if(!stop){v.x=dx;v.z=dz}
     }
    }
   }
  }
  a.x+=v.x;a.y+=v.y;a.z+=v.z
  this.body.setTranslation(a)
  this.position.x=a.x;this.position.y=a.y-half-inset;this.position.z=a.z
  return Math.hypot(v.x,v.z)
 }
 cameraTravel(origin:XYZ,vector:XYZ,desired:number){
  // Include the safety margin in the sweep. Otherwise a pitch change
  // close to glass makes the eye jump back by the entire margin at once.
  const margin=.045
  const hit=this.world.castShape(origin,this.identity,vector,this.cameraProbe,.015,desired+margin,true,undefined,undefined,this.body)
  return hit?Math.max(0,Math.min(desired,hit.time_of_impact-margin)):desired
 }
 safe(p:XYZ){return this.testFloor(p)}
 /** Only for checking a saved position against the previous empty bays. */
 beforeFurnishing(p:XYZ){return this.testFloor(p,c=>!this.addedFurniture.has(c.handle))}
 private testFloor(p:XYZ,filter?:(c:R.Collider)=>boolean){
  if(!p||![p.x,p.y,p.z].every(Number.isFinite)||Math.abs(p.x)>10||p.y<-.05||p.y>.25||p.z< -10||p.z>plan.bunker.face+plan.path.end)return false
  const drop=(z:number)=>this.world.castRay(new R.Ray({x:p.x,y:p.y+.17,z},{x:0,y:-1,z:0}),.30,true,undefined,undefined,this.body,undefined,filter)
  const down=drop(p.z)
  if(down){
   if(!this.floorIds.has(down.collider.handle))return false
  }else{
   // A ray exactly on a dock seam can miss both single-precision faces.
   // Require supporting slabs on BOTH sides. A missing car still fails.
   if(!docking.some(d=>Math.abs(p.z-d)<.00001))return false
   for(const dz of [-.0005,.0005]){
    const side=drop(p.z+dz)
    if(!side||!this.floorIds.has(side.collider.handle))return false
   }
  }
  let ok=true
  this.world.intersectionsWithShape({x:p.x,y:p.y+half+.018,z:p.z},{x:0,y:0,z:0,w:1},
   new R.Capsule(half-radius-.03,radius-.03),c=>{if(!this.floorIds.has(c.handle))ok=false;return ok},undefined,undefined,this.body,undefined,filter)
  return ok
 }
 dispose(){this.world.free()}
}
