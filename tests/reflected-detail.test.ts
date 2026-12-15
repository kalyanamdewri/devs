import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {ReflectedDetail} from '../src/visual/reflected-detail'
import {behindPane,PaneReflection} from '../src/visual/pane'

test('the mirror excludes only a complete box behind its plane, with a contact margin',()=>{
 const shape=new T.Box3(new T.Vector3(-.76,-.49,-.76),new T.Vector3(.76,4.09,.76))
 const plane=new T.Vector3(),normal=new T.Vector3()
 for(let i=0;i<360;i++){
  const angle=i*Math.PI/180
  normal.set(Math.cos(angle),0,Math.sin(angle))
  const edge=.76*(Math.abs(normal.x)+Math.abs(normal.z))
  for(const offset of [-1.5,-.01,0,.02,.04,.24]){
   plane.copy(normal).multiplyScalar(edge+offset)
   assert.equal(behindPane(shape,plane,normal),offset>.03)
  }
 }
})

test('the mirror restores the machine when the return pass throws and respects hidden geometry',t=>{
 const scene=new T.Scene(),stack=new T.LOD(),eye=new T.PerspectiveCamera()
 const part=new T.Mesh(new T.BoxGeometry(1,4,1),new T.MeshBasicMaterial())
 stack.addLevel(part,0)
 stack.position.set(5,0,5)
 scene.add(stack)
 const pane=new PaneReflection(scene,[],stack)
 t.after(()=>{pane.dispose();part.geometry.dispose();part.material.dispose()})
 pane.planes.select=()=> 'test'
 pane.planes.facing.set(0,0,1)
 pane.planes.origin.set(5,1,6)
 const body=new T.Group(),floor=new T.Mesh(),vanity=new T.Mesh()
 const draw=()=>pane.capture({} as T.WebGLRenderer,scene,eye,body,true,floor,vanity,true)
 for(const initial of [true,false]){
  stack.visible=initial
  for(const z of [6,5,0]){
   pane.planes.origin.z=z
   let seen:boolean|undefined
   pane.mirror.onBeforeRender=()=>{seen=stack.visible;throw Error('fixture')}
   assert.throws(draw,/fixture/)
   assert.equal(seen,initial&&z<=5)
   assert.equal(stack.visible,initial)
   assert.ok(floor.visible&&vanity.visible)
  }
 }
})

test('the virtual eye cannot switch the walking eye’s model or distance history',()=>{
 const grove=new T.Group(),fine=new T.Group(),mid=new T.Group()
 fine.name='GROVE/FINE';mid.name='GROVE/MID';mid.visible=false
 grove.add(fine,mid)
 const foil=new T.PlaneGeometry(1,1,32,32),relief=new T.PlaneGeometry()
 const wall=new T.Mesh(foil,new T.MeshBasicMaterial())
 const machine=new T.LOD()
 for(const d of [0,4.8,11.5])machine.addLevel(new T.Group(),d,.06)
 const camera=new T.PerspectiveCamera()
 const at=(d:number)=>{camera.position.z=d;camera.updateMatrixWorld();machine.update(camera)}
 const flags=()=>machine.levels.map(l=>l.object.visible)
 const reflected=new ReflectedDetail(grove,[wall],relief,machine)
 for(const level of [0,1,2]){
  at([3,7,17][level])
  const previous=flags()
  for(const floor of [false,true]){
   reflected.begin(floor)
   assert.equal(wall.geometry,relief)
   assert.equal(fine.visible||mid.visible,false)
   assert.equal(machine.autoUpdate,!floor)
   if(!floor)at(level===2?3:17)
   else assert.equal(flags()[Math.max(level,1)],true)
   reflected.end()
   assert.equal(fine.visible,true)
   assert.equal(mid.visible,false)
   assert.equal(wall.geometry,foil)
   assert.equal(machine.autoUpdate,true)
   assert.deepEqual(flags(),previous)
  }
 }
 // A pane reflected from far away must not shift the next detail switch
 // from the normal 4.8 m to 4.512 m at the edge of the casing.
 at(3)
 reflected.begin(false);at(7);reflected.end()
 at(4.69)
 assert.deepEqual(flags(),[true,false,false])
 wall.material.dispose();foil.dispose();relief.dispose()
})
