// With npm run dev on port 5178, run node scripts/grove-review.mjs.
// The page contains only the optical fixture. No live external requests.
import {devOrigin} from './ports.mjs'
import {chromium} from '@playwright/test'
import {launchOptions} from './renderer.mjs'
import {mkdirSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'

const reports={}
const browser=await chromium.launch(launchOptions)
try{
  for(const mode of ['local','unavailable']) {
    const page=await browser.newPage({viewport:{width:720,height:360}})
    const errors=[]
    page.on('pageerror',e=>errors.push(e.message))
    page.on('console',event=>{
      const message=event.text()
      if(process.env.VERBOSE)console.log(event.type(),message.slice(0,360))
      if((event.type()==='error'&&!message.includes('Failed to load resource'))||message.includes('INVALID_OPERATION'))errors.push(message.slice(0,1024))
    })
    await page.route('**/tests/study/slice.html',route=>route.fulfill({contentType:'text/html',body:'<!doctype html><title>Grove verification</title>'}))
    await page.goto(devOrigin+'/tests/study/slice.html')
    if(mode==='unavailable')await page.route('**/grove/*.webp',route=>route.fulfill({contentType:'image/webp',status:404,body:''}))
    const report=await page.evaluate(async()=>{
      const {exerciseGrove}=await import('/tests/grove-browser.ts')
      return exerciseGrove()
    })
    await page.close()
    reports[mode]=report
    console.log(mode,report)
    assert.deepEqual(errors,[])
    assert.equal(report.error,0)
    assert.equal(report.missing.length,mode==='local'?0:9)
    assert.ok(mode==='local'?report.imageDelta>800:report.imageDelta===0)
    assert.ok(report.wind>350)
    assert.ok(report.contact>100)
    assert.ok(report.crown>1000)
    for(const key of ['restored','release','reduced','crownRestore','crownStill','highAgain','repeatedProbe'])assert.equal(report[key],0,key)
    assert.ok(report.actorVisible)
    if(report.contextRecovery!=='unavailable')assert.ok(report.contextRecovery>report.high.draws)
    assert.ok(report.load.draws>report.high.draws)
    assert.ok(report.high.triangles>report.low.triangles)
    assert.ok(report.high.triangles<600000)
  }
  mkdirSync('output/playwright/scratch',{recursive:true})
  writeFileSync('output/playwright/scratch/grove2-verification'+(process.env.SOFTWARE?'-software':'')+'.json',JSON.stringify(reports,null,2)+'\n')
}finally{await browser.close()}
