// Test harness loaded only in a fresh local Playwright context. Record exactly
// the application's WebGL output and stereo mix. No microphone or user files.
(()=>{
 const connect=AudioNode.prototype.connect
 let mix,recorder,start=0,blob,ready
 const chunks=[]
 AudioNode.prototype.connect=function(node,...other){
  if(!mix&&node===this.context.destination&&this.context instanceof AudioContext){
   mix=this.context.createMediaStreamDestination()
   connect.call(this,mix)
  }
  return connect.call(this,node,...other)
 }
 // These points only describe this automated walk. The collision body stays
 // at the safe standing position during seating. Use the visible transfer
 // root and then the seat anchor instead. Positions are metres in plan.
 const route=[]
 let tracking
 window.filmRoute=()=>route
 window.startFilm=seats=>{
  if(!mix||mix.context.state!=='running')throw Error('Audio mix unavailable')
  const canvas=document.querySelector('#viewport')
  const stream=canvas.captureStream(30)
  stream.addTrack(mix.stream.getAudioTracks()[0])
  const codec=['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus'].find(type=>MediaRecorder.isTypeSupported(type))
  if(!codec)throw Error('A WebM recorder with Opus is required')
  recorder=new MediaRecorder(stream,{mimeType:codec,videoBitsPerSecond:24000000,audioBitsPerSecond:192000})
  ready=new Promise((resolve,reject)=>{
   recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
   recorder.onstop=()=>{
    blob=new Blob(chunks,{type:recorder.mimeType})
    stream.getTracks().forEach(track=>track.stop())
    resolve(blob.size)
   }
   recorder.onerror=e=>reject(e.error)
  })
  start=performance.now()
  recorder.start(1000)
  const mm=x=>Math.round(x*1000)/1000
  function observe(){
   const t=Math.round(performance.now()-start)
   if(!route.length||t-route.at(-1)[0]>=78){
    const s=window.studyState
    const p=s.transfer?.at??seats[s.seat]??s.pos
    const replay=s.timeline.ride
    if(s.rescues)throw Error('Rescue during recording')
    route.push([t,mm(p.x),mm(p.z),mm(s.pod.z),replay?mm(replay.z):null,s.area])
   }
   tracking=requestAnimationFrame(observe)
  }
  observe()
  return {codec,width:canvas.width,height:canvas.height}
 }
 window.filmTime=()=>Math.round(performance.now()-start)/1000
 window.stopFilm=async()=>{
  cancelAnimationFrame(tracking)
  recorder.stop()
  return ready
 }
 window.filmPart=(from,size)=>new Promise((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=()=>resolve(reader.result.split(',')[1])
  reader.onerror=()=>reject(reader.error)
  reader.readAsDataURL(blob.slice(from,from+size))
 })
})()
