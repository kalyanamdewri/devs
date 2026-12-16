import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from 'three'
import {spanLayout,buildSpan} from '../src/world/span'
import {innerDock,outerDock,plan} from '../src/world/plan'
import {cameras,placeCamera} from '../src/visual/cameras'
import {Materials} from '../src/visual/materials'
import {disposeTree} from '../src/visual/kit'
import {blocks} from '../src/world/layout'

test('the structural comparison keeps the ordinary lens and projects the measured pins',()=>{
 const c=cameras.find(c=>c.id==='span')!,baseline=cameras.find(c=>c.id==='diagonal')!
 const study=JSON.parse(readFileSync('research/span-fit.json','utf8'))
 const {guide}=study
 assert.ok(c.spanStudy&&!baseline.spanStudy&&!c.visitor)
 for(const x of [baseline,guide]){
  assert.deepEqual(c.pos,x.pos)
  assert.deepEqual(c.at,x.at)
  assert.equal(c.fov,x.fov)
 }
 assert.equal(c.refs[0],guide.ref)
 assert.equal(guide.labels.length,8)
 const camera=new T.PerspectiveCamera()
 placeCamera(camera,c,c.aspect)
 const [first,second]=spanLayout().filter(r=>r.side>0)
 for(const i of [0,1])assert.ok(first.anchors[i+2].distanceTo(second.anchors[i])<1e-10)
 const samples=[second.anchors[3],second.anchors[2],second.anchors[1],second.anchors[0],
  first.anchors[1],first.anchors[0],second.hub,first.hub]
 const d=samples.map((pt,i)=>{
  const [x,y,u,v]=guide.points[i]
  const p=pt.clone().project(camera)
  const sx=(p.x+1)*1250,sy=(1-p.y)*625
  assert.ok(Math.abs(sx-u)<.001&&Math.abs(sy-v)<.001,guide.labels[i])
  return (sx-x)**2+(sy-y)**2
 })
 const rms=(a:number[])=>Math.sqrt(a.reduce((sum,n)=>sum+n,0)/a.length)
 assert.ok(Math.abs(rms(d.slice(0,6))-guide.fitRms)<.001)
 assert.ok(Math.abs(rms(d.slice(6))-guide.checkRms)<.001)
 assert.ok(guide.fitRms<4&&guide.checkRms<10)
 // Width remains underdetermined in a single image.
 assert.ok(study.trials.at(-1).halfWidth-study.trials[0].halfWidth>.3)
 assert.ok(study.trials.every((t:{fitRms:number})=>Math.abs(t.fitRms-study.trials[0].fitRms)<.002))
})

test('the alternate enclosure has bounded parts, a continuous membrane each side and no walkable floor',t=>{
 const m=new Materials(),root=buildSpan(m)
 t.after(()=>disposeTree(root))
 root.updateMatrixWorld()
 const ids=new Set<string>()
 root.traverse(item=>{
  if(!(item instanceof T.Mesh))return
  for(const name of item.userData.ids??[item.name]){
   assert.ok(name.startsWith('SPAN/'))
   assert.ok(!ids.has(name),name)
   ids.add(name)
  }
 })
 assert.equal([...ids].filter(name=>name.endsWith('/PANEL')).length,2)
 assert.equal([...ids].filter(name=>name.endsWith('/BOSS')).length,4)
 assert.equal([...ids].filter(name=>/\/ARM\d$/.test(name)).length,16)
 assert.equal([...ids].filter(name=>name.includes('LUG')&&name.endsWith('/PIN')).length,12)
 for(const [id,side] of [['E',1],['W',-1]]as const){
  const panel=root.getObjectByName('SPAN/'+id+'/PANEL') as T.Mesh
  const bounds=new T.Box3().setFromObject(panel)
  assert.ok(bounds.max.z>outerDock-.22&&bounds.min.z<innerDock+.22)
  assert.ok(bounds.min.x*side>0)
  assert.ok(bounds.max.x-bounds.min.x>.02&&Math.max(Math.abs(bounds.min.x),Math.abs(bounds.max.x))<plan.span.halfWidth-.045)
  assert.ok((panel.material as T.ShaderMaterial).uniforms.chamber===m.podGlass.uniforms.probe)
 }
 const bounds=new T.Box3().setFromObject(root)
 assert.ok(bounds.min.z>innerDock&&bounds.max.z<outerDock)
 assert.ok(!blocks.some(b=>b.id.startsWith('SPAN')))
})
