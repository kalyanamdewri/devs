import * as T from 'three'
import {plan} from './plan'

const { sin,cos,PI,abs,min,max }=Math
const arc=PI/2
type Point={x:number,z:number,nx:number,nz:number,s:number}

/** Clockwise rounded rectangle, starting at its right edge. Arc-length UVs
 * keep the stitches the same size on a long bench and a short armrest. */
function outline(w:number,d:number,r:number,res:number){
 const path:Point[]=[]
 const subdivisions=(size:number)=>Math.ceil(1.9*(size/2-r)*res/max(w,d))+1
 const xSteps=subdivisions(w),zSteps=subdivisions(d)
 let s=0
 for(let side=0;side<4;side++){
  const a=-side*arc, nx=cos(a),nz=sin(a)
  const across=(side%2?d:w)/2, along=(side%2?w:d)/2-r
  const steps=side%2?xSteps:zSteps
  for(let j=0;j<steps;j++){
   const t=along*(2*j/steps-1)
   path.push({x:across*nx+t*nz,z:across*nz-t*nx,nx,nz,s})
   s+=2*along/steps
  }
  const cx=(across-r)*nx+along*nz,cz=(across-r)*nz-along*nx
  for(let j=0;j<4;j++){
   const t=a-j*arc/4
   path.push({x:cx+r*cos(t),z:cz+r*sin(t),nx:cos(t),nz:sin(t),s})
   s+=r*arc/4
  }
 }
 path.push({...path[0],s})
 return {path,nx:xSteps,nz:zSteps}
}

function surface(pos:number[],uv:number[],shades:number[],index:number[]){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('color',new T.Float32BufferAttribute(shades,3))
 geo.setIndex(index)
 geo.computeVertexNormals()
 return geo
}

// Design dimensions in metres. All seats share a nominal 0.46 m height.
// Crown pressure and edge radii are construction estimates.
const covers={
 seat:{w:.878,h:.180,d:.707,r:.051,press:.013,resolution:13},
 back:{w:1.091,h:.164,d:.662,r:.053,press:.022,resolution:16},
 arm:{w:.132,h:.375,d:.708,r:.045,press:.003,resolution:7},
 bench:{w:.837,h:plan.lab.bench.cushion,d:3.815,r:.033,press:.003,resolution:26},
 task:{w:.507,h:.101,d:.473,r:.042,press:.004,resolution:6},
} as const

/** Closed cushion, metres. A pressed edge and a turned welt catch a
 * narrow highlight. Lay the bearing face on a separate Cartesian grid
 * so the cover never pinches into a radial UV seam at the seat center. */
