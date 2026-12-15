import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {PortalCulling,throughPassage} from '../src/visual/portals'
import {outerDock,plan} from '../src/world/plan'

test('near and reflected frusta conserve the portal in both directions and restore visibility',()=>{
 const hall=new T.Scene(),grove=new T.Group(),chamber=new T.Group(),car=new T.Group()
 const cull=new PortalCulling(hall,grove,[chamber,car])
 const z=(outerDock+plan.entry.door)/2
 const toward=(direction:number)=>{
  const c=new T.PerspectiveCamera(57,1.72,.036,300)
  c.position.set(.02,1.58,z);c.lookAt(0,1.58,z+direction);c.updateMatrixWorld()
  return c
 }
 const renderer={} as T.WebGLRenderer
 const before=(c:T.Camera)=>Reflect.apply(hall.onBeforeRender,hall,[renderer,hall,c])
 const after=()=>Reflect.apply(hall.onAfterRender,hall,[])
 const expect=(e:boolean,d:boolean)=>assert.deepEqual([grove.visible,chamber.visible,car.visible],[e,d,d])
 const eye=toward(-1),reflected=toward(1)
 cull.start(eye.position,true)
 before(eye);expect(false,true)
 before(reflected);expect(true,false)
 after();expect(false,true)
 after();expect(true,true)
 before(reflected);expect(true,false)
 after();expect(true,true)
 cull.end()
 before(eye);expect(true,true);after()
})
test('both axial sightlines stay open through centimetre crossings',()=>{
 const a=outerDock,b=plan.entry.door
 for(let z=-8;z<60;z+=.01){
  for(const x of [-1.05,.04,1.05]){
   assert.ok(throughPassage(x,z,a,b))
   assert.ok(throughPassage(x,z,b,a))
  }
 }
 assert.equal(throughPassage(13,15,a,b),false)
 assert.equal(throughPassage(-12,32,b,a),false)
})
