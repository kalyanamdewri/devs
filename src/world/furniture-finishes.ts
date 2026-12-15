import * as T from 'three'
import {plan} from './plan'
import {canvas,metal,rng,tau} from '../visual/kit'

type Pixel=(x:number,y:number,jitter:number)=>number
const {abs,cos,sin,exp,min,max}=Math
const sq=(v:number)=>v*v

/** Linear, monochrome maps. The same sample drives albedo, roughness
 * and relief where the surface finish and the microgeometry coincide. */
function swatch(label:string,w:number,h:number,seed:number,pixel:Pixel,wrap=true){
 const data=new Uint8Array(w*h*4),rand=rng(seed)
 for(let y=0,k=0;y<h;y++)for(let x=0;x<w;x++,k+=4){
  const c=Math.round(255*min(1,max(.018,pixel((x+.5)/w,(y+.5)/h,rand()-.5))))
  data[k]=c;data[k+1]=c;data[k+2]=c;data[k+3]=255
 }
 const map=new T.DataTexture(data,w,h,T.RGBAFormat,T.UnsignedByteType)
 map.name=label
 if(wrap)map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.anisotropy=4;map.needsUpdate=true
 return map
}

function hide(){
 return swatch('Pressed hide with recessed stitching',256,256,882,(u,v,j)=>{
  let wrinkle=.013*cos(tau*(6*u+sin(3*tau*v)))+.009*sin(tau*(13*u+7*v))
  if(v<.418){
   // A few shallow lines radiate from the curved corners. Offset the
   // tension at each edge so neither pair reads as a mirrored stamp.
   const x=min(u,1-u),y=min(v-.023,.417-v)
   const lift=(u<.5?.9:1.12)*(v<.22?1.3:.83)
   const strain=y-(x-.03)*.39*lift
   const falloff=exp(-sq((x-.13)*13)-sq((y-.04)*24))
   const crease=(d:number)=>exp(-sq((strain-d)*141))
   wrinkle+=falloff*(.047*crease(.008)-.071*crease(0)-.049*crease(.027))
  }
  const edge=abs(v-.5)
  const a=(u*32)%1
  const stitch=abs(a-.5)<.375&&edge<.004
  const hole=abs(abs(a-.5)-.38)<.09&&edge<.009
  return (stitch?.993:hole?.12:.799-.295*exp(-sq(edge*90)))+j*.057+wrinkle
 })
}
// Fine, irregular valleys between the pressed grains. The periodic
// nearest-pair calculation allows the same relief tile on all cushions.
function leatherGrain(){
 const count=56,rand=rng(9147)
 const marks=Array.from({length:count*count},()=>[rand(),rand()])
 const map=swatch('Seat grain, 204 mm repeat',384,384,827,(u,v,j)=>{
  const x=u*count,y=v*count
  let nearest=10,next=10
  for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
   const i=Math.floor(x)+a,k=Math.floor(y)+b
   const mark=marks[((k+count)%count)*count+(i+count)%count]
   const dist=sq(x-i-mark[0])+sq(y-k-mark[1])
   if(dist<nearest){next=nearest;nearest=dist}
   else if(dist<next)next=dist
  }
  return .845-.19*exp(-(next-nearest)*9)+j*.29
 })
 map.channel=1
 return map
}
function taskKnit(){
 return swatch('Task chair, tensioned knit',384,384,242,(u,v,j)=>{
  const edge=min(min(u,1-u),min(v,1-v)*1.28)
  const thread=cos(tau*96*u)*sin(tau*96*v)*.19+.073*cos(tau*128*v)
  if(edge<.047)return .53+j*.13
  if(edge<.050)return .96
  if(edge<.057)return .29
  return .745+thread+j*.21+.038*cos(tau*(u*3.6+.41*v))
 },false)
}
function grain(){
 const rand=rng(391)
 const hair=Array.from({length:512},()=>rand()-.5)
 return swatch('Station brushed metal',512,256,760,(u,v,j)=>{
  const haze=.011*sin(tau*(v*5+cos(u*tau)))+.009*cos(tau*(u*3-v*7))
  const ring=Math.hypot(u-.56,v-.72)
  const pass=.028*sin(1060*ring+4*sin(tau*v))*max(0,1-abs(ring-.296)*14)
  return .857+.061*hair[Math.floor(u*512)]+j*.076+haze+pass
 })
}
function rugMap(){
 // +Y plane of the rug, UV (0,0) toward the entry at the rear left.
 return swatch('Projection floor, woven pile',512,512,1871,(u,v,j)=>{
  const x=abs(u-.5)*6.28,z=(.5-v)*6.16
  const shadow=exp(-Math.pow((x-1.04)/.68,6)-Math.pow((z-.985)/.62,6))
  const nap=.075*cos(2*tau*u)*cos(4*tau*v)+.068*cos(254*tau*u+4*sin(4*tau*v))
  return (.73+nap+.255*j)*(1-.82*shadow)
 },false)
}
export function upholsteryMaterials(){
 const skin=hide(),pores=leatherGrain(),back=taskKnit(),satin=grain(),pile=rugMap()
 const covered=(color:number,roughness:number)=>metal(color,roughness,.025,{
   map:skin,roughnessMap:pores,bumpMap:pores,bumpScale:.00046,vertexColors:true,
 })
 return {
  bench:covered(0x844c50,.741),
  theater:covered(0x66524c,.561),
  seat:covered(0x272828,.658),
  shell:metal(0x2c3031,.802,.04,{vertexColors:true,map:back,bumpMap:back,bumpScale:.0007}),
  molded:metal(0x302f2e,.485,.093,{vertexColors:true,roughnessMap:back}),
  work:metal(0x493b2c,.281,.649,{envMapIntensity:.58,map:satin,roughnessMap:satin,bumpMap:satin,bumpScale:.00012}),
  silver:metal(0xb6a99b,.229,.883,{envMapIntensity:.674,map:satin,bumpMap:satin,bumpScale:.000066,roughnessMap:satin}),
  floor:metal(0x423734,.97,.01,{map:pile,bumpMap:pile,bumpScale:.0029}),
 }
}