export function upholstery(style:keyof typeof covers){
 const {w,h,d,r,press,resolution}=covers[style]
 const radius=min(min(w,d)*.464,r*1.16)
 const {path,nx,nz}=outline(w,d,radius,resolution),n=path.length
 const repeats=Math.max(2,Math.round(path[n-1].s/.204))
 const pos:number[]=[],uv:number[]=[],shades:number[]=[],index:number[]=[]
 const R=Math.min(r,h*.414),half=h/2
 const relief:number[]=[]
 const seed=style.length+r*142

 // Press the center slightly below the springy shoulders. Corners get
 // short draw lines from the tension at the turned edge of the leather.
 const profile=(x:number,z:number)=>{
  const u=2*x/w,v=2*z/d
  const s=1-(1-u*u)*(1-v*v)
  const rise=4*press*s*max(0,1-s)
  const tuck=style==='back'?.016*Math.exp(-((v+.45)**2)*39)*(1-u*u):0
  const valley=style==='seat'?.006*Math.exp(-((v-.74)**2)*43)*(1-u*u):0
  const wave=.5*cos(21*u+17*v)+.3*sin(34*u-2*v)+.2*cos(40*v+u*9+seed)
  const corner=Math.exp(-12*((abs(u)-.74)**2+(abs(v)-.71)**2))
  const fold=(cos(22*u-13*v+seed)+.62*cos(20*v+14*u))*.0027*corner
  const shadow=style==='seat'?1-.50*max(0,v)**3-.42*u**4:
   style==='back'?1-.58*max(0,-v)**2-.28*u**4:.97
  return {rise:rise-tuck-valley+.002*wave*s*s+fold,shade:shadow*(1+.046*wave*s*s+fold*12)}
 }
 const top=(x:number,z:number,y:number,tone:number)=>{
  pos.push(x,y,z)
  uv.push(.5+.921*x/w,.22+.394*z/d)
  relief.push(x/.204,z/.204)
  shades.push(tone,tone,tone)
 }
 // The rectangular center joins a rounded outline with four small fans.
 // Each side shares its actual straight-edge sample count with the rim.
 const stride=nx+1
 for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
  const x=(w-2*radius)*(i/nx-.5),z=(d-2*radius)*(j/nz-.5)
  const {rise,shade}=profile(x,z)
  top(x,z,half+rise,shade)
  const k=i+j*stride
  if(i&&j)index.push(k-stride-1,k-1,k-stride,k-stride,k-1,k)
 }
 const rim:number[]=[]
 for(const [start,step,len] of [
  [nz*stride+nx,-stride,nz],[nx,-1,nx],[0,stride,nz],[nz*stride,1,nx],
 ]){
  for(let j=0;j<len+4;j++)rim.push(start+step*min(j,len))
 }
 rim.push(rim[0])
 const join=pos.length/3
 for(const [i,{x,z,nx,nz}] of path.entries()){
  const xx=x-R*nx,zz=z-R*nz,{rise,shade}=profile(xx,zz)
  top(xx,zz,half+rise,shade)
  if(!i)continue
  const a=rim[i-1],b=rim[i],j=join+i
  index.push(a,j-1,j)
  if(a!==b)index.push(a,j,b)
 }
 // Welt profile uses arc length around the perimeter. The line of fine
 // stitches on the cover map sits at v=.50.
 const seam=pos.length/3
 const ring=(inset:number,level:number,v:number,tone:number,fold:number)=>{
  const first=pos.length/3
  for(let i=0;i<n;i++){
   const {x,z,nx,nz,s}=path[i]
   const u=s/path[n-1].s,a=2*PI*u,xx=x-inset*nx,zz=z-inset*nz
   const wave=sin(7*a+seed)*.41+sin(13*a-6*zz/d)*.34+sin(19*a+seed+4*fold)*.25
   const dart=(.5+.5*cos(23*a+sin(5*a)*3+seed+6*fold))**5
   const pull=(wave-.7*dart)*fold
   const {rise,shade}=profile(xx,zz)
   const depth=level+rise*min(1,max(0,level/half))+pull*.0036
   pos.push(xx+nx*pull*.0024,depth,zz+nz*pull*.0024)
   uv.push(u*repeats,v)
   relief.push(u*repeats,(half-depth+R-inset)/.204)
   const c=max(.10,tone*shade*(1+wave*.032*fold-dart*.064*fold))
   shades.push(c,c,c)
   if(i&&first>seam){
    const j=first+i
    index.push(j-n-1,j-1,j,j-n-1,j,j-n)
   }
  }
 }
 ring(R,half,.367,1,0)
 for(const [angle,offset,v,tint] of [
  [.56,0,.414,1.02],[.83,0,.46,.96],[.956,-.0017,.486,.68],
  [1.055,.0006,.50,.95],[1.18,.0016,.524,1],[1.31,-.0012,.549,.51],
  [arc,0,.585,.87],
 ])ring(R-(R+offset)*sin(angle),half-R+(R+offset)*cos(angle),v,tint,.84)
 if(h>.15)ring(.0004,0,.689,.80,.66)
 ring(.001,-half+R,.764,.70,.44)
 ring(.001+R*.32,-half+R*.25,.806,.63,.21)
 ring(R,-half,.873,.42,.05)
 const base=pos.length/3
 pos.push(0,-half,0);uv.push(.5,.96);relief.push(0,0);shades.push(.47,.47,.47)
 for(let i=base-n;i<base-1;i++)index.push(base,i+1,i)
 const geo=surface(pos,uv,shades,index),normal=geo.getAttribute('normal')
 // Bump sampling uses a second coordinate set at fixed physical pitch.
 geo.setAttribute('uv1',new T.Float32BufferAttribute(relief,2))
 const weld=(...indices:number[])=>{
  const v=new T.Vector3()
  for(const k of indices)v.add(new T.Vector3().fromBufferAttribute(normal,k))
  v.normalize()
  for(const k of indices)normal.setXYZ(k,v.x,v.y,v.z)
 }
 weld(join,join+n-1,seam,seam+n-1)
 for(let i=1;i<n-1;i++)weld(join+i,seam+i)
 for(let i=seam+n;i<base;i+=n)weld(i,i+n-1)
 return geo
}

/** Chair in local coordinates, X across, +Z back. Knit and molded rear
 * meet along the rolled lip. No infinitely thin edge at the shoulders. */
