import test from 'node:test'
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,readFileSync,rmSync,symlinkSync,writeFileSync} from 'node:fs'
import {gzipSync,gunzipSync} from 'node:zlib'
import {cameras} from '../src/visual/cameras'

// Exercise the Node release scripts without building dist or depending on a previous report.
const {digest,siteFiles,validatePublic,validateLinks,transfer,MiB}=await import(new URL('../scripts/asset-check.mjs',import.meta.url).href)
const {siteChecks,walkChecks,studyChecks,startup}=await import(new URL('../scripts/asset-check-budget.mjs',import.meta.url).href)
const original:Map<string,Buffer>=siteFiles('public',true)
const json=(path:string)=>JSON.parse(original.get(path)!.toString())
const encoded=(obj:unknown)=>Buffer.from(JSON.stringify(obj))
test('The public inventory matches all calibrated channels, the production bake and the evidence ledger',()=>{
 const {bake,ledger}=validatePublic(original)
 assert.equal([...original.keys()].filter(p=>p.endsWith('.webp')).length,17)
 assert.deepEqual(bake.floor,[768,768])
 assert.deepEqual(cameras.map(c=>c.id).sort(),Object.keys(ledger.limits).sort())
 for(const c of cameras)assert.ok(c.refs.length&&c.refs.every(id=>ledger.records[id]),'Missing evidence for '+c.id)
})
test('A missing, substituted or mislabelled scan fails even when the manifest hash is updated',()=>{
 const path='grove/bark-diff.webp',credit='grove/credits.json',files=new Map(original)
 files.delete(path)
 assert.throws(()=>validatePublic(files),/Missing asset/)
 const data=Buffer.from(original.get(path)!)
 data.writeUInt16LE(1024,26)
 files.set(path,data)
 assert.throws(()=>validatePublic(files),/Map digest/)
 const catalog=json(credit),entry=catalog.materials.find((r:{key:string})=>r.key==='bark')
 const diffuse=entry.files.find((r:{filename:string})=>r.filename==='bark-diff.webp')
 diffuse.sha256=digest(data)
 files.set(credit,encoded(catalog))
 assert.throws(()=>validatePublic(files),/Wrong WebP dimensions/)
 diffuse.source=diffuse.source.replace('_diff_', '_nor_gl_')
 files.set(credit,encoded(catalog))
 assert.throws(()=>validatePublic(files),/Source channel/)
 entry.files.push(diffuse)
 files.set(credit,encoded(catalog))
 assert.throws(()=>validatePublic(files),/Map channels/)
})
test('Draft and malformed lighting files fail even after recompression',()=>{
 const path='lighting/diffuse.bin',meta='lighting/bake.json',files=new Map(original)
 const info=json(meta)
 files.set(meta,encoded({...info,floor:[320,320]}))
 assert.throws(()=>validatePublic(files),/release floor bake/)
 const raw=gunzipSync(original.get(path)!)
 raw[0]^=1
 const packed=gzipSync(raw)
 files.set(path,packed)
 files.set(meta,encoded({...info,compressedBytes:packed.length,sha256:digest(packed)}))
 assert.throws(()=>validatePublic(files),/Lighting field header/)
})
test('The public evidence projection excludes working reference file paths',()=>{
 const files=new Map(original),ledger=json('ledger.json')
 ledger.records.ART15.local='private.jpg'
 files.set('ledger.json',encoded(ledger))
 assert.throws(()=>validatePublic(files),/Public evidence records/)
})
test('Extra private files, copied working folders and linked assets are refused before opening them',()=>{
 const scratch='output/playwright/scratch'
 mkdirSync(scratch,{recursive:true})
 const root=mkdtempSync(scratch+'/asset-check-')
 try{
  writeFileSync(root+'/.env','fixture')
  assert.throws(()=>siteFiles(root),/Unexpected asset/)
  rmSync(root+'/.env')
  mkdirSync(root+'/research')
  assert.throws(()=>siteFiles(root),/Unexpected folder/)
  rmSync(root+'/research',{recursive:true})
  // Creating a file symlink requires a privilege on some Windows hosts.
  if(process.platform!=='win32'){
   symlinkSync('absent.svg',root+'/cube.svg')
   assert.throws(()=>siteFiles(root),/Unexpected link/)
  }
 }finally{rmSync(root,{recursive:true})}
})

