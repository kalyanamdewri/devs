/** Static release intake. This module never writes to the package or reports. */
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {readFileSync,readdirSync,lstatSync} from 'node:fs'
import {join,extname} from 'node:path'
import {gzipSync,gunzipSync} from 'node:zlib'

export const limits={
 codeAndMetadataGzipMiB:2.7,totalRawMiB:28,
 estimatedGraphicsMiB:{Low:300,High:640,Cinematic:850},
 walkDraws:1000,studyDraws:1300,triangles:2400000
}
export const digest=bytes=>createHash('sha256').update(bytes).digest('hex')
export const read=file=>JSON.parse(readFileSync(file,'utf8'))
export const MiB=1024**2
const asMiB=n=>Number((n/MiB).toFixed(4))
const sha=/^[a-f0-9]{64}$/
export const mime={
 '.js':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json',
 '.woff2':'font/woff2','.svg':'image/svg+xml','.txt':'text/plain','.webp':'image/webp',
 // This is a file that DecompressionStream consumes. Serving it with
 // Content-Encoding gzip would cause the browser to inflate it twice.
 '.bin':'application/octet-stream'
}
const fonts={
 'manrope-latin-wght-normal':'@fontsource-variable/manrope',
 'ibm-plex-mono-latin-400-normal':'@fontsource/ibm-plex-mono'
}
const materials={
 grove:{
  bark:['metasequoia_bark',1.94,2048],
  needles:['forrest_ground_03',2,2048],
  trail:['forest_ground_06',2.11,1024]
 },
 surfaces:{
  form:['concrete_wall_007',2.16,2048],
  oxide:['smooth_concrete_floor',2,1024],
  alloy:['Metal049A',null,null]
 }
}
const channels=(key,diff)=>key==='alloy'?{nor_gl:1024,rough:1024}:{diff,nor_gl:1024,arm:512}
const notices=['IBM-Plex-Mono','Manrope','Three-MIT','Rapier-Apache-2.0'].map(s=>'licenses/'+s+'.txt')
const metadata=['grove/credits.json','surfaces/credits.json','lighting/bake.json']
const publicNames=['ledger.json','cube.svg','lighting/diffuse.bin',...notices,...metadata]
for(const [folder,set] of Object.entries(materials)){
 for(const [key,[,,diff]] of Object.entries(set)){
  for(const field in channels(key,diff))publicNames.push(folder+'/'+key+'-'+field+'.webp')
 }
}
const publicSet=new Set(publicNames)
const directories=new Set(publicNames.filter(p=>p.includes('/')).map(p=>p.split('/')[0]))

/** Reject links before walking directories or opening files. No private
 * directory, orphan chunk or copied source can become a measured asset. */
export function siteFiles(root,source=false){
 const files=new Map()
 function walk(dir=''){
  const full=join(root,dir)
  assert.ok(lstatSync(full).isDirectory(),'Expected a real directory at '+full)
  for(const entry of readdirSync(full)){
   const path=dir?dir+'/'+entry:entry
   const stat=lstatSync(join(root,path))
   if(stat.isDirectory()){
    assert.ok(directories.has(path)||(!source&&path==='assets'),'Unexpected folder '+path)
    walk(path)
    continue
   }
   assert.ok(stat.isFile(),'Unexpected link or device '+path)
   const chunk=/^assets\/[\w-]+-[\w-]{8}\.(?:js|css|woff2)$/.test(path)
   assert.ok(publicSet.has(path)||(!source&&(path==='index.html'||chunk)),'Unexpected asset '+path)
   assert.ok(stat.size>0&&stat.size<=limits.totalRawMiB*MiB,'Invalid file size '+path)
   files.set(path,readFileSync(join(root,path)))
  }
 }
 walk()
 for(const path of publicNames)assert.ok(files.has(path),'Missing asset '+path)
 if(!source)assert.ok(files.has('index.html'),'Missing index.html')
 return files
}

