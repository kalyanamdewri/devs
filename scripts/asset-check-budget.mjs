/** Recompute limits from the files and measurements tied to this build ID. */
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {limits,MiB,digest,read} from './asset-check.mjs'

function check(name,actual,maximum,bytes){
 assert.ok(Number.isFinite(actual)&&actual>=0,'Missing measurement for '+name)
 // Compare transfer and allocation bytes before rounding their MiB display.
 const ok=bytes===undefined?actual<=maximum:bytes<=maximum*MiB
 return {name,actual,maximum,ok}
}
export function siteChecks({totals,bytes}){
 return [
  check('Application and JSON metadata, gzip MiB',totals.codeAndMetadataGzipMiB,limits.codeAndMetadataGzipMiB,bytes.codeAndMetadataGzip),
  check('All static files, raw MiB',totals.totalRawMiB,limits.totalRawMiB,bytes.totalRaw)
 ]
}
export function signedReport(file,signature){
 const report=read(file)
 assert.equal(report.signature,signature,'Stale evidence in '+file)
 return report
}
export function imageRecord(file,record){
 const buffer=readFileSync(file)
 if(record.bytes!==undefined)assert.equal(buffer.length,record.bytes,'Wrong image length '+file)
 assert.equal(digest(buffer),record.sha256,'Modified capture '+file)
}

function count(value,label,min=0){
 assert.ok(Number.isSafeInteger(value)&&value>=min,'Missing or invalid '+label)
 return value
}
// The startup counters describe additional work done once. Do not add them
// to the steady frame and do not subtract them from its reported counters.
export function startup(passes,requiredFor){
 if(passes===undefined&&!requiredFor)return {recorded:false}
 assert.ok(passes!==undefined,'Missing startup measurements for '+requiredFor)
 assert.ok(Array.isArray(passes),'Expected an array of startup passes')
 const row={recorded:true,calls:0,triangles:0,cpuMs:0,passes}
 for(const p of passes){
  assert.ok(typeof p.pass==='string'&&p.pass.trim(),'Unnamed startup pass')
  row.calls+=count(p.calls,'startup calls')
  row.triangles+=count(p.triangles,'startup triangles')
  assert.ok(Number.isFinite(p.cpuMs)&&p.cpuMs>=0,'Invalid CPU submission time')
  row.cpuMs+=p.cpuMs
 }
 row.cpuMs=Number(row.cpuMs.toFixed(3))
 return row
}

export function walkChecks(r,quality,csv){
 assert.equal(r.quality,quality)
 assert.equal(r.estimate.quality,quality)
 assert.deepEqual(r.errors,[],quality+' benchmark errors')
 assert.deepEqual(r.viewport,{width:1920,height:1080},'Benchmark viewport '+quality)
 assert.deepEqual(r.estimate.buffer,r.buffer,'Benchmark buffer '+quality)
 assert.ok(r.buffer.length===2&&r.buffer.every(v=>Number.isInteger(v)&&v>0))
 const allocated=Object.values(r.estimate.bytes).reduce((sum,n)=>sum+count(n,'allocation bytes'),0)
 assert.ok(allocated>0&&Number((allocated/MiB).toFixed(2))===r.estimate.estimatedMiB,
  'Estimated allocation differs from buffer counts for '+quality)
 const [header,...lines]=csv.trim().split(/\r?\n/)
 const keys=header.split(',')
 const slots=['room','drawCalls','triangles'].map(k=>keys.indexOf(k))
 assert.ok(slots.every(i=>i>=0),'Missing frame counts in '+quality+' CSV')
 const rooms=new Map()
 let draws=0,triangles=0
 for(const line of lines){
  const fields=line.split(',')
  const [room,d,t]=slots.map(i=>fields[i])
  const calls=count(Number(d),'walk draws',1),tris=count(Number(t),'walk triangles',1)
  draws=Math.max(draws,calls)
  triangles=Math.max(triangles,tris)
  const item=rooms.get(room)??{frames:0,calls:0,triangles:0}
  item.frames++;item.calls=Math.max(item.calls,calls);item.triangles=Math.max(item.triangles,tris)
  rooms.set(room,item)
 }
 for(const room of ['GROVE','CROSSING','LAB','PROJECTOR','REPLAY'])assert.ok(rooms.has(room),'Incomplete route '+room)
 assert.deepEqual([...rooms.keys()].sort(),Object.keys(r.stages).sort(),'Stage coverage '+quality)
 for(const [name,item] of rooms){
  const stage=r.stages[name]
  assert.deepEqual([item.frames,item.calls,item.triangles],[stage.frames,stage.maxDrawCalls,stage.maxTriangles],
   'Mismatched stage counts '+quality+' '+name)
 }
 assert.deepEqual([lines.length,draws,triangles],[r.overall.frames,r.overall.maxDrawCalls,r.overall.maxTriangles],
  'Mismatched walk peaks '+quality)
 return [
  check(quality+' walk peak draws',draws,limits.walkDraws),
  check(quality+' walk peak triangles',triangles,limits.triangles),
  check(quality+' estimated graphics MiB',r.estimate.estimatedMiB,limits.estimatedGraphicsMiB[quality],allocated)
 ]
}

