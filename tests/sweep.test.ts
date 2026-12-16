import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {acquired,gridSize,planes,previewBytes,readout,sampleMesh,scanPlane,section,sweepSeconds} from '../src/systems/sweep'
import {halfSide} from '../src/systems/specimen'
import {Batch,disposeTree} from '../src/visual/kit'
import {ChamberMaterials} from '../src/visual/materials'
import {placeSpecimen} from '../src/world/specimen'

test('sugar has a welded, outward-facing skin and separate inward-facing pockets',()=>{
 const g=sampleMesh(),p=g.attributes.position,ids=g.index!.array
 try{
  for(const a of Object.values(g.attributes)){
   assert.equal(a.count,p.count)
   assert.ok(a.array.every(Number.isFinite))
  }
  const v=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i))
  const edges=new Set<number>()
  const leader=v.map((_,i)=>i)
  function root(i:number):number{return leader[i]===i?i:leader[i]=root(leader[i])}
  const contribution:number[]=[]
  for(let i=0;i<ids.length;i+=3){
   const a=v[ids[i]],b=v[ids[i+1]],c=v[ids[i+2]]
   const normal=b.clone().sub(a).cross(c.clone().sub(a))
   assert.ok(normal.lengthSq()>1e-18)
   contribution.push(normal.dot(a)/6)
   for(let j=0;j<3;j++){
    const s=ids[i+j],t=ids[i+(j+1)%3],id=s*p.count+t
    assert.ok(!edges.has(id),'duplicate directed edge')
    edges.add(id)
    leader[root(s)]=root(t)
   }
  }
  for(const id of edges)assert.ok(edges.has(id%p.count*p.count+Math.floor(id/p.count)),'open surface')
  const volume=new Map<number,number>()
  contribution.forEach((v,i)=>{
   const part=root(ids[i*3])
   volume.set(part,(volume.get(part)??0)+v)
  })
  const outer=[...volume.values()].filter(v=>v>0)
  const voids=[...volume.values()].filter(v=>v<0)
  assert.equal(outer.length,1)
  assert.equal(voids.length,164)
  assert.ok(outer[0]<(2*halfSide)**3&&outer[0]>(2*halfSide)**3*.95)
  const ratio=-voids.reduce((a,b)=>a+b,0)/outer[0]
  assert.ok(ratio>.01&&ratio<.06)
 }finally{g.dispose()}
})

test('the mounted mesh uses the same triangles as the cutter and fits the independent draw budget',()=>{
 const root=new T.Group(),b=new Batch(root,true)
 const m=new ChamberMaterials(),copy=sampleMesh()
 try{
  placeSpecimen(b,m,2.2,-4.1)
  const assembly=root.getObjectByName('SCAN-SAMPLE')!
  const installed=assembly.getObjectByName('SPECIMEN') as T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>
  const mount=assembly.getObjectByName('SPECIMEN/MOUNT')!
  const cubeBounds=new T.Box3().setFromObject(installed),foot=new T.Box3().setFromObject(mount)
  assert.ok(Math.abs(foot.min.y-.9685)<1e-6)
  assert.ok(Math.abs(cubeBounds.min.y-foot.max.y)<1e-6,'sample must sit on the stage')
  assert.ok(Math.abs(cubeBounds.max.y-cubeBounds.min.y-halfSide*2)<1e-5)
  assert.deepEqual(installed.geometry.index!.array,copy.index!.array)
  assert.deepEqual(installed.geometry.attributes.position.array,copy.attributes.position.array)
  assert.notEqual(installed.geometry.attributes.position.array,copy.attributes.position.array)
  assert.equal(installed.material.metalness,0)
  assert.ok(installed.material.vertexColors)
  assert.ok(installed.material.bumpMap instanceof T.DataTexture)
  assert.equal(installed.material.roughnessMap,installed.material.bumpMap)
  const ids:string[]=[]
  let triangles=0
  for(const item of assembly.children){
   assert.ok(item instanceof T.InstancedMesh)
   assert.equal(item.userData.ids.length,item.count)
   const g=item.geometry
   triangles+=item.count*(g.index?.count??g.attributes.position.count)/3
   ids.push(...item.userData.ids)
  }
  assert.equal(new Set(ids).size,ids.length)
  assert.ok(assembly.children.length<=5)
  assert.ok(triangles<=25000)
 }finally{copy.dispose();disposeTree(root)}
})

