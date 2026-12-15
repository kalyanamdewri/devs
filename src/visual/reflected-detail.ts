import type * as T from 'three'

/**
 * Reflections have their own pixel footprint. A reed seen through the entire
 * entry passage occupies a fraction of a pixel in the 576 × 324 glass pass.
 * Keep ground, oat cover, skyline, major branches, trunks, posts and lamps.
 * The gold relief still reads the same height and normal tile as the real
 * wall. Only the ±21 mm vertex displacement loses its subdivisions here.
 * Nothing below runs for the primary eye, cube probes or the sun map.
 */
export class ReflectedDetail{
 private skip:T.Object3D[]=[]
 private mask=0
 private original?:T.BufferGeometry
 private levelMask=0
 private automatic=false
 private busy=false
 constructor(grove:T.Group,private walls:T.Mesh[],private relief:T.BufferGeometry,private instrument:T.LOD){
  for(const name of ['GROVE/FINE','GROVE/MID']){
   const node=grove.getObjectByName(name)
   if(node)this.skip.push(node)
  }
 }
 begin(oxide:boolean){
  if(this.busy)throw Error('Recursive planar reflection')
  this.busy=true
  this.mask=0
  for(let i=0;i<this.skip.length;i++){
   const node=this.skip[i]
   if(node.visible)this.mask|=1<<i
   node.visible=false
  }
  this.original=this.walls[0]?.geometry
  if(this.original!==this.relief)for(const node of this.walls)node.geometry=this.relief
  // The frosted oxide highlights are depth-filtered across many pixels.
  // Use the middle wire harness just for that pass, only when it would
  // have re-submitted the full close mesh under the inspection case.
  const lod=this.instrument
  this.levelMask=0
  this.automatic=lod.autoUpdate
  for(let i=0;i<lod.levels.length;i++)if(lod.levels[i].object.visible)this.levelMask|=1<<i
  if(oxide){
   lod.autoUpdate=false
   if(lod.levels[0].object.visible){
    lod.levels[0].object.visible=false
    lod.levels[1].object.visible=true
   }
  }
 }
 end(){
  if(!this.busy)return
  for(let i=0;i<this.skip.length;i++)this.skip[i].visible=!!(this.mask&(1<<i))
  if(this.original&&this.original!==this.relief)for(const node of this.walls)node.geometry=this.original
  // Three tests the previous visible level for hysteresis. A reflected
  // camera must never become the primary eye's distance history.
  const {levels}=this.instrument
  for(let i=0;i<levels.length;i++)levels[i].object.visible=!!(this.levelMask&(1<<i))
  this.instrument.autoUpdate=this.automatic
  this.busy=false
 }
}
