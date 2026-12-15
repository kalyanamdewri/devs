import * as T from 'three'
import {group,mesh,metal,rng,tau} from '../visual/kit'
import {basin,spout,type Services} from '../systems/services'

// Height of the interior porcelain profile, including the elliptical scale.
// Water is a small optical effect. We never integrate a fluid in the room.
export function surface(x:number,z:number){
 const r=Math.hypot((x-basin.x)/basin.scale,z-basin.z)
 return basin.deck+(r<.161?.025+.015*(r-.026)/.135:r<.215?.040+.029*(r-.161)/.054:.069+.055*(r-.215)/.033)
}
const bottom=surface(spout.x,spout.z)+.001
const g=9.81,v0=1.15,flight=(Math.sqrt(v0*v0+2*g*(spout.y-bottom))-v0)/g
const fall=(dt:number)=>v0*dt+.5*g*dt*dt
const fade=(x:number)=>T.MathUtils.smoothstep(x,0,1)

export function tapWater(parent:T.Group){
 const root=group('BASIN-WATER',parent)
 root.visible=false
 const clear=metal(0x98cad9,.088,.39,{transparent:true,opacity:.74,depthWrite:false,
  envMapIntensity:2.1,emissive:0x526669,emissiveIntensity:.49})
 const spark=metal(0xd8edf4,.111,.42,{transparent:true,opacity:.64,depthWrite:false,envMapIntensity:1.9})
 const rings=22,sides=10
 const geo=new T.CylinderGeometry(1,1,1,sides,rings,true)
 const column=mesh(root,'TAP-STREAM',geo,clear,spout.x,spout.y,spout.z)
 column.frustumCulled=false
 const position=geo.getAttribute('position')
 const rand=rng(8023)
 const spray=Array.from({length:28},(_,i)=>{
  const a=tau*rand(),speed=.139+.495*rand(),vy=.225+rand()*.824
  return {vx:Math.cos(a)*speed,vz:Math.sin(a)*speed,vy,duration:2*vy/g,phi:i/28,r:.00078+.0015*rand()}
 })
 const splash=new T.InstancedMesh(new T.IcosahedronGeometry(1),spark,spray.length)
 splash.name='BASIN-SPRAY';splash.frustumCulled=false
 root.add(splash)
 const trails=Array.from({length:4},(_,i)=>{
  const mat=spark.clone()
  mat.side=T.DoubleSide
  const ring=mesh(root,'BASIN-RING-'+i,new T.TorusGeometry(1,.01,4,32),mat,spout.x,0,spout.z)
  ring.frustumCulled=false
  return ring
 })
 const m=new T.Matrix4()
 function update(s:Services,now:number){
  root.visible=s.flow>0
  if(!root.visible)return
  // Follow the front of the stream and, after valve closure, its tail.
  // Volume conservation narrows the jet as its velocity increases.
  const lo=s.water?0:1-s.flow,hi=s.water?s.flow:1
  clear.opacity=.76*fade(5*s.flow)
  for(let j=0;j<=rings;j++){
   const age=flight*T.MathUtils.lerp(lo,hi,j/rings)
   const y=-fall(age),t=now-age
   const r=.0102*Math.sqrt(v0/(v0+g*age))*(1+.042*Math.sin(89*t)+.024*Math.sin(141*t))
   for(let k=0;k<=sides;k++){
    const a=tau*k/sides
    const w=r*(1+.051*Math.sin(3*a+47*t))
    position.setXYZ(j*(sides+1)+k,Math.sin(a)*w,y,Math.cos(a)*w)
   }
  }
  position.needsUpdate=true
  geo.computeVertexNormals()
  const hit=fade((hi-.81)/.19)*fade(s.flow*3)
  splash.visible=hit>0
  spark.opacity=.79*hit
  if(hit>0){
   spray.forEach(({vx,vz,vy,duration,phi,r},i)=>{
    const t=(now+phi*duration)%duration
    const x=spout.x+vx*t,z=spout.z+vz*t,h=bottom+t*(vy-.5*g*t)
    const size=h>surface(x,z)?r:0
    splash.setMatrixAt(i,m.makeScale(size,size*(1+Math.abs(vy-g*t)),size).setPosition(x,h,z))
   })
   splash.instanceMatrix.needsUpdate=true
  }
  trails.forEach((ring,i)=>{
   const u=(now*1.36+i/trails.length)%1
   ring.visible=hit>0
   if(!ring.visible)return
   const p=ring.geometry.getAttribute('position')
   ring.material.opacity=hit*.59*(1-u)**1.33
   for(let j=0;j<=4;j++)for(let k=0;k<=32;k++){
    const a=tau*k/32,b=tau*j/4
    const r=.009+.149*u+.0022*Math.cos(b)
    const x=r*Math.cos(a),z=r*Math.sin(a)
    const y=surface(x+spout.x,-z+spout.z)+.00071+.0013*Math.sin(b)
    p.setXYZ(j*33+k,x,y,-z)
   }
   p.needsUpdate=true
   ring.geometry.computeVertexNormals()
  })
 }
 return {root,update}
}
