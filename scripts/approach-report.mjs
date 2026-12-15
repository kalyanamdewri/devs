/** Verify all four back-to-back pairs and draw the empirical distributions. */
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const output='reports/performance'
const {runs,before,after}=read(output+'/approach.json')
const views=read(output+'/entry-views.json')
const order=[before,after,after,before,after,before,before,after]
const fixed=x=>Number(x.toFixed(3))
const pick=(arr,p)=>arr[Math.floor((arr.length-1)*p/100)]
assert.notEqual(before,after)
assert.equal(runs.length,order.length)
for(const [i,r] of runs.entries()){
 assert.equal(r.signature,order[i])
 assert.equal(r.night,i>3)
 assert.equal(r.third,r.night)
 assert.equal(r.browser,runs[0].browser)
 assert.deepEqual(r.settings,runs[0].settings)
 assert.deepEqual(r.viewport,{width:1920,height:1080})
 assert.deepEqual(r.settings.buffer,[1920,1080])
 assert.equal(r.z[0],83.5)
 assert.ok(Math.abs(r.z[1]-58)<.12)
 const times=r.frames.map(f=>f[0]).sort((a,b)=>a-b)
 const ms=times.reduce((n,x)=>n+x,0)
 assert.equal(r.stats.seconds,fixed(ms/1000))
 assert.equal(r.stats.fps,fixed(times.length*1000/ms))
 for(const q of [50,95,99])assert.equal(r.stats['msP'+q],pick(times,q))
 assert.equal(r.stats.max,times.at(-1))
 assert.equal(r.stats.draws,Math.max(...r.frames.map(a=>a[1])))
 assert.equal(r.stats.triangles,Math.max(...r.frames.map(a=>a[2])))
}
assert.equal(views.length,32)
for(const v of views){
 assert.equal(v.before.view,v.after.view)
 assert.equal(v.before.calls-v.after.calls,v.savedCalls)
 assert.equal(v.before.triangles-v.after.triangles,v.savedTriangles)
 assert.ok(v.savedCalls>=0&&v.savedTriangles>=0&&v.n8===0&&v.max<=8)
 assert.ok(v.before.hash!==v.after.hash||v.changed===0)
}
const amber='#efb66b',teal='#86d5c5',grey='#c1bcae',white='#fff7e9'
const svg=[`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1120 528" width="1120" height="528" role="img" aria-labelledby="t d">
<title id="t">Frame intervals on the first 25.5 metres</title>
<desc id="d">Two trials per condition. Sorted callback intervals before and after filtering interior objects outside the entry sightline. Lower values are faster. Both the day and night runs improve.</desc>
<rect width="1120" height="528" fill="#141511"/><g font-family="system-ui, sans-serif" font-size="15" fill="${grey}">`]
const text=(x,y,s,color=grey,size=15,more='')=>svg.push(`<text x="${x}" y="${y}" font-size="${size}" fill="${color}" ${more}>${s}</text>`)
const line=(x,y,w,col,weight=1)=>svg.push(`<path stroke="${col}" stroke-width="${weight}" d="M${x} ${y} h${w}"/>`)
const medianKey=(x,col,word)=>{line(x,46,27,col,3);text(x+37,51,word,col,16)}
text(43,54,'First 25.5 metres',white,34,'font-family="Georgia, serif"')
text(44,85,'Frame intervals in milliseconds, sorted from fastest to slowest')
medianKey(744,amber,'Earlier build')
medianKey(908,teal,'With visibility check')
for(const [index,label] of ['Daylight · First person','Night · Third person'].entries()){
 const col=43+index*544,x=col+53,w=433,y=t=>379-7.15*(t-6)
 text(col,143,label,white,21)
 for(const tick of [8,16.67,24,32]){
  const h=y(tick)
  line(x,h,w,tick===16.67?'#787766':'#3c3d34')
  text(x-11,h+5,tick===16.67?'16.7':tick,grey,14,'text-anchor="end"')
 }
 for(const [q,name] of [[0,'0%'],[25,'25%'],[50,'50%'],[75,'75%'],[95,'95%']]){
  text(x+w*q/100,400,name,grey,14,'text-anchor="middle"')
 }
 let count=0
 for(const [version,color] of [[before,amber],[after,teal]]){
  const pairs=runs.filter(r=>r.night===!!index&&r.signature===version)
  const frames=pairs.flatMap(r=>r.frames.map(f=>f[0])).sort((a,b)=>a-b)
  assert.ok(frames.at(-1)<=38&&frames[0]>=5)
  const d=frames.map((sample,i)=>(i?'L':'M')+(x+i*w/(frames.length-1)).toFixed(2)+' '+y(sample).toFixed(2)).join(' ')
  svg.push(`<path d="${d}" stroke="${color}" fill="none" stroke-width="2.2" stroke-linejoin="round"/>`)
  const p95=pick(frames,95)
  svg.push(`<circle cx="${x+w*.95}" cy="${y(p95)}" r="4.8" fill="${color}" stroke="#141511" stroke-width="1.6"/>`)
  const x0=col+count++*206
  text(x0,442,'P95   '+p95.toFixed(1)+' ms',color,19)
  console.log(label,version.slice(0,8),frames.length,'intervals, P95',p95,'ms')
 }
}
line(43,467,1034,'#46483e')
text(43,502,'Two walks per build in each view   /   Chromium on Metal   /   1920 × 1080   /   High')
svg.push('</g></svg>')
writeFileSync(output+'/approach.svg',svg.join('\n')+'\n')