// The calibrated encoders produce one opaque lossy VP8 keyframe per plate.
// Validate the actual dimensions as well as each inventory row. The strict
// single chunk format also excludes embedded metadata and animated WebP.
function plate(bytes,size,path){
 assert.ok(bytes.length>30&&bytes.toString('ascii',0,4)==='RIFF'&&
  bytes.toString('ascii',8,16)==='WEBPVP8 ','Expected a single VP8 image in '+path)
 assert.equal(bytes.readUInt32LE(4)+8,bytes.length,'Truncated RIFF '+path)
 const length=bytes.readUInt32LE(16)
 assert.equal(length+(length%2)+20,bytes.length,'Unexpected WebP chunks '+path)
 assert.ok(!(bytes[20]&1)&&bytes.readUIntBE(23,3)===0x9d012a,'Bad keyframe '+path)
 assert.deepEqual([bytes.readUInt16LE(26),bytes.readUInt16LE(28)],[size,size],'Wrong WebP dimensions '+path)
}
function verifyMaterials(files,folder){
 const credit=JSON.parse(files.get(folder+'/credits.json'))
 assert.equal(credit.rights,'distributable')
 assert.equal(credit.license,'CC0-1.0')
 const config=materials[folder]
 assert.deepEqual(credit.materials.map(m=>m.key).sort(),Object.keys(config).sort(),'Material inventory '+folder)
 for(const m of credit.materials){
  const [id,metres,diff]=config[m.key]
  assert.equal(m.id,id,'Source scan '+m.key)
  assert.equal(m.metres,metres,'Calibration '+m.key)
  const alloy=m.key==='alloy'
  assert.equal(m.provider??credit.provider,alloy?'ambientCG':'Poly Haven')
  assert.ok(m.creator||m.creators?.length,'Missing creator '+m.key)
  assert.equal(m.url,alloy?'https://ambientcg.com/view?id='+id:'https://polyhaven.com/a/'+id)
  if(alloy)assert.match(m.archiveSha256,sha)
  const fields=channels(m.key,diff)
  const names=Object.keys(fields).map(c=>m.key+'-'+c+'.webp')
  assert.deepEqual(m.files.map(f=>f.filename).sort(),names.sort(),'Map channels '+m.key)
  for(const file of m.files){
   const path=folder+'/'+file.filename,bytes=files.get(path)
   const channel=file.filename.slice(m.key.length+1,-5)
   const size=fields[channel]
   assert.equal(file.dimension,size,'Map calibration '+path)
   assert.match(file.inputSha256,sha)
   assert.ok(Number.isInteger(file.quality)&&file.quality>=90&&file.quality<=100,'Encoding quality '+path)
   if(alloy){
    assert.equal(file.source,'https://ambientcg.com/get?file='+id+'_1K-JPG.zip')
    assert.equal(file.member,id+'_1K-JPG_'+(channel==='rough'?'Roughness':'NormalGL')+'.jpg')
   }else{
    const res=size===2048?'2k':'1k'
    assert.equal(file.source,'https://dl.polyhaven.org/file/ph-assets/Textures/jpg/'+res+'/'+id+'/'+id+'_'+channel+'_'+res+'.jpg',
     'Source channel '+path)
   }
   assert.equal(bytes.length,file.bytes,'Map size '+path)
   assert.equal(digest(bytes),file.sha256,'Map digest '+path)
   plate(bytes,size,path)
  }
 }
}

