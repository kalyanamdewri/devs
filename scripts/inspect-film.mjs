/** Inspect the encoded picture and mix. The simulator's event log alone
 * cannot reveal a silent recording or a failed visual export. */
import {execFileSync} from 'node:child_process'
import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import assert from 'node:assert/strict'
import {screenHalfPeriod} from '../src/systems/audio-space.ts'
import {buildId} from './build-id.mjs'
import {read,digest} from './asset-check.mjs'
import {locateWalk} from './tour-plan.mjs'
const root=process.argv[2]??process.env.FILM_DIR??'release'
const base=join(root,'devs-v3-walkthrough')
const meta=read(base+'.json'),movie=base+'.mp4'
const {marks,leadInSeconds}=meta
assert.equal(meta.signature,buildId())
assert.equal(meta.export.sha256,digest(readFileSync(movie)))
const ff=(args,seek=[])=>execFileSync('ffmpeg',['-loglevel','error',...seek,'-i',movie,...args,'pipe:1'],{maxBuffer:128*1024**2})
const rounded=(n,d=3)=>Number(n.toFixed(d))
const start=mark=>rounded(mark.at-leadInSeconds)
const hz=48000
const mix=ff(['-map','0:a:0','-ar',String(hz),'-ac','2','-f','f32le'])
const seconds=mix.length/(hz*8)
assert.ok(Math.abs(seconds-start(marks.at(-1)))<.08)
const db=x=>rounded(20*Math.log10(x),2)
function windowMix(begin,end){
 const a=Math.round(begin*hz)*8,b=Math.min(mix.byteLength,Math.round(end*hz)*8)
 let max=0,sum=0,pos=0
 for(let i=a;i<b;i+=4){
  const v=Math.abs(mix.readFloatLE(i))
  sum+=v*v
  if(v>max){max=v;pos=i}
 }
 return {peakDBFS:db(max),rmsDBFS:db(Math.sqrt(sum*4/(b-a))),maxAt:rounded(Math.floor(pos/8)/hz,5)}
}
const full=windowMix(0,seconds)
assert.ok(full.peakDBFS<-.1&&full.peakDBFS>-40)
const strikes=name=>{
 const mark=marks.find(m=>m.name===name)
 const zero=start(mark)-5*mark.audition.progress
 return Array.from({length:5},(_,i)=>{
  const nominal=zero+screenHalfPeriod*(i+.5)
  const v=windowMix(nominal-.08,nominal+.15)
  return {beat:i+1,centre:rounded(nominal),...v}
 })
}
const partial=strikes('Partial sound'),restored=strikes('Recovered sound')
const rises=restored.map((r,i)=>rounded(r.peakDBFS-partial[i].peakDBFS,2))
for(const [i,rise] of rises.entries()){
 if(i===1||i===4)assert.ok(rise>=8,'Missing recovery at contact '+(i+1))
 else assert.ok(Math.abs(rise)<7,'Unexpected change at retained contact '+(i+1))
}
const {route}=locateWalk(meta)
const notes=read('research/tour.json')
const chapters=marks.slice(0,-1).map((m,i)=>{
 const t=start(m)
 const at=rounded(t+(i===marks.length-2?4.9:(start(marks[i+1])-t)/2))
 const pixels=ff(['-vf','scale=192:108,format=gray','-frames:v','1','-f','rawvideo'],['-ss',String(at)])
 assert.equal(pixels.length,192*108)
 const sorted=Uint8Array.from(pixels).sort()
 const low=sorted[Math.floor(.01*sorted.length)],high=sorted[Math.floor(.99*sorted.length)]
 assert.ok(high-low>15,'Flat decoded frame at '+m.name)
 const p=route.reduce((best,p)=>Math.abs(p[0]/1000-at)<Math.abs(best[0]/1000-at)?p:best)
 assert.equal(m.name,notes[i].name)
 return {chapter:m.name,cue:notes[i].cue,start:t,checkedAt:at,lumaP01:low,lumaP99:high,
  position:{at:p[0]/1000,area:p[5],x:p[1],z:p[2],carZ:p[3],recordedCarZ:p[4]}}
})
const report={signature:meta.signature,film:meta.export.sha256,ffmpeg:execFileSync('ffmpeg',['-version'],{encoding:'utf8'}).split('\n')[0],
 recording:{frames:meta.sourceFrames,largestGapMs:meta.worstGapMs,positions:route.length,
  maxSampleGapMs:Math.max(...route.slice(1).map((v,i)=>v[0]-route[i][0])),export:meta.export.streams.slice(0,2)},
 picture:'One decoded frame per stop, sampled at the midpoint or in the last replay at 4.9 seconds. P01 and P99 measure contrast after conversion to 192 by 108 grayscale. Positions use the nearest trace sample.',
 audio:{method:'AAC decoded to stereo float at 48 kHz. Peak on either channel, RMS on both. Each contact window spans 80 ms before to 150 ms after the expected impact. Room sound continues. A local peak is not a measurement of dispatch time.',
  sampleRate:hz,duration:rounded(seconds),...full,interval:screenHalfPeriod,partial,restored,risesDB:rises},chapters}
const output=join(root,'inspection.json')
writeFileSync(output,JSON.stringify(report,null,2)+'\n')
console.log('Decoded',chapters.length,'chapters, peak',full.peakDBFS,'dBFS. Change at contacts (dB)',rises)
