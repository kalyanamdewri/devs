// The tour reads an immutable trace. Rewinding and jumping chapters do not
// integrate from the previous frame. The two cars have separate coordinates.
function installPlan(model,movie){
 const board=$('scheme'),pen=board.getContext('2d')
 const {route,lab,hall,face,innerDock,outerDock,car,titles}=model
 const ochre='#f4ca8c',ice='#91d7c7',paper='#e0e4d6',ink='#17201e'
 const metallic='#a79775',dim='#57665c'
 let last=-1,open=false,ticket=0
 function sample(t){
  let i=0,j=route.length-1
  while(j-i>1){
   const mid=(i+j)>>1
   if(route[mid][0]<=t)i=mid
   else j=mid
  }
  const a=route[i],b=route[j],u=Math.min(1,Math.max(0,(t-a[0])/(b[0]-a[0])))
  const linear=n=>a[n]+u*(b[n]-a[n])
  const copy=a[4]===null||b[4]===null?a[4]:linear(4)
  return {x:linear(1),z:linear(2),c:linear(3),copy,room:a[5],i}
 }
 function plot(t){
  if(!open||last===t)return
  last=t
  const {x,z,c,copy,room,i}=sample(t)
  const outside=z>face+2,inside=z<=lab+.18
  const unit=outside?4.04:inside?12.8:9.45
  const X=v=>150+v*unit,Z=v=>outside?41+(v-17)*unit:(inside?148:117)+v*unit
  const area=outside?'Approach':inside?'Laboratory':'Crossing'
  const label=titles[room]
  const text=(s,a,b,color=paper,align='center',size=11)=>{
   pen.fillStyle=color
   pen.font='500 '+size+'px system-ui, sans-serif'
   pen.textAlign=align
   pen.textBaseline='middle'
   pen.fillText(s,a,b)
  }
  function line(a,b,p,q,col,width=1){
   pen.lineWidth=width;pen.strokeStyle=col;pen.beginPath()
   pen.moveTo(a,b);pen.lineTo(p,q);pen.stroke()
  }
  const box=(x,z,w,d,fill,edge=null,width=1)=>{
   const a=X(x-w/2),b=Z(z-d/2)
   if(fill){pen.fillStyle=fill;pen.fillRect(a,b,w*unit,d*unit)}
   if(edge){pen.lineWidth=width;pen.strokeStyle=edge;pen.strokeRect(a,b,w*unit,d*unit)}
  }
  const dot=(a,b,r,fill,edge=null)=>{
   pen.fillStyle=fill;pen.beginPath();pen.arc(a,b,r,0,Math.PI*2);pen.fill()
   if(edge){pen.strokeStyle=edge;pen.lineWidth=1.6;pen.stroke()}
  }
  const nameAt=(s,x,z)=>text(s,X(x),Z(z),'#b8c0b3')
  pen.setTransform(3,0,0,3,0,0)
  pen.fillStyle='#0b100f';pen.fillRect(0,0,300,444)
  pen.save()
  pen.beginPath();pen.rect(0,0,300,411);pen.clip()
  // Each station and partition is in the same X,Z system as the walk.
  if(outside){
   box(0,(face+model.startZ)/2,model.trail,model.startZ-face,'#242c22')
   box(0,(face+model.tunnel)/2,model.width,face-model.tunnel,'#3a413a',dim)
   line(X(-model.width/2),Z(face),X(model.width/2),Z(face),metallic,1.5)
   for(const [u,v] of model.posts)dot(X(u),Z(face+v),1.75,ochre)
   text('Bunker',X(-14.2),Z(model.tunnel)-11)
   text('Posts',13,Z(face+17),paper,'left')
   text('Meadow',13,Z(face+30),paper,'left')
   text('Redwoods',13,Z(face+51),paper,'left')
   line(X(0),Z(model.startZ),X(2),Z(model.startZ),dim)
   text('Start',X(4),Z(model.startZ),paper,'left')
  }else{
   box(0,0,hall*2,hall*2,'#181916',metallic)
   box(0,0,lab*2,lab*2,'#222924',metallic,1.6)
   box(0,0,lab*2-.68,lab*2-.68,null,'#505348')
   for(const [a,b,w,d,kind] of model.lines)line(X(a-w/2),Z(b-d/2),X(a+w/2),Z(b+d/2),kind==='glass'?'#8da79e':metallic,1.5)
   for(const [a,b,w,d] of model.doors){
    if(b>hall)continue
    for(const k of [-.5,.5])dot(X(a+w*k),Z(b+d*k),1.45,ochre)
   }
   for(const k of [innerDock,outerDock])box(0,k,model.aperture,.16,'#a6987e')
  }
  for(const [id,a,b,w,d] of model.furniture){
   const corridor=id==='FOYER-FLOOR'||id==='PORTICO-FLOOR'
   if(outside&&!corridor)continue
   const finish=id==='WELL'?'#b8884d':id==='SCREEN'?'#e8dfc6':corridor?'#353a32':'#465246'
   box(a,b,w,d,finish,id==='WELL'?ochre:'#6e7763',.75)
  }
  if(!inside)box(0,model.tunnel,model.aperture,.23,ice)
  if(!outside){
   nameAt('Core',0,2.18)
   nameAt('Seats',6.67,-4.7)
   nameAt('Desks',-6.43,0)
   if(inside)nameAt('Bench',7.16,5.48)
   nameAt('Dock',-5.35,11.44)
   if(!inside){
    nameAt('Tunnel',6.1,22.25)
    nameAt('Entry',-6.3,27.64)
   }
   // At the replay the physical cabin remains at its actual berth.
   box(0,c,car,car,'#17342e',ice,1.7)
   if(copy!==null){
    pen.setLineDash([3.5,2.5])
    box(0,copy,car,car,null,'#f1e4ff',2.1)
    pen.setLineDash([])
    text('Replay',X(3.25),Z(copy),'#f1e4ff','left')
   }
  }
  // Trail is the actual traversed path up to this instant. Cull the early
  // straight path as it leaves the current field of view.
  pen.beginPath()
  for(let j=0;j<=i;j++){
   const p=route[j]
   if(Z(p[2])>420)continue
   pen.lineTo(X(p[1]),Z(p[2]))
  }
  pen.lineTo(X(x),Z(z))
  pen.strokeStyle=ochre;pen.lineCap='round';pen.lineJoin='round';pen.lineWidth=1.45;pen.stroke()
  dot(X(x),Z(z),8,'#191e19bb')
  dot(X(x),Z(z),5.1,ochre,'#181714')
  dot(X(x),Z(z),1.75,ink)
  pen.restore()
  const size=outside?10:5
  const stop=13+size*unit
  line(13,427,stop,427,paper,1.4)
  for(const a of [13,stop])line(a,422,a,430,paper,1.4)
  text(size+' m',stop+7,426,paper,'left')
  text(area,174,426,'#c4cebf')
  text('N ↑',286,426,paper,'right')
  const rounded=a=>a.toFixed(1)
  $('where').textContent=label
  $('coords').textContent='X '+rounded(x)+'   Z '+rounded(z)+' m'
  $('physical').textContent='Z '+rounded(c)+' m'
  $('recorded').textContent=copy===null?'':('Z '+rounded(copy)+' m')
  $('recordline').hidden=copy===null
  const describe=label+', X '+rounded(x)+', Z '+rounded(z)+' m. Car at '+rounded(c)+' m.'+(copy===null?'':' Recorded car at '+rounded(copy)+' m.')
  board.setAttribute('aria-label',describe)
  board.dataset.sheet=area
  board.dataset.x=String(x);board.dataset.z=String(z)
 }
 const draw=()=>plot(Math.round(movie.currentTime*1000))
 function follow(){
  ticket=0
  if(!open||movie.paused||movie.ended)return
  draw()
  ticket=requestAnimationFrame(follow)
 }
 const resume=()=>{if(!ticket)follow()}
 const toggle=$('trace'),map=$('floor')
 const narrow=matchMedia('(max-width:880px)')
 function arrange(){
  if(narrow.matches)$('annotation').before(map)
  else $('list').after(map)
  $('list').hidden=open&&!narrow.matches
  $('steps').hidden=open&&!narrow.matches
 }
 narrow.addEventListener('change',arrange)
 arrange()
 toggle.onclick=()=>{
  open=!open
  map.hidden=!open
  toggle.setAttribute('aria-pressed',String(open))
  arrange()
  if(open){last=-1;draw();resume()}
  else{
   cancelAnimationFrame(ticket);ticket=0
   // The selection may have travelled while the list was out of layout.
   const selected=document.querySelector('#list [aria-current]')
   if(selected&&!narrow.matches)list.scrollTop=selected.offsetTop-items[0].offsetTop-list.clientHeight*.4
  }
 }
 for(const name of ['playing','play'])movie.addEventListener(name,resume)
 for(const name of ['timeupdate','seeked','ended','pause','loadedmetadata'])movie.addEventListener(name,draw)
}
