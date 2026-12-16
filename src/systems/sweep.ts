import type {Vector3} from 'three'
import {halfSide,section} from './specimen'
export {sampleMesh,sampleRadius,section} from './specimen'

export const sweepSeconds=3
// The beam travels in metres. The instrument reports model millimetres.
export function sweepX(seconds:number){
 const t=Math.max(-1,Math.min(1,seconds*2/sweepSeconds-1))
 return .138*t+1.022*t**7
}
export const planes={
 measured:Array.from({length:13},(_,i)=>(i-6)*14),
 inward:Array.from({length:12},(_,i)=>i*14-77),
 outward:[-112,-105,-98,-91,91,98,105,112]
}
export type ScanMode=keyof typeof planes
export function acquired(seconds:number){
 const limit=sweepX(seconds)*1000
 return planes.measured.filter(x=>x<=limit).length
}

type Contours=Vector3[][]
const contours=new Map<number,Contours>()
function cutAt(x:number){
 const cached=contours.get(x)
 if(cached)return cached
 // Preserve separate closed loops. Joining points by angle would fill in
 // openings, and give a false "clean" section through porous material.
 const key=(v:Vector3)=>v.y+','+v.z
 const edges=new Map<string,Vector3>()
 for(const [a,b] of section(x/1000))edges.set(key(a),b)
 const loops:Contours=[]
 while(edges.size){
  const first=edges.keys().next().value!,loop:Vector3[]=[]
  let k=first
  do{
   const p=edges.get(k)
   if(!p)throw new Error('Open contour in calibration model')
   loop.push(p)
   edges.delete(k)
   k=key(p)
  }while(k!==first)
  loops.push(loop)
 }
 // The exterior encloses every pocket, regardless of mesh subdivision.
 const area=(loop:Vector3[])=>{
  let previous=loop.at(-1)!,sum=0
  for(const v of loop){sum+=v.z*previous.y-v.y*previous.z;previous=v}
  return Math.abs(sum)
 }
 loops.sort((a,b)=>area(b)-area(a))
 contours.set(x,loops)
 return loops
}

export const gridSize=128
const width=gridSize,cells=width**2,span=.224
const pixel=(n:number)=>Math.ceil((n/span+.5)*width-.5)
/** Even-odd coverage at the centre of each cell. Keep the full precision
 * contours for the actual measurements and rasterize only for inference.
 */
function mask(loops:Contours){
 const rows:number[][]=Array.from({length:width},()=>[])
 for(const loop of loops){
  let a=loop.at(-1)!
  for(const b of loop){
   const bottom=pixel(-Math.min(a.y,b.y))
   for(let row=pixel(-Math.max(a.y,b.y));row<bottom;row++){
    const y=(.5-(row+.5)/width)*span
    const z=a.z+(b.z-a.z)*(y-a.y)/(b.y-a.y)
    rows[row].push(z)
   }
   a=b
  }
 }
 const solid=new Uint8Array(cells)
 rows.forEach((row,j)=>{
  row.sort((a,b)=>a-b)
  for(let k=0;k+1<row.length;k+=2)solid.fill(1,j*width+pixel(row[k]),j*width+pixel(row[k+1]))
 })
 return solid
}

// A signed chamfer distance approximates how far each cell lies from a
// boundary. Blending fields lets pores appear, split and vanish without
// matching vertices between unrelated loops.
const fields=new Map<number,Float32Array>()
function distance(x:number){
 const cached=fields.get(x)
 if(cached)return cached
 const solid=mask(cutAt(x))
 const d=new Float32Array(cells).fill(width)
 for(let i=width+1;i<cells-width-1;i++){
  const a=solid[i]
  if(a!==solid[i-1]||a!==solid[i+1]||a!==solid[i-width]||a!==solid[i+width])d[i]=.5
 }
 for(const sign of [1,-1]){
  for(let y=1;y<width-1;y++)for(let z=1;z<width-1;z++){
   const j=y*width+z,i=sign===1?j:cells-j-1,u=i-width*sign
   d[i]=Math.min(d[i],1+d[i-sign],1+d[u],Math.SQRT2+d[u-sign],Math.SQRT2+d[u+sign])
  }
 }
 for(let i=0;i<cells;i++)if(!solid[i])d[i]=-d[i]
 fields.set(x,d)
 return d
}

