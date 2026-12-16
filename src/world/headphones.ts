import * as T from 'three'
import {Batch,group,metal,pi} from '../visual/kit'
import type {Materials} from '../visual/materials'
import {flex} from './furniture-forms'
import {stations} from './layout'

// E4 lines 2197–2202 establish listening, with no visible model. The pair
// is shared lab equipment. Both ear pads rest on the desk, clear of the pad
// and the visitor's writing hand. Dimensions below are in metres.
export const phonesDesk='DESK-R2'
export function headphones(parent:T.Group,m:Materials,shade:T.Material){
 const desk=stations.find(s=>s.id===phonesDesk)!
 const root=group('LISTENING-SET',parent,desk.x,.7735,desk.z)
 root.rotation.y=desk.yaw>0?pi:0
 // Move the whole assembly and its socket away from the new end rail.
 root.position.z-=.067*Math.sign(desk.yaw)
 const b=new Batch(root),cx=-.24,cz=-.578
 const finish=metal(0x29231e,.34,.63,{bumpMap:m.micro,bumpScale:.00011})
 const profile=(pairs:number[][])=>new T.LatheGeometry(pairs.map(([x,y])=>new T.Vector2(x*.001,y*.001)),44)
 const pad=profile([[0,8],[19,8],[23,5],[26,2],[29,0],[36,0],[40,2],[42,7],[42,14],[41,17],[38,20],[0,20]])
 const body=profile([[0,17],[39,17],[41,20],[41,23],[40.5,26],[38,27],[35,35],[32,37],[26,39],[23,39],[23,37.8],[0,37.8]])
 const ring=new T.TorusGeometry(.0403,.0012,6,44)
 const bearing=new T.TorusGeometry(.020,.00073,6,36)
 for(const sign of [-1,1]){
  const z=cz+sign*.065,id='EAR-'+(sign<0?'R':'L')
  b.face(id+'/contact',shade,cx,.00021,z,.211,.174,0,-pi/2)
  b.put(pad,m.leather,id+'/pad',cx,0,z,1.156,1,1)
  b.put(body,finish,id+'/shell',cx,0,z,1.13,1,1)
  b.put(ring,m.champagne,id+'/trim',cx,.0235,z,1.13,1,1,0,pi*.5)
  b.put(bearing,m.steel,id+'/bearing',cx,.0382,z,1.13,1,1,0,pi*.5)
  for(let n=-6;n<=6;n++)
   b.box(id+'/slot'+n,m.black,cx,.03795,z+.0024*n,.0018*Math.sqrt(376-5*n*n),.00064,.00123)
  b.cyl(id+'/swivel',m.steel,cx+.041,.027,z,.0061,.016,0,pi*.5)
  b.box(id+'/neck',finish,cx+.057,.027,z,.021,.018,.015)
  b.box(id+'/slide',m.steel,cx+.079,.027,z,.032,.007,.011)
  b.box(id+'/end',finish,cx+.10,.027,z,.021,.021,.018)
  for(let n=0;n<4;n++)b.box(id+'/detent'+n,m.black,cx+.070+.005*n,.0306,z,.001,.0004,.008)
  b.cyl(id+'/axle',m.champagne,cx+.10,.038,z,.004,.002)
 }
 // Resilient bow, rounded on both edges. Its two slides enter the yokes.
 const bow=(id:string,material:T.Material,r:number,thick:number,width:number,top:number)=>{
  const shape=new T.Shape()
  shape.absarc(0,0,r+thick/2,-pi/2,pi/2,false)
  shape.absarc(0,0,r-thick/2,pi/2,-pi/2,true);shape.closePath()
  const g=new T.ExtrudeGeometry(shape,{depth:width,curveSegments:20,bevelThickness:.0007,bevelSize:.0007,bevelSegments:2})
  b.put(g,material,id,cx+.101,top,cz,1.32,1,1,0,pi/2)
 }
 bow('BOW-SPRING',m.steel,.065,.002,.021,.0375)
 bow('BOW-CUSHION',m.leather,.0595,.008,.024,.039)
 b.face('BOW-SHADE',shade,cx+.144,.00025,cz,.168,.259,0,-pi/2)
 // A soft lead leaves the underside of one ear, turns back on itself
 // once and ends at a dedicated socket in the free corner of the table.
 const points:[number,number,number][]=[
  [cx-.043,.021,cz-.065],[-.317,.014,-.632],[-.342,.0033,-.611],
  [-.349,.0022,-.578],[-.317,.0022,-.532],[-.317,.0022,-.486],
  [-.263,.0022,-.436],[-.080,.0022,-.446],[.020,.0022,-.554],
  [.115,.0022,-.556],[.149,.0022,-.614],[.108,.0022,-.658],
  [.048,.0022,-.629],[.034,.0044,-.555],[.077,.006,-.506],
  [.180,.0022,-.503],[.221,.012,-.522],[.231,.024,-.557],[.231,.018,-.576]]
 b.put(flex(points,.0018,8),m.rubber,'CABLE',0,0,0)
 b.cyl('SOCKET',m.black,.231,.0009,-.576,.012,.002)
 b.cyl('SOCKET-RING',m.champagne,.231,.002,-.576,.007,.0025)
 b.cyl('TERMINATION',finish,.231,.010,-.576,.005,.017)
 b.finish()
 return root
}
