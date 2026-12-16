/** A secondary build of the same application for opening directly on disk.
 * Resolve only the two asset lookups owned by this project. Leave fetch,
 * URL, file import, browser storage and the HTTP build completely untouched. */
import assert from 'node:assert/strict'
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {build} from 'vite'
import {inspectSite,digest,MiB} from './asset-check.mjs'

const {data,files,signature}=inspectSite('dist')
// A coherent static bundle can still have come from the previous checkout.
// Check the bytes Vite would emit now, including entry, CSS and fonts.
const site=await build({logLevel:'error',build:{write:false}})
const expected=new Set([...data.keys()].filter(s=>s.startsWith('assets/')||s==='index.html'))
for(const item of [site].flat().flatMap(part=>part.output)){
 const name=item.fileName
 assert.ok(expected.delete(name),'Build the current static app first. Missing '+name)
 const bytes=item.type==='chunk'?item.code:item.source
 assert.equal(digest(data.get(name)),digest(bytes),'Source differs from static app at '+name)
}
assert.equal(expected.size,0,'Stale files in dist')
function once(text,needle,replace){
 assert.equal(text.split(needle).length,2,'Missing or repeated injection site '+needle)
 return text.replace(needle,()=>replace)
}
const loader=`
const dataNode=document.getElementById('embedded-assets')
const assets=JSON.parse(dataNode.textContent)
dataNode.remove()
const urls=new Map()
export function embeddedURL(key){
 if(urls.has(key))return urls.get(key)
 if(!Object.hasOwn(assets,key))throw Error('Missing embedded file '+key)
 const [mime,encoded]=assets[key]
 const chars=atob(encoded)
 const bytes=new Uint8Array(chars.length)
 for(let i=0;i<chars.length;i++)bytes[i]=chars.charCodeAt(i)
 const url=URL.createObjectURL(new Blob([bytes],{type:mime}))
 urls.set(key,url)
 delete assets[key]
 return url
}
addEventListener('pagehide',e=>{
 if(e.persisted)return
 urls.forEach(url=>URL.revokeObjectURL(url))
 urls.clear()
})`
const linked=[]
const entry=await build({
 configFile:false,base:'./',publicDir:false,logLevel:'warn',
 plugins:[{
  name:'embedded-assets',enforce:'pre',
  resolveId:id=>id==='virtual:embedded-assets'?'\0virtual:embedded-assets':null,
  load:id=>id==='\0virtual:embedded-assets'?loader:null,
  transform(code,id){
   if(id.endsWith('/src/visual/local.ts')){
    linked.push('materials')
    code=once(code,'new URL(root+file,document.baseURI).href','embeddedURL(file)')
   }else if(id.endsWith('/src/experience.ts')){
    linked.push('ledger')
    code=once(code,"new URL('ledger.json',document.baseURI)","embeddedURL('ledger.json')")
    code=once(code,'See the source ledger and license folder for credits.','Open the bundled notices below for details.')
   }else return null
   return `import {embeddedURL} from 'virtual:embedded-assets'\n`+code
  }
 }],
 build:{target:'es2022',write:false,minify:true,cssCodeSplit:false,
  lib:{entry:'src/main.ts',formats:['es'],fileName:'walk'},
  rolldownOptions:{output:{codeSplitting:false}}}
})
assert.deepEqual(linked.sort(),['ledger','materials'])
const output=[entry].flat().flatMap(x=>x.output)
const chunk=output.find(item=>item.type==='chunk')
const style=output.find(item=>item.fileName.endsWith('.css'))
assert.ok(chunk&&style&&output.length===2,'Expected one inline entry and one stylesheet')
assert.deepEqual([...chunk.imports,...chunk.dynamicImports],[])
assert.doesNotMatch(chunk.code,/<\/script/i)
const css=style.source.toString()
assert.doesNotMatch(css,/<\/style|@import/i)
assert.equal([...css.matchAll(/url\(/g)].length,2)
for(const f of files.filter(f=>f.type==='font/woff2'))assert.ok(css.includes(data.get(f.path).toString('base64')))
const icon='data:image/svg+xml;base64,'+data.get('cube.svg').toString('base64')
const assets={},notices=[]
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
for(const f of files){
 const bytes=data.get(f.path)
 if(f.category==='stream'||f.path==='ledger.json')assets[f.path]=[f.type,bytes.toString('base64')]
 if(f.category==='notice'||f.category==='metadata'){
  const view=f.type==='application/json'?JSON.stringify(JSON.parse(bytes),null,2):bytes.toString()
  notices.push(`<details><summary>${escape(f.path)}</summary><pre>${escape(view)}</pre></details>`)
 }
}
const disclosures=`<details id="notices"><summary>Bundled credits and licenses</summary>${notices.join('')}</details>`
const extraStyle=`#notices summary{color:var(--gold);cursor:pointer;padding:9px 0}
#notices details{margin-left:14px}#notices pre{white-space:pre-wrap;overflow-wrap:anywhere;
font:12px/1.6 var(--mono);color:var(--muted);user-select:text}`
const source=readFileSync('index.html','utf8')
const bootstrap=source.match(/<script type="module">[\s\S]*?<\/script>/g)
assert.equal(bootstrap?.length,1)
assert.ok(bootstrap[0].includes("import('./src/main.ts')"))
const inline=`<script id="embedded-assets" type="application/json">${JSON.stringify(assets)}</script>
 <script type="module">${chunk.code}</script>`
let html=once(source.replaceAll('./cube.svg',icon),'</head>',`<style>${css}\n${extraStyle}</style>\n</head>`)
const caption='<p id="credits-info" class="note"></p>'
html=once(html,caption,caption+'\n    '+disclosures)
html=once(html,bootstrap[0],inline)
assert.doesNotMatch(html,/<(?:script|img|link)\b[^>]*\b(?:src|href)="(?!data:)/i)
const bytes=Buffer.from(html)
const path='release/devs-v3-play.html'
mkdirSync('release',{recursive:true})
writeFileSync(path,bytes)
const manifest={path,sha256:digest(bytes),bytes:bytes.length,staticBuild:signature,
 note:'Separate single-file bundle from the same checkout. Static timings cover the HTTP build.',
 includes:files.filter(f=>!f.path.startsWith('assets/')||f.type==='font/woff2').filter(f=>f.path!=='index.html').map(f=>({path:f.path,sha256:f.sha256}))}
writeFileSync('release/devs-v3-play.json',JSON.stringify(manifest,null,2)+'\n')
console.log(path,(bytes.length/MiB).toFixed(2)+' MiB',manifest.sha256)
