/** Bind the optional single-file editions and recorded movie to the same
 * local release as the HTTP package. Run after all independent checks. */
import assert from 'node:assert/strict'
import {readFileSync,statSync} from 'node:fs'
import {join} from 'node:path'
import {execFileSync} from 'node:child_process'
import {read,digest,inspectSite} from './asset-check.mjs'
import {imageRecord} from './asset-check-budget.mjs'
import {checkGuideFiles} from './check-reading.mjs'
import {alignedViews} from './upgrade-report.mjs'
import {tourFiles} from './tour.mjs'

const dir=process.argv[2]||'release'
const site=inspectSite('dist')
const file=end=>join(dir,'devs-v3-'+end)
const play=read(file('play.json'))
checkGuideFiles(site.signature,file('reading.html'))
assert.equal(play.staticBuild,site.signature)
assert.equal(play.path,'release/devs-v3-play.html')
assert.equal(digest(readFileSync(file('play.html'))),play.sha256)
assert.equal(statSync(file('play.html')).size,play.bytes)
assert.deepEqual(play.includes,site.files.filter(f=>f.path!=='index.html'&&
 (!f.path.startsWith('assets/')||f.type==='font/woff2')).map(f=>({path:f.path,sha256:f.sha256})))
const portable=id=>{
 const report=read('reports/portable/'+id+'.json')
 assert.equal(report.staticBuild,site.signature,'Mismatched static build for '+id)
 assert.equal(report.sha256,play.sha256,'Mismatched portable build for '+id)
 return report
}
const {results,tolerance}=portable('frames')
assert.deepEqual(results.map(r=>r.id),['cover','compact','forest','nocturne','traverse','corner','wiring','projection'])
for(const r of results){
 assert.ok(r.ok&&r.mean<=tolerance.mean&&r.beyond<=tolerance.areaFraction*r.width*r.height)
 assert.ok(r.triangles>1000&&r.draws>0)
 assert.match(r.staticPNG,/^[a-f0-9]{64}$/)
 assert.match(r.standalonePNG,/^[a-f0-9]{64}$/)
}
const stops=['cover','grove','crossing','arrival','projection','replay','return']
for(const name of ['chromium','firefox','webkit']){
 const visit=portable(name)
 assert.equal(visit.name,name)
 assert.equal(visit.offline,true)
 assert.deepEqual(visit.errors,[])
 assert.deepEqual(visit.log.map(r=>r.key),stops)
 for(const row of visit.log){
  assert.equal(row.image,'output/playwright/portable/'+name+'/'+row.key+'.jpg')
  imageRecord(row.image,row)
  assert.equal(row.state.rescues,0)
 }
 const [,start,car,lab,screen,replay,end]=visit.log.map(row=>row.state)
 assert.ok(start.area==='GROVE'&&start.third)
 assert.ok(car.pod.riding&&car.pod.phase==='travelling'&&car.third)
 assert.equal(lab.area,'LAB')
 assert.ok(screen.seat&&screen.timeline.reel==='future')
 assert.ok(replay.seat&&replay.timeline.ride?.phase==='travelling'&&replay.pod.phase==='docked/open')
 assert.ok(end.area==='GROVE'&&end.pod.from===0)
 console.log(name,visit.version,stops.length,'offline poses verified')
}
const comparison=alignedViews(site.signature,true)
assert.equal(digest(readFileSync(file('comparison.html'))),digest(comparison.html),'Stale comparison viewer')
const tones=read('reports/tonal-checks.json'),sources=read('research/shots.json')
const fixed=read('output/playwright/views/manifest.json')
assert.equal(fixed.signature,site.signature)
const photometry=read('research/photometry.json')
const patches=read('research/surface-patches.json')
for(const report of [photometry,patches])assert.equal(report.build,site.signature)
let areas=0
function verifyAreas(id,ref,source,frame,rows){
 const view=fixed.views[id]
 assert.ok(view.refs.includes(ref),id+' evidence')
 assert.equal(view.sha256,frame)
 assert.equal(sources.find(s=>s.id===ref)?.sha256,source)
 assert.ok(rows.length>0)
 areas+=rows.length
}
for(const [id,entry] of Object.entries(photometry.comparisons)){
 verifyAreas(id,entry.evidence,photometry.sources[entry.evidence],entry.frameSha256,entry.rows)
}
for(const [id,entry] of Object.entries(patches.views)){
 verifyAreas(id,entry.ref,entry.sourceHash,entry.frameHash,entry.regions)
}
for(const [id,lamps] of Object.entries(photometry.rails)){
 assert.equal(sources.find(s=>s.id===id)?.sha256,photometry.sources[id])
 assert.equal(lamps.length,9)
}
assert.equal(Object.keys(patches.views).length,8)
assert.equal(Object.keys(photometry.comparisons).length,3)
console.log(areas,'surface and rail measurements checked')
if(tones.signature===site.signature){
 assert.deepEqual(tones.stats.map(t=>t.id).sort(),Object.keys(fixed.views).sort())
 for(const row of tones.stats){
  const view=fixed.views[row.id]
  assert.equal(row.captureHash,view.sha256)
  assert.ok(view.refs.includes(row.ref))
  assert.equal(row.sourceHash,sources.find(s=>s.id===row.ref)?.sha256)
  assert.deepEqual(row.browser.original,[view.width,view.height])
 }
 console.log(tones.stats.length,'paired measurements linked by local source and capture digests')
}else console.log('Source comparisons belong to an earlier build and are excluded from this check')
console.log(results.length,'frame comparisons and',comparison.views.length,'reviewed camera pages verified')

