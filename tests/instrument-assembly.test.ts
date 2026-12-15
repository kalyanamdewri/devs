import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {disposeTree} from '../src/visual/kit'
import {extend} from '../src/visual/local'
import {buildInstrument,instrumentSpec as spec} from '../src/world/instrument'

const radius=(p:T.Vector3)=>Math.hypot(p.x,p.z)
const sector=(p:T.Vector3,n:number)=>Math.round(Math.atan2(p.x,p.z)*n/(2*Math.PI)+n)%n

/** Intersections of rising triangle edges with a horizontal cross-section.
 * This also sees wires running between vertices on either side of the cut. */
function section(mesh:T.Mesh,y:number){
 const g=mesh.geometry,p=g.getAttribute('position'),ids=g.getIndex()!.array
 const hits:T.Vector3[]=[],a=new T.Vector3(),b=new T.Vector3()
 for(let i=0;i<ids.length;i+=3)for(let j=0;j<3;j++){
  const k=ids[i+j],l=ids[i+(j+1)%3]
  if(p.getY(k)>y||p.getY(l)<=y)continue
  a.fromBufferAttribute(p,k);b.fromBufferAttribute(p,l)
  hits.push(a.lerp(b,(y-a.y)/(b.y-a.y)).clone())
 }
 return hits
}

test('instrument detail and support checks in each independently generated mesh',async t=>{
 const column=buildInstrument()
 try{
  for(const [level,{object:assembly}] of column.levels.entries()){
   await t.test(assembly.name,()=>{
    const part=(suffix:string)=>{
     const found=assembly.getObjectByName(assembly.name+'.'+suffix)
     assert.ok(found instanceof T.Mesh,suffix)
     return found
    }
    let triangles=0
    for(const mesh of assembly.children){
     assert.ok(mesh instanceof T.Mesh)
     triangles+=mesh.geometry.getIndex()!.count/3*(mesh instanceof T.InstancedMesh?mesh.count:1)
    }
    assert.ok(triangles<=[306218,68372,15032][level]*1.03)
    assert.equal(assembly.children.length,[5,5,4][level])
    const vanes=part('VANES').geometry
    assert.equal(vanes.getAttribute('position').count/4,[spec.arms*spec.finsPerArm,216,36][level])
    assert.ok(vanes.boundingBox!.min.y-spec.stations[5].y>.15,'hem fouls the arched wire carrier')

    // Count acrylic positions separately from the inward rim lights.
    const panels=new Set<string>(),p=new T.Vector3()
    const acrylic=part('ACRYLIC').geometry.getAttribute('position')
    for(let i=0;i<acrylic.count;i++){
     p.fromBufferAttribute(acrylic,i)
     const plate=spec.stations.find(s=>Math.abs(s.y-p.y)<.0093)
     assert.ok(plate,'stray light outside the plate reveal')
     if(radius(p)<.30)panels.add(plate.id+'/'+sector(p,4))
    }
    assert.equal(panels.size,40)
    for(const s of spec.stations)for(let i=0;i<s.inserts;i++)assert.ok(panels.has(s.id+'/'+i))

    const metal=part('POLISHED')
    const rim=metal.geometry.getAttribute('position')
    const wings=new Set<number>()
    for(let i=0;i<rim.count;i++){
     p.fromBufferAttribute(rim,i)
     if(radius(p)>.742&&Math.abs(p.y-spec.stations[5].y)<.08){
      wings.add(Math.floor((Math.atan2(p.x,p.z)+2*Math.PI)*spec.petalFrames/(2*Math.PI))%spec.petalFrames)
     }
    }
    assert.equal(wings.size,spec.petalFrames)
    const returns=section(metal,spec.stations[2].y).filter(p=>radius(p)>.43)
    assert.equal(new Set(returns.map(v=>sector(v,8))).size,8)
    assert.ok(returns.every(v=>radius(v)>.52),'cable skirts cross too close to P03')
    for(const [i,r] of [[4,.184],[8,.241],[9,.269]]){
     const ties=section(metal,spec.stations[i].y-.024)
      .filter(v=>Math.abs(radius(v)-r)<.014&&Math.min(Math.abs(v.x),Math.abs(v.z))<.011)
     assert.equal(new Set(ties.map(v=>sector(v,4))).size,4,'missing spring cage tie under '+spec.stations[i].id)
    }
    if(level===0){
     const pins=part('TERMINALS')
     assert.ok(pins instanceof T.InstancedMesh)
     const unique=new Set<string>(),matrix=new T.Matrix4()
     for(let i=0;i<pins.count;i++){
      pins.getMatrixAt(i,matrix)
      assert.ok(Math.abs(matrix.determinant()-1)<1e-5)
      unique.add(p.setFromMatrixPosition(matrix).toArray().map(x=>Math.round(x*1e6)).join(','))
     }
     assert.equal(unique.size,3000)
    }
   })
  }
  await t.test('room hooks can still reach the shared metals and the instanced terminals',()=>{
   // Exercise actual Three program assembly up to the WebGL compiler boundary.
   const meshes=column.levels[0].object.children
   const stock=(name:string)=>{
    const mesh=meshes.find(m=>m.name.endsWith('.'+name))
    assert.ok(mesh instanceof T.Mesh&&mesh.material instanceof T.MeshStandardMaterial)
    return mesh.material as T.MeshStandardMaterial
   }
   assert.equal(stock('TERMINALS'),stock('POLISHED'))
   const keys=new Set<string>()
   for(const name of ['POLISHED','BRUSHED','VANES']){
    const mat=stock(name),original=mat.customProgramCacheKey()
    assert.equal(mat.envMap,null)
    keys.add(original)
    let inspected=false
    extend(mat,'room-test',shader=>{
     for(const tag of ['aomap_fragment','lights_fragment_begin','normal_fragment_maps','roughnessmap_fragment','opaque_fragment']){
      assert.equal(shader.fragmentShader.split('#include <'+tag+'>').length,2,name+' '+tag)
     }
     assert.equal(shader.vertexShader.split('#include <project_vertex>').length,2)
     inspected=true
    })
    assert.notEqual(mat.customProgramCacheKey(),original)
    const {vertexShader,fragmentShader}=T.ShaderLib.standard
    const shader={vertexShader,fragmentShader,uniforms:{}} as T.WebGLProgramParametersWithUniforms
    mat.onBeforeCompile(shader,{} as T.WebGLRenderer)
    assert.ok(inspected)
    assert.deepEqual(shader.uniforms,{})
    assert.notEqual(shader.fragmentShader,fragmentShader)
    if(name==='VANES')continue
    assert.match(shader.vertexShader,/instanceMatrix\s*\*\s*vec4\(transformed/)
    for(const s of spec.stations){
     assert.ok(shader.fragmentShader.includes('vec2('+s.y.toFixed(4)+','+s.radius.toFixed(4)+')'),s.id)
    }
   }
   assert.equal(keys.size,2,'metal and vane shaders must use different program keys')
  })
 }finally{disposeTree(column)}
})
