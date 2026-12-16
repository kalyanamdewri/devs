import {devOrigin} from './ports.mjs'
import {launchOptions} from './renderer.mjs'
import {chromium} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const out='output/playwright/scratch'
const browser=await chromium.launch(launchOptions)
const eyes=process.argv.slice(2)
const views=eyes.length?eyes:['mirrorEntry/0,1.56,25.19,0,1.44,9,61','mirrorDock/0,1.56,16.38,0,1.44,7,61','mirrorCabin/0,1.56,14.26,0,1.44,7,61','mirrorLab/0,1.56,7.4,0,1.52,0,61','mirrorCase/0,1.56,3.83,0,1.52,0,61','mirrorToDock/0,1.56,5.32,0,1.52,13,61','mirrorToEntry/0,1.56,19.1,0,1.52,27,61','mirrorSide/0,1.56,14.26,9.13,1.52,14,61','traverse','forest']
try{
 const page=await browser.newPage({viewport:{width:1280,height:720}})
 page.on('pageerror',error=>{throw error})
 mkdirSync(out,{recursive:true})
 for(const view of views){
  const name=view.split('/')[0]
  await page.goto(devOrigin+'/tests/study/slice.html?analyze#'+view)
  await page.waitForFunction(n=>document.title.startsWith(n+' '),name,{timeout:65000})
  const sample=await page.evaluate(()=>window.analyzeDraws())
  const grouped=Object.groupBy(sample.rows,a=>a.target)
  const stats=Object.entries(grouped).map(([id,rows])=>[id,rows.length,(rows.reduce((n,s)=>n+s.triangles,0)/1000).toFixed(0)+'k'].join(' ')).join(', ')
  const path=out+'/'+(process.env.PREFIX||'draw-')+name
  writeFileSync(path+'.json',JSON.stringify({view,...sample},null,1)+'\n')
  if(process.env.IMAGES!=='0')await page.screenshot({path:path+'.png'})
  console.log(name,sample.calls,sample.triangles,stats)
 }
}finally{await browser.close()}
