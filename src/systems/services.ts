import {rear,type XZ} from '../world/layout'

// Estimated working clearances in metres. All sliding parts stay behind the
// existing cabinet collision face, even at full extension.
export const casework={pitch:.99,z:-8.924,lift:.021,seconds:.79}
export const coolers=[0,1,2].map(i=>({id:'COOLER-'+i,
 x:rear.barX+(i-1)*casework.pitch,z:casework.z,sign:i===2?-1:1}))
export const basin={x:rear.washX,z:-9.329,scale:1.21,deck:.908}
export const spout={x:basin.x+.055,y:1.145,z:-9.35}
export const stem={x:basin.x+.315,y:1.187,z:-9.515}
export const flushKey={x:-.235,y:.921,z:-8.02}
export const flushTime=2.68
const unit=(x:number)=>Math.max(0,Math.min(x,1))
function ease(x:number){const u=unit(x);return u*u*(3-2*u)}

/** Commands describe an intended bay. The previous pane has to return to
 * the back track before a neighbouring pane can lift past its jamb. */
export class Services{
 intended=''
 active=''
 amount=0
 private left=0
 private running=0
 flow=0
 readonly flushPoint=flushKey
 flushes=0
 private refill=0
 get flushing(){return this.refill>0}
 get depression(){
  const age=flushTime-this.refill
  return .007*ease(Math.min(age/.07,(.34-age)/.16))
 }
 flush(){
  if(this.refill>0)return false
  this.refill=flushTime
  this.flushes++
  return true
 }
 get water(){return this.running>0}
 get bay(){return coolers.find(c=>c.id===this.active)}
 get dz(){return casework.lift*ease(this.amount/.23)}
 get dx(){return (this.bay?.sign??0)*casework.pitch*ease((this.amount-.23)/.77)}
 get slide(){return this.amount>0&&this.amount<1?(this.intended===this.active?1:-1):0}
 cooler(id:string){
  if(!coolers.some(c=>c.id===id))return
  this.intended=this.intended===id?'':id
  this.left=14
 }
 tap(){this.running=this.water?0:6}
 reset(){
  this.active=this.intended=''
  this.refill=this.flushes=0
  this.amount=this.running=this.left=this.flow=0
 }
 step(dt:number,p:XZ){
  this.refill=Math.max(0,this.refill-dt)
  this.running=Math.max(0,this.running-dt)
  this.flow=unit(this.flow+(this.water?1:-1)*dt*8)
  if(!this.intended&&!this.active)return
  this.left-=dt
  if(this.left<=0||p.x<=0||p.z>rear.front)this.intended=''
  if(!this.active)this.active=this.intended
  if(this.active){
   this.amount=unit(this.amount+(this.intended===this.active?1:-1)*dt/casework.seconds)
   if(!this.amount)this.active=''
  }
 }
}
