import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {throughDock,EntryVolume} from '../src/visual/entry-volume'
import {PortalCulling} from '../src/visual/portals'
import {outerDock,plan} from '../src/world/plan'

test('the padded dock retains every sightline through the physical opening, including rays grazing angled boxes',()=>{
 const eye=new T.Vector3(),point=new T.Vector3()
 const rect=new T.Box3(),hit=new T.Vector3(),box=new T.Box3()
 const root=new T.Object3D()
 const local=new T.Box3(new T.Vector3(-.72,-.3,-.26),new T.Vector3(.72,.3,.26))
 const edge=plan.entry.width/2
 let count=0
 for(const x of [-16,-9.9,-3.3,0,1.93,6,16])for(const y of [.08,1.56,2.2,5])for(const z of [29.51,34,53,78,89]){
  eye.set(x,y,z)
  for(const a of [-edge,-edge+.001,-1.31,-.2,0,.84,edge-.01,edge])for(const b of [0,.01,.3,1.44,3,plan.entry.height]){
   for(const end of [outerDock,outerDock-.68,9.18,4.47,-.13,-9.74,-plan.chamber.radius]){
    // Construct a ray by passing from the eye through a known point.
    point.set(a,b,outerDock).sub(eye)
    hit.copy(eye).addScaledVector(point,(end-z)/point.z)
    rect.set(hit,hit)
    assert.ok(throughDock(eye,rect))
    // Include the hit at a corner rather than the centre.
    root.rotation.set(b,a,.13*x)
    root.scale.set(.42+Math.abs(a),.77,.38+Math.abs(x)*.13)
    root.updateMatrix()
    const corner=local.max.clone().applyMatrix4(root.matrix)
    root.position.add(hit).sub(corner)
    root.updateMatrix()
    box.copy(local).applyMatrix4(root.matrix)
    assert.ok(throughDock(eye,box))
    count++
   }
  }
 }
 assert.equal(count,47040)
 const center=new T.Vector3(0,1.58,80)
 for(const [x,y] of [[-10,1],[10,1],[0,12],[0,-7]]){
  const hidden=box.setFromCenterAndSize(new T.Vector3(x,y,7),new T.Vector3(2,2,2))
  assert.equal(throughDock(center,hidden),false)
 }
 assert.equal(throughDock(center,box.setFromCenterAndSize(new T.Vector3(0,1,0),new T.Vector3(30,3,1))),true)
})

test('entry visibility follows rigid motion and instance edits and preserves existing hidden objects',()=>{
 const root=new T.Group()
 const g=new T.BoxGeometry(.3,.6,.35),mat=new T.MeshBasicMaterial()
 const moving=new T.Mesh(g,mat),hidden=moving.clone()
 const shelf=new T.InstancedMesh(g,mat,2)
 const matrix=new T.Matrix4()
 const fix=(i:number,x:number)=>{shelf.setMatrixAt(i,matrix.makeTranslation(x,1,2));shelf.instanceMatrix.needsUpdate=true}
 fix(0,9);fix(1,0);shelf.count=1
 hidden.visible=false
 moving.position.set(9,1,1)
 root.add(moving,hidden,shelf)
 const mask=new EntryVolume([root])
 const check=(x:number,y:number,z:number,expected:boolean[])=>{
  root.updateMatrixWorld()
  mask.start(new T.Vector3(x,y,z))
  assert.deepEqual([moving.visible,shelf.visible,hidden.visible],[...expected,false])
  mask.end()
  assert.ok(moving.visible&&shelf.visible&&!hidden.visible)
 }
 check(0,1.42,83,[false,false])
 shelf.count=2
 check(0,1.42,83,[false,true])
 moving.position.x=.4
 fix(1,7.92)
 check(0,1.42,83,[true,false])
 fix(1,1)
 check(0,1.42,83,[true,true])
 fix(1,9)
 moving.position.x=-8
 for(const [x,y,z] of [[0,1.42,plan.bunker.face],[17,1,68],[0,-1,58],[0,9,65],[0,1.6,4]]){
  check(x,y,z,[true,true])
 }
 shelf.dispose();g.dispose();mat.dispose()
})

