// Start npm run dev on 5178 first. Requires FFmpeg with libvpx-vp9.
// PREFIX=review node scripts/projection-check.mjs
import {devOrigin} from './ports.mjs'
import {chromium} from '@playwright/test'
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {PNG} from 'pngjs'
import {launchOptions} from './renderer.mjs'
import {digest} from './asset-check.mjs'

// This is a developer fixture that isolates the real importer and shader.
// Bind the result to their source bytes without claiming a static-site run.
const inputHashes=()=>Object.fromEntries([
 'scripts/projection-check.mjs','src/systems/projection.ts','src/systems/media.ts',
 'src/systems/timeline.ts','src/visual/reconstruction.ts','src/visual/spill.ts','package-lock.json'
].map(f=>[f,digest(fs.readFileSync(f))]))
const inputs=inputHashes()

const label=process.env.PREFIX??'review'
if(!/^[A-Za-z0-9_-]+$/.test(label))throw Error('Choose a simple label.')
const out='output/playwright/scratch/projection-check/'+label
fs.mkdirSync(out,{recursive:true})
const levels=[0,8,16,24,32,48,64,80,96,112,128,144,160,192,224,255]
const W=720,H=360,border=6
const cases=[['normal',320,240],['wide',1080,360],['portrait',480,720],['screen',720,360],['hd',640,360]]
// Tolerances in 8-bit digital counts. The video encodes restricted-range
// YUV. Quantization can be amplified by the slope of the display curve.
const tolerance={edgePixels:1,decodedPeak:3,displayPeak:6,displayMean:2.5}
const issues=[],rows=[],origin=devOrigin
const ffmpeg=args=>execFileSync('ffmpeg',args,{encoding:'utf8'})
const encoders=ffmpeg(['-hide_banner','-encoders'])
if(!encoders.includes('libvpx-vp9'))throw Error('This test requires FFmpeg with libvpx-vp9.')
function source(name,width,height,mp4){
 const img=new PNG({width,height})
 // A light border lets measurements locate both edges even at black.
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const frame=x<border||x>=width-border||y<border||y>=height-border
  const band=Math.floor((x-border)*levels.length/(width-2*border))
  const c=frame?224:levels[band]
  img.data.writeUInt32BE(c*0x01010100+255,(x+y*width)*4)
 }
 const base=out+'/'+name
 fs.writeFileSync(base+'.png',PNG.sync.write(img))
 const encode=['-loglevel','error','-y','-loop','1','-framerate','24','-i',base+'.png','-t','1','-an',
   '-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709','-colorspace','bt709','-color_trc','iec61966-2-1',
   '-color_primaries','bt709','-pix_fmt','yuv420p','-threads','2']
 ffmpeg([...encode,'-c:v','libvpx-vp9','-lossless','1',base+'.webm'])
 if(mp4)ffmpeg([...encode,'-c:v','libx264','-profile:v','baseline','-crf','8','-movflags','+faststart',base+'.mp4'])
 return base
}
function profile(data,centers){
 const raw=PNG.sync.read(data)
 if(raw.width!==W||raw.height!==H)throw Error('Unexpected render size')
 const px=(x,y,c=1)=>raw.data[4*(y*W+x)+c]
 const range=(length,at)=>{
  const hits=Array.from({length},(_,i)=>i).filter(i=>at(i)>64)
  if(!hits.length)throw Error('Cannot find the light test border.')
  return [hits[0],hits.at(-1)+1]
 }
 const [x0,x1]=range(W,x=>px(x,H/2)),[y0,y1]=range(H,y=>px(W/2,y))
 const rgb=centers.map(x=>[0,1,2].map(channel=>{
  let sum=0
  for(let a=-2;a<=2;a++)for(let b=-2;b<=2;b++)sum+=px(x+a,H/2+b,channel)
  return Math.round(sum/25)
 }))
 return {bounds:[x0,y0,x1,y1],rgb}
}
const browser=await chromium.launch(launchOptions)
try{
 const page=await browser.newPage({viewport:{width:W,height:H}})
 page.on('pageerror',err=>issues.push(String(err)))
 page.on('console',m=>{if(m.type()==='error')issues.push(m.text())})
 await page.route('**/*',route=>{
  const url=new URL(route.request().url())
  if(url.origin!==origin){issues.push('Unexpected URL '+url.href);return route.abort()}
  if(url.pathname==='/projection-check.html')return route.fulfill({contentType:'text/html',body:
    '<!doctype html><body style="margin:0"><input type="file" hidden></body>'})
  return route.continue()
 })
 await page.goto(origin+'/projection-check.html')
 const supportsH264=await page.evaluate(async()=>{
  const {Projection}=await import('/src/systems/projection.ts')
  const resource=performance.getEntriesByType('resource').find(s=>s.name.includes('/deps/three.js'))
  if(!resource)throw Error('Expected Three.js on the local Vite server.')
  const T=await import(resource.name)
  const film=new Projection()
  const renderer=new T.WebGLRenderer({antialias:false,preserveDrawingBuffer:true})
  renderer.setSize(innerWidth,innerHeight)
  renderer.toneMapping=T.ACESFilmicToneMapping
  renderer.toneMappingExposure=1.03
  document.body.append(renderer.domElement)
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,.01,2)
  cam.position.z=1
  // Orthographic viewing removes perspective from the measurement. All
  // fitting, texture transfer and clarity code is the actual screen shader.
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),film.screen)
  scene.add(quad)
  window.projectRamp=async({width,height,centers})=>{
   const media=await film.media.load(document.querySelector('input').files[0])
   film.select('local')
   film.timeline.setClarity(1)
   film.play(false)
   const v=media.video
   film.seek(.375)
   if(v?.seeking)await new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>reject(Error('Video seek timed out.')),5000)
    v.addEventListener('seeked',()=>{clearTimeout(timer);resolve()},{once:true})
   })
   await new Promise(requestAnimationFrame)
   film.tick(0,true,0)
   film.frame(renderer,true)
   renderer.render(scene,cam)
   if(renderer.getContext().getError())throw Error('WebGL failed')
   if(film.timeline.resolution!==1||film.timeline.automatic||film.timeline.reel!=='local')throw Error('Manual local playback unavailable')
   const encoded=renderer.domElement.toDataURL().split(',')[1]
   // Check the browser decode separately from any shader transfer error.
   const canvas=document.createElement('canvas')
   canvas.width=width;canvas.height=height
   const ctx=canvas.getContext('2d',{willReadFrequently:true,colorSpace:'srgb'})
   ctx.drawImage(v??media.image,0,0)
   const row=ctx.getImageData(0,height/2,width,1).data
   const decoded=centers.map(x=>Array.from(row.slice(x*4,x*4+3)))
   const seconds=v?.currentTime
   return {encoded,decoded,seconds}
  }
  window.finishTest=()=>{film.remove();quad.geometry.dispose();film.dispose();renderer.dispose()}
  return !!document.createElement('video').canPlayType('video/mp4; codecs="avc1.42c01e"')
 })
 const mp4=supportsH264&&encoders.includes('libx264 ')
 const codecs=mp4?['png','webm','mp4']:['png','webm']
 console.log('H.264 '+(mp4?'enabled':!supportsH264?'unavailable in browser':'libx264 unavailable'))
 for(const [name,width,height] of cases){
  const base=source(name,width,height,mp4)
  const scale=Math.min(W/width,H/height)
  const left=(W-width*scale)/2,top=(H-height*scale)/2
  const expected=[left,top,W-left,H-top]
  const fractions=levels.map((_,i)=>(border+(i+.5)*(width-2*border)/levels.length)/width)
  const centers=fractions.map(f=>Math.floor(width*f))
  const screen=fractions.map(f=>Math.floor(left+width*f*scale))
  const row={name,width,height,expected,screen}
  for(const kind of codecs){
   await page.locator('input').setInputFiles(base+'.'+kind)
   const {encoded,decoded,seconds}=await page.evaluate(s=>window.projectRamp(s),{width,height,centers})
   const data=Buffer.from(encoded,'base64')
   fs.writeFileSync(base+'-'+kind+'-display.png',data)
   const p=row[kind]={...profile(data,screen),decoded,seconds}
   const id=name+' '+kind
   const decodedPeak=Math.max(...decoded.flatMap((rgb,i)=>rgb.map(x=>Math.abs(x-levels[i]))))
   if(decodedPeak>(kind==='png'?0:tolerance.decodedPeak))issues.push(id+' decoded ramp differs by '+decodedPeak)
   if(!p.bounds.every((x,i)=>Math.abs(x-expected[i])<=tolerance.edgePixels))issues.push(id+' bounds '+p.bounds)
   const ramp=p.rgb.map(c=>c[1])
   if(ramp[0]>20||ramp.at(-1)<190||ramp.some((x,i)=>i&&x<ramp[i-1]))issues.push(id+' contrast or ordering')
   if(kind==='png')continue
   const delta=p.rgb.flatMap((rgb,i)=>rgb.map((x,c)=>Math.abs(x-row.png.rgb[i][c])))
   const worst=Math.max(...delta),mean=delta.reduce((n,x)=>n+x,0)/delta.length
   Object.assign(p,{worst,mean,decodedPeak})
   console.log(id,'bounds',p.bounds.join(','),'decoded max',decodedPeak,'display max',worst,'mean',mean.toFixed(3))
   if(worst>tolerance.displayPeak||mean>tolerance.displayMean)issues.push(id+' grade mismatch')
  }
  rows.push(row)
 }
 await page.evaluate(()=>window.finishTest())
 if(JSON.stringify(inputs)!==JSON.stringify(inputHashes()))throw Error('Source files changed during the fixture')
 const result={fixture:'Isolated screen and local import on the Vite development server',inputs,
  browser:browser.version(),codecs,levels,width:W,height:H,exposure:1.03,clarity:1,tolerance,rows,issues}
 fs.writeFileSync(out+'/result.json',JSON.stringify(result,null,2)+'\n')
 if(issues.length)throw Error(issues.join('\n').slice(0,1000))
 console.log('Passed matched grades and projected bounds. Results at',out+'/result.json')
}finally{await browser.close()}
