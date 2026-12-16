/** Neutral-light pose contact sheets. Cushions and backs come from the
 * production meshes. Stands, supports and the worktop are clearance proxies. */
import {devOrigin} from './ports.mjs'
import { chromium } from '@playwright/test'
import { mkdir,writeFile } from 'node:fs/promises'
import { launchOptions } from './renderer.mjs'

const dir='output/playwright/scratch'
await mkdir(dir,{recursive:true})
const browser=await chromium.launch(launchOptions)
const base=devOrigin
try{
  const page=await browser.newPage()
  const errors=[]
  page.on('pageerror',e=>errors.push(String(e)))
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
  await page.route(base+'/visitor-sit',r=>r.fulfill({
    contentType:'text/html',body:'<!DOCTYPE html><title>Seat study</title>',
  }))
  await page.goto(base+'/visitor-sit')
  const setup=await page.evaluate(async()=>{
    const src='/src/player/visitor.ts'
    const three=(await (await fetch(src)).text()).match(/from ["']([^"']*three(?:\.module)?\.js[^"']*)["']/)
    const T=await import(three[1])
    const {createVisitor,seatAdvance,seatedEyeHeight}=await import(src)
    const {taskBack,upholstery}=await import('/src/world/furniture-forms.ts')
    const {benchDatum,projector,seats}=await import('/src/world/layout.ts')
    const {plan}=await import('/src/world/plan.ts')
    const v=createVisitor(),r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
    const scene=new T.Scene()
    scene.background=new T.Color(0x999790)
    r.shadowMap.enabled=true
    r.shadowMap.type=T.PCFShadowMap
    r.toneMapping=T.ACESFilmicToneMapping
    r.toneMappingExposure=1.11
    const key=new T.DirectionalLight(0xffeee5,2.63)
    key.position.set(1.35,3.2,-1.83)
    key.target.position.set(0,.81,-.14)
    key.castShadow=true
    key.shadow.mapSize.set(1536,1536)
    Object.assign(key.shadow.camera,{top:1.57,bottom:-1.57,left:-1.57,right:1.57,far:8})
    key.shadow.normalBias=.0018
    key.shadow.bias=-.0001
    const fill=new T.HemisphereLight(0xe6f3ff,0xffe1ca,1.53)
    const rim=new T.DirectionalLight(0xffe0bc,2.36)
    rim.position.set(-1,1,2)
    scene.add(key,key.target,fill,rim,v.root)
    const width=407,height=543,samples=[0,.29,.54,.76,1]
    r.setSize(width,height)
    const c=new T.OrthographicCamera(-.75,.75,1,-1,.03,10)
    const target=new T.Vector3(0,.897,-.125)
    const sheet=document.createElement('canvas')
    sheet.width=width*samples.length
    sheet.height=2*height
    const ctx=sheet.getContext('2d')
    const mesh=v.root.getObjectByName('VISITOR.mesh')
    const gaze=mesh.skeleton.getBoneByName('VISITOR.gaze')
    const furniture=new T.Group()
    scene.add(furniture)
    function add(g,color,x,y,z){
      const m=new T.Mesh(g,new T.MeshStandardMaterial({color,roughness:.75,vertexColors:!!g.attributes.color}))
      m.position.set(x,y,z)
      m.castShadow=m.receiveShadow=true
      furniture.add(m)
      return m
    }
    function box(w,h,d,color,x,y,z){return add(new T.BoxGeometry(w,h,d),color,x,y,z)}
    function seat(kind){
      const dark=0x302d2b,trim=0x685948
      const chosen=seats.find(s=>s.kind===kind)
      if(kind==='projection'){
        const offset=projector.seatZ-chosen.z
        box(3,.0115,3,0x635a51,0,.00575,0)
        box(.923,.159,.742,dark,0,.177,offset)
        box(.988,.018,.757,trim,0,.262,offset)
        box(1.11,.026,.762,dark,0,.274,offset)
        add(upholstery('seat'),0x6f4b34,0,.37,offset-.10)
        add(upholstery('back'),0x664430,0,.634,offset+.328).rotation.x=-Math.PI/2+.136
        for(const s of [-1,1]){
          add(upholstery('arm'),0x6b4932,s*.508,.42,offset-.095)
          box(.062,.084,.766,dark,s*.399,.056,offset)
        }
      }else if(kind==='office'){
        const offset=plan.lab.seatOffset
        add(upholstery('task'),0x383331,0,.4095,0)
        add(taskBack(false),dark,0,0,0)
        add(taskBack(true),dark,0,0,0)
        box(plan.lab.desks.pitch-.005,.059,.944,0x917b68,0,.744,-offset)
        box(plan.lab.desks.pitch-.008,.067,.035,trim,0,.738,.467-offset)
        box(plan.lab.desks.pitch-.105,.019,.024,trim,0,.013,.442-offset)
        box(.092,.339,.092,trim,0,.218,0)
        for(const s of [-1,1]){
          box(.051,.035,.231,dark,s*.247,.657,-.027)
          box(.025,.217,.034,dark,s*.236,.542,.036)
        }
        for(let i=0;i<5;i++){
          const angle=i*2*Math.PI/5
          const x=Math.sin(angle),z=Math.cos(angle)
          box(.033,.024,.303,dark,x*.155,.107,z*.155).rotation.y=angle
          box(.032,.084,.064,dark,x*.295,.042,z*.295).rotation.y=angle
        }
      }else{
        const shift=benchDatum.z-.008-chosen.z,dx=benchDatum.x-chosen.x
        const q=plan.lab.bench,base=q.top-q.cushion+q.overlap-q.plinth
        add(upholstery('bench'),0x674735,dx,q.top-q.cushion/2,shift).rotation.y=Math.PI/2
        box(q.length,q.plinth,q.width,trim,dx,base+q.plinth/2,benchDatum.z-chosen.z)
        for(const s of [-1,1])box(.031,base,.76,dark,dx+s*1.62,base*.5,shift)
      }
      box(10,.02,10,0x817b73,0,-.01,0).castShadow=false
    }
    window.sit=kind=>{
      seat(kind)
      const report=[]
      for(let row=0;row<2;row++)for(const [i,sit] of samples.entries()){
        const advance=seatAdvance(sit,kind)
        v.root.position.z=-advance
        v.pose({time:.53+sit,phase:0,distance:0,speed:0,turn:0,seated:true,seatKind:kind,sit,reach:0})
        if(row===0)c.position.set(4,1.041,-.17)
        else c.position.set(2.4,2.37,-3.8)
        c.lookAt(target)
        r.render(scene,c)
        ctx.drawImage(r.domElement,i*width,row*height)
        if(row===0)report.push({sit,advance,eye:seatedEyeHeight(sit,kind),gaze:gaze.getWorldPosition(new T.Vector3()).toArray()})
      }
      for(const o of furniture.children){o.material.dispose();o.geometry.dispose()}
      furniture.clear()
      return {report,png:sheet.toDataURL('image/png').split(',')[1]}
    }
    window.cleanup=()=>{v.dispose();key.shadow.dispose();r.dispose()}
    return {offset:plan.lab.seatOffset,samples,signature:mesh.geometry.userData.signature}
  })
  console.log(setup)
  const report={...setup,chairs:{}}
  for(const kind of ['bench','projection','office']){
    const frame=await page.evaluate(kind=>window.sit(kind),kind)
    const path=dir+'/vis2-sit-'+kind+'.png'
    await writeFile(path,Buffer.from(frame.png,'base64'))
    report.chairs[kind]=frame.report
    console.log(path)
  }
  await writeFile(dir+'/vis2-sit.json',JSON.stringify(report,null,2)+'\n')
  await page.evaluate(()=>window.cleanup())
  if(errors.length)throw new Error(errors.join('\n'))
}finally{
  await browser.close()
}
