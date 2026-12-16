import {devOrigin} from './ports.mjs'
import {launchOptions} from './renderer.mjs'
import {chromium} from '@playwright/test'
import fs from 'node:fs'
import path from 'node:path'
const out='output/playwright/scratch'
fs.mkdirSync(out,{recursive:true})
const browser=await chromium.launch(launchOptions)
try{
const page=await browser.newPage({viewport:{width:Number(process.env.W??1100),height:Number(process.env.H??550)}})
page.on('pageerror',e=>console.error(e));page.on('console',msg=>{if(['warning','error'].includes(msg.type()))console.log(msg.text().slice(0,2000))})
for(const name of process.argv.slice(2)){
 const id=name.split('/')[0]
 await page.evaluate(()=>{document.title='Loading'})
 await page.goto(devOrigin+'/tests/study/slice.html#'+name)
 await page.waitForFunction(n=>document.title.startsWith(n+' '),id,{timeout:65000})
 await page.screenshot({path:path.join(out,(process.env.PREFIX??'')+id+'.png')})
 console.log(await page.title())
}
}finally{await browser.close()}
