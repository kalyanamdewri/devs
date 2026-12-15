(()=>{
 const rows=[]
 let last=performance.now(),active=true
 const measure=()=>{
  if(!active)return
  const s=window.studyState,now=performance.now()
  const phase=s.side?'SIDE':s.area==='POD'?(s.pod.phase==='travelling'?'RIDER':'DOCK'):
   Math.abs(s.orbit)>.01?'ORBIT':s.transfer||s.seat?'SEAT':s.area
  rows.push([now-last,phase,s.render.calls,s.render.triangles])
  last=now
  requestAnimationFrame(measure)
 }
 requestAnimationFrame(measure)
 Reflect.set(window,'endNightReading',()=>{active=false;return rows})
})()
