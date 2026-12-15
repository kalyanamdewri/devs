import {existsSync,readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
const load=file=>JSON.parse(readFileSync(file,'utf8'))
const records={}
const names={GROVE:'Redwoods',BUNKER:'Bunker',THRESHOLD:'Entry',DOCK:'Dock',CROSSING:'Transit',LAB:'Laboratory',SCANNER:'Scanning bay',PROJECTOR:'Projection',REPLAY:'Ride replay',RIDER:'Cabin',SIDE:'Side view',ORBIT:'Orbit',DESKS:'Workstations',SEAT:'Desk chair'}
const qualities=['Low','High','Cinematic']
const identity=load('reports/performance/High.json').signature
const night='reports/performance/evening.json'
if(existsSync(night)&&load(night).signature===identity)qualities.push('evening')
for(const quality of qualities){
 const root='reports/performance/'+quality
 const data=load(root+'.json')
 assert.equal(data.signature,identity,'Mixed builds '+quality)
 const lines=readFileSync(root+'.csv','utf8').trim().split('\n').slice(1)
 const groups=[]
 let ms=0
 const values=lines.map((line,i)=>{
  const [t,k,c,f]=line.split(',')
  if(!names[k])throw Error('Missing label for '+k)
  if(groups.at(-1)?.key!==k)groups.push({key:k,begin:ms/1000,first:i})
  ms+=Number(t)
  const g=groups.at(-1)
  g.end=ms/1000;g.last=i
  return [+t,k,+c,+f]
 })
 const n=data.overall
 assert.equal(n.frames,values.length)
 assert.equal(n.elapsedSeconds??n.seconds,+(ms/1000).toFixed(2))
 assert.equal(n.maxDrawCalls,Math.max(...values.map(v=>v[2])))
 assert.equal(n.maxTriangles,Math.max(...values.map(v=>v[3])))
 const samples=values.map(v=>v[0]).sort((a,b)=>a-b)
 for(const q of [50,95,99])assert.equal(n['msP'+q],+samples[Math.floor((samples.length-1)*q/100)].toFixed(2))
 records[quality]={intervals:values.map(v=>[+v[0].toFixed(3),v[2],v[3]]),groups,stats:n,buffer:data.buffer,stages:data.stages,graphics:data.graphics,
  hardware:data.hardware,browser:data.browser,viewport:data.viewport,bootMs:data.bootMs,estimatedMiB:data.estimate?.estimatedMiB}
}
const source=readFileSync('scripts/timing-template.html','utf8')
writeFileSync('reports/timing.html',source.replace('/*RUNS*/null',JSON.stringify({names,records}).replaceAll('<','\\u003c')))
console.log('Verified samples and wrote the interactive performance report.')
