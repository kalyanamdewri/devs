import {readFileSync,writeFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
const read=file=>JSON.parse(readFileSync(file,'utf8'))
const results=read('reports/test-results.json')
const titles={
 '09c-section':'A shell with the stated thickness','09d-evidence':'What the episode establishes','01b-flush':'Separate side fixture',
 '12b-signal':'Recovering the sound','12c-blank':'Projection off and playback held','13b-horizon':'End of the alternative signal',
 '14c-offset':'One second ahead in the recorded ride','02c-code':'Code and held value',
 '02d-listen':'The contact comparison','03b-slice':'Checking a missing section','03b-span':'Beyond the sample',
 '01-basin':'Water at the basin','02-center':'Opening the middle bay','03-left':'Left bay after handoff',
 '06-west-door':'West opening from the desk aisle','07-cross-aisle':'Through the well to the east door',
 '04-right':'Right cooler','05-rear-aisle':'Back in the rear aisle',
 '01-trail':'The redwood path','01b-looking-down':'Looking down in first person',
 '02-visitor':'Third-person approach','03-bunker':'Entrance recess',
 '04-locked':'Closed threshold','05-vestibule':'Entrance gallery','06-board':'Boarding the carrier',
 '07-continuous-trip':'Between the docks','07b-side':'Exterior view of the ride','08-docked':'Inner berth','09-arrival':'First sight of the well',
 '09b-plan':'Position on the floor plan','10-inspect':'Computer study','11-scanner':'Scanning bay',
 '12-past':'Scripted replay','13-clear':'Seeking the final frame','14-future':'An alternate release',
 '14b-crossing':'Your last crossing',
 '15-seated':'Left seat','15b-right':'Right seat','15c-portrait':'Portrait viewport',
 '16-return':'Return crossing, ready','16b-side':'Through the gap in reverse','17-outside':'Back in the clearing',
 '01-after-reload':'Arrival after resuming in transit','01b-window-seat':'Resting on the window seat',
 '01c-chair':'Drawing out the chair','02-review':'Holding the channel trace',
 '02b-sideways':'Review on a landscape phone','03-station':'Workstation seat',
 '03a-hand':'Hand at the touchpad','03b-sample':'Section through the sample','03b-station':'The held channel from the other side',
 '03c-reflection':'Washroom','03d-refreshment':'Pantry','04-second-return':'Fourth crossing complete'
}
const shots=[]
const fmt=n=>String(Math.abs(n)<.005?'0.00':n.toFixed(2))
for(const path of results.paths){
 const poses=read(path.root+'/path.json')
 if(poses.length!==path.images.length)throw Error('Incomplete route '+path.name)
 for(const [i,p] of poses.entries()){
  const img=path.images[i],file=path.root+'/'+img.file
  if(!titles[p.name]||p.name+'.png'!==img.file||createHash('sha256').update(readFileSync(file)).digest('hex')!==img.sha256)
    throw Error('Invalid evidence at '+p.name)
  const shot={
   id:p.name,title:titles[p.name],walk:path.name==='journey'?'Full visit':path.name==='service'?'Rear rooms':'Recovery run',
   image:'../'+file,log:'../'+path.root+'/path.json',
   view:p.side?'Crossing camera':p.third?'Third person':'First person',
   portrait:p.viewport[1]>p.viewport[0],display:p.viewport.join(' × ')+' · '+p.settings.quality,
   xyz:[p.pos.x,p.pos.y,p.pos.z].map(fmt).join('   ')+' m',
   position:p.area.toLowerCase(),distance:p.distance.toFixed(1)+' m',
   pod:(p.pod.riding?'Aboard · ':'')+p.pod.phase,
   time:p.seconds.toFixed(2)+' s',
   seat:p.seat||'Standing',rescues:p.rescues
  }
  shots.push(shot)
 }
}
if(shots.length!==Object.keys(titles).length)throw Error('Missing frames')
const page=`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Amaya · Walking record</title>
<meta name="viewport" content="width=device-width,initial-scale=1"><style>
:root{color-scheme:dark;--warm:#e9b982;--muted:#a39c90;--line:#3a3831}
*{box-sizing:border-box}body{margin:auto;max-width:1760px;background:#121311;color:#eee9dd;padding:clamp(15px,3.8vw,56px);font:15px/1.5 system-ui}header,nav,footer,.bar{display:flex;gap:18px;align-items:center;flex-wrap:wrap}header,footer{justify-content:space-between}
a{color:inherit;text-underline-offset:4px}header a,footer a{font-size:13px;color:#c3bdb2}button,select{font:inherit;border:1px solid #49463d;background:transparent;color:inherit;padding:8px 13px;cursor:pointer}select{max-width:100%;font-size:14px;background:#141513}button:hover,a:hover,button:focus-visible{color:var(--warm)}
main{display:grid;grid-template-columns:minmax(0,1fr) minmax(265px,22%);gap:clamp(20px,3vw,55px);align-items:center;margin:24px auto}h1{font:normal clamp(36px,4vw,60px)/1.08 Georgia;margin:8px 0 12px;letter-spacing:-.025em}h2{font:normal 30px/1.14 Georgia;margin:7px auto 22px}p{max-width:83ch;color:#b6b2a7;margin:0 0 20px}
b,small,#route,dt{font:12px/1.5 ui-monospace,monospace;letter-spacing:.12em;text-transform:uppercase;color:var(--warm)}small{letter-spacing:.045em}dl{margin:12px 0 18px}dl div{display:flex;justify-content:space-between;align-items:baseline;border-top:1px solid var(--line);padding:8px 0}dt{font-size:11px;color:var(--muted);letter-spacing:.04em}dd{font-size:13px;font-variant-numeric:tabular-nums;text-align:right;margin:0;white-space:pre}figure{margin:0;min-width:0}#frame{display:block;width:100%;height:100%;object-fit:contain}#full{display:block;aspect-ratio:16/9;background:#080907;max-height:68vh;width:100%}
#strip{display:flex;overflow-x:auto;gap:8px;min-width:0;padding:8px 0 13px;scrollbar-color:#585147 #141513}#strip button{position:relative;border:1px solid transparent;padding:1px;line-height:0;opacity:.61}#strip img{width:123px;height:70px;object-fit:contain;background:#000}#strip button[aria-current=true],#strip button:hover{opacity:1;border-color:var(--warm)}#strip span{position:absolute;bottom:4px;left:4px;background:#151411da;padding:2px 4px;font:11px monospace}.bar{gap:7px}.bar b{min-width:72px;padding-left:6px}footer{border-top:1px solid var(--line);margin-top:24px;padding-top:17px;color:#a8a498;font-size:13px}
@media(max-width:950px){main{display:flex;flex-direction:column;align-items:stretch;gap:12px}aside{order:2}h2{font-size:24px;margin:5px 0}dl{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:0 17px}header nav{gap:10px}.bar select{max-width:54vw}dd{font-size:12px}}@media(max-width:600px){#full.tall{aspect-ratio:390/844;max-height:52vh}dl{display:block}header{gap:8px}main{margin:14px 0}p{font-size:14px}.bar{gap:5px}.bar select{width:100%;max-width:100%;order:3}}
</style></head><body><header><b>Amaya &nbsp; / &nbsp; Field record</b><nav><a href="comparison.html">Camera review</a><a href="../research/plan.svg">Floor plan</a><a href="test-results.json">Test results</a></nav></header>
<h1>Walking the facility</h1><p>Three visits captured with keyboard and pointer input on the production build. The first follows the full route. The second resumes a saved crossing, checks the workstations and service bays, then completes three further crossings. The third follows the west aisle to use the basin and side fixture and open all three coolers. All three runs kept collision enabled and finished without a rescue reset.</p>
<div class="bar"><button id="prev" aria-label="Previous checkpoint">←</button><button id="next" aria-label="Next checkpoint">→</button><b id="index"></b><select aria-label="Select a checkpoint" id="jump"></select></div>
<main><figure><a id="full" title="Open original PNG"><img id="frame" alt=""></a><div id="strip" aria-label="Checkpoints"></div></figure>
<aside><small id="route"></small><h2 id="name" aria-live="polite"></h2><dl id="data"></dl><a id="log">Open position log ↗</a></aside></main>
<footer>Time is simulation time within the current load. Positions are sampled immediately before each capture. Walking distance excludes capsule travel.<a href="../research/reference-board.html">Production references</a></footer>
<script>
const shots=${JSON.stringify(shots).replaceAll('<','\\u003c')},el=id=>document.getElementById(id)
let current=0
const buttons=[]
shots.forEach((s,i)=>{
 const button=document.createElement('button'),image=new Image(),badge=document.createElement('span')
 image.src=s.image;image.alt='';button.title=s.title;button.setAttribute('aria-label',s.title);badge.textContent=String(i+1).padStart(2,'0')
 button.append(image,badge);button.onclick=()=>move(i);buttons.push(button);el('strip').append(button)
 el('jump').add(new Option(s.walk+' · '+s.title,i))
})
function move(i){
 const next=shots[(i+shots.length)%shots.length]
 if(location.hash.slice(1)!==next.id)location.hash=next.id
 draw()
}
function draw(){
 const i=current=Math.max(shots.findIndex(s=>s.id===location.hash.slice(1)),0),s=shots[i]
 for(const [k,v] of Object.entries({name:s.title,route:s.walk+' / '+s.position,index:String(i+1).padStart(2,'0')+' / '+shots.length}))el(k).textContent=v
 el('full').classList.toggle('tall',s.portrait);el('log').href=s.log;el('full').href=el('frame').src=s.image;el('frame').alt=s.title;el('jump').selectedIndex=i
 buttons.forEach((b,j)=>b.setAttribute('aria-current',String(i===j)))
 const strip=el('strip'),button=buttons[i]
 strip.scrollLeft+=button.getBoundingClientRect().left-strip.getBoundingClientRect().left-(strip.clientWidth-button.clientWidth)/2
 el('data').replaceChildren()
 for(const [key,v] of Object.entries({'Elapsed':s.time,'Walked':s.distance,'XYZ':s.xyz,'Camera':s.view,'Capsule':s.pod,'Posture':s.seat,'Viewport':s.display})){
 const row=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd')
 dt.textContent=key;dd.textContent=v;row.append(dt,dd);el('data').append(row)
 }
}
el('jump').onchange=e=>move(e.target.selectedIndex)
el('prev').onclick=()=>move(current-1);el('next').onclick=()=>move(current+1)
addEventListener('keydown',e=>{if(e.target.tagName==='SELECT'||e.metaKey||e.altKey||e.ctrlKey)return;if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();move(current+(e.key==='ArrowRight'?1:-1))}})
addEventListener('hashchange',()=>{if(shots[current].id!==location.hash.slice(1))draw()});draw()
</script></body></html>`
writeFileSync('reports/walk.html',page+'\n')
console.log(shots.length,'verified screenshots with route states')
