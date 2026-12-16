import assert from 'node:assert/strict'
import {test} from 'node:test'
import * as T from 'three'
import {disposeTree} from '../src/visual/kit'
import {buildInstrument,instrumentSpec} from '../src/world/instrument'

test('each separate smoke sheet meets a folded steel support in the upper half',()=>{
 const column=buildInstrument()
 try{
  // The distant level merges every second group into a single envelope.
  for(const {object:group} of column.levels.slice(0,2)){
   const geometry=(suffix:string)=>{
    const part=group.getObjectByName(group.name+'.'+suffix)
    assert.ok(part instanceof T.Mesh)
    return part.geometry as T.BufferGeometry
   }
   const vanes=geometry('VANES').getAttribute('position')
   const steel=geometry('POLISHED'),positions=steel.getAttribute('position')
   const normals=steel.getAttribute('normal'),index=steel.getIndex()!.array
   const carrier=instrumentSpec.stations[6]
   const supports:T.Triangle[]=[]
   // Keep the upward-facing folded strips outside P07. The small contact
   // pads on the outermost blade have outward normals.
   for(let k=0;k<index.length;k+=3){
    const i=index[k]
    if(normals.getY(i)<.75||Math.abs(positions.getY(i)-carrier.y)>.11)continue
    if(Math.hypot(positions.getX(i),positions.getZ(i))<=carrier.radius)continue
    supports.push(new T.Triangle().setFromAttributeAndIndices(positions,i,index[k+1],index[k+2]))
   }
   const v=(i:number)=>new T.Vector3().fromBufferAttribute(vanes,i)
   const hit=new T.Vector3()
   for(let i=0;i<vanes.count;i+=4){
    const top=v(i).lerp(v(i+3),.5),bottom=v(i+1).lerp(v(i+2),.5)
    const ray=new T.Ray(top,bottom.clone().sub(top).normalize())
    const seated=supports.some(({a,b,c})=>ray.intersectTriangle(a,b,c,true,hit)
      &&hit.y<top.y&&hit.y>(top.y+bottom.y)/2)
    assert.ok(seated,group.name+' suspended sheet '+i/4+' misses its support')
   }
  }
 }finally{disposeTree(column)}
})