test('every measured contour traces an original cut segment with closed, oppositely wound cavities',()=>{
 const key=(v:T.Vector3)=>v.toArray().join('/')
 const edge=(a:T.Vector3,b:T.Vector3)=>key(a)+' '+key(b)
 const voids:number[]=[]
 for(const [i,x] of planes.measured.entries()){
  const p=scanPlane('measured',i),loops=p.model!
  assert.equal(p.x,x)
  assert.equal(p.estimate,undefined)
  const lines=new Set(section(x/1000).map(([a,b])=>edge(a,b)))
  let outer=0
  for(const loop of loops){
   let previous=loop.at(-1)!,area=0
   for(const point of loop){
    assert.ok(lines.delete(edge(previous,point)))
    area+=point.z*previous.y-point.y*previous.z
    previous=point
   }
   if(!outer)outer=area
   else assert.ok(outer*area<0)
  }
  assert.equal(lines.size,0)
  voids.push(loops.length-1)
 }
 assert.deepEqual(voids,[8,18,14,18,24,14,21,22,18,26,31,15,4])
})

test('inference has two sampled inputs, optional independent validation and a finite outward buffer',()=>{
 const size=gridSize**2
 const buffers=new Set<ArrayBufferLike>()
 for(const mode of ['inward','outward'] as const){
  for(const [i,x] of planes[mode].entries()){
   const p=scanPlane(mode,i)
   assert.equal(p.x,x)
   assert.equal(p.model,undefined)
   assert.equal(p.different,undefined)
   const [a,b]=p.anchors
   assert.ok(planes.measured.includes(a)&&planes.measured.includes(b))
   assert.equal(Math.abs(a-b),14)
   if(mode==='inward')assert.equal((a+b)*.5,x)
   else{
    assert.equal(Math.sign(x)*b,84)
    assert.ok(Math.abs(x)>84)
    buffers.add(p.estimate!.buffer)
    assert.equal(p.estimate!.byteOffset,i*size)
   }
   const before=p.estimate!.slice()
   assert.equal(before.length,size)
   assert.ok(before.every(v=>v===1||v===0))
   const checked=scanPlane(mode,i,true)
   assert.ok(checked.different!>0,'an estimate must expose its uncertainty')
   assert.deepEqual(before,checked.estimate)
   assert.deepEqual(before,scanPlane(mode,i).estimate)
   assert.equal(scanPlane(mode,i).model,undefined,'comparison must remain optional')
   if(Math.abs(x)>halfSide*1000){
    assert.deepEqual(checked.model,[])
    assert.ok(checked.different!>size/2,'extrapolation continues beyond the physical edge')
    assert.equal(checked.different,before.reduce((a,b)=>a+b,0))
   }else{
    assert.ok(checked.model!.length>0)
    assert.ok(checked.different!<size/8)
   }
  }
  for(const invalid of [-1,.5,NaN,planes[mode].length])assert.throws(()=>scanPlane(mode,invalid),RangeError)
 }
 assert.equal(buffers.size,1)
 assert.equal([...buffers][0].byteLength,previewBytes)
 assert.equal(previewBytes,128*1024)
})

test('the live readout only reveals crossed planes and retains the full stack during review',()=>{
 let depth=0
 const labels:string[]=[]
 const finite=(...args:unknown[])=>assert.ok(args.every(a=>typeof a!=='number'||Number.isFinite(a)))
 const context=new Proxy<Record<string,unknown>>({
  save:()=>depth++,restore:()=>depth--,fillText:(s:string)=>labels.push(s)
 },{get:(target,key:string)=>target[key]??finite})
 const canvas={width:768,height:336,getContext:()=>context} as unknown as HTMLCanvasElement
 assert.equal(readout(canvas,-1),undefined)
 assert.equal(acquired(0),0)
 assert.equal(acquired(sweepSeconds/2),7)
 const seen=new Set<number>()
 for(let frame=0;frame<72;frame++){
  const t=frame/24,n=acquired(t)
  seen.add(n)
  assert.equal(readout(canvas,t)?.x,planes.measured[n-1])
  assert.equal(depth,0)
 }
 assert.deepEqual([...seen],Array.from({length:14},(_,i)=>i))
 for(const mode of ['measured','inward','outward'] as const){
  labels.length=0
  const p=readout(canvas,sweepSeconds,mode,planes[mode].length-1,true)!
  assert.equal(p.x,planes[mode].at(-1))
  assert.ok(labels.includes('13 / 13'))
  assert.equal(depth,0)
 }
})
