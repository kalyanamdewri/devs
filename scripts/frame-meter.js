(()=>{
   const qa=Reflect.get(window,'studyState')
   const rows=[]
   let last=performance.now(),running=true
   const read=()=>{
    if(!running)return
    const state=Reflect.get(window,'studyState'),t=performance.now()
    const name=state.area==='POD'?(state.pod.phase==='travelling'?'CROSSING':'DOCK'):
     state.area==='PROJECTOR'&&state.timeline.reel==='crossing'?'REPLAY':state.area
    rows.push([t-last,name,state.render.calls,state.render.triangles,state.memory.textures,state.memory.geometries,state.programs])
    last=t;requestAnimationFrame(read)
   }
   requestAnimationFrame(read)
   Reflect.set(window,'endMeter',()=>{running=false;return rows})
   return {graphics:qa.graphics,buffer:qa.buffer}
  })()
