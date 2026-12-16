import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {disposeTree} from '../src/visual/kit'
import {Materials} from '../src/visual/materials'
import {furnishings,trace} from '../src/world/furniture'
import {keyLayout,tray} from '../src/world/furniture-finishes'
import {caster,keycap,taskBack,upholstery} from '../src/world/furniture-forms'
import {PaneFinder} from '../src/visual/pane'
import {wrap} from '../src/world/provisions'
import {casework,coolers,Services} from '../src/systems/services'
import {blocks,parkedShift,parkedYaw,seats,stations} from '../src/world/layout'
import {SeatMotion,approach} from '../src/systems/seating'

test('all 69 station keycaps fit the tray with space between neighbors',()=>{
 assert.equal(keyLayout.length,69)
 assert.equal(new Set(keyLayout.map(k=>k.id)).size,69)
 assert.equal(keyLayout.find(k=>k.id==='K10')?.text,'')
 for(const k of keyLayout){
  assert.ok(Math.abs(k.x-tray.x)+.0237/2<tray.width/2)
  assert.ok(Math.abs(k.z-tray.z)+k.width/2<tray.length/2)
  for(const j of keyLayout){
   if(k.id===j.id)continue
   const dx=Math.abs(j.x-k.x)-.0237
   const dz=Math.abs(j.z-k.z)-(k.width+j.width)*.5
   assert.ok(Math.max(dx,dz)>.002,`${k.id} touches ${j.id}`)
  }
 }
})

test('closed upholstery, coherent welds and finite furniture attributes',()=>{
 const panels=[
  upholstery('seat'),upholstery('back'),
  upholstery('arm'),upholstery('bench'),
  upholstery('task'),
 ]
 for(const g of [...panels,taskBack(false),taskBack(true),caster(),keycap()]){
  const p=g.getAttribute('position'),n=g.getAttribute('normal')
  for(const attr of Object.values(g.attributes)){
   assert.equal(attr.count,p.count)
   assert.ok(attr.array.every(Number.isFinite))
  }
  const closed=panels.includes(g)
  if(closed)assert.equal(g.getAttribute('uv1').count,p.count)
  const ids=g.getIndex()!.array
  const v=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i))
  const edges=new Map<string,number>()
  // Position-only edge welding treats split UVs as the same surface.
  const key=v.map(pt=>pt.toArray().map(k=>Math.round(k*1e6)).join(','))
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3()
  for(let i=0;i<ids.length;i+=3){
   const [s,t,u]=ids.subarray(i,i+3)
   assert.ok(s<p.count&&t<p.count&&u<p.count)
   const face=a.subVectors(v[t],v[s]).cross(b.subVectors(v[u],v[s]))
   assert.ok(face.lengthSq()>1e-18,'a triangle collapsed')
   b.set(0,0,0)
   for(let j=0;j<3;j++){
    const k=ids[i+j],next=ids[i+(j+1)%3]
    b.add(c.fromBufferAttribute(n,k))
    if(closed){
     const edge=[key[k],key[next]].sort().join('/')
     edges.set(edge,(edges.get(edge)??0)+1)
    }
   }
   assert.ok(b.dot(face)>0,'face normal points through the surface')
  }
  if(closed)assert.ok([...edges.values()].every(k=>k===2),'split welt or open cap')
  g.dispose()
 }
})

function fakeCanvas(){
 const lines:string[]=[]
 const noop=()=>{}
 const ctx=new Proxy<Record<string,unknown>>({
  createLinearGradient:()=>({addColorStop:noop}),createRadialGradient:()=>({addColorStop:noop}),
  fillText:(text:string)=>lines.push(text),
 },{get:(target,key:string)=>target[key]??noop})
 return {lines,getContext:()=>ctx}
}

