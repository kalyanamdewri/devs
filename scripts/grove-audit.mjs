// Run with node --import tsx scripts/grove-audit.mjs. This isolates the
// deterministic planting, surface and sightline checks from GPU rendering.
import * as T from 'three'
import {createHash} from 'node:crypto'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {buildGrove} from '../src/world/grove.ts'
import {disposeTree} from '../src/visual/kit.ts'
import {plan} from '../src/world/plan.ts'
import {cameras} from '../src/visual/cameras.ts'

function inventory(root) {
  const hash=createHash('sha256')
  const seen=new Set()
  let meshes=0,triangles=0,geometryBytes=0,textureBytes=0
  function buffer(attribute){
    if(!attribute||seen.has(attribute))return
    seen.add(attribute)
    assert.ok(attribute.array.every(Number.isFinite))
    geometryBytes+=attribute.array.byteLength
    hash.update(attribute.array)
  }
  root.traverseVisible(m=>{
    if(!m.isMesh)return
    meshes++
    const g=m.geometry
    const count=m.isInstancedMesh?m.count:1
    triangles+=count*(g.index?.count??g.attributes.position.count)/3
    hash.update(m.name+' '+count)
    for(const a of Object.values(g.attributes))buffer(a)
    buffer(g.index);buffer(m.instanceMatrix);buffer(m.instanceColor)
    if(m.isInstancedMesh)assert.ok(m.boundingSphere.radius>0&&Number.isFinite(m.boundingSphere.radius))
    for(const texture of Object.values(m.material)){
      if(!texture?.isTexture||seen.has(texture))continue
      seen.add(texture)
      const data=texture.image.data
      hash.update(data)
      textureBytes+=data.byteLength
    }
  })
  return {meshes,triangles,geometryBytes,textureBytes,sha256:hash.digest('hex')}
}

