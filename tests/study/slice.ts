import * as T from 'three'
import {initRapier} from '../../src/player/physics'
import {Journey,still} from '../../src/systems/journey'
import {berth,startZ} from '../../src/world/plan'
import {cameras,placeCamera} from '../../src/visual/cameras'
import {seats} from '../../src/world/layout'
import {Stage} from '../../src/visual/stage'
import type {Preset} from '../../src/visual/finishing'
import {analyzeDraws} from './geometry'
import {EntryVolume} from '../../src/visual/entry-volume'
await initRapier()
const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
document.body.append(renderer.domElement)
const j=new Journey(),stage=new Stage(renderer,j)
await stage.ready
function view(){
 const [name,custom,preset,reel,time]=location.hash.slice(1).split('/')
 if(reel==='crossing'&&!stage.projection.record.ready){
  // A standalone optical fixture. Only a physically completed trip unlocks
  // the film in a regular visit or the end-to-end journey.
  const rider=new Journey()
  rider.walker.place({x:0,y:0,z:berth[0]})
  rider.step()
  rider.interact()
  for(let n=0;n<650;n++){
   rider.step({...still,right:n>225&&n<240?1:0,turn:n>267&&n<291?-1:0})
   stage.projection.record.step(rider)
  }
  rider.dispose()
  if(!stage.projection.record.ready)throw Error('No ride to screen')
 }
 if(reel==='past'||reel==='future'||reel==='crossing'){
  stage.projection.select(reel)
  stage.projection.seek(Number(time)||0)
  if(reel==='crossing'&&name.startsWith('print'))stage.projection.timeline.setClarity(1)
  else stage.projection.timeline.automatic=true
 }
 j.services.reset()
 if(reel==='water'||reel?.startsWith('cooler')){
  if(reel==='water')j.services.tap()
  else j.services.cooler('COOLER-'+reel.slice(-1))
  j.time=Number(time)||.98
  for(let i=0;i<j.time*60;i++)j.services.step(1/60,{x:1.65,z:-8})
 }
 const def={...(cameras.find(s=>s.id===name)??cameras[0])}
 if(reel==='span'||reel==='car')def.spanStudy=reel==='span'
 if(reel==='night')def.night=true
 if(reel==='warm'||reel==='red')def.redStudy=reel==='red'
 if(name.startsWith('title')){def.visitor=true;j.walker.place({x:0,y:0,z:(berth[0]+berth[1])*.5})}
 if(name.startsWith('figure')){
  def.visitor=true;def.scene=undefined;def.pod=undefined
  const seat=name==='figureSeat'?seats[0]:name==='figureDesk'?seats[2]:null
  j.seated=seat
  j.walker.place(seat?{x:seat.x,y:0,z:seat.z}:{x:0,y:0,z:startZ})
  if(name==='figureWalk'){j.speed=2.25;j.distance=.215;j.gaitPhase=.129}
  else {j.speed=0;j.distance=j.gaitPhase=0}
 }
 if(custom&&!name.startsWith('body')){
  const [x,y,z,ax,ay,az,fov,cabin]=custom.split(',').map(Number)
  def.pos=[x,y,z];def.at=[ax,ay,az];def.fov=fov;def.pod=cabin??def.pod
 }
 stage.resize(innerWidth,innerHeight,(preset as Preset)||'High')
 placeCamera(stage.camera,def,innerWidth/innerHeight)
 if(name.startsWith('tapDesk')||name.startsWith('padFirst')){
  j.reset();j.walker.place({x:-8.37,y:0,z:-2.44})
  j.yaw=-Math.PI/2;j.step();j.interact()
  if(j.seated?.kind!=='office'||!j.transfer)throw Error('Expected work chair')
  j.panel=null
  const level=Number(name.match(/\d+/)?.[0]||100)
  for(let i=0;i<360&&j.transfer&&j.pad<level/100;i++)j.step()
  if(name.includes('Press')){j.touch();for(let i=0;i<7;i++)j.step()}
  if(name.startsWith('padFirst')){j.pitch=-.607;stage.walk(0)}
  else stage.render(true,undefined,true)
 }else if(name.startsWith('gripEye')){
  const left=name.includes('Left'),side=left?1:-1
  j.reset()
  j.walker.place({x:-7.43,z:6.4+side*.72,y:0})
  j.yaw=left?0:Math.PI;j.pitch=name.includes('Down')?-.956:0
  j.third=false;j.step();j.interact()
  if(j.seated?.kind!=='office'||!j.transfer)throw Error('Expected adjacent chair')
  if(!name.includes('Review'))j.panel=null
  const tick=Number(name.match(/\d+$/)?.[0]||0)
  for(let i=0;i<tick;i++)j.step()
  stage.walk(0)
 }else if(name.startsWith('body')){
  // First-person visibility study. Use an explicit controller state here
  // only. The production tests still reach these poses with real input.
  const [x,z,yaw=0,pitch=0,phase=0,speed=0,strafe=0,reach=0,seat=-1]=custom.split(',').map(Number)
  j.reset();j.time=Number(time)||1.41
  j.walker.place({x,y:0,z})
  j.yaw=yaw;j.pitch=pitch;j.gaitPhase=phase;j.speed=speed;j.strafe=strafe;j.reach=reach
  j.seated=seats[seat]??null
  if(name.startsWith('bodyCheck')){
   j.interact()
   if(!j.panel||j.seated)throw Error('Expected standing inspection at '+x+', '+z)
   j.reach=reach
  }
  if(name.startsWith('bodyTerminal')&&j.seated){j.panel='terminal';j.target=j.seated.id.slice(6)}
  stage.night=def.night??false
  stage.walk(0)
 }else if(name.startsWith('sit')){
  // Moment-by-moment optical fixture. A distinct Playwright route reaches
  // the seat by ordinary walking and verifies both directions of travel.
  j.reset();j.time=0
  const key=name.replace(/^sit/,'').replace(/\d+$/,'')
  const point=key==='Bench'?[-7.5,8.34,0]:key==='Office'?[-8.37,-2.44,-Math.PI*.5]:[5.11,-5.12,0]
  j.walker.place({x:point[0],y:0,z:point[1]})
  j.yaw=point[2];j.third=true
  j.step();j.interact()
  if(!j.seated||!j.transfer)throw Error('Optical seat not accessible')
  j.panel=null
  const ticks=Number(name.match(/\d+$/)?.[0])||0
  for(let n=0;n<ticks;n++)j.step()
  stage.render(true,undefined,true)
 }else if(name.startsWith('mirror')){
  // Optical fixture only. The actual journey never uses a position setter.
  const pod=name.includes('Cabin')
  if(pod)j.pod.restore({phase:'travelling',from:0,t:3.1,riding:true})
  j.seated=null;j.time=.78
  j.yaw=new T.Euler().setFromQuaternion(stage.camera.quaternion,'YXZ').y
  j.walker.place({x:def.pos[0],y:0,z:pod?j.pod.z:def.pos[2]})
  stage.render(false,undefined,true)
  if(name.endsWith('Only')){
   const map=stage.panes.mirror.getRenderTarget().texture
   const card=new T.Mesh(new T.PlaneGeometry(2,2),new T.MeshBasicMaterial({map}))
   card.scale.x=-1
   const view=new T.Scene();view.add(card)
   renderer.render(view,new T.OrthographicCamera(-1,1,1,-1,-1,1))
   card.geometry.dispose();card.material.dispose()
  }
 }else stage.snapshot(def)
 document.title=name+' '+renderer.info.render.calls+' '+renderer.info.render.triangles+' '+(stage.panes.planes.active||'-')
}
view();addEventListener('hashchange',view);addEventListener('resize',view)
if(new URLSearchParams(location.search).has('analyze')){
 // Keep the switch private to this development fixture. The mask is
 // restored before processing any further event or frame, even on failure.
 const analyze=(useBounds=true)=>{
  const proto=EntryVolume.prototype,original=proto.start
  try{
   if(!useBounds)proto.start=()=>{}
   return analyzeDraws(stage,view)
  }finally{proto.start=original}
 }
 Object.assign(window,{analyzeDraws:analyze})
}
