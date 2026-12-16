import {readFileSync as read, writeFileSync as write, existsSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {addReading} from './reading.mjs'
const readData=name=>JSON.parse(read('research/'+name+'.json'))
const {sources,records}=readData('architecture-evidence')
const shots=[...records,...readData('instrument-evidence'), ...readData('instrument').anchors,...readData('grove-evidence'),...readData('visitor-evidence')]
addReading(sources,shots)
// Keep measurements in the project interpretation field. The still, by
// itself, does not establish world dimensions or the shape of hidden parts.
const measurements={
 VIS03:'The spacing of 36 centres favours two alternating radii. A 32-position layout per side gives 2.94 px RMS in a 1,024 px wide still. The inferred bottom of the opening misses by about 69 px.',
 DOCK15:'The two glass lines now inform their own fit. At the outer gate their 1.50 m spacing gives 5.37 px RMS in 2,000 px. The pair of lamp centres supports a recess near half a metre. The red state is visible. Its cause is uncertain.',
 BENCH:'The east-facing sightline fits openings and cushions. The base is 2.5 px left of the observed centre in a 1,600 px photograph. Neither the room nor the total length is fixed by this view.',
 GR02H:'The same image as GR02 at a higher resolution. Twenty-five distinct traces and two possible overlaps suggest 27 posts. Their depths and split locations are estimates. Setting the grove farther back exposes the grass around them. The 74 m walk is inferred.',
 GR06:'The close study uses three centres. Two posts partly overlap and the apparent spacing depends strongly on the viewing angle.',
 C02:'The six visible pin centres fit two braced bays with 3.61 px RMS error. The same docks support two visual interpretations. Purpose and construction of the long enclosure remain unknown. G lets you compare them.',
 DESK22:'Two four-desk banks on the west. The east equipment cases are a separate group. Their six horizontal centres fit to 4.03 px RMS at 2,500 px. Position in depth and the far desk count are less certain.',
 C08:'A second square is visible through the right aperture. The east table was shifted 1.41 m towards the aisle to clear the overlapping openings on two trial lenses. Width at the second square remains uncertain. The table location is inferred.',
 C09:'The louvres, farther glass and dock inform the lens. The nearer vertical lines remain too far apart. Their faint central bond and the depth of both shutters are inferred.',
 GR10:'Seven side fin heads, with five interior heads checked separately at 12.06 px RMS across a 2,554 px frame. The ground rise and roof depth are fitted.',
 GR07:'The lower opening and slot share a sloping return. Four fin feet held out of the lens fit give 4.90 px RMS across a 1,400 px frame.',
 PROJ07:'An estimated 1.18 m seat pitch gives 838 px between the two axes against about 832 px in a 1,880 px frame. Other layouts could produce the same spacing.',
 PROJ00:'Checking the tilted picture edges at a second lens gives 1.93 px RMS on reserved points. This does not establish wall positions.'
}
const ids=new Set()
const seen=new Map()
const variants={ART02:'ART10',GR01:'GR02',GR02H:'GR02',FX30:'GR02',FX35:'FX33', 'POD-C':'VP02'}
for(const s of shots){
 if(ids.has(s.id))throw Error('Duplicated '+s.id)
 ids.add(s.id)
 const src=sources.find(t=>t.url===s.url)
 if(src)s.sourceId=src.id
 else sources.push({id:s.sourceId,url:s.url,creator:s.creator,type:s.type,rights:s.rights,observation:'Inspected as reference for '+s.objects.join(', ')+'.'})
 if(s.local && existsSync('research/'+s.local)){
  const sha=createHash('sha256').update(read('research/'+s.local)).digest('hex')
  if(s.sha256&&s.sha256!==sha)throw Error('Mismatched local reference '+s.id)
  if(seen.has(sha))throw Error('Duplicate '+s.id+' / '+seen.get(sha))
  seen.set(sha,s.id)
 }
 if(measurements[s.id])s.interpretation=measurements[s.id]
 if(s.id==='VIS03')s.objects.push('THRESHOLD')
 if(s.id==='VIS01')s.objects.push('PROJECTOR')
 s.variantOf=variants[s.id]||null
 s.counted=Boolean((s.local||s.timecode)&&!s.variantOf&&s.id!=='DG01'&&!s.id.startsWith('CON')&&!['FX47','MODEL11','FX05'].includes(s.id))
}
if(new Set(sources.map(s=>s.id)).size!==sources.length)throw Error('Source identity conflict')
for(const [file,value] of Object.entries({sources,shots}))write('research/'+file+'.json',JSON.stringify(value,null,2)+'\n')
const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const labels=[...new Set(shots.flatMap(s=>s.objects))].sort()
const n=shots.filter(s=>s.counted).length
write('research/reference-board.html',`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Devs · Frame index</title>
<style>*{box-sizing:border-box}body{margin:0;padding:4vw;color:#e8dfcb;background:#151512;font:15px/1.5 system-ui}h1{font:normal clamp(40px,6vw,82px)/1.08 Georgia;margin:0.3em 0}h2,b{font:12px monospace;letter-spacing:.13em;color:#d9ac6e}header{max-width:62ch}nav{position:sticky;z-index:1;top:0;background:#151512ed;padding:14px 0;display:flex;gap:8px;flex-wrap:wrap}input,select{background:#24241f;color:inherit;border:1px solid #6d6554;padding:10px}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:2.1vw}article{border-top:1px solid #615541;padding-bottom:14px}a{color:#e8bd81;text-underline-offset:4px;overflow-wrap:anywhere}small{display:block;color:#b9afa0;margin:10px 0}img{width:100%;height:clamp(200px,18vw,400px);object-fit:contain;background:#0c0c0c}p{margin:.6em 0}</style>
<header><b>DEVS / FIELD NOTES &nbsp; 01</b><h1>Frame index</h1>${n} distinct visual references under a conservative count. Angles, process images and alternate states are tracked separately. Subtitle observations cite physical file lines and are excluded from the visual count. <a href="../reports/reading.html">Read the spatial audit</a>. The links open the original publications. No remote media loads automatically. Times refer to the public FX featurettes.</header>
<nav><select aria-label="Area"><option value="">All spaces</option>${labels.map(l=>'<option>'+l+'</option>').join('')}</select><input placeholder="Search observations" aria-label="Search"><output></output></nav>
<main>${shots.map(s=>`<article data-tags="${s.objects.join(' ')}"><h2>${s.id} &nbsp; / &nbsp; ${s.objects.join(' · ')}</h2><p>${esc(s.observation)}</p>${measurements[s.id]?`<p>Model study · ${esc(s.interpretation)}</p>`:''}<small>${esc(s.status)} · ${esc(s.confidence)} confidence${s.variantOf?' · alternate of '+s.variantOf:''}<br>${esc(s.conflicts.join(' '))}</small><a href="${s.sourceId==='SUB'?'../reports/reading.html#'+s.id:esc(s.url)}${s.timecode?'&t='+(Number(s.timecode.slice(0,2))*60+Number(s.timecode.slice(-2)))+'s':''}">${s.sourceId} / ${esc(s.image)}</a><small>${esc(s.creator)} · ${esc(s.rights)}</small></article>`).join('')}</main>
<script>function update(){let n=0;for(const el of document.querySelectorAll("article")){el.hidden=!el.dataset.tags.includes(document.querySelector("select").value)||!el.textContent.toLowerCase().includes(document.querySelector("input").value.toLowerCase());if(!el.hidden)n++}document.querySelector('output').value=n+' records'}document.addEventListener('input',update);update()</script></html>`)
console.log({sources:sources.length,records:shots.length,distinct:n,verifiedLocal:seen.size})