function inspect(site){
  const {root,obstacles,setLow}=site
  const high=inventory(root)
  assert.ok(high.meshes<=44)
  assert.ok(site.textures instanceof Set)
  assert.ok([...site.textures].every(t=>t.isTexture))
  site.invalidate()
  setLow(true)
  const low=inventory(root)
  setLow(false)
  assert.deepEqual(inventory(root),high)
  assert.ok(high.triangles<=600000&&low.triangles<high.triangles*.6)
  const centre=Math.min(...obstacles.map(o=>Math.abs(o.x)-o.r))
  assert.ok(centre>1.4)
  assert.equal(new Set(obstacles.map(o=>o.id)).size,obstacles.length)
  const ground=root.getObjectByName('GROVE/FLOOR')
  const ray=new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
  const down=(x,z)=>{
    ray.ray.origin.set(x,5,z)
    return ray.intersectObject(ground,false)[0]?.point.y
  }
  const heights=[]
  for(let i=0;i<160;i++)for(let j=-4;j<=4;j++)heights.push(down(1.5*j,68*i/160))
  assert.ok(heights.every(y=>Number.isFinite(y)&&Math.abs(y)<.014))
  let cutout=0
  for(let i=0;i<12;i++)for(let j=-8;j<=8;j++){
    assert.equal(down(2.4*j,-.5-4.6*i),undefined)
    cutout++
  }
  const rings=root.getObjectByName('GROVE/HALO/DIFFUSER')
  const circles=[]
  let separation=Infinity
  for(let i=0;i<rings.count;i++){
    const transform=new T.Matrix4()
    rings.getMatrixAt(i,transform)
    const {x,z}=new T.Vector3().setFromMatrixPosition(transform)
    const r=new T.Vector3().setFromMatrixScale(transform).x
    for(const other of circles)separation=Math.min(separation,Math.hypot(x-other.x,z-other.z)-r-other.r)
    circles.push({x,z,r})
  }
  assert.ok(separation>.5)
  assert.equal(rings.count,24)
  assert.equal(obstacles.length,37)
  assert.equal(root.userData.planting.clumps,7069)

  // The far terrain is deliberately coarse. These rays sample the same
  // mesh the user sees and must still find the buried end of each plant.
  const contact=ground.material.aoMap
  assert.equal(contact.format,T.RGFormat)
  assert.equal(contact.channel,1)
  assert.equal(ground.geometry.attributes.uv1.count,ground.geometry.attributes.position.count)
  const {data,width,height}=contact.image
  const origin=new T.Vector3(),transform=new T.Matrix4()
  let rooted=0,shaded=0
  for(const name of ['RIDGE/LEADERS','RIDGE/CREST','MARGINS','GLADES']){
    const batch=root.getObjectByName('GROVE/CROWN/'+name)
    for(let n=0;n<batch.count;n+=29){
      batch.getMatrixAt(n,transform)
      assert.ok(transform.determinant()>0,'inverted plant '+batch.name)
      origin.setFromMatrixPosition(transform)
      if(origin.z>0&&origin.z<103&&Math.abs(origin.x)<22)continue
      ray.ray.origin.set(origin.x,96,origin.z)
      const hit=ray.intersectObject(ground,false)[0]
      const burial=hit?.point.y-origin.y
      assert.ok(burial>=.045&&burial<=.53,'detached plant '+batch.name+' '+n)
      rooted++
      // Sample through the actual hit UV. Bare soil must remain free of
      // the static contact mask along the full walking strip.
      if(Math.abs(origin.x)>100||origin.z< -135||origin.z>48||origin.z> -9&&Math.abs(origin.x)<31)continue
      const p=2*(Math.floor(hit.uv1.y*height)*width+Math.floor(hit.uv1.x*width))
      assert.ok(data[p]<176&&data[p+1]<218,'missing root shade '+batch.name+' '+n)
      shaded++
    }
  }
  assert.ok(rooted>120&&shaded>45)
  for(let z=0;z<=68;z+=4){
    ray.ray.origin.set(0,3,z)
    const {uv1}=ray.intersectObject(ground,false)[0]
    const p=2*(Math.floor(uv1.y*height)*width+Math.floor(uv1.x*width))
    assert.equal(data[p],255)
    assert.equal(data[p+1],255)
  }
  // Check even the transparent parts of the scrub cards. A tall hill group
  // had previously obscured the lower side wall in the flank inspection.
  const fit=cameras.find(c=>c.id==='flank')
  const camera=new T.PerspectiveCamera(fit.fov,fit.aspect,.036,370)
  camera.position.set(...fit.pos)
  camera.lookAt(...fit.at)
  camera.updateMatrixWorld()
  root.position.z=plan.bunker.face
  root.updateMatrixWorld(true)
  const crown=[]
  root.traverse(o=>{if(o.name.startsWith('GROVE/CROWN/'))crown.push(o)})
  let clearRays=0
  ray.far=44
  for(let i=0;i<12;i++)for(let j=0;j<7;j++){
    ray.setFromCamera(new T.Vector2(i/6-1,j/3.5-1),camera)
    const hit=ray.intersectObjects(crown,false)[0]
    assert.ok(!hit,'foreground scrub occludes flank '+hit?.object.name)
    clearRays++
  }
  // The other side of the new high pass should leave the upper sightline
  // over the rear meadow open as well. Test the nearest silhouette layer.
  const rear=cameras.find(c=>c.id==='rear')
  camera.position.set(...rear.pos)
  camera.lookAt(...rear.at)
  camera.fov=rear.fov;camera.aspect=rear.aspect
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  ray.far=15
  let rearRays=0
  for(let i=0;i<9;i++)for(let j=0;j<5;j++){
    ray.setFromCamera(new T.Vector2((i-4)*.109,(j-2)*.227),camera)
    const hit=ray.intersectObjects(crown,false)[0]
    assert.ok(!hit,'foreground branches obscure rear '+hit?.object.name)
    rearRays++
  }
  const meadow=cameras.find(c=>c.id==='meadow')
  camera.position.set(...meadow.pos)
  camera.lookAt(...meadow.at)
  camera.fov=meadow.fov;camera.aspect=meadow.aspect
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  ray.far=39
  let meadowRays=0
  for(let i=0;i<9;i++)for(let j=0;j<6;j++){
    ray.setFromCamera(new T.Vector2((i-4)*.08,(j-2)*.15),camera)
    const hit=ray.intersectObjects(crown,false)[0]
    assert.ok(!hit,'foreground branches obscure meadow '+hit?.object.name)
    meadowRays++
  }
  return {high,low,planting:root.userData.planting,centre,separation,
    floor:{count:heights.length,min:Math.min(...heights),max:Math.max(...heights),cutout,rooted,shaded},
    clearRays,rearRays,meadowRays}
}

function run(){
  const site=buildGrove({start:plan.path.spawn,halfWidth:plan.bunker.width/2,depth:plan.bunker.depth})
  try{return inspect(site)}
  finally{site.dispose();disposeTree(site.root)}
}
const sample=run()
assert.deepEqual(run(),sample)
const dir='output/playwright/scratch'
mkdirSync(dir,{recursive:true})
const data=JSON.stringify(sample,null,2)
writeFileSync(dir+'/grove2-geometry.json',data+'\n')
console.log(data)