export function taskBack(rear:boolean){
 const pos:number[]=[],uv:number[]=[],shades:number[]=[],index:number[]=[]
 const us=[-1,-.97,-.925,-.82,-.65,-.43,-.2,0,.2,.43,.65,.82,.925,.97,1]
 const vs=[0,.02,.047,.113,.18,.25,.32,.39,.47,.55,.635,.72,.80,.89,.95,.976,1]
 for(const v of vs)for(const u of us){
  const rim=Math.max(Math.abs(u),Math.abs(2*v-1))
  const corner=Math.max(0,abs(u)*Math.pow(abs(v*2-1),3))**4
  const width=.179+.056*Math.sin((v-.41)*PI)+.037*Math.exp(-((v-.02)**2)*39)
  const x=u*(width-.024*corner)
  const y=.447+v*.631-.021*corner*(v*2-1)-.016*(1-u*u)*v**3
  const lumbar=Math.exp(-((v-.285)**2)*35)
  const z=.213+.074*v-.046*lumbar-.063*u*u-.017*corner
   +(rear?.015+.027*(1-u*u)*(.4+.6*lumbar):-.01)
  const k=pos.length/3
  pos.push(x,y,z);uv.push(.5+.5*u,v)
  const c=(.76+.24*v)*(1-.25*lumbar)*(rim>.96?.51:rim>.90?.79:1)
  shades.push(c,c,c)
  if(k>=us.length&&k%us.length){
   const i=k-us.length
   if(rear)index.push(i-1,i,k,i-1,k,k-1)
   else index.push(i-1,k,i,i-1,k-1,k)
  }
 }
 if(rear){
  const end=us.length*vs.length
  const rim:number[]=[]
  for(let i=0;i<us.length;i++)rim.push(i)
  for(let i=2;i<=vs.length;i++)rim.push(i*us.length-1)
  for(let i=end-2;i>=end-us.length;i--)rim.push(i)
  for(let i=end-2*us.length;i>0;i-=us.length)rim.push(i)
  const n=rim.length
  for(let j=0;j<n;j++){
   const i=rim[j],u=2*uv[2*i]-1,v=uv[2*i+1]
   const t=.025+.027*(1-u*u)*(.4+.6*Math.exp(-((v-.285)**2)*35))
   pos.push(pos[i*3]*1.015,pos[i*3+1]+.003*(2*v-1),pos[i*3+2]-t*.56)
   pos.push(pos[i*3],pos[i*3+1],pos[i*3+2]-t)
   uv.push(j/n,.84,j/n,.90);shades.push(.92,.92,.92,.44,.44,.44)
   const k=end+2*j,l=end+2*((j+1)%n),next=rim[(j+1)%n]
   index.push(i,k,l,i,l,next,k,k+1,l,k+1,l+1,l)
  }
 }
 return surface(pos,uv,shades,index)
}

/** Indexed, tapered keycap. The key faces meet the legend film at y=1. */
export function keycap(){
 const pos:number[]=[],uv:number[]=[],shades:number[]=[],index:number[]=[]
 for(const [s,h,lum] of [[.5,0,.34],[.468,.72,.61],[.42,1,1]]){
  const j=pos.length/3
  for(let i=0;i<4;i++){
   const x=i===0||i===3?s:-s,z=i<2?-s:s
   pos.push(x,h,z);uv.push(x+.5,z+.5);shades.push(lum,lum,lum)
   if(j){
    const k=j+i,next=j+(i+1)%4
    index.push(k-4,next-4,k,next-4,next,k)
   }
  }
 }
 pos.push(0,.982,0);uv.push(.5,.5);shades.push(.94,.94,.94)
 for(let i=0;i<4;i++)index.push(12,8+i,8+(i+1)%4)
 const geo=surface(pos,uv,shades,index)
 for(let j=8;j<=12;j++)geo.getAttribute('normal').setXYZ(j,0,1,0)
 return geo
}

/** Twin wheels on a central bearing. The axle runs across the spoke. */
export function caster(){
 const profile=[
  [.004,-.023],[.029,-.022],[.032,-.019],
  [.032,-.008],[.010,-.007],[.010,.007],[.032,.008],
  [.032,.019],[.029,.022],[.004,.023],
 ].map(([r,z])=>new T.Vector2(r,z))
 return new T.LatheGeometry(profile,10,PI/10)
}

export function flex(points:[number,number,number][],radius=.004,samples=2){
 const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
 return new T.TubeGeometry(curve,points.length*samples,radius,5,false)
}
