import * as T from 'three'
import {halfSide,sampleMesh} from '../systems/specimen'
import {Batch,group,metal,rng,tau} from '../visual/kit'
import type {ChamberMaterials} from '../visual/materials'

/** Periodic crystal facets. R is height and G modulates roughness. The
 * nearest two sites form a slightly recessed seam between adjacent grains.
 */
function grain(){
 const random=rng(817),cells=24,size=cells*8
 const sites=Array.from({length:cells*cells},()=>({
  x:.1+random()*.8,y:.1+random()*.8,h:.58+.36*random(),r:.53+.46*random(),
  dx:random()-.5,dy:random()-.5
 }))
 const data=new Uint8Array(size*size*4)
 for(let y=0,i=0;y<size;y++)for(let x=0;x<size;x++,i+=4){
  const u=x*cells/size,v=y*cells/size
  let best=Infinity,next=Infinity,height=0,rough=0
  for(let b=Math.floor(v)-1;b<=Math.floor(v)+1;b++)for(let a=Math.floor(u)-1;a<=Math.floor(u)+1;a++){
   const s=sites[((b+cells)%cells)*cells+(a+cells)%cells]
   const dx=u-a-s.x,dy=v-b-s.y,d=dx*dx+dy*dy
   if(d<best){
    next=best;best=d
    height=s.h+(dx*s.dx+dy*s.dy)*.38
    rough=s.r
   }else next=Math.min(next,d)
  }
  const edge=Math.max(0,1-6*(next-best))
  data[i]=255*T.MathUtils.clamp(height-.37*edge,0,1)
  data[i+1]=255*Math.min(1,rough+.26*edge)
  data[i+2]=255
  data[i+3]=255
 }
 const map=new T.DataTexture(data,size,size)
 map.name='SPECIMEN / facet relief'
 map.wrapS=map.wrapT=T.RepeatWrapping
 map.generateMipmaps=true
 map.minFilter=T.LinearMipmapLinearFilter
 map.magFilter=T.LinearFilter
 map.anisotropy=4
 map.needsUpdate=true
 return map
}

/** A separate bakeable batch lets us account for the complete specimen
 * independently of the underlying scanner. The table surface is at .9685.
 */
export function placeSpecimen(b:Batch,m:ChamberMaterials,x:number,z:number):void{
 const parts=new Batch(group('SCAN-SAMPLE',b.root),b.shadows)
 parts.basis=b.basis
 const support=.9685,top=support+.033
 const lathe=(profile:number[][])=>new T.LatheGeometry(profile.map(([r,y])=>new T.Vector2(r,y)),64)
 const spindle=lathe([
  [.018,0],[.153,0],[.158,.003],[.158,.009],[.155,.012],[.155,.021],[.162,.024],
  [.162,.029],[.158,.033],[.018,.033],[.018,0]
 ])
 const bezel=lathe([
  [.155,.013],[.156,.013],[.157,.014],[.157,.019],[.156,.020],[.155,.020],[.155,.013]
 ])
 parts.put(spindle,m.dark,'SPECIMEN/MOUNT',x,support,z)
 parts.put(bezel,m.champagne,'SPECIMEN/COLLAR',x,support,z)
 for(let i=0;i<64;i++){
  const a=tau*i/64,long=i%8===0
  parts.box('SPECIMEN/DIVISION-'+i,m.champagne,x+.149*Math.sin(a),top+.0002,z+.149*Math.cos(a),
   long?.0024:.0011,.0004,long?.012:.005,a)
 }
 const map=grain()
 // Keep a neutral albedo across the crystal boundaries. The spectral
 // warmth comes from the room. Individual facets vary in polish and depth.
 const sugar=metal(0xfffbf5,.78,0,{vertexColors:true,bumpMap:map,bumpScale:.0032,roughnessMap:map})
 sugar.name='Pressed sugar'
 parts.put(sampleMesh(),sugar,'SPECIMEN',x,top+halfSide,z)
 // Scattered edge material belongs to the support and is omitted from cuts.
 const random=rng(1771),chip=new T.IcosahedronGeometry(1,0)
 chip.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(chip.attributes.position.count*3).fill(1),3))
 chip.computeBoundingBox()
 for(let side=0;side<4;side++)for(let i=0;i<9;i++){
  const u=.100+random()**2*.014,v=(i+random()*.6-4.3)*.018
  const dx=[u,v,-u,-v][side],dz=[v,-u,-v,u][side]
  const a=.0013+random()*.0018,h=a*(.54+.42*random())
  parts.put(chip,sugar,'SPECIMEN/GRAIN-'+side+'-'+i,x+dx,top-chip.boundingBox!.min.y*h,z+dz,
   a,h,a*.74,tau*random())
 }
 parts.finish()
}
