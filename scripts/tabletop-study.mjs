// Local isolated projection study. Start npm run dev on 5178 first.
// PREFIX=table-direct- node scripts/tabletop-study.mjs
// INTEGRATED=1 PREFIX=table-film- node scripts/tabletop-study.mjs
import {devOrigin} from './ports.mjs'
import {chromium} from '@playwright/test'
import fs from 'node:fs'
import {launchOptions} from './renderer.mjs'
const shots=[
 ['past',false,0],['touch',false,.4667],['west',false,5.25],['clear',false,16],
 ['future',true,0],['pair',true,7.48],['cold',true,15.96],
 ['clamp',false,.467],['steel',false,.467],['plinth',true,.812],
]
const output='output/playwright/scratch',prefix=process.env.PREFIX??'table-'
const integrated=!!process.env.INTEGRATED
if(!/^[a-zA-Z0-9_-]+$/.test(prefix))throw Error('Use a filename prefix.')
const width=Number(process.env.W??1200),height=width/2
if(!Number.isInteger(height)||width<320||width>4000)throw Error('Use an even width between 320 and 4000 pixels.')
const picks=integrated?shots.slice(0,7):shots
for(const id of process.argv.slice(2))if(!picks.some(s=>s[0]===id))throw Error('Unknown camera '+id)
fs.mkdirSync(output,{recursive:true})
const browser=await chromium.launch(launchOptions)
try{
 const page=await browser.newPage({viewport:{width,height}})
 const problems=[]
 page.on('pageerror',e=>problems.push(String(e)))
 page.on('console',m=>{if(['error','warning'].includes(m.type()))problems.push(m.text())})
 // An empty HTML document at the same origin as the local Vite modules.
 await page.route('**/tabletop-study.html',route=>route.fulfill({contentType:'text/html',body:
  '<!doctype html><body style="margin:0;background:black"></body>'}))
 await page.goto(devOrigin+'/tabletop-study.html')
 const prep=await page.evaluate(async integrated=>{
  const {buildTabletop}=await import('/src/world/tabletop.ts')
  const {pendulum}=await import('/src/systems/timeline.ts')
  const {studio}=await import('/src/visual/materials.ts')
  const {disposeTree}=await import('/src/visual/kit.ts')
  // Use the same Three build that Vite resolved for the tabletop module.
  const script=performance.getEntriesByType('resource').find(s=>s.name.includes('/deps/three.js'))
  if(!script)throw Error('Expected a local Three.js module from the Vite dev server.')
  const T=await import(script.name)
  const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
  document.body.append(renderer.domElement)
  renderer.setSize(innerWidth,innerHeight)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.03
  const env=studio()
  const film=integrated?new (await import('/src/systems/projection.ts')).Projection():undefined
  const stage=film?.scene??new T.Scene(),eye=new T.PerspectiveCamera(31,2,.02,40)
  const table=integrated?undefined:buildTabletop(stage)
  stage.environment=env
  const view=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,.01,2)
  ortho.position.set(0,0,1)
  if(film){
   film.quality('High',Math.min(4,renderer.capabilities.maxSamples))
   view.add(new T.Mesh(new T.PlaneGeometry(2,2),film.screen))
  }
  const capture=([id,future,t])=>{
   renderer.info.autoReset=false
   renderer.info.reset()
   if(film){
    film.select(future?'future':'past')
    film.timeline.automatic=true
    film.seek(t)
    film.frame(renderer,true)
    const calls=renderer.info.render.calls
    film.frame(renderer,true)
    film.frame(renderer,false)
    if(renderer.info.render.calls!==calls)throw Error('Repeated or hidden frame ran the tabletop pass again.')
    renderer.render(view,ortho)
   }else{
    table.update(pendulum(t,future),future,t)
    eye.position.set((future?-1:1)*(1.28-.64*Math.sin(t*.29)),future?1.67:1.06,3.46)
    eye.lookAt(0,.69,0)
    if(id==='clamp'){eye.position.set(.27,1.41,.82);eye.lookAt(0,1.34,.225)}
    if(id==='steel'){eye.position.set(.58,.49,.993);eye.lookAt(0,.362,0)}
    if(id==='plinth'){eye.position.set(-.52,.439,1.12);eye.lookAt(.04,.189,0)}
    renderer.render(stage,eye)
   }
   return {id,tris:renderer.info.render.triangles,draws:renderer.info.render.calls,renderer:renderer.getContext().getError()}
  }
  const release=()=>{
   if(film){
    view.children[0].geometry.dispose()
    film.dispose()
   }else{
    table.dispose()
    disposeTree(stage)
   }
   env.dispose()
   renderer.dispose()
  }
  // Project the shared environment once before measuring frame costs.
  const prep=capture(['warmup',false,0])
  window.tableStudy={capture,release}
  return prep
 },integrated)
 console.log(prep)
 if(prep.renderer||problems.length)throw Error(problems.join('\n').slice(0,2200)||'WebGL error '+prep.renderer)
 for(const shot of picks){
  if(process.argv.length>2&&!process.argv.slice(2).includes(shot[0]))continue
  const info=await page.evaluate(s=>window.tableStudy.capture(s),shot)
  console.log(info)
  if(info.renderer||problems.length)throw Error(problems.join('\n').slice(0,2200)||'WebGL error '+info.renderer)
  await page.screenshot({path:output+'/'+prefix+shot[0]+'.png'})
 }
 await page.evaluate(()=>window.tableStudy.release())
 if(problems.length)throw Error(problems.join('\n').slice(0,2200))
}finally{await browser.close()}
