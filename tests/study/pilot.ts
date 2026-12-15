import * as T from 'three'
import {dt,initRapier} from '../../src/player/physics'
import {blocks,doors,projector} from '../../src/world/layout'
import {plan} from '../../src/world/plan'
import {Journey,still} from '../../src/systems/journey'
import {Projection} from '../../src/systems/projection'
import {Batch,box,group,plane} from '../../src/visual/kit'
await initRapier()
const j=new Journey(), scene=new T.Scene(), camera=new T.PerspectiveCamera(62,innerWidth/innerHeight,.04,130)
const renderer=new T.WebGLRenderer({antialias:true});renderer.setSize(innerWidth,innerHeight);document.body.append(renderer.domElement)
const proj=new Projection()
scene.background=new T.Color(0x6e7377)
scene.add(new T.HemisphereLight(0xfff3e0,0x867763,1.8))
const sun=new T.DirectionalLight(0xfffffa,2.5);sun.position.set(-8,18,4);scene.add(sun)
const batch=new Batch(scene)
const plaster=new T.MeshStandardMaterial({color:0x928d80}),steel=new T.MeshStandardMaterial({color:0x4a4941})
for(const b of blocks){
 if(/^TRAIL-|SCREEN/.test(b.id))continue
 batch.box(b.id,b.h>1?plaster:steel,b.x,b.y,b.z,b.w,b.h,b.d)
}
batch.finish()
const pod=group('pod',scene)
box(pod,'floor',plaster,0,-.1,0,3.65,.2,3.65);box(pod,'ceiling',plaster,0,3.25,0,3.65,.25,3.65)
for(const side of [-1,1])for(const k of [-1,1])box(pod,'post',steel,k*1.49,1.56,side*1.64,.7,3.24,.3)
const doorGeo=doors.map(d=>box(scene,d.id,steel,d.x,1.4,d.z,d.axis==='z'?.1:d.width,2.8,d.axis==='x'?.1:d.width))
plane(scene,'screen',proj.screen,projector.x,projector.y,projector.z,plan.screen.width,plan.screen.height)
const keys=new Set<string>()
const mark=document.querySelector('#read')!
addEventListener('keydown',e=>{keys.add(e.code);if(e.code==='KeyE'&&!e.repeat)j.interact();if(e.code==='Escape')j.panel=null})
addEventListener('keyup',e=>keys.delete(e.code))
let last=performance.now(),rem=0
const k=(s:string)=>Number(keys.has(s))
function frame(t:number){
 const delta=Math.min(.1,(t-last)*.001);last=t
 rem+=delta
 while(rem>dt){
  j.step({...still,forward:k('KeyW')-k('KeyS'),right:k('KeyD')-k('KeyA'),brisk:true,turn:k('ArrowLeft')-k('ArrowRight')})
  rem-=dt
 }
 pod.position.z=j.pod.z
 doorGeo.forEach((m,i)=>m.position.y=1.4+3.15*j.open.get(doors[i].id)!)
 camera.position.copy(j.eye);camera.rotation.set(j.pitch,j.viewYaw,0,'YXZ')
 proj.timeline.advance(delta,j.area==='PROJECTOR');proj.frame(renderer,j.area==='PROJECTOR')
 renderer.render(scene,camera)
 mark.textContent=[j.area,j.pos.x.toFixed(2),j.pos.z.toFixed(2),j.panel??j.prompt()?.kind??'-',j.pod.phase,j.pod.from,proj.timeline.frame,j.rescues].join(' / ')
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