/** The visible layout is inferred. Retain all 69 original reconstruction
 * IDs, including K10, and center the wide space key in its own socket. */
export const tray={x:plan.lab.pad.along,z:0,width:.143,length:.426}
const keyboard=[
 [[0,'CTRL',1.3],[1,'ALT',1.2],[2,'FN',1],[3,'SYS',1],[10,'',6.4],[11,'ALT',1.2],[12,'CTRL',1.2],[13,'←',1],[14,'→',1]],
 [[0,'SHIFT',1.8],...[...'ZXCVBNM,./'].map((v,i)=>[i+1,v,1]),[11,'SHIFT',1.6],[12,'↑',1],[13,'↓',1],[14,'END',1]],
 [[0,'CAPS',1.65],...[..."ASDFGHJKL;'"].map((v,i)=>[i+1,v,1]),[12,'RETURN',2.04],[13,'INS',1],[14,'PGDN',1]],
 [[0,'TAB',1.47],...[...'QWERTYUIOP[]'].map((v,i)=>[i+1,v,1]),[13,'\\',1],[14,'PGUP',1]],
 [[0,'ESC',1.06],...[...'1234567890-='].map((v,i)=>[i+1,v,1]),[13,'DEL',1.42],[14,'HOME',1.25]],
] as [number,string,number][][]

export const keyLayout=keyboard.flatMap((row,j)=>{
 const pitch=(tray.length-.012)/row.reduce((a,b)=>a+b[2],0)
 let z=-(tray.length-.012)/2
 return row.map(([col,text,size])=>{
  const width=size*pitch
  z+=width
  return {id:'K'+(j*15+col),x:tray.x+(j-2)*.026,z:tray.z+z-width/2,text,width:width-.0026}
 })
})

export function legends(){
 const {ctx:g,t}=canvas(1024,344)
 g.fillStyle='#d1cbb9'
 g.textAlign='center'
 g.textBaseline='middle'
 for(const k of keyLayout){
  const x=512+(k.z-tray.z)*1024/tray.length
  const y=172-(k.x-tray.x)*344/tray.width
  g.font=k.text.length>1?'500 11px monospace':'500 16px monospace'
  g.fillText(k.text,x,y,k.width/tray.length*662)
  if(k.text==='F'||k.text==='J')g.fillRect(x-6,y+15,12,2)
 }
 t.name='Workstation key legends'
 return new T.MeshBasicMaterial({map:t,transparent:true,opacity:.76,depthWrite:false,
  polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1})
}