// The neutral-step fixture uses development modules in isolation. Only
// include it as evidence if the recorded sources still match this checkout.
const fixture=read('reports/projection-check.json')
const inputs=Object.entries(fixture.inputs)
assert.ok(inputs.length>=7)
if(inputs.every(([path,sha])=>digest(readFileSync(path))===sha)){
 assert.deepEqual(fixture.issues,[])
 assert.deepEqual(fixture.codecs,['png','webm','mp4'])
 assert.deepEqual(fixture.rows.map(r=>r.name),['normal','wide','portrait','screen','hd'])
 for(const row of fixture.rows){
  for(const codec of fixture.codecs){
   const result=row[codec]
   assert.equal(result.rgb.length,fixture.levels.length)
   assert.equal(result.bounds.length,4)
   assert.ok(result.bounds.every((x,i)=>Math.abs(x-row.expected[i])<=fixture.tolerance.edgePixels))
   if(codec==='png')continue
   const diff=result.rgb.flatMap((rgb,i)=>rgb.map((x,c)=>Math.abs(x-row.png.rgb[i][c])))
   assert.equal(result.worst,Math.max(...diff))
   assert.equal(result.mean,diff.reduce((a,b)=>a+b,0)/diff.length)
   assert.ok(result.worst<=fixture.tolerance.displayPeak&&result.mean<=fixture.tolerance.displayMean)
  }
 }
 console.log(fixture.rows.length*fixture.codecs.length,'projection fixture captures checked against current modules')
}else console.log('Projection fixture inputs have changed and those measurements are excluded from this check')

const film=read(file('walkthrough.json'))
const movie=file('walkthrough.mp4')
assert.equal(film.signature,site.signature)
assert.equal(digest(readFileSync(movie)),film.export.sha256)
const encoded=read(join(dir,'inspection.json'))
assert.equal(encoded.signature,site.signature)
assert.equal(encoded.film,film.export.sha256,'Decode this recording with npm run film:inspect')
assert.deepEqual(encoded.chapters.map(c=>c.chapter),film.marks.slice(0,-1).map(m=>m.name))
assert.deepEqual(encoded.chapters.map(c=>c.cue),read('research/tour.json').map(t=>t.cue))
assert.deepEqual(encoded.recording.export,film.export.streams.slice(0,2))
assert.ok(encoded.chapters.every(c=>c.lumaP99-c.lumaP01>15)&&encoded.audio.peakDBFS<-.1)
assert.equal(encoded.recording.positions,film.route.length)
for(const [i,d] of encoded.audio.risesDB.entries()){
 assert.equal(d,Number((encoded.audio.restored[i].peakDBFS-encoded.audio.partial[i].peakDBFS).toFixed(2)))
 assert.ok(i===1||i===4?d>=8:Math.abs(d)<7)
}
assert.equal(encoded.audio.risesDB.length,5)
const probe=JSON.parse(execFileSync('ffprobe',['-v','error','-of','json','-show_chapters','-show_streams',movie],{encoding:'utf8'}))
const video=probe.streams.find(s=>s.codec_type==='video')
const audio=probe.streams.find(s=>s.codec_type==='audio')
assert.ok(video.codec_name==='h264'&&video.width===1920&&video.height===1080&&video.avg_frame_rate==='30/1')
assert.ok(audio.codec_name==='aac'&&audio.channels===2)
assert.ok(Math.abs(Number(audio.duration)-Number(video.duration))<.08)
assert.equal(probe.chapters.length,film.marks.length-1)
for(const [i,chapter] of probe.chapters.entries()){
 const p=film.marks[i]
 assert.equal(chapter.tags.title,p.name)
 assert.ok(Math.abs(Number(chapter.start_time)-(p.at-film.leadInSeconds))<.003)
 assert.equal(p.rescues,0)
}
assert.ok(film.marks.some(s=>s.side&&s.pod.riding&&s.pod.phase==='travelling'))
const atMark=name=>{
 const mark=film.marks.find(s=>s.name===name)
 assert.ok(mark,'Missing chapter '+name)
 return mark
}
for(const [name,signal] of [['Partial sound','early'],['Recovered sound','sound']]){
 const mark=atMark(name)
 assert.equal(mark.seat,'STOOL-DESK-R3')
 assert.equal(mark.audition.signal,signal)
 assert.ok(mark.audition.playing&&mark.audition.progress<.2)
}
assert.equal(atMark('Window seat').seat,'')
assert.ok(atMark('Theatre').scans>atMark('Window seat').scans)
assert.ok(atMark('Sugar sample').at<atMark('Theatre').at)
for(const [name,reel] of [['Past','past'],['Fictional alternative','future'],['Replaying this ride','crossing']]){
 const at=film.marks.findIndex(m=>m.name===name)
 assert.ok(at>=0&&at<film.marks.length-1,'Missing chapter '+name)
 const chapter=film.marks[at]
 assert.ok(chapter.seat==='SEAT-L'&&chapter.reel===reel)
 if(reel!=='past')assert.ok(chapter.reelTime>=0&&chapter.reelTime<.4,'Late reel chapter '+name)
 assert.ok(film.marks[at+1].at-chapter.at>3.8,'Short chapter '+name)
}
assert.ok(film.worstGapMs<180&&film.sourceFrames>24*Number(video.duration))
for(const [name,value] of Object.entries(tourFiles(dir))){
 assert.equal(digest(readFileSync(join(dir,name))),digest(value),'Stale guided tour '+name)
}
console.log(video.nb_frames,'frames and',probe.chapters.length,'recorded chapters verified')