export const previewBytes=planes.outward.length*cells
let preview:Uint8Array|undefined
const estimates=new Map<number,Uint8Array>()
function infer(mode:'inward'|'outward',i:number,x:number,a:number,b:number){
 const cached=estimates.get(x)
 if(cached)return cached
 // Only the eight outer occupancy masks share this explicitly limited store.
 // Intermediate fields, source geometry and the rest of the app are separate.
 const output=mode==='inward'?new Uint8Array(cells):
  (preview??=new Uint8Array(previewBytes)).subarray(i*cells,(i+1)*cells)
 const u=distance(a),v=distance(b),factor=(x-b)/(b-a)
 for(let j=0;j<cells;j++){
  // Bound growth to four cells per pitch outside the measured interval.
  const step=mode==='inward'?v[j]-u[j]:Math.max(-4,Math.min(4,v[j]-u[j]))
  output[j]=v[j]+step*factor>=0?1:0
 }
 estimates.set(x,output)
 return output
}

export type Plane={
 x:number
 anchors:number[]
 model?:Contours
 estimate?:Uint8Array
 different?:number
}
export function scanPlane(mode:ScanMode,i:number,check=false):Plane{
 const x=planes[mode][i]
 if(!Number.isInteger(i)||x===undefined)throw new RangeError('Plane outside the reconstruction buffer')
 if(mode==='measured')return {x,anchors:[x],model:cutAt(x)}
 const [a,b]=mode==='inward'?[x-7,x+7]:[70*Math.sign(x),84*Math.sign(x)]
 const estimate=infer(mode,i,x,a,b)
 const result:Plane={x,anchors:[a,b],estimate}
 // Comparison is optional and strictly downstream of inference. No hidden
 // cut contributes to either input field, even if it is already cached.
 if(check){
  result.model=cutAt(x)
  const observed=mask(result.model)
  result.different=estimate.reduce((sum,v,k)=>sum+Number(v!==observed[k]),0)
 }
 return result
}

type Pen=CanvasRenderingContext2D
const mint='#b6d9d0',honey='#ffd18b',paper='#fffcef'
function outline(g:Pen,loops:Contours){
 g.beginPath()
 for(const loop of loops){
  g.moveTo(loop[0].z*1000,loop[0].y*1000)
  for(const v of loop)g.lineTo(v.z*1000,v.y*1000)
  g.closePath()
 }
}
function hatch(g:Pen,estimate:Uint8Array){
 g.save()
 const half=span*500,step=2*half/width
 g.beginPath()
 for(let y=0;y<width;y++){
  let x=0
  while(x<width){
   if(!estimate[y*width+x]){x++;continue}
   const start=x
   while(x<width&&estimate[y*width+x])x++
   g.rect(start*step-half,half-y*step,(x-start)*step,-step)
  }
 }
 g.clip()
 g.fillStyle='#735737'
 g.fillRect(-half,-half,2*half,2*half)
 g.strokeStyle=honey
 g.lineWidth=1.35
 g.beginPath()
 for(let x=-3*half;x<half;x+=9){
  g.moveTo(x,-half);g.lineTo(x+2*half,half)
 }
 g.stroke()
 g.restore()
}
function detail(g:Pen,p:Plane){
 if(p.estimate)hatch(g,p.estimate)
 if(p.model){
  outline(g,p.model)
  if(!p.estimate){g.fillStyle='#65948c';g.fill('evenodd')}
  g.strokeStyle=p.estimate?paper:mint
  g.lineWidth=p.estimate?2.1:1.25
  g.stroke()
 }
}

