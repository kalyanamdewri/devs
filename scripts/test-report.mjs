import {readFileSync,writeFileSync,readdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {buildId} from './build-id.mjs'
const read=p=>JSON.parse(readFileSync(p,'utf8'))
const unit=readFileSync('output/playwright/scratch/release-unit.tap','utf8')
const playwright=read('test-results/playwright.json')
const number=k=>Number(unit.match(new RegExp('^# '+k+' (\\S+)','m'))?.[1])
const tests=[...unit.matchAll(/^[ \t]*ok \d+ - ([^\n]+)$/gm)].map(m=>m[1])
const simulation={total:number('tests'),passed:number('pass'),skipped:number('skipped'),failed:number('fail'),durationMs:number('duration_ms'),tests}
const cases=playwright.suites.flatMap(s=>s.specs.flatMap(k=>k.tests.map(t=>({
 file:s.title,test:k.title,status:t.results.at(-1).status,seconds:+(t.results.reduce((n,x)=>n+x.duration,0)/1000).toFixed(3),attempts:t.results.length,notes:t.annotations??[]
}))))
const {duration,expected,skipped,unexpected,flaky}=playwright.stats
const browser={duration,expected,skipped,unexpected,flaky,runner:'Playwright Chromium',cases}
const paths=['journey','recovery','service'].map(name=>{
 const root='output/playwright/'+name
 const poses=read(root+'/path.json')
 const images=readdirSync(root).filter(k=>k.endsWith('.png')).sort().map(image=>{
  const data=readFileSync(root+'/'+image)
  return {file:image,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')}
 })
 if(poses.length!==images.length||poses.some((p,i)=>p.name+'.png'!==images[i].file))throw Error('Image and state ledger disagree in '+name)
 if(name==='journey'&&(!poses.some(p=>p.timeline.masked&&p.timeline.static)||
  !poses.some(p=>p.timeline.offset===1&&p.timeline.ride&&p.timeline.view==='high')))throw Error('Missing projection states')
 if(name==='recovery'&&(!poses.some(p=>p.scans===1&&p.panel==='scan')||
  !poses.some(p=>p.audition.progress===1&&p.audition.signal==='sound')))throw Error('Missing scanner or sound comparison')
 if(name==='service'&&!poses.some(p=>p.services.flushing&&p.services.flushes===1))throw Error('Missing independent flush')
 if(name==='service'&&(!poses.some(p=>p.services.water&&p.services.flow===1)||
  new Set(poses.filter(p=>p.services.gap===1).map(p=>p.services.cooler)).size!==3))throw Error('Missing working service fixtures')
 if(name==='journey'&&!poses.some(p=>p.pod.phase==='travelling'&&p.pod.riding&&p.pod.gap===0))throw Error('Missing mid-transit sample')
 if(name==='journey'&&!poses.some(p=>p.body&&!p.avatar&&p.pitch< -1.27))throw Error('First-person feet were not checked')
 if(name==='recovery'&&(!poses.some(p=>p.seat==='BENCH-L'&&!p.transfer)||
  !poses.some(p=>p.body&&p.transfer?.pull>0&&p.transfer.pull<1)))throw Error('Missing bench or moving chair')
 if(name==='recovery'&&!poses.some(p=>p.body&&p.pad===1&&p.pitch< -.6))throw Error('Seated reach was not checked')
 if(name==='recovery'&&!poses.some(p=>p.body&&!p.seat&&p.panel==='terminal'&&p.target==='DESK-R3'&&p.camera[0]<p.pos.x-.12))throw Error('Rear signal review was not checked')
 if(name==='journey'&&!poses.some(p=>p.timeline.ride?.phase==='travelling'&&p.timeline.ride.gap===0&&p.pod.phase==='docked/open'&&p.seat))throw Error('Missing isolated replay sample')
 return {name,root,renderer:poses[0].graphics,checkpoints:poses.map(p=>p.name),zones:[...new Set(poses.map(p=>p.area))],rescues:Math.max(...poses.map(p=>p.rescues)),images}
})
const snapshots=readdirSync('tests/e2e/baseline/darwin').filter(f=>f.endsWith('.png')).sort()
const report={signature:buildId(),node:process.version,platform:process.platform,simulation,browser,paths,snapshots}
if(simulation.failed!==0||tests.length!==simulation.passed||simulation.passed!==simulation.total||!tests.length||!cases.length||cases.some(t=>t.status!=='passed')||paths.some(t=>t.rescues>0))throw Error('Test report requires a complete green suite')
writeFileSync('reports/test-results.json',JSON.stringify(report,null,2)+'\n')
console.log(simulation.passed+' component/route tests, '+cases.length+' browser checks and '+paths.flatMap(p=>p.images).length+' journey images')
