import * as T from 'three'
import {type Batch,canvas,metal,pi,rng,tau} from '../visual/kit'
import {casework,type Services} from '../systems/services'
import {extend} from '../visual/local'
import type {ChamberMaterials} from '../visual/materials'

// Only the function of the service bay is documented. These fifteen invented
// lines share a small print run. The marks are original and carry no branding.
const goods=[
 ['Pear','Pressed fruit',0x9caa61],['Carrot','Root juice',0xc35e26],['Tea','Black tea',0x813d28],
 ['Apple','Pressed fruit',0xbb873a],['Berry','Dark fruit',0x6c343a],
 ['Water','Spring water',0x779092],['Rye','Bread',0xbc8441],['Almond','Nuts',0xbd6c4d],
 ['Barley','Grain',0x778568],['Oat','Baked oats',0xbd9d65],
 ['Brew','Cold coffee',0x573829],['Lime','Sparkling water',0x636c4f],['Ginger','Soda',0x8e5339],
 ['Mint','Sparkling water',0x4d6b68],['Orange','Soda',0xb65d2c]
] as const
export const wrap={sides:16,bottle:.04,jar:.0395,paper:.00054}

function printStock(){
 const {ctx:g,t}=canvas(2048,1024)
 t.name='PROVISIONS/print'
 goods.forEach(([name,kind,ink],slot)=>{
  const x=slot%4*512,y=Math.floor(slot/4)*256
  const tone='#'+ink.toString(16),paper='#eee7d4',dark='#302d25'
  const reverse=slot>=11||slot===4||slot===9
  const fg=reverse?paper:dark,colour=reverse?paper:tone
  const food=slot>5&&slot<10
  g.save();g.translate(x,y)
  g.fillStyle=reverse?tone:paper;g.fillRect(0,0,512,256)
  g.fillStyle=colour;g.fillRect(0,12,512,2);g.fillRect(0,192,512,2)
  g.textAlign='center'
  g.font='bold 13px Arial';g.fillText(kind.toUpperCase(),258,34,148)
  // Irregular paired leaves and a seed, drawn with the carton inks.
  g.save();g.translate(257,82);g.rotate(.36*(slot%3-1))
  g.lineWidth=1.9;g.strokeStyle=colour
  g.beginPath();g.arc(0,0,36,0,tau);g.stroke()
  for(const k of [-1,1]){
   g.beginPath();g.moveTo(0,17)
   g.bezierCurveTo(k*31,6,k*17,-7,k*(19+slot%7),-18)
   g.bezierCurveTo(k*3,-11,k*3,-7,0,17);g.fill()
   g.strokeStyle=reverse?tone:paper
   g.beginPath();g.moveTo(k*2,16);g.lineTo(k*15,-8);g.stroke()
  }
  g.beginPath();g.arc(0,-15,5.4,0,tau);g.fill();g.restore()
  g.fillStyle=fg;g.font='bold 32px Georgia,serif'
  g.fillText(name,257,151,132)
  g.font='12px monospace';g.fillText(food?'150 g':slot>10?'330 mL':'450 mL',257,180)
  g.textAlign='left';g.font='bold 14px Arial';g.fillText('INGREDIENTS',24,44,112)
  g.font='12px monospace';g.fillText(kind,24,65,121)
  g.fillText('Keep chilled',24,112)
  g.fillText('Lot '+(1508+slot*13),24,132)
  g.fillText('RECYCLE',378,71)
  g.fillText('after use',378,89)
  for(let i=0;i<23;i++)g.fillRect(371+i*4,119,1+(i*7+slot)%3,42)
  g.fillStyle=paper;g.fillRect(0,204,512,52)
  g.fillStyle=tone;g.fillRect(67,212,29,34)
  g.fillStyle=dark;g.font='bold 21px Arial';g.fillText(kind.toUpperCase(),114,237,229)
  g.font='18px monospace';g.fillText(String(slot+1).padStart(2,'0'),387,237)
  g.restore()
 })
 const stock=metal(0xe8e4d9,.63,.045,{map:t})
 extend(stock,'provisions-print',shader=>{
  shader.vertexShader='attribute vec2 stockUV;\n'+shader.vertexShader.replace('#include <uv_vertex>',`
   #include <uv_vertex>
   vMapUv=(vMapUv+stockUV)*.25;`)
 })
 return stock
}

function marked(geometry:T.BufferGeometry,ox:number,oy:number,w:number,h:number){
 const uv=geometry.attributes.uv,offset:number[]=[]
 for(let i=0;i<uv.count;i++)uv.setXY(i,ox+uv.getX(i)*w,oy+uv.getY(i)*h)
 return {
  sheet:(slot:number)=>{offset.push(slot%4,3-Math.floor(slot/4));return geometry},
  finish(){geometry.setAttribute('stockUV',new T.InstancedBufferAttribute(new Float32Array(offset),2))}
 }
}

