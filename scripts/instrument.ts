import * as T from 'three'
import {writeFileSync,readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {deepStrictEqual,equal,ok} from 'node:assert'
import {buildInstrument,instrumentSpec as spec} from '../src/world/instrument'
import {disposeTree} from '../src/visual/kit'
const file='research/instrument.json'
const src=JSON.parse(readFileSync(file,'utf8'))

function generate(){
 const column=buildInstrument()
 const eye=new T.PerspectiveCamera(60,1,.01,100)
 const stamp=createHash('sha256')
 const collect=(a:ArrayBufferView)=>stamp.update(new Uint8Array(a.buffer,a.byteOffset,a.byteLength))
 const levels=column.levels.map(level=>{
  let draws=0,vertices=0,triangles=0,bufferBytes=0,socketInstances=0,errors=0
  let radial=0,low=Infinity,high=-Infinity
  const A=new T.Vector3(),B=A.clone(),C=A.clone(),N=A.clone(),M=A.clone(),O=A.clone()
  level.object.traverse(obj=>{
   if(!(obj instanceof T.Mesh))return
   const geo=obj.geometry
   const pos=geo.attributes.position,n=geo.attributes.normal,idx=geo.index!
   draws++
   for(const a of [idx,...Object.values(geo.attributes)]){
    const ar=a.array
    collect(ar);bufferBytes+=ar.byteLength
   }
   const inst=obj instanceof T.InstancedMesh
   if(inst){
    socketInstances+=obj.count
    collect(obj.instanceMatrix.array)
    bufferBytes+=obj.instanceMatrix.array.byteLength
   }
   vertices+=pos.count;triangles+=idx.count/3*(inst?obj.count:1)
   for(let i=0;i<pos.count;i++){
    A.fromBufferAttribute(pos,i)
    N.fromBufferAttribute(n,i)
    ok(Math.abs(N.lengthSq()-1)<.002)
    ok(Number.isFinite(A.lengthSq()))
    if(inst)continue
    radial=Math.max(radial,Math.hypot(A.x,A.z))
    low=Math.min(low,A.y);high=Math.max(high,A.y)
   }
   for(let i=0;i<idx.count;i+=3){
    const u=idx.getX(i),v=idx.getX(i+1),w=idx.getX(i+2)
    A.fromBufferAttribute(pos,u);B.fromBufferAttribute(pos,v);C.fromBufferAttribute(pos,w)
    N.fromBufferAttribute(n,u);M.fromBufferAttribute(n,v);O.fromBufferAttribute(n,w)
    const orient=B.sub(A).cross(C.sub(A)).dot(N.add(M).add(O))
    if(!(orient>0))errors++
   }
  })
  equal(errors,0,level.object.name+' winding errors')
  const height=+(high-low).toFixed(4),diameter=+(radial*2).toFixed(4)
  equal(height,4.5)
  return {name:level.object.name,fromDistance:level.distance,draws,vertices,triangles,bufferBytes,socketInstances,diameter,height}
 })
 equal(levels[0].socketInstances,3000)
 ;[2,7,16].forEach((z,i)=>{
  eye.position.set(0,2.07,z);eye.updateMatrixWorld();column.updateMatrixWorld();column.update(eye)
  equal(column.getCurrentLevel(),i)
 })
 disposeTree(column)
 return {levels,digest:stamp.digest('hex')}
}
const a=generate();deepStrictEqual(a,generate())
Object.assign(src.inventory,spec,{levels:a.levels})
src.inventory.verification.sha256=a.digest
src.inventory.assembly=src.inventory.assembly.filter((o:{id:string})=>o.id!== 'INSTRUMENT.CROWN' && o.id!=='INSTRUMENT.CARRIERS')
src.inventory.assembly.push({id:'INSTRUMENT.CROWN',count:32,feature:'Inferred cabled returns at eight azimuths across four tiers behind the upper flanges, guided by ART11.'})
src.inventory.assembly.push({id:'INSTRUMENT.CARRIERS',count:40,feature:'Estimated conductor stays and bobbins in five bays, eight per bay. Upper plates have radial slots. Uprights remain distinct from the 3,000 counted terminals.'})
writeFileSync(file,JSON.stringify(src,null,2)+'\n')
console.table(a.levels)
