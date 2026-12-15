import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {buildTabletop} from '../src/world/tabletop'
import {pendulum} from '../src/systems/timeline'
import {disposeTree} from '../src/visual/kit'

const near=(a:T.Vector3,b:T.Vector3)=>assert.ok(a.distanceTo(b)<1e-6,'assembly gap '+a.distanceTo(b))

function named(root:T.Object3D,id:string){
 const m=root.getObjectByName(id)
 assert.ok(m instanceof T.Mesh,id)
 return m
}

// Use the center of the two actual end rings of each turned filament.
// Exclude the duplicate last vertex at the angular UV seam.
function endpoint(g:T.BufferGeometry,head:boolean){
 const p=g.getAttribute('position'),uv=g.getAttribute('uv')
 const center=new T.Vector3(),point=new T.Vector3()
 let count=0
 for(let i=0;i<p.count;i++){
  if(uv.getX(i)===1||uv.getY(i)!==Number(head))continue
  center.add(point.fromBufferAttribute(p,i));count++
 }
 assert.ok(count>=8)
 return center.multiplyScalar(1/count)
}

function fixtures(s:T.Scene){
 const joints=new Map<string,T.Vector3>()
 const matrix=new T.Matrix4()
 s.traverse(o=>{
  if(!(o instanceof T.InstancedMesh))return
  for(let i=0;i<o.count;i++){
   o.getMatrixAt(i,matrix)
   const id:string=o.userData.ids[i]
   if(id.startsWith('REPLAY/Pivot.'))joints.set(id,new T.Vector3().setFromMatrixPosition(matrix.premultiply(o.matrixWorld)))
  }
 })
 assert.equal(joints.size,10)
 return joints
}

test('both wires stay attached to every pivot and every steel sphere throughout both releases',()=>{
 const s=new T.Scene(),table=buildTabletop(s)
 try{
  s.updateMatrixWorld()
  const pins=fixtures(s)
  const baseTop=new T.Box3().setFromObject(named(s,'Plinth')).max.y
  const wood=new T.Box3().setFromObject(named(s,'Table')).max.y
  const foot=new T.Box3().setFromObject(named(s,'Plinth foot')).min.y
  assert.ok(Math.abs(foot-wood)<1e-6)
  const spheres=table.bobs.map((g,i)=>named(g,'REPLAY/Steel.'+i))
  const centers=spheres.map(()=>new T.Vector3())
  const wires=table.bobs.flatMap((g,i)=>[-1,1].map(side=>{
   const id=i+'.'+side
   const mesh=named(g,'REPLAY/Suspension.'+id),pin=pins.get('REPLAY/Pivot.'+id)
   assert.ok(pin)
   const line=new T.Line3(endpoint(mesh.geometry,true),endpoint(mesh.geometry,false))
   near(pin,new T.Vector3((i-2)*.25,1.34,side*.225))
   return {i,mesh,pin,line}
  }))
  assert.equal(wires.length,10)
  const straight=new T.Line3(),p=new T.Vector3()
  for(const future of [false,true])for(let frame=0;frame<=384;frame++){
   const time=frame/24
   const angles=pendulum(time,future)
   table.update(angles,future,time)
   s.updateMatrixWorld()
   spheres.forEach((ball,i)=>{
    const a=angles[i]
    const center=centers[i].setFromMatrixPosition(ball.matrixWorld)
    near(center,p.set((i-2)*.25+.98*Math.sin(a),1.34-.98*Math.cos(a),0))
    assert.ok(center.y-.124>baseTop)
    for(let j=0;j<i;j++)assert.ok(center.distanceTo(centers[j])>=.248)
   })
   for(const {mesh,i,line,pin} of wires){
    straight.copy(line).applyMatrix4(mesh.matrixWorld)
    near(straight.start,pin)
    near(straight.end,centers[i])
    // The widest collar has a 14 mm radius.
    for(let j=0;j<5;j++)if(j!==i){
     straight.closestPointToPoint(centers[j],true,p)
     assert.ok(centers[j].distanceTo(p)>.124+.014)
    }
   }
  }
 }finally{table.dispose();disposeTree(s)}
})

test('scrubbing is deterministic and leaves the isolated apparatus within its draw and disposal budgets',()=>{
 const s=new T.Scene()
 const sky=s.background=new T.Color(0x234867)
 s.environmentIntensity=.74
 const table=buildTabletop(s)
 const resources=new Set<T.Material|T.InstancedMesh|T.BufferGeometry>()
 let draws=0,triangles=0
 s.traverse(o=>{
  if(!(o instanceof T.Mesh))return
  assert.ok(!Array.isArray(o.material))
  draws++
  const g=o.geometry
  triangles+=(g.index?.count??g.getAttribute('position').count)/3*(o instanceof T.InstancedMesh?o.count:1)
  resources.add(g);resources.add(o.material)
  if(o instanceof T.InstancedMesh)resources.add(o)
 })
 assert.ok(draws<=50)
 assert.ok(triangles<=65000)
 const frames=(time:number,future:boolean)=>{
  table.update(pendulum(time,future),future,time)
  s.updateMatrixWorld()
  const state:number[]=[]
  s.traverse(o=>{
   state.push(...o.matrixWorld.elements)
   if(o instanceof T.Light)state.push(...o.color.toArray(),o.intensity)
   if(o instanceof T.Mesh)assert.ok(resources.has(o.geometry)&&resources.has(o.material))
  })
  return state
 }
 const key=s.children.find(o=>o instanceof T.DirectionalLight)
 assert.ok(key instanceof T.DirectionalLight)
 const a=frames(5.25,false),warm=key.color.clone()
 assert.notDeepEqual(a,frames(5.25,true))
 assert.ok(warm.r>warm.b&&key.color.b>key.color.r)
 frames(0,true)
 assert.deepEqual(a,frames(5.25,false))
 const released=new Set<unknown>()
 for(const r of resources){
  const dispose=r.dispose.bind(r)
  r.dispose=()=>{
   assert.ok(!released.has(r))
   released.add(r);dispose()
  }
 }
 table.dispose()
 assert.equal(s.background,sky)
 assert.equal(s.environmentIntensity,.74)
 disposeTree(s)
 assert.equal(released.size,resources.size)
})