test('a simultaneous second eye starts with the full scene and no exclusions persist after the frame',()=>{
 const scene=new T.Scene(),interior=new T.Group(),exterior=new T.Group()
 const panel=new T.Mesh(new T.BoxGeometry(.2,.4,1),new T.MeshBasicMaterial())
 panel.position.set(-8,1,2)
 interior.add(panel);scene.add(interior,exterior);scene.updateMatrixWorld()
 const primary=new T.PerspectiveCamera(),secondary=new T.PerspectiveCamera()
 primary.position.set(0,1.6,80);secondary.position.set(0,1.6,23)
 for(const camera of [primary,secondary])camera.updateMatrixWorld()
 const mask=new PortalCulling(scene,exterior,[interior])
 const pre=(c:T.Camera)=>Reflect.apply(scene.onBeforeRender,scene,[null,scene,c])
 const post=()=>Reflect.apply(scene.onAfterRender,scene,[])
 mask.start(primary.position,true)
 pre(primary)
 assert.ok(interior.visible&&!panel.visible)
 pre(secondary)
 assert.ok(interior.visible&&panel.visible)
 post();post();mask.end()
 assert.ok(interior.visible&&panel.visible)
 mask.start(secondary.position,true)
 pre(secondary)
 assert.ok(panel.visible)
 post();mask.end()
 panel.geometry.dispose();panel.material.dispose()
})

test('a floor reflection beyond the dock keeps the low return and tests its own frustum',t=>{
 const scene=new T.Scene(),exterior=new T.Group(),interior=new T.Group()
 const track=new T.Mesh(new T.BoxGeometry(.03,.15,1),new T.MeshBasicMaterial())
 t.after(()=>{track.geometry.dispose();track.material.dispose()})
 track.position.set(.43,.19,2)
 interior.add(track);scene.add(interior,exterior);scene.updateMatrixWorld()
 const direct=new T.PerspectiveCamera(61,16/9,.036,300)
 direct.position.set(0,1.65,plan.entry.door-.2)
 const reflected=direct.clone()
 reflected.position.y*=-1
 for(const c of [direct,reflected])c.updateMatrixWorld()
 // The real ray hits the floor within the lab. Forcing the virtual
 // camera's line through the dock at positive Y would lose the track.
 const bounds=new T.Box3().setFromObject(track)
 assert.ok(throughDock(direct.position,bounds))
 assert.ok(!throughDock(reflected.position,bounds))
 const mask=new PortalCulling(scene,exterior,[interior])
 const see=(c:T.Camera)=>Reflect.apply(scene.onBeforeRender,scene,[null,scene,c])
 const restore=()=>Reflect.apply(scene.onAfterRender,scene,[])
 mask.start(direct.position,true)
 see(direct);assert.ok(track.visible)
 see(reflected);assert.ok(track.visible)
 restore();restore();mask.end()
 assert.ok(track.visible)
})

test('box rejection respects rotating rails, hidden state and the safety margin',t=>{
 const g=new T.BoxGeometry(.012,4,.04),mat=new T.MeshBasicMaterial()
 t.after(()=>{g.dispose();mat.dispose()})
 const rail=new T.Mesh(g,mat),other=rail.clone(),root=new T.Group()
 const eye=new T.PerspectiveCamera(90,1,.036,100)
 eye.updateMatrixWorld()
 const frustum=new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(eye.projectionMatrix,eye.matrixWorldInverse))
 root.add(rail,other)
 other.visible=false
 const mask=new EntryVolume([root])
 for(const [x,a,visible] of [[3.6,0,false],[3.6,Math.PI/2,true],[3.03,0,true]] as const){
  rail.position.set(x,0,-3);rail.rotation.z=a
  root.updateMatrixWorld()
  assert.ok(frustum.intersectsObject(rail))
  mask.start(eye.position,frustum,false)
  assert.equal(rail.visible,visible)
  mask.end()
  assert.ok(rail.visible&&!other.visible)
 }
})
