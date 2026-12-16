import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {RingLight,ringGrid} from '../src/visual/night'
import {disposeTree} from '../src/visual/kit'
import {buildGrove} from '../src/world/grove'
import {plan} from '../src/world/plan'

test('night uses installed ring transforms and the four nearest emitters throughout the grove',async t=>{
 const site=buildGrove({start:plan.path.spawn,halfWidth:plan.bunker.width/2,depth:plan.bunker.depth})
 site.root.position.z=plan.bunker.face
 const rig=new RingLight(site.root)
 t.after(()=>{rig.dispose();site.dispose();disposeTree(site.root)})
 assert.deepEqual(await site.ready,[])
 assert.equal(rig.lamps.length,24)
 const {width,height,data}=rig.map.image
 assert.ok(data)
 const lit=new Set<number>()
 for(let row=0;row<height;row++)for(let col=0;col<width;col++){
  const x=ringGrid.x0+(col+.5)*ringGrid.width/width,z=ringGrid.minZ+(row+.5)*ringGrid.depth/height
  const nearest=rig.lamps.map((p,i)=>({i,d:Math.hypot(p.x-x,p.z-z)})).sort((a,b)=>a.d-b.d)
  const index=4*(width*row+col)
  for(let j=0;j<4;j++)assert.equal(data[index+j],nearest[j].i)
  lit.add(data[index])
 }
 assert.equal(lit.size,24)
 const eye=new T.Vector3(0,0,ringGrid.minZ+31),moon=new T.Vector3(5,9,-3).normalize()
 assert.equal(rig.direction(eye,moon),moon)
 rig.night.value=1
 let previous=moon
 for(let i=0;i<3400;i++){
  eye.z=ringGrid.minZ-2+i*.02
  const direction=rig.direction(eye,moon).clone()
  assert.ok(Math.abs(direction.length()-1)<1e-7)
  assert.ok(direction.y>.1)
  assert.ok(direction.angleTo(previous)<.06,'direction changed too quickly at '+eye.z)
  previous=direction
 }
 assert.ok(rig.lamps.every(p=>p.z>ringGrid.minZ&&p.z<ringGrid.minZ+ringGrid.depth&&p.w>.6&&p.w<4))
 assert.equal(rig.direction(eye.set(0,1,0),moon),moon)
})
