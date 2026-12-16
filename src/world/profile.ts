import {plan} from './plan'

// One axial outline for the 3D casting and the three drawings. The exposed
// toe meets the grade. The mesh continues another 1.1 m into the terrain.
const {bunker:b,entry:e}=plan
const back=b.face-b.depth,crown=back-b.crown,toe=back-b.taper,backPlane=back-b.reveal
const toeY=b.grade*(b.face-toe),slope=(b.taper-b.crown)/(b.ridge-toeY)
const cos=1/Math.hypot(1,slope),zAt=(y:number)=>toe+(y-toeY)*slope
const thickness=1.16,end=crown+b.bridge,roofEnd=back+b.roofLength,front=20.58,mouth=5.26
const step=(b.face-roofEnd)/b.flutes,fluteDepth=.91,extent=(i:number)=>.277+i*.112
const canopy=Array.from({length:b.flutes},(_,i)=>{
 const z=b.face-i*step,y=front+extent(i)
 return [[z,y],[z-fluteDepth,y],[z-fluteDepth,y-.19],[z-step,y-.19]]
})
const bores=[
 [b.ventY-b.ventRadius*cos,b.ventY+b.ventRadius*cos],
 [b.slotBottom-b.slotRadius*cos,b.slotTop+b.slotRadius*cos]
].map(([u,v])=>[[zAt(u),u],[zAt(v),v],[backPlane,v],[backPlane,u]])
export const profile={
 back,crown,toe,toeY,backPlane,slope,cos,thickness,end,roofEnd,front,mouth,fluteDepth,step,
 shell:[[back,0],[b.face,0],...canopy.flat(),[roofEnd,b.height],[back,b.height]],
 spine:[[back,0],[toe,0],[toe,toeY],[crown,b.ridge],[backPlane,b.ridge],
   [backPlane,b.height],[back,b.height]],
 bridge:[backPlane,end,b.ridge-thickness,b.ridge],bores,
 tunnel:e.returns.flatMap(({z,head},i)=>[[z,head],[e.returns[i+1]?.z??e.door,head]])
}
export const fluteRise=extent