export function provisions(b:Batch,m:ChamberMaterials,alloy:T.MeshStandardMaterial){
 const paper=printStock()
 const carton=metal(0xfff8f1,.56,.02,{roughnessMap:m.micro})
 const container=metal(0xe9e6df,.235,.087,{roughnessMap:m.micro})
 const shape=(coords:number[][])=>new T.LatheGeometry(coords.map(([r,h])=>new T.Vector2(r,h)),wrap.sides)
 const bottle=shape([[.034,0],[wrap.bottle,.009],[wrap.bottle,.177],[.037,.195],[.022,.224],[.021,.252]])
 const can=shape([[.032,0],[wrap.jar,.011],[wrap.jar,.184],[.035,.196],[.036,.201]])
 const seal=new T.CircleGeometry(.009,12)
 const collar=new T.CylinderGeometry(.023,.023,.007,12,1,true)
 const band=(r:number,h:number)=>marked(new T.CylinderGeometry(r+wrap.paper,r+wrap.paper,h,wrap.sides,1,true,pi),.014,.211,.972,.762)
 const sleeve=band(wrap.bottle,.103),wrapper=band(wrap.jar,.165)
 const front=marked(new T.PlaneGeometry(.094,.122),.32,.211,.36,.762)
 const ticket=marked(new T.PlaneGeometry(.121,.022),.103,.028,.791,.144)
 const seeds=rng(775),tilt=rng(773)
 return {
  shelf(id:string,bay:number,row:number,cx:number,y:number){
   const slot=bay*5+row,hue=goods[slot][2]
   b.put(ticket.sheet(slot),paper,id+'/ticket',cx+.26,y+.004,-8.9262)
   for(let k=-3;k<=3;k++){
    if(seeds()<.13)continue
    const x=cx+.107*k,z=-9.057-seeds()*.055
    const n=id+'/'+k,rot=(tilt()-.5)*.67
    if(bay===0||row===0){
     // Identical angular samples and transform on stock and jar keep
     // the paper on the outside even at a grazing view.
     b.put(bottle,container,n+'/bottle',x,y+.013,z,1,1,1,rot,0,0,hue)
     b.put(sleeve.sheet(slot),paper,n+'/band',x,y+.116,z,1,1,1,rot)
     b.put(collar,alloy,n+'/collar',x,y+.252,z)
     b.cyl(n+'/cap',m.dark,x,y+.27,z,.0235,.029)
    }else if(bay===1){
     for(let u=0;u<2;u++){
      const height=y+.08+.134*u
      b.box(n+'/pack'+u,carton,x,height,z,.096,.133,.127,0,0,0,hue)
      b.put(front.sheet(slot),paper,n+'/label'+u,x,height,z+.064)
      b.box(n+'/fold'+u,carton,x,height+.066,z+.022,.093,.002,.006,0,0,0,hue)
     }
    }else{
     b.put(can,alloy,n+'/can',x,y+.013,z,1,1,1,rot)
     b.put(wrapper.sheet(slot),paper,n+'/mark',x,y+.111,z,1,1,1,rot)
     b.cyl(n+'/ring',alloy,x,y+.215,z,.037,.004)
     b.put(seal,m.dark,n+'/seal',x,y+.2178,z+.012,1,1,1,0,-pi/2)
     b.box(n+'/tab',alloy,x,y+.219,z-.006,.011,.002,.023,rot)
    }
   }
  },
  finish(){for(const a of [ticket,front,sleeve,wrapper])a.finish()}
 }
}

// The backs and product labels never move. The live pieces retain their
// instance indices, materials and an expanded conservative culling volume.
export function slidingPanes(root:T.Group){
 const parts=new Map<string,{mesh:T.InstancedMesh,index:number,rest:T.Matrix4}[]>()
 root.traverse(mesh=>{
  if(!(mesh instanceof T.InstancedMesh)||!mesh.userData.ids)return
  let dynamic=false
  mesh.userData.ids.forEach((id:string,index:number)=>{
   const group=/^(COOLER-\d)\/(?:glass|rim-?1|trim-?1|pull|grip)$/.exec(id)?.[1]
   if(!group)return
   dynamic=true
   const rest=new T.Matrix4()
   mesh.getMatrixAt(index,rest)
   if(!parts.has(group))parts.set(group,[])
   parts.get(group)!.push({mesh,index,rest})
  })
  if(dynamic)mesh.boundingSphere!.radius+=Math.hypot(casework.pitch,casework.lift)
 })
 let last='',amount=0
 const moved=new T.Matrix4()
 return (s:Services)=>{
  if(last===s.active&&amount===s.amount)return
  if(last&&last!==s.active)for(const p of parts.get(last)??[]){
   p.mesh.setMatrixAt(p.index,p.rest)
   p.mesh.instanceMatrix.needsUpdate=true
  }
  if(s.active)for(const p of parts.get(s.active)??[]){
   moved.makeTranslation(s.dx,0,s.dz).multiply(p.rest)
   p.mesh.setMatrixAt(p.index,moved)
   p.mesh.instanceMatrix.needsUpdate=true
  }
  last=s.active;amount=s.amount
 }
}