// x points along the rail. The left stack and right cut use the same Y-up,
// positive-Z-right convention and the same section geometry.
function stack(g:Pen,count:number,p?:Plane){
 g.save()
 g.translate(206,167)
 const half=halfSide*1000
 const dx=1.08,dy=-.116,zx=.67,zy=.32,up=-.86
 const face=(x:number)=>g.transform(zx,zy,0,up,dx*x,dy*x)
 g.lineWidth=1.5
 g.strokeStyle='#424e4a'
 for(const sign of [-1,1]){
  g.save()
  face(half*sign)
  g.strokeRect(-half,-half,2*half,2*half)
  g.restore()
  for(const y of [-half,half]){
   const u=half*sign*zx,v=half*sign*zy+y*up
   g.beginPath()
   g.moveTo(u-half*dx,v-half*dy)
   g.lineTo(u+half*dx,v+half*dy)
   g.stroke()
  }
 }
 for(const x of planes.measured.slice(0,count)){
  g.save()
  face(x)
  outline(g,[cutAt(x)[0]])
  const anchor=p?.anchors.includes(x)
  g.lineWidth=anchor?2.2:1.6
  g.strokeStyle=anchor?mint:'#88b4aa95'
  g.stroke()
  g.restore()
 }
 if(p){
  g.save()
  face(p.x)
  detail(g,p)
  g.restore()
 }
 g.restore()
}
function rail(g:Pen,seconds:number,p?:Plane){
 const px=(x:number)=>206+1.45*x
 g.fillStyle='#465854'
 g.fillRect(px(-112),311,px(112)-px(-112),2)
 for(const x of planes.measured){
  const key=p?.anchors.includes(x)
  g.fillStyle=x<=1000*sweepX(seconds)?mint:'#596660'
  g.fillRect(px(x)-1,key?301:306,2,key?22:12)
 }
 const cursor=seconds<sweepSeconds?sweepX(seconds)*1000:p?.x
 if(cursor!==undefined&&Math.abs(cursor)<=112){
  g.fillStyle=honey
  g.fillRect(px(cursor)-3,299,6,26)
 }
}
export function mm(x:number){return (x>0?'+':'')+x+' mm'}
export function readout(canvas:HTMLCanvasElement,seconds:number,mode:ScanMode='measured',i=6,check=false){
 const count=acquired(seconds)
 const plane=seconds>=sweepSeconds?scanPlane(mode,i,check):count?scanPlane('measured',count-1):undefined
 const g=canvas.getContext('2d')
 if(!g)return plane
 g.save()
 g.scale(canvas.width/768,canvas.height/336)
 g.lineJoin='round'
 g.fillStyle='#101817';g.fillRect(0,0,768,336)
 g.fillStyle='#182422';g.fillRect(416,0,352,336)
 g.fillStyle='#324441'
 for(let x=444;x<=740;x+=21)for(let y=42;y<=294;y+=21)g.fillRect(x-1,y-1,2,2)
 stack(g,count,plane)
 rail(g,seconds,plane)
 g.save()
 g.translate(591,168)
 g.scale(1.27,-1.27)
 if(plane)detail(g,plane)
 else{
  g.lineWidth=1.5;g.strokeStyle='#6b8480'
  for(const sx of [-1,1])for(const sy of [-1,1]){
   g.beginPath();g.moveTo(83*sx,96*sy);g.lineTo(96*sx,96*sy);g.lineTo(96*sx,83*sy);g.stroke()
  }
  g.fillStyle='#82958f'
  g.fillRect(-8,-.75,16,1.5);g.fillRect(-.75,-8,1.5,16)
 }
 g.restore()
 g.font='22px Plex, monospace'
 g.fillStyle=mint;g.textAlign='left';g.fillText('SUGAR CUBE',18,28)
 g.textAlign='right';g.fillText(count+' / 13',396,28)
 g.textAlign='center'
 g.fillStyle=plane?.estimate?honey:mint
 g.fillText(plane?'X  '+mm(plane.x):'SECTION',591,28)
 const caption=!plane?seconds<0?'IDLE':'APPROACH':
  plane.different!==undefined?plane.different+' CELLS DIFFER':
  plane.estimate?mode==='inward'?'INTERPOLATED':'EXTRAPOLATED':
  (plane.model!.length-1)+' VOIDS'
 g.fillText(caption,591,323)
 g.restore()
 return plane
}
