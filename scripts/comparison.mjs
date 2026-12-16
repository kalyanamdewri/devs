import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {pathToFileURL} from 'node:url'
import {chromium} from '@playwright/test'
import {PNG} from 'pngjs'

const read=name=>JSON.parse(readFileSync(name,'utf8'))
const source=read('research/shots.json')
const root='output/playwright/views'
const {signature,views,browser,renderer}=read(root+'/manifest.json')
const reviews=existsSync('reports/review.json')?read('reports/review.json'):{}
const limits=read('research/view-limits.json')
const indirect=new Set(Object.keys(limits).filter(k=>limits[k].indirect))
const cameras=Object.values(views)
const checked=new Set(cameras.map(c=>c.id))
const topics=['Silhouette and scale','Openings and partitions','Height and lens','Materials and light']
if(checked.size!==cameras.length)throw Error('Repeated camera ID')
for(const id of Object.keys(reviews))if(!checked.has(id))throw Error('Orphaned review '+id)
for(const id of checked){
 const fields=reviews[id]
 if(!limits[id]?.note?.trim())throw Error('Missing survey scope for '+id)
 if(!fields||topics.some(key=>!fields[key]?.trim()))throw Error('Incomplete camera review '+id)
}
function link(v){
 if(v.sourceId==='SUB')return 'reading.html#'+v.id
 const url=new URL(v.url)
 if(v.timecode){
  const [minutes,seconds]=v.timecode.split(':').map(Number)
  url.searchParams.set('t',String(minutes*60+seconds)+'s')
 }
 return url.href
}
const esc=v=>String(v).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const h=v=>'<span>'+esc(v)+'</span>'
const html=['<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Devs · Camera review</title><style>',
'*{box-sizing:border-box}body{margin:auto;padding:3.5vw;max-width:2150px;color:#eddcc4;background:#131311;font:15px/1.5 system-ui}header{max-width:74ch}h1,h2{font:normal 48px/1.12 Georgia;margin:8px 0 16px}h2{font-size:30px}header>b,span,small,dt{font:13px/1.5 monospace;color:#d6aa63}a{color:inherit;text-underline-offset:3px}a:hover{color:#ffd987}header div,p,dd{color:#c3bdae}nav{display:flex;gap:15px;flex-wrap:wrap;align-items:center;background:#131311f0;position:sticky;top:0;z-index:2;padding:12px 0;border-bottom:1px solid #575248}select,button{font:inherit;color:#ffe8c3;background:#282622;border:1px solid #675d50;padding:8px}article{scroll-margin-top:68px;padding:32px 0;border-bottom:1px solid #575248}.pair{display:grid;grid-template-columns:1fr 1fr;background:#080807;gap:2px}figure{margin:0;position:relative}figure img{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:contain}figure div{position:relative;overflow:hidden;min-height:0;aspect-ratio:var(--ratio);background:#080807;display:grid;place-items:center}figcaption{font:13px/1.5 monospace;background:#24221d;padding:8px 12px;letter-spacing:.09em}dl{display:grid;grid-template-columns:1fr 1fr;gap:13px 42px}dd{margin:5px 0}.meta{margin:.75em 0}a span{font-weight:500}img[hidden],figure p[hidden]{display:none}figure p{margin:0;max-width:38ch;padding:12px}.stack .pair{display:block}button{cursor:pointer}a.short{color:#c9b392;font-size:13px}article>div a{padding-right:10px} @media(max-width:700px){.pair,dl{display:block}article{scroll-margin-top:140px}dt{margin-top:16px}nav{gap:5px}}',
'</style><header><b>AMAYA    /    OPTICAL STUDIES</b><h1>Camera review</h1><p>'+Object.keys(views).length+' fixed views from the production browser build. The left-hand images are local study material and stay outside the public build. Each pair uses the same frame bounds, preserves both source aspect ratios and retains the full edges. Letterboxing marks differences in crop.</p>',
'<p>Where a frame is available only in a featurette, its cue remains in the ledger and a related still is shown here. Indirect comparisons constrain part of the composition or layout. They cannot establish hidden geometry. The browser shots on the right contain original geometry, materials, visitor and screen content.</p>',
'<div>'+esc(browser)+' · '+esc(renderer)+'</div></header>',
'<nav><select aria-label="Inspect a camera"><option value="">Select a view</option>'+Object.values(views).map((c,i)=>'<option value="'+c.id+'">'+String(i+1).padStart(2,'0')+'  '+esc(c.title)+'</option>').join('')+'</select><button>Stack views</button><a class="short" href="../research/reference-board.html">Frame index ↗</a><a class="short" href="../research/plan.svg">Floor plan ↗</a></nav>']
const rows=[]
for(const [i,c] of Object.values(views).entries()){
 const refs=c.refs.map(k=>source.find(s=>s.id===k))
 const a=refs.find(s=>s.local)
 if(!a)throw Error('No comparison source for '+c.id)
 const file=root+'/'+c.image
 if(c.sha256!==createHash('sha256').update(readFileSync(file)).digest('hex'))throw Error('Changed image '+file)
 const idx=String(i+1).padStart(2,'0')
 const method=indirect.has(c.id)?'INDIRECT':'SOURCE STUDY'
 const info=reviews[c.id]
 html.push('<article id="'+c.id+'" style="--ratio:'+c.aspect+'">'+h(idx+'   /   '+method)+'<h2>'+esc(c.title)+'</h2>',
  '<div class="pair"><figure><figcaption>'+esc(a.id)+'     /    REFERENCE ONLY</figcaption><div><img class="source" src="../research/'+a.local+'" alt="'+esc(a.observation)+'" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><p hidden>Local reference absent. Open the linked source below to inspect this angle.</p></div></figure>',
  '<figure><figcaption>'+esc(c.id.toUpperCase())+'   /   WEBGL 2</figcaption><div><a style="display:contents" href="../'+file+'"><img class="render" src="../'+file+'" alt="'+esc(c.title)+' rendered by the app"></a></div></figure></div>',
  '<div class="meta">'+refs.map(v=>'<a href="'+esc(link(v))+'">'+h(v.id+(v.timecode?' · '+v.timecode:'')+' ↗')+'</a>').join('')+' '+esc(a.creator)+' · '+c.width+' × '+c.height+' px · vertical '+c.fov+'° · High · '+c.exposure+' exposure · '+c.time+' s</div>',
  '<p>'+esc(c.fit)+' Camera ('+c.pos.join(', ')+') m towards ('+c.at.join(', ')+') m.</p>',
  info?'<dl>'+Object.entries(info).map(([k,v])=>'<div><dt>'+esc(k)+'</dt><dd>'+esc(v)+'</dd></div>').join('')+'</dl>':'','</article>')
 rows.push([c.id,a.id,a.local])
}
html.push('<script>const choose=document.querySelector("select"),mode=document.querySelector("button");const sync=()=>choose.value=location.hash.slice(1);choose.onchange=()=>location.hash=choose.value;addEventListener("hashchange",sync);sync();mode.onclick=()=>{mode.textContent=document.body.classList.toggle("stack")?"Pair views":"Stack views"}</script></html>')
mkdirSync('reports',{recursive:true})
const file='reports/comparison.html'
writeFileSync(file,html.join('\n'))
console.log(rows.length,'paired renders')
const out='output/playwright/scratch/pairs'
if(process.argv.includes('--inspect')){
 mkdirSync(out,{recursive:true})
 const browser=await chromium.launch()
 try{
  const page=await browser.newPage({viewport:{width:1520,height:930}})
  await page.goto(pathToFileURL(file).href)
  await page.addStyleTag({content:'nav{position:static!important}'})
  const verify=async(id,src)=>{
   const elem=page.locator('#'+id+' .'+src)
   const size=await elem.evaluate(img=>[img.naturalWidth,img.naturalHeight])
   if(!size[0])throw Error('Missing '+id+' '+src)
   const png=PNG.sync.read(await elem.screenshot())
   const hist=new Uint32Array(256)
   const {width:w,height:h,data:d}=png
   const k=Math.min(w/size[0],h/size[1])
   const dx=Math.ceil((w-size[0]*k)/2),dy=Math.ceil((h-size[1]*k)/2)
   for(let y=dy;y<h-dy;y++)for(let x=dx;x<w-dx;x++){
    const i=(y*w+x)*4
    hist[Math.round(.2126*d[i]+.7152*d[i+1]+.0722*d[i+2])]++
   }
   const q=p=>{let c=0;return hist.findIndex(n=>(c+=n)>=p*(w-2*dx)*(h-2*dy))}
   return {original:size,lumaP05:q(.05),lumaP50:q(.5),lumaP95:q(.95)}
  }
  const stats=[]
  for(const [id,ref,local] of rows){
   if(!existsSync('research/'+local)){console.log('Missing local study image',ref);continue}
   const node=page.locator('#'+id+' .pair')
   await node.evaluate(el=>el.scrollIntoView({block:'center'}))
   await node.screenshot({path:join(out,id+'.png')})
   const sourceHash=createHash('sha256').update(readFileSync('research/'+local)).digest('hex')
   if(sourceHash!==source.find(s=>s.id===ref)?.sha256)throw Error('Source image changed '+ref)
   stats.push({id,ref,sourceHash,captureHash:views[id].sha256,source:await verify(id,'source'),browser:await verify(id,'render')})
  }
  console.log(stats.length,'inspected pairs saved in local scratch')
  if(stats.length===rows.length)writeFileSync('reports/tonal-checks.json',JSON.stringify({signature,method:'BT.709 weights on display RGB from the two browser image elements. P05, P50, P95 in 0–255. Letterboxing excluded. Content and crop differences affect the distributions. No fidelity score.',stats},null,2)+'\n')
 }finally{await browser.close()}
}
function join(a,b){return a+'/'+b}
