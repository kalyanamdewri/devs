import {chromium} from 'playwright'
for(const args of [{channel:'chromium',args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']},{args:['--use-angle=metal','--enable-gpu','--ignore-gpu-blocklist']},{}]){
 try{
 const b=await chromium.launch(args)
 const p=await b.newPage()
 console.log(args,b.version(),await p.evaluate(()=>{
 const gl=document.createElement('canvas').getContext('webgl2')
 if(!gl)return 'unavailable'
 const info=gl.getExtension('WEBGL_debug_renderer_info')
 return [gl.getParameter(info.UNMASKED_RENDERER_WEBGL),gl.getParameter(gl.VERSION)]
 }))
 await b.close()
 }catch(e){console.log(e.message.slice(0,200))}
}
