import {IcosahedronGeometry,Vector3} from 'three'

/** A local geometry section through the original 20-face calibration piece.
 *  This is display geometry only. No sensor or network data enters the sweep.
 */
export const sampleRadius=.106
export const sweepSeconds=3
export const sampleMesh=()=>new IcosahedronGeometry(sampleRadius,0)
const geometry=sampleMesh()
const points=geometry.getAttribute('position')
const vertices=Array.from({length:points.count},(_,i)=>new Vector3().fromBufferAttribute(points,i))
geometry.dispose()

// A brisk approach, slower through the sample, then a return to the other stop.
export function sweepX(seconds:number){
 const t=Math.max(-1,Math.min(1,seconds*2/sweepSeconds-1))
 return .138*t+1.022*t**7
}
export function section(x:number){
 const cuts:Vector3[][]=[]
 for(let i=0;i<vertices.length;i+=3){
  const points:Vector3[]=[]
  for(let k=0;k<3;k++){
   const a=vertices[i+k],b=vertices[i+(k+1)%3]
   if((a.x<=x)===(b.x<=x))continue
   points.push(new Vector3().lerpVectors(a,b,(x-a.x)/(b.x-a.x)))
  }
  if(points.length===2&&points[0].distanceToSquared(points[1])>1e-13)cuts.push(points)
 }
 return cuts
}

export function readout(canvas:HTMLCanvasElement,seconds:number){
 const ctx=canvas.getContext('2d')!,w=canvas.width,h=canvas.height
 const x=sweepX(seconds)
 ctx.fillStyle='#111717';ctx.fillRect(0,0,w,h)
 ctx.strokeStyle='#29322f';ctx.lineWidth=1
 for(let i=0;i<Math.max(w,h);i+=36){
  ctx.beginPath();ctx.moveTo(i,0);ctx.lineTo(i,h);ctx.moveTo(0,i);ctx.lineTo(w,i);ctx.stroke()
 }
 ctx.lineJoin='round'
 function path(list:Vector3[],close:boolean){
  ctx.beginPath()
  for(const v of list)ctx.lineTo(w*.50+(v.x+.36*v.z)*1020,h*.49+(v.z*.49-v.y+.18*v.x)*984)
  if(close)ctx.closePath()
  ctx.stroke()
 }
 ctx.strokeStyle='#556060';ctx.lineWidth=1.6
 for(let i=0;i<vertices.length;i+=3)path(vertices.slice(i,i+3),true)
 if(seconds>=0){
  for(let n=0;n<=12;n++){
   const u=(n-6)*.014
   if(x<u)break
   ctx.strokeStyle='#adc6ba82'
   for(const pair of section(u))path(pair,false)
  }
  ctx.strokeStyle='#ffcd79';ctx.lineWidth=4
  for(const pair of section(x))path(pair,false)
 }
 ctx.fillStyle='#bbc5bb';ctx.font='19px monospace';ctx.fillText('CAL  /  01',18,32)
 ctx.fillStyle='#edce96'
 ctx.font='18px monospace'
 ctx.fillText(seconds<0?'IDLE':seconds>=sweepSeconds?'13 SECTIONS':'X '+Math.round(x*1000)+' mm',18,h-20)
}