export function studyChecks(views){
 assert.ok(views.length,'No study renders')
 return [
  check('Peak draws across '+views.length+' steady studies',
   Math.max(...views.map(v=>count(v.calls,'study calls',1))),limits.studyDraws),
  check('Peak triangles across steady studies',
   Math.max(...views.map(v=>count(v.triangles,'study triangles',1))),limits.triangles)
 ]
}

export function budget(site){
 const {signature,totals,files,ledger,bytes}=site
 const checks=siteChecks(site)
 const captured=signedReport('output/playwright/views/manifest.json',signature)
 assert.deepEqual(Object.keys(captured.views).sort(),Object.keys(ledger.limits).sort(),'Incomplete camera inventory')
 const studies={},walk={}
 for(const [id,v] of Object.entries(captured.views)){
  assert.match(id,/^[a-zA-Z0-9_-]+$/)
  assert.equal(v.id,id)
  assert.equal(v.image,id+'.jpg')
  assert.ok(v.refs.length&&v.refs.every(ref=>ledger.records[ref]),'Unknown evidence for '+id)
  imageRecord('output/playwright/views/'+v.image,v)
  studies[id]=startup(v.startup,id)
 }
 checks.push(...studyChecks(Object.values(captured.views)))
 const perf=[]
 for(const quality of Object.keys(limits.estimatedGraphicsMiB)){
  const path='reports/performance/'+quality
  const r=signedReport(path+'.json',signature)
  checks.push(...walkChecks(r,quality,readFileSync(path+'.csv','utf8')))
  perf.push({quality,date:r.date,viewport:r.viewport,buffer:r.buffer,estimatedMiB:r.estimate.estimatedMiB,
   hardware:r.hardware,meanFps:r.overall.meanFps,source:path+'.json'})
  walk[quality]=startup(r.estimate.startup,quality)
 }
 return {signature,limits,totals,bytes,checks,perf,files,
  startup:{method:'One-time passes by camera or benchmark. CPU submission milliseconds exclude GPU completion. Steady counts are checked separately. Every release sample requires a pass list, including an empty list when no extra work occurred.',studies,walk},
  method:'Base 2 MiB. Application includes HTML, CSS, code with embedded physics, fonts, icon and ledger. Metadata includes both scan inventories and the bake manifest. The gzip cap includes application and metadata. Initial transfer includes application plus every requested WebP and the compressed lighting file. Notices and inventory JSON are package-only. Text uses the smaller of identity and gzip level 9. WebP, WOFF2 and gzip binary use identity. Excludes headers, caching and local imports.',
  memory:'Sizing estimate for the recorded 1920 by 1080 viewport and each actual drawing buffer. Counts live geometry arrays, image and lighting textures, mip allowances, back buffers, display and replay targets, reflections, probes and shadows. Excludes transient scratch, drivers, programs, local user media and actual GPU residency.',
  pass:checks.every(c=>c.ok)}
}