// Only record label commands here. The real browser study exercises textures,
// shaders, the finished lighting and interactions with the surrounding room.
function build(){
 const previous=Object.getOwnPropertyDescriptor(globalThis,'document')
 Object.defineProperty(globalThis,'document',{value:{createElement:fakeCanvas},configurable:true})
 try{return furnishings(new T.Group(),new Materials())}
 finally{
  if(previous)Object.defineProperty(globalThis,'document',previous)
  else Reflect.deleteProperty(globalThis,'document')
 }
}

test('integrated station transforms, seat datums and display sampling',async t=>{
 const f=build()
 try{
  const matrices=new Map<string,T.Matrix4>(),parts=new Map<string,T.Mesh>()
  let batches=0,triangles=0,sampleCalls=0,sampleTris=0,phoneCalls=0,phoneTris=0
  f.root.updateMatrixWorld(true)
  f.root.traverse(o=>{
   if(!(o instanceof T.Mesh))return
   const count=o instanceof T.InstancedMesh?o.count:1
   const faces=count*(o.geometry.index?.count??o.geometry.getAttribute('position').count)/3
   if(o.parent?.name==='SCAN-SAMPLE'){sampleCalls++;sampleTris+=faces}
   else if(o.parent?.name==='LISTENING-SET'){phoneCalls++;phoneTris+=faces}
   else{batches++;triangles+=faces}
   for(let i=0;i<count;i++){
    const m=new T.Matrix4()
    if(o instanceof T.InstancedMesh)o.getMatrixAt(i,m)
    const id=o.userData.ids?.[i]??o.name
    assert.ok(id&&!matrices.has(id),`missing or duplicate part ${id}`)
    assert.ok(m.elements.every(Number.isFinite))
    matrices.set(id,m.premultiply(o.matrixWorld));parts.set(id,o)
   }
  })
  const pos=(id:string)=>new T.Vector3().setFromMatrixPosition(matrices.get(id)!)
  const bounds=(id:string)=>{
   const g=parts.get(id)!.geometry
   if(!g.boundingBox)g.computeBoundingBox()
   return g.boundingBox!.clone().applyMatrix4(matrices.get(id)!)
  }
  await t.test('the eight alternating stations retain mounts, controls and grounded casters',()=>{
   assert.equal(stations.length,8)
   const keys=new Set<T.Mesh>()
   for(const {id,x,z,yaw} of stations){
    const direction=-Math.sign(yaw)
    const monitor=pos(id+'/pixels'),glass=pos(id+'/cover')
    assert.ok(Math.abs(direction*(monitor.x-glass.x)-.0017)<1e-5)
    assert.ok(Math.abs(glass.z-z)<1e-5)
    assert.ok((x-pos(id+'/track').x)*direction>0)
    assert.ok((pos(id+'/gland').z-z)*direction>0)
    assert.ok(bounds(id+'/base-seal').max.y<bounds(id+'/display').min.y)
    for(const k of keyLayout){
     const key=parts.get(id+'/'+k.id)
     assert.ok(key);keys.add(key)
     assert.ok(bounds(id+'/'+k.id).max.y<pos(id+'/legends').y)
    }
    for(let i=0;i<5;i++){
     const base=bounds(id+'/caster'+i).min.y
     assert.ok(base>=0&&base<.001,`${id} caster ${i} at ${base}`)
    }
   }
   assert.equal(keys.size,1,'all keycaps are one instanced mesh')
   assert.ok(phoneCalls>0&&phoneCalls<=16&&phoneTris>0&&phoneTris<=11500,`${phoneCalls} headset draws · ${phoneTris} faces`)
   const desk=bounds('DESK-R2/top')
   for(const side of ['L','R']){
    const p=bounds('EAR-'+side+'/pad')
    assert.ok(Math.abs(p.min.y-desk.max.y)<.0001)
    assert.ok(p.min.z>bounds('DESK-R2/legends').max.z+.14)
    assert.ok(p.max.z<desk.max.z&&p.min.x>desk.min.x&&p.max.x<desk.max.x)
   }
   assert.ok(bounds('CABLE').min.y>desk.max.y-.0001)
   assert.ok(sampleCalls>0&&sampleCalls<=5&&sampleTris>0&&sampleTris<=25000,'Sugar model and base')
   // Keep the fixed batches nearly flat and the original 17,500 triangles per station allowance.
   assert.ok(batches<94&&triangles<stations.length*17500,`${batches} batches, ${triangles} triangles`)
  })
  await t.test('all eight task chairs align to their desks and relax to distinct angles without rotating the casters',()=>{
   function pose(id:string){
    const o=parts.get(id)
    assert.ok(o instanceof T.InstancedMesh)
    const local=new T.Matrix4()
    o.getMatrixAt(o.userData.ids.indexOf(id),local)
    return local.premultiply(o.matrixWorld)
   }
   const chairs=seats.filter(s=>s.kind==='office')
   assert.equal(new Set(chairs.map(parkedYaw)).size,8)
   for(const seat of chairs){
    const id=seat.id.slice(6),upper=id+'/backing',lower=id+'/caster0'
    const {x,z}=seat,parked=pose(upper),base=pose(lower)
    f.swivel(undefined,seat)
    const aligned=pose(upper)
    const dx=parkedShift(seat)
    const toRest=new T.Matrix4().makeRotationY(parkedYaw(seat)).setPosition(x+dx,0,z)
     .multiply(new T.Matrix4().makeTranslation(-x,0,-z))
    assert.ok(!parked.equals(aligned))
    const expected=toRest.multiply(aligned)
    assert.ok(parked.elements.every((v,i)=>Math.abs(v-expected.elements[i])<1e-6))
    const slide=new T.Matrix4().makeTranslation(dx,0,0).multiply(pose(lower))
    assert.ok(base.elements.every((v,i)=>Math.abs(v-slide.elements[i])<1e-6))
    assert.equal(x+dx,blocks.find(b=>b.id===seat.id)?.x)
    const fixed=['top','upper-edge','fascia','ankle-1','ankle1','beam','bus'].map(key=>[key,bounds(id+'/'+key)] as const)
    const moving=['backing','backrest','strut','back-bow','shell','pad','arm-pad-1','arm-pad1',
     ...Array.from({length:5},(_,i)=>'caster'+i)].map(key=>id+'/'+key)
    for(const sign of [-1,1]){
     const path=approach(seat,{x,z:z+sign*.85},()=>true)!
     const motion=new SeatMotion(seat,path,0,0,seat.yaw,0,0)
     for(let step=0;step<=96;++step){
      motion.elapsed=motion.duration*step/96
      const at=motion.sample(seat.yaw,0)
      f.swivel(at)
      const gas=new T.Vector3().setFromMatrixPosition(pose(id+'/gas'))
      assert.ok(Math.abs(gas.x-x-dx*(1-at.pull))<1e-6)
      if(at.pull>0&&at.pull<1)assert.ok(Math.hypot(at.root.x-gas.x,at.root.z-z)>.67)
      if(at.sit!==null)assert.equal(at.pull,1)
      for(const key of moving){
       const g=parts.get(key)!.geometry
       if(!g.boundingBox)g.computeBoundingBox()
       const world=pose(key)
       const bb=g.boundingBox!.clone().applyMatrix4(world)
       for(const [name,box] of fixed){
        if(!bb.intersectsBox(box))continue
        const v=new T.Vector3(),position=g.getAttribute('position')
        for(let i=0;i<position.count;i++){
         const p=v.fromBufferAttribute(position,i).applyMatrix4(world)
         assert.ok(!box.containsPoint(p),key+' against '+name+' at step '+step+' '+p.toArray())
        }
       }
      }
     }
    }
    f.swivel()
    assert.deepEqual(pose(upper),parked)
    assert.deepEqual(pose(lower),base)
   }
  })
  await t.test('paper follows the container facets and the 15 shelf tickets have unique atlas slots',()=>{
   const slots=new Set<number>()
   let labels=0
   for(const [id,piece] of parts){
    if(!id.startsWith('COOLER-'))continue
    const g=piece.geometry
    const attr=g.getAttribute('stockUV')
    if(!attr)continue
    assert.ok(piece instanceof T.InstancedMesh)
    assert.equal(attr.count,piece.count)
    const index=piece.userData.ids.indexOf(id)
    const slot=4*(3-attr.getY(index))+attr.getX(index)
    const [,bay,row]=/^COOLER-(\d)\/shelf-(\d)\//.exec(id)!
    assert.equal(slot,Number(bay)*5+Number(row))
    if(id.endsWith('/ticket')){slots.add(slot);continue}
    if(!/\/(band|mark)$/.test(id))continue
    const body=id.replace(/band$/,'bottle').replace(/mark$/,'can')
    const h=parts.get(body)!.geometry
    assert.ok(h instanceof T.LatheGeometry&&g instanceof T.CylinderGeometry)
    assert.equal(h.parameters.segments,wrap.sides)
    assert.equal(g.parameters.radialSegments,wrap.sides)
    const relative=matrices.get(body)!.clone().invert().multiply(matrices.get(id)!)
    const verts=g.getAttribute('position')
    const [a,b]=h.parameters.points.slice(1,3)
    for(let i=0;i<verts.count;i++){
     const v=new T.Vector3().fromBufferAttribute(verts,i).applyMatrix4(relative)
     const r=Math.hypot(v.x,v.z),u=Math.atan2(v.x,v.z)*wrap.sides/(Math.PI*2)
     assert.ok(Math.abs(u-Math.round(u))<1e-5,'paper edge must line up with a facet')
     assert.ok(v.y>a.y&&v.y<b.y)
     assert.ok(Math.abs((r-a.x)-wrap.paper)<1e-6)
     assert.ok((r-a.x)*Math.cos(Math.PI/wrap.sides)>.0005)
    }
    labels++
   }
   assert.equal(slots.size,15)
   assert.equal(labels,65)
  })
  await t.test('three complete opening strokes fit behind the cabinet face and pass the other two panes',()=>{
   const service=new Services(),p={x:1.65,z:-8.23}
   const face=blocks.find(b=>b.id==='SERVING')!
   const front=face.z+face.d/2
   const cases=[...parts.keys()].filter(k=>k.startsWith('COOLER-'))
   const glass=parts.get('COOLER-0/glass')!
   const finder=new PaneFinder(f.root,[glass.material as T.Material])
   const camera=new T.PerspectiveCamera(58,16/9,.04,20)
   const entries=cases.map(k=>({id:k,box:bounds(k)}))
   const dynamic=/\/(?:glass|rim-?1|trim-?1|pull|grip)$/
   let shift=0
   for(const bay of coolers){
    const moving=entries.filter(e=>e.id.startsWith(bay.id)&&dynamic.test(e.id))
    assert.equal(moving.length,7)
    const fixed=entries.filter(e=>!moving.includes(e)&&e.box.max.z>casework.z-.003)
    service.cooler(bay.id)
    for(let step=0;step<96;step++){
     service.step(casework.seconds/96,p)
     f.panes(service)
     if(step===47||step===0){
      camera.position.set(bay.x+service.dx,1.49,-8.53)
      camera.updateMatrixWorld()
      assert.equal(finder.select(camera,false),bay.id+'/glass')
      assert.ok(Math.abs(finder.origin.x-camera.position.x)<1e-6)
      assert.ok(Math.abs(finder.origin.z-casework.z-service.dz)<1e-6)
     }
     for(const e of moving){
      const mesh=parts.get(e.id)! as T.InstancedMesh
      const matrix=new T.Matrix4()
      mesh.getMatrixAt(mesh.userData.ids.indexOf(e.id),matrix)
      const bb=mesh.geometry.boundingBox!.clone().applyMatrix4(matrix.premultiply(mesh.matrixWorld))
      assert.ok(Math.abs(bb.min.x-e.box.min.x-service.dx)<1e-6)
      assert.ok(Math.abs(bb.min.z-e.box.min.z-service.dz)<1e-6)
      assert.ok(bb.max.z<front&&bb.min.x>face.x-face.w/2&&bb.max.x<face.x+face.w/2)
      for(const other of fixed)assert.ok(!bb.intersectsBox(other.box),e.id+' met '+other.id)
      shift++
     }
    }
    assert.ok(Math.abs(service.dx-casework.pitch*bay.sign)<1e-6)
    service.reset()
    f.panes(service)
   }
   assert.equal(shift,3*7*96)
   assert.ok(bounds('TAP-FOOT').min.y>=bounds('SINK-DECK').max.y-1e-6)
   for(const id of ['TAP','TAP-ARM','TAP-LIP','TAP-NOZZLE','TAP-ELBOW']){
    assert.ok(!bounds(id).intersectsBox(bounds('MIRROR-PLATE')))
   }
   for(let i=0;i<3;i++){
    const shelf=i?'LINEN-'+(i-1):'SINK-DECK'
    assert.ok(Math.abs(bounds('LINEN-'+i).min.y-bounds(shelf).max.y)<1e-6)
   }
  })
  await t.test('a ray from every seated position meets a cushion, clear of the armrests',()=>{
   for(const seat of seats){
    const id=seat.kind==='bench'?'BENCH':seat.kind==='projection'?seat.id+'/cushion0':
     seat.id.slice('STOOL-'.length)+'/pad'
    const source=parts.get(id)!
    const surface=new T.Mesh(source.geometry,source.material)
    if(seat.kind==='office'){
     assert.ok(source instanceof T.InstancedMesh)
     f.swivel(undefined,seat)
     source.getMatrixAt(source.userData.ids.indexOf(id),surface.matrixWorld)
     surface.matrixWorld.premultiply(source.matrixWorld)
    }else surface.matrixWorld.copy(matrices.get(id)!)
    const ray=new T.Raycaster(new T.Vector3(seat.x,1.2,seat.z),new T.Vector3(0,-1,0))
    const hit=ray.intersectObject(surface,false)[0]
    assert.ok(hit&&Math.abs(hit.point.y-.46)<.012,`${seat.id} misses seat datum`)
    f.swivel()
    if(seat.kind==='projection'){
     const cushion=bounds(id)
     assert.ok(bounds(seat.id+'/arm--1').max.x<cushion.min.x+.001)
     assert.ok(bounds(seat.id+'/arm-1').min.x>cushion.max.x-.001)
    }
   }
  })
  await t.test('held odd sample and channel match the inspection panel, including mirrored stations',()=>{
   const d=f.display('DESK-R2'),texture=d.mat.emissiveMap!
   const {lines}=texture.image as ReturnType<typeof fakeCanvas>
   const eye=new T.Vector3(-5.9,1.4,5.08)
   lines.length=0
   d.set(2,2.19)
   f.update(11,true,-1,eye)
   assert.ok(lines.includes('SAMPLE  000017'))
   assert.ok(lines.includes('05     C   HOLD'))
   assert.ok(lines.includes('P05     '+trace(55,17/8+5+2*2.3).toFixed(6)))
   assert.equal(f.display('DESK-L2').channel,0)
   const version=texture.version
   f.update(32.5,true,-1,eye)
   assert.equal(texture.version,version,'held pixels remain unchanged')
   d.set(1,-1)
   f.update(32.625,true,-1,eye)
   assert.ok(lines.includes('SAMPLE  000261'))
   assert.ok(texture.version>version)
   const details=f.root.getObjectByName('WORKSTATION-FITTINGS')!
   assert.equal(details.visible,true)
   f.update(34,false,-1,new T.Vector3(5,1.4,-6))
   assert.equal(details.visible,false)
   assert.equal(parts.get('DESK-R2/display')!.visible,true)
  })
 }finally{disposeTree(f.root)}
})
