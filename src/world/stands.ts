import * as T from 'three'
import {type Batch,metal,pi} from '../visual/kit'
import {type Materials} from '../visual/materials'
import {plan} from './plan'
import {stands,lowTables} from './layout'

/** DESK22 shows two groups of three dark wedges on open frames. ART14
 * gives a partial end view through several layers of glass. The hardware
 * and finish are inferred. No labels or interactive controls are legible. */
export function equipmentStands(b:Batch,m:Materials){
 const {deck,pitch,height,width:w,rail,footRadius,bevel,housingScale}=plan.lab.equipment
 const frame=metal(0x64594c,.385,.8,{roughnessMap:m.micro})
 const housing=metal(0x564c40,.56,.37,{bumpMap:m.micro,bumpScale:.0008})
 const shadow=m.black,foot=m.rubber
 for(const {id,x,z,w,h,d} of lowTables){
  b.box(id+'/DECK',m.dark,x,h-.0135,z,w,.027,d)
  b.box(id+'/FACING',frame,x,h-.028,z+d/2,.001+w,.024,.003)
  for(const u of [-1,1]){
   const tx=x+u*(w/2-.022)
   b.box(id+'/TIE'+u,frame,tx,h-.048,z,.033,.043,d-.016)
   for(const v of [-1,1]){
    const tz=z+v*(d/2-.017)
    b.box(id+'/LEG'+u+v,frame,tx,(h-.032)/2+.009,tz,.037,h-.034,.031)
    b.cyl(id+'/GLIDE'+u+v,foot,tx,.006,tz,.019,.012)
    b.box(id+'/INSERT'+u+v,m.bronze,tx+u*.017,h-.081,tz,.006,.013,.025)
   }
  }
 }
 const outline=new T.Shape()
 const top=height-deck-.024-bevel
 outline.moveTo(-.248,0)
 outline.lineTo(.248,0)
 outline.lineTo(.248,top)
 outline.lineTo(-.018,top)
 outline.lineTo(-.248,.034)
 outline.closePath()
 const shell=new T.ExtrudeGeometry(outline,{depth:.31,steps:1,bevelEnabled:true,
  bevelSegments:2,bevelThickness:bevel,bevelSize:bevel})
 shell.translate(0,0,-.155)
 const slope=Math.atan2(top-.034,.23)
 for(const {x,z,id} of stands){
  const a=(w-rail)/2,d=pitch*3
  for(const side of [-1,1]){
   const key=id+'/RUN'+side
   const tx=x+a*side
   b.box(key,frame,tx,deck-.037,z,rail,.048,d)
   b.box(key+'/TIE',frame,tx,deck-.228,z,.031,.045,d)
   b.box(key+'/SKID',m.dark,tx,.038,z,.035,.023,d)
   // A single dark race on the outer rail disappears behind the deck.
   if(side>0){
    b.box(key+'/LOOM',m.carbon,tx-.056,deck-.206,z,.078,.083,d-.007)
    b.box(key+'/CLIP',m.dark,tx-.098,deck-.173,z,.01,.016,d)
   }
   for(let i=0;i<=3;i++){
    const tz=z+(i-1.5)*(d-.047)/3
    b.box(key+'/UP'+i,frame,tx,(deck-.035)/2+.017,tz,.04,deck-.035,.046)
    b.cyl(key+'/PAD'+i,foot,tx,.01,tz,footRadius,.02)
    b.cyl(key+'/STUD'+i,m.steel,tx,.025,tz,.017,.011)
    for(const y of [deck-.071,deck-.226,.059])
     b.cyl(key+'/BOLT'+i+'-'+y,m.steel,tx+side*.02,y,tz,.0062,.003,0,pi/2)
    if(side<0)for(const y of [.037,deck-.041])
     b.box(id+'/BRACE'+i+'-'+y,frame,x,y,tz,2*a-.039,y<.1?.02:.035,.042)
   }
  }
  for(let i=0;i<3;i++){
   const tz=z+(i-1)*pitch,k=id+'/CASE'+(i+1)
   b.box(k+'/TRAY',m.dark,x,deck-.008,tz,w,.016,pitch-.006)
   // Keep the three trays full width. Their six fitted housings
   // share a scale in plan about the centre of each tray.
   const basis=b.basis
   const placement=new T.Matrix4().makeScale(housingScale,1,housingScale)
    .setPosition((1-housingScale)*x,0,(1-housingScale)*tz)
   b.basis=basis?placement.premultiply(basis):placement
   b.box(k+'/STOOL',foot,x,deck+.009,tz,.436,.018,.273)
   b.box(k+'/FOOT',m.carbon,x,deck+.019,tz,.506,.008,.32)
   b.put(shell,housing,k,x,deck+.024,tz)
   // Separate sloping cover, joint, stainless shoulders and recessed
   // strips on the return. The side plates stop short of the seam.
   const y=deck+.024+(top+.034)/2,mid=x-.133
   const c=Math.cos(slope),s=Math.sin(slope)
   b.box(k+'/GASKET',shadow,mid-.005*s,y+.005*c,tz,.276,.004,.284,0,0,slope)
   b.box(k+'/COVER',m.dark,mid-.008*s,y+.008*c,tz,.269,.004,.278,0,0,slope)
   for(const u of [-1,1])for(const v of [-1,1])
    b.cyl(k+'/PIN'+u+v,m.steel,mid-.011*s+.113*c*u,y+.011*c+.113*s*u,tz+.118*v,.004,.002,0,slope)
   b.box(k+'/BACK',m.dark,x+.253,deck+.139,tz,.004,.182,.262)
   for(let n=0;n<10;n++)
    b.box(k+'/SLOT'+n,shadow,x+.2555,deck+.076+n*.0143,tz,.002,.007,.189)
   for(const side of [-1,1]){
    b.box(k+'/LIP'+side,frame,x+.082,deck+.044,tz+.159*side,.336,.016,.004)
    for(const shift of [-.09,.094])
     b.cyl(k+'/SCREW'+side+'-'+shift,m.steel,x+.126+shift,deck+.197,tz+.159*side,.005,.003,pi/2)
   }
   b.cyl(k+'/TAIL',m.carbon,x+.214,deck-.105,tz,.014,.174)
   b.cyl(k+'/BUSH',m.dark,x+.214,deck-.033,tz,.023,.034)
   b.cyl(k+'/RING',m.bronze,x+.214,deck-.059,tz,.018,.007)
   b.basis=basis
  }
 }
}
