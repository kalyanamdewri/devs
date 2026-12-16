import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {gunzipSync} from 'node:zlib'
import {createHash} from 'node:crypto'
import * as T from 'three'
import {decodeField} from '../src/visual/bounce'
import {materialSet} from '../src/visual/surfaces'
import {plan} from '../src/world/plan'

const dir='public/lighting/'
const sha=(b:Uint8Array)=>createHash('sha256').update(b).digest('hex')
test('Local architectural finishes have reproducible source and compressed payload digests',()=>{
 const credits=JSON.parse(readFileSync('public/surfaces/credits.json','utf8'))
 assert.equal(credits.license,'CC0-1.0')
 let files=0
 for(const mat of credits.materials)for(const file of mat.files){
  assert.match(file.inputSha256,/^[a-f0-9]{64}$/)
  assert.ok(mat.creators.length)
  const data=readFileSync('public/surfaces/'+file.filename)
  assert.equal(file.sha256,sha(data))
  assert.equal(data.length,file.bytes)
  assert.equal(data.toString('ascii',8,12),'WEBP')
  files++
 }
 assert.equal(files,8)
})
test('Incomplete material groups dispose of decoded channels before retaining the fallback',async()=>{
 let disposed=0
 const read=async (file:string)=>{
  if(file.endsWith('arm.webp'))throw Error(file)
  const texture=new T.Texture()
  texture.addEventListener('dispose',()=>disposed++)
  return texture
 }
 const controller=new AbortController()
 const fail=await materialSet('oxide',controller.signal,read)
 assert.deepEqual(fail.failures,['surfaces/oxide-arm.webp'])
 assert.equal(fail.maps,null)
 assert.equal(disposed,2)
 const good=await materialSet('alloy',controller.signal,read)
 assert.ok(good.maps)
 assert.equal(good.maps.rough.wrapT,T.RepeatWrapping)
 for(const t of Object.values(good.maps))t.dispose()
 controller.abort()
 assert.equal((await materialSet('alloy',controller.signal,read)).maps,null)
 assert.equal(disposed,6)
})
test('Baked illumination is directional and spatially varying, including rug, bench and projection blackout',()=>{
 const source=readFileSync(dir+'diffuse.bin'),ledger=JSON.parse(readFileSync(dir+'bake.json','utf8'))
 assert.equal(sha(source),ledger.sha256)
 const bytes=gunzipSync(source)
 assert.equal(bytes.length,ledger.rawBytes)
 assert.throws(()=>decodeField(bytes.subarray(1)))
 assert.throws(()=>decodeField(bytes.subarray(0,bytes.length-1)))
 const {ambient,direction,floor}=decodeField(bytes)
 try{
  assert.equal(ambient.image.depth,116)
  assert.ok(ledger.raysPerProbe>=512)
  assert.ok(ledger.raysPerFloorTexel>=128)
  const red=floor.image.data as Uint8Array,n=floor.image.width
  assert.ok(n>=512)
  const cell=(v:number)=>Math.floor(n*(v/(plan.cube.radius*2)+.5))
  const at=(x:number,z:number,channel=0)=>red[4*(cell(x)+n*cell(z))+channel]
  assert.ok(at(-8.16,1)>at(6.51,-5.6)+30,'window and enclosed room should receive different light')
  assert.ok(at(6.51,-6.9,3)>150,'probe origin should clear the rug')
  assert.ok(at(plan.lab.bench.x,plan.lab.bench.z,3)<at(plan.lab.bench.x,plan.lab.bench.z-1.08,3),'bench blocks a substantial solid angle')
  const deltas=direction.image.data as Uint8Array
  assert.ok(deltas.some((v,i)=>i%4===0&&v>172))
  assert.ok(deltas.some((v,i)=>i%4===0&&v<84))
 }finally{
  ambient.dispose();direction.dispose();floor.dispose()
 }
})