function graph(){
 const files=new Map<string,Buffer>()
 files.set('index.html',Buffer.from('<link href="./cube.svg"><script src="./assets/index-aaaaaaaa.js"></script>'))
 files.set('cube.svg',Buffer.from('<svg/>'))
 files.set('assets/index-aaaaaaaa.js',Buffer.from('const __vite__mapDeps=["./main-bbbbbbbb.css"];import("./main-cccccccc.js")'))
 files.set('assets/main-cccccccc.js',Buffer.from('import {run} from "./lib-dddddddd.js"'))
 files.set('assets/lib-dddddddd.js',Buffer.from('export function run(){}'))
 const css=[]
 for(const [name,pack] of [
  ['manrope-latin-wght-normal','@fontsource-variable/manrope'],['ibm-plex-mono-latin-400-normal','@fontsource/ibm-plex-mono']
 ]){
  const file=name+'-12345678.woff2'
  files.set('assets/'+file,readFileSync('node_modules/'+pack+'/files/'+name+'.woff2'))
  css.push('@font-face{src:url("./'+file+'")}')
 }
 files.set('assets/main-bbbbbbbb.css',Buffer.from(css.join('\n')))
 return files
}
test('A nested build requires relative entry, preload, dependency and font links',()=>{
 validateLinks(graph())
 for(const link of ['/assets/main.js','../../main.js','https://example.invalid/main.js']){
  const files=graph()
  files.set('assets/main-cccccccc.js',Buffer.from('import("'+link+'")'))
  assert.throws(()=>validateLinks(files),/Non-relative|escapes/)
 }
 const torn=graph()
 torn.delete('assets/main-bbbbbbbb.css')
 assert.throws(()=>validateLinks(torn),/Broken package link/)
 const fakeFont=graph()
 fakeFont.set('assets/manrope-latin-wght-normal-12345678.woff2',Buffer.from('wrong'))
 assert.throws(()=>validateLinks(fakeFont),/Font mismatch/)
})
test('Orphan chunks, embedded media, source maps and local paths must stay out of the delivered graph',()=>{
 const files=graph()
 files.set('assets/orphan-aaaaaaaa.js',Buffer.from('void 0'))
 assert.throws(()=>validateLinks(files),/Unreferenced asset/)
 for(const privateText of ['data:image/png;base64,AA','//# sourceMappingURL=main.js.map','research/local-reference/raw.jpg']){
  const changed=graph()
  changed.set('assets/lib-dddddddd.js',Buffer.from(privateText))
  assert.throws(()=>validateLinks(changed),/Private or embedded media/)
 }
})
test('Application, package-only metadata, startup and full site have independent exact-byte totals',()=>{
 const rows=[
  {category:'application',bytes:200,gzip:100},{category:'metadata',bytes:40,gzip:10},
  {category:'notice',bytes:20,gzip:5},{category:'stream',bytes:500,gzip:500}
 ]
 const {bytes}=transfer(rows)
 assert.deepEqual([bytes.applicationGzip,bytes.codeAndMetadataGzip,bytes.initialGzip,bytes.totalGzip,bytes.totalRaw],
  [100,110,600,615,760])
 const boundary=transfer([{category:'application',bytes:28*MiB+1,gzip:Math.floor(2.7*MiB)+1}])
 assert.deepEqual(siteChecks(boundary).map((c:{ok:boolean})=>c.ok),[false,false])
})

function walking(quality='High',draws=1000,tris=2400000,extraBytes=0){
 const cap=quality==='High'?640:quality==='Low'?300:850
 const rooms=['GROVE','CROSSING','LAB','PROJECTOR','REPLAY']
 const sample={frames:1,maxDrawCalls:draws,maxTriangles:tris}
 const csv=['intervalMs,room,drawCalls,triangles',...rooms.map(r=>[16,r,draws,tris].join(','))].join('\n')
 const buffer=[1600,900]
 const r={quality,buffer,errors:[],viewport:{width:1920,height:1080},
  estimate:{quality,buffer,bytes:{arrays:cap*MiB+extraBytes},estimatedMiB:cap},
  overall:{...sample,frames:rooms.length},stages:Object.fromEntries(rooms.map(room=>[room,sample]))}
 return {r,csv}
}
test('Walking checks use exact allocation bytes, actual peak frames and the nominal 1080p viewport',()=>{
 for(const quality of ['Low','High','Cinematic']){
  const {r,csv}=walking(quality)
  assert.ok(walkChecks(r,quality,csv).every((c:{ok:boolean})=>c.ok))
  const over=walking(quality,1001,2400001,1)
  assert.ok(walkChecks(over.r,quality,over.csv).every((c:{ok:boolean})=>!c.ok))
  assert.throws(()=>walkChecks(r,quality,csv.replace('GROVE','DOCK')),/Incomplete route/)
  assert.throws(()=>walkChecks(r,quality,csv.replace('REPLAY','DOCK')),/Incomplete route REPLAY/)
  assert.throws(()=>walkChecks(r,quality,csv.replace('1000','1001')),/Mismatched stage/)
  r.viewport.height=720
  assert.throws(()=>walkChecks(r,quality,csv),/Benchmark viewport/)
 }
})
test('One-time passes are separate from every steady study frame, without reducing the observed peak',()=>{
 const passes=[{pass:'room probes',calls:6100,triangles:9500000,cpuMs:36.5}]
 assert.equal(startup(passes).calls,6100)
 assert.equal(startup([]).recorded,true)
 assert.equal(startup(undefined).recorded,false)
 assert.throws(()=>startup(undefined,'High'),/Missing startup measurements for High/)
 assert.throws(()=>startup([{...passes[0],calls:-1}]),/startup calls/)
 const v={calls:1300,triangles:2400000,startup:passes}
 assert.ok(studyChecks([v]).every((c:{ok:boolean})=>c.ok))
 assert.ok(studyChecks([v,{...v,calls:1301,triangles:2400001}]).every((c:{ok:boolean})=>!c.ok))
})
