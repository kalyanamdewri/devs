/** Differential renders of the *same* test scene and GPU state. The
 * production app never exposes a switch for these visibility checks. */
import {devOrigin} from './ports.mjs'
import assert from 'node:assert/strict'
import {chromium} from '@playwright/test'
import {launchOptions} from './renderer.mjs'
import {createHash} from 'node:crypto'
import {mkdirSync,readFileSync,writeFileSync} from 'node:fs'
const views=[
 'threshold/0,1.56,26.8,0,1.5,9,61',
 'mirrorEntry/0,1.56,25.19,0,1.44,9,61',
 'mirrorCabin/0,1.56,14.26,0,1.44,7,61',
 'mirrorLab/0,1.56,7.4,0,1.52,0,61',
 'mirrorCase/0,1.56,3.83,0,1.52,0,61',
 'mirrorToDock/0,1.56,5.32,0,1.52,13,61',
 'mirrorSide/0,1.56,14.26,9.13,1.52,14,61',
 'traverse',
 'forest',
 'workstations',
 'projection',
 'seatline',
 'tunnelHigh/0,1.52,25.99,0,1.53,0,61,16.54',
 'tunnelHighNight/0,1.52,25.99,0,1.53,0,61,16.54/High/night',
 'innerEnd/0,1.52,19.47,0,1.48,7,61',
 'leftReturn/-1.4,1.67,22.60,1.7,1.23,-2,75',
 'wallside/1.62,1.59,21.32,-.8,1.62,33,68',
 'lowView/1.22,.47,24.85,-2.29,.6,-11,64',
 'topTurn/-.7,2.41,23,-8.5,1.45,-6.5,68',
 'reverseGlass/0,1.53,8.53,.58,1.68,27,61',
 'reverseCar/0,1.7,14,0,1.45,21,68,14',
 'interiorAngle/-4.37,1.45,3.73,8.2,1.4,-3.26,70',
 'redroom/7.23,1.2,-7.23,.91,1.46,-3.11,72',
 'washroom/-1.45,1.65,-8.1,-2.27,1.27,-9.82,65',
 'berthPath/0,1.56,14.58,6.33,1.57,9.13,72,14.58',
 'benchEdge/6.53,1.55,8.74,1.17,.86,-4.84,82',
 'fullDock/0,1.6,17.94,-1.3,1.32,8.2,61,16.54',
 'frameDoor/2.13,1.72,23.33,-2.15,1.46,6.88,64',
 'mirrorTunnel/0,1.53,25.96,0,1.47,-1,61',
 'mirrorTurn/1.55,1.53,24.41,-1.66,1.47,-1,75',
 'mirrorTunnelOnly/0,1.53,25.96,0,1.47,-1,61',
 'mirrorLabOnly/0,1.56,7.4,0,1.52,0,61'
]
const digest=file=>createHash('sha256').update(readFileSync(file)).digest('hex')
const viewport={width:1280,height:720}
const browser=await chromium.launch(launchOptions)
try{
 const page=await browser.newPage({viewport})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 const shots=[]
 for(const view of views){
  await page.goto(devOrigin+'/tests/study/slice.html?analyze#'+view)
  await page.waitForFunction(id=>document.title.startsWith(id+' '),view.split('/')[0])
  const shot=await page.evaluate(async()=>{
   const gl=document.querySelector('canvas').getContext('webgl2')
   const width=gl.drawingBufferWidth,height=gl.drawingBufferHeight
   function snap(enabled){
    const record=window.analyzeDraws(enabled)
    const rgb=new Uint8Array(width*height*4)
    gl.readPixels(0,0,width,height,gl.RGBA,gl.UNSIGNED_BYTE,rgb)
    if(gl.getError()!==gl.NO_ERROR||!rgb.some((v,i)=>i%4!==3&&v>20))throw Error('Missing frame')
    const {calls,triangles,rows}=record
    const eyes={}
    for(const q of rows)eyes[q.target]=(eyes[q.target]??0)+1
    return {rgb,totals:{calls,triangles,eyes}}
   }
   function compare(a,b){
    let peak=0,changed=0,sum=0,above=0
    for(let i=0;i<a.rgb.length;i+=4){
     let max=0
     for(let c=i;c<i+3;c++){
      const d=Math.abs(a.rgb[c]-b.rgb[c])
      sum+=d;max=Math.max(max,d)
     }
     if(max>0)changed++
     if(max>4)above++
     peak=Math.max(peak,max)
    }
    return {changed,peak,above,mean:sum/(width*height*3)}
   }
   window.analyzeDraws()
   const a=snap(false),b=snap(true),c=snap(false)
   return {width,height,all:a.totals,filtered:b.totals,delta:compare(a,b),repeat:compare(a,c)}
  })
  const id=view.split('/')[0]
  console.log(id,shot.all.calls,shot.filtered.calls,shot.delta.changed,shot.delta.peak,shot.repeat.changed)
  shots.push({view,...shot})
 }
 const files=['scripts/box-study.mjs','src/visual/portals.ts','src/visual/entry-volume.ts','src/world/transport.ts','tests/study/slice.ts','tests/study/geometry.ts','public/lighting/diffuse.bin']
 const report={method:'Three draws in one WebGL context. Compare the first unfiltered canvas against the filtered canvas and the repeat with box tests disabled. Existing scene groups, standard sphere tests and shared hardware are identical across all draws. Developer cameras only.',viewport,browser:'Chromium '+browser.version(),inputs:Object.fromEntries(files.map(p=>[p,digest(p)])),errors,shots}
 assert.deepEqual(errors,[])
 assert.ok(shots.some(s=>s.all.calls-s.filtered.calls>50))
 mkdirSync('output/playwright/scratch',{recursive:true})
 writeFileSync('output/playwright/scratch/box-experiment.json',JSON.stringify(report,null,2)+'\n')
 for(const s of shots){
  assert.ok(s.width===viewport.width&&s.height===viewport.height)
  assert.ok(s.filtered.calls<=s.all.calls&&s.filtered.triangles<=s.all.triangles,s.view)
  // With identical state and the test initially a no-op, ANGLE changed
  // up to 22/921600 pixels by up to 7/255 even in the unfiltered repeat.
  // Keep both outputs under a narrow bound, including the worst pixel.
  for(const x of [s.delta,s.repeat]){
   assert.ok(x.changed<=64&&x.peak<=8&&x.mean<.00025,s.view+' '+JSON.stringify(x))
  }
 }
 if(process.argv.includes('--report'))writeFileSync('reports/box-study.json',JSON.stringify(report,null,2)+'\n')
}finally{await browser.close()}