function verifyBake(files){
 const info=JSON.parse(files.get('lighting/bake.json'))
 const bytes=files.get('lighting/diffuse.bin')
 assert.equal(info.revision,2,'Lighting revision')
 assert.equal(info.rights,'distributable')
 assert.match(info.geometrySha256,sha)
 assert.deepEqual(info.field,[64,12,116])
 assert.deepEqual(info.floor,[768,768],'Expected the release floor bake')
 assert.ok(info.raysPerProbe>=512&&info.raysPerFloorTexel>=128,'Draft lighting samples')
 assert.ok(info.emitting>0&&info.emitting<=info.triangles,'Lighting source count')
 for(const key of ['cube','threshold','laboratory','instrument'])assert.ok(info.groups[key]>0,'Missing bake group '+key)
 assert.ok(info.triangles>=Object.values(info.groups).reduce((n,v)=>n+v,0),'Bake triangle count')
 assert.equal(bytes.length,info.compressedBytes,'Lighting size')
 assert.equal(digest(bytes),info.sha256,'Lighting digest')
 const [x,y,z]=info.field,n=info.floor[0]
 const stride=x*y*z*4
 const payload=2*stride+n*n*4
 assert.equal(info.rawBytes,24+payload)
 const data=gunzipSync(bytes,{maxOutputLength:24+payload})
 assert.equal(data.length,info.rawBytes,'Lighting payload length')
 assert.deepEqual(Array.from({length:6},(_,i)=>data.readUInt32LE(i*4)),
  [0x32474c44,x,y,z,n,payload],'Lighting field header')
 const direction=data.subarray(24+stride,24+2*stride)
 assert.ok(direction.some((v,i)=>i%4===0&&v>172)&&direction.some((v,i)=>i%4===0&&v<84),
  'Missing light direction variation')
 const ground=data.subarray(24+2*stride)
 assert.ok(ground.some((v,i)=>i%4===3&&v>150)&&ground.some((v,i)=>i%4===3&&v<110),
  'Missing ground visibility variation')
 return info
}

export function validatePublic(files){
 for(const path of publicNames)assert.ok(files.has(path),'Missing asset '+path)
 for(const folder of Object.keys(materials))verifyMaterials(files,folder)
 const bake=verifyBake(files)
 const ledger=JSON.parse(files.get('ledger.json'))
 const shots=read('research/shots.json')
 assert.equal(ledger.views,shots.filter(v=>v.counted).length,'Reference count')
 assert.deepEqual(ledger.limits,read('research/view-limits.json'),'Camera scope notes')
 // Rebuild the data-only portion of the evidence ledger. File paths and
 // source media are deliberately excluded by the public record projection.
 const records=Object.fromEntries(shots.map(({id,observation,sourceId,status,confidence,creator,timecode,conflicts,interpretation})=>
  [id,{observation,source:sourceId,status,confidence,creator,timecode,conflicts,interpretation}]))
 assert.deepEqual(ledger.records,JSON.parse(JSON.stringify(records)),'Public evidence records differ')
 assert.deepEqual(Object.keys(ledger).sort(),['limits','records','study','views'])
 const restricted=new Set(shots.map(s=>s.sha256).filter(Boolean))
 for(const [p,bytes] of files)assert.ok(!restricted.has(digest(bytes)),'Reference-only file '+p)
 return {bake,ledger}
}

