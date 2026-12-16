import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {Batch,disposeTree} from '../src/visual/kit'
import {Materials,ChamberMaterials} from '../src/visual/materials'
import {buildCube} from '../src/world/chamber'
import {laboratory} from '../src/world/laboratory'
import {plan} from '../src/world/plan'
import {fitWell} from '../src/world/well'

const ends=[['WELL-FOUNDATION',-1],['WELL-CROWN',1]] as const
const first=(ray:T.Raycaster,objects:T.Object3D[])=>{
 const hit=ray.intersectObjects(objects,true)[0]
 assert.ok(hit,'unexpected clear line through assembly')
 return hit.instanceId===undefined?hit.object.name:hit.object.userData.ids[hit.instanceId] as string
}
function inspect(root:T.Object3D){
 root.updateMatrixWorld(true)
 const parts=new Map<string,{geometry:T.BufferGeometry,matrix:T.Matrix4}>()
 root.traverse(o=>{
  if(!(o instanceof T.InstancedMesh)||!o.userData.ids)return
  for(const [i,id] of o.userData.ids.entries()){
   if(!/^(PIT(-UP)?-\d|WELL-(CROWN|FOUNDATION)|SHADOW-VOLUME)/.test(id))continue
   assert.ok(!parts.has(id),id)
   const matrix=new T.Matrix4()
   o.getMatrixAt(i,matrix)
   parts.set(id,{geometry:o.geometry,matrix:matrix.premultiply(o.matrixWorld)})
  }
 })
 return (id:string)=>{
  const part=parts.get(id)
  assert.ok(part,id)
  if(!part.geometry.boundingBox)part.geometry.computeBoundingBox()
  return {...part,box:part.geometry.boundingBox!.clone().applyMatrix4(part.matrix)}
 }
}

test('both well plates are pierced and keep the added cost bounded',t=>{
 const root=new T.Group(),b=new Batch(root),m=new ChamberMaterials()
 t.after(()=>disposeTree(root))
 fitWell(b,m)
 b.finish()
 const part=inspect(root)
 assert.ok(root.children.length<=8)
 let triangles=0
 for(const mesh of root.children){
  assert.ok(mesh instanceof T.InstancedMesh)
  assert.ok(mesh.material instanceof T.MeshStandardMaterial)
  assert.equal(mesh.material.emissive.getHex(),0)
  const g=mesh.geometry
  triangles+=(g.index??g.getAttribute('position')).count*mesh.count/3
 }
 assert.ok(triangles<=30000)
 for(const [id,s] of ends){
  const trace=(a:number,r:number)=>first(new T.Raycaster(
   new T.Vector3(r*Math.sin(a),1.58,r*Math.cos(a)),new T.Vector3(0,s,0)),root.children)
  // A ray just beside the spindle should see through to the shadow.
  assert.equal(trace(0,.15),id+'/SHADOW')
  assert.equal(trace(0,.195),id+'/COLLAR')
  assert.equal(trace(0,.48),id)
  for(let i=0;i<4;i++){
   assert.equal(trace((i+.5)*Math.PI/2,1.134),id+'/SHADOW')
   for(let j=0;j<6;j++){
    const key=id+'/BANK'+i
    const {geometry,matrix}=part(key+'/LOOP'+j)
    assert.ok(geometry instanceof T.TubeGeometry)
    const endpoint=(u:number)=>geometry.parameters.path.getPointAt(u).applyMatrix4(matrix)
    for(const [p,name] of [[endpoint(0),key+'/FERRULE'+j],[endpoint(1),id+'/SHADOW']] as const){
     const box=part(name).box
     assert.ok(box.distanceToPoint(p)<1e-6,name)
     assert.ok(Math.abs(p.y-(s>0?box.min:box.max).y)<1e-6,name)
    }
   }
  }
 }
})

test('installed fittings clear both cube backers and remain in sight beside the glass',t=>{
 const m=new Materials(),lab=laboratory(m),cube=buildCube(m)
 const scene=new T.Group()
 scene.add(lab.root,cube.root)
 t.after(()=>{lab.bounce.texture.dispose();disposeTree(scene)})
 const part=inspect(scene),near=lab.instrument.levels[0].object
 const prop=new T.Box3().setFromObject(near)
 const opaque=lab.root.children.filter(o=>o instanceof T.Mesh&&!o.material.transparent)
 opaque.push(near)
 for(const [id,s] of ends){
  const front=s>0?'min':'max',rear=s>0?'max':'min'
  const stem=part(id+'/STEM').box
  assert.ok(Math.abs(stem[front].y-prop[rear].y)<1e-6)
  const backing=part(id+'/SHADOW').box
  assert.ok(Math.abs(stem[rear].y-backing[front].y)<1e-6)
  const shell=part('SHADOW-VOLUME-'+s).box
  assert.ok(s*(shell[front].y-backing[rear].y)>.01)
  for(let i=0;i<4;i++){
   const wall=part((s>0?'PIT-UP-':'PIT-')+i).box
   assert.ok(Math.abs(wall[rear].y-backing[rear].y)<1e-6)
   for(const v of [wall.min,wall.max])
    assert.ok(Math.max(Math.abs(v.x),Math.abs(v.z))<=plan.lab.grid+1e-6)
   const key=id+'/BANK'+i+'/LOOP2'
   const {geometry,matrix}=part(key)
   assert.ok(geometry instanceof T.TubeGeometry)
   const target=geometry.parameters.path.getPointAt(.32).applyMatrix4(matrix)
   const eye=new T.Vector3(0,1.58,Math.sign(target.z)*(plan.lab.well+.36))
   const ray=new T.Raycaster(eye,target.sub(eye).normalize())
   assert.equal(first(ray,opaque),key)
  }
 }
})