const virtual='https://delivery.invalid/museum/walk/'
function localPath(path,ref){
 assert.ok(ref&&!/^(?:[/\\]|[a-z]+:)/i.test(ref)&&!ref.includes('\\'),'Non-relative URL '+ref+' in '+path)
 const target=new URL(ref,virtual+path)
 assert.ok(target.href.startsWith(virtual),'URL escapes the package '+ref+' in '+path)
 return target.pathname.slice(new URL(virtual).pathname.length)
}
function references(path,src){
 const refs=[]
 if(path==='index.html'){
  assert.ok(!/<base\b/i.test(src),'Unexpected base URL')
  for(const m of src.matchAll(/\b(?:src|href)\s*=\s*["']([^"']+)["']/gi))refs.push(m[1])
 }
 if(path.endsWith('.css')||path==='index.html'){
  for(const m of src.matchAll(/url\(\s*["']?([^"'\s)]+)["']?\s*\)/gi))refs.push(m[1])
  assert.ok(!/@import\s/i.test(src),'Unbundled stylesheet import in '+path)
 }
 if(path.endsWith('.js')){
  // A string key in the embedded Rapier WASM import object ends with
  // ".js" too. Only module specifiers and Vite's preload table are links.
  for(const m of src.matchAll(/\b(?:from\s*|import\s*\(?\s*|new URL\(\s*)["'`]([^"'`\n]{1,256}\.(?:js|css|woff2))["'`]/g))refs.push(m[1])
  for(const tab of src.matchAll(/__vite__mapDeps=[^;\n]+/g)){
   for(const m of tab[0].matchAll(/["'`]([^"'`]+\.(?:js|css))["'`]/g))refs.push(m[1])
  }
 }
 return refs
}

export function validateLinks(files){
 const used=new Set()
 const follow=path=>{
  if(used.has(path))return
  const data=files.get(path)
  assert.ok(data,'Broken package link '+path)
  used.add(path)
  if(path==='index.html'||/\.(?:js|css)$/.test(path)){
   for(const ref of references(path,data.toString()))follow(localPath(path,ref))
  }
 }
 follow('index.html')
 for(const p of files.keys()){
  if(p.startsWith('assets/')||p==='cube.svg')assert.ok(used.has(p),'Unreferenced asset '+p)
  if(/\.(?:html|js|css|json|svg|txt)$/.test(p)){
   assert.doesNotMatch(files.get(p).toString(),/file:\/\/|\/(?:Users|home)\/|[A-Z]:\\Users\\|research[/\\]local-reference|sourceMappingURL|data:(?:image|audio|video)\/[^;,]+;base64/i,'Private or embedded media in '+p)
  }
 }
 for(const [name,pkg] of Object.entries(fonts)){
  const list=[...used].filter(p=>p.startsWith('assets/'+name+'-')&&p.endsWith('.woff2'))
  assert.equal(list.length,1,'Missing or duplicate typeface '+name)
  const expected=readFileSync('node_modules/'+pkg+'/files/'+name+'.woff2')
  assert.equal(digest(files.get(list[0])),digest(expected),'Font mismatch '+name)
 }
 assert.equal([...used].filter(p=>p.endsWith('.woff2')).length,Object.keys(fonts).length,'Unexpected font')
}

function category(path){
 if(metadata.includes(path))return 'metadata'
 if(notices.includes(path))return 'notice'
 if(/\.(?:webp|bin)$/.test(path))return 'stream'
 return 'application'
}
export function transfer(files){
 const totals={},bytes={}
 const plan={
  application:['application'],metadata:['metadata'],notice:['notice'],stream:['stream'],
  codeAndMetadata:['application','metadata'],initial:['application','stream'],
  total:['application','metadata','notice','stream']
 }
 for(const [label,groups] of Object.entries(plan)){
  const selected=files.filter(f=>groups.includes(f.category))
  for(const [format,key] of [['Raw','bytes'],['Gzip','gzip']]){
   const size=selected.reduce((sum,f)=>sum+f[key],0)
   bytes[label+format]=size
   totals[label+format+'MiB']=asMiB(size)
  }
 }
 return {totals,bytes}
}
export function inspectSite(root){
 const data=siteFiles(root),source=siteFiles('public',true)
 const {bake,ledger}=validatePublic(data)
 for(const [path,original] of source)assert.equal(digest(data.get(path)),digest(original),'Changed public file '+path)
 validateLinks(data)
 const fingerprint=createHash('sha256')
 const files=[...data.keys()].sort().map(path=>{
  const body=data.get(path),bytes=body.length,sha256=digest(body)
  fingerprint.update(path).update('\0').update(sha256).update('\n')
  const kind=category(path),type=mime[extname(path)]
  assert.ok(type,'Unknown MIME '+path)
  const gzip=/\.(?:woff2|webp|bin)$/.test(path)?bytes:Math.min(bytes,gzipSync(body,{level:9}).length)
  return {path,bytes,gzip,sha256,type,category:kind,initial:kind==='application'||kind==='stream'}
 })
 return {data,files,bake,ledger,signature:fingerprint.digest('hex'),...transfer(files)}
}
