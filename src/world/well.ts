import type {Material} from 'three'
import {CurvePath,ExtrudeGeometry,LatheGeometry,LineCurve3,Path,QuadraticBezierCurve3,
 Shape,TubeGeometry,Vector2,Vector3} from 'three'
import {extend} from '../visual/local'
import {Batch,metal,flat,pi} from '../visual/kit'
import type {ChamberMaterials} from '../visual/materials'
import {instrumentSpec} from './instrument'
import {plan} from './plan'

const {grid:G,well:Q,ceiling:H}=plan.lab
// ART13–15. Long lamps are recessed in the walls of the two openings.
// The bright cross at a corner is also visible in the facing glass.
// Dimensions are design estimates, not fabrication measurements.
export const recess={radius:G-.013,liner:.016,lens:.083,setback:.188,depth:.362,opening:2*Q}

export function lineWell(b:Batch,m:ChamberMaterials){
 const {radius:R,liner:t,lens,setback,depth,opening}=recess
 const lining=metal(0xae9486,.44,.64,{roughnessMap:m.micro,bumpMap:m.micro,bumpScale:.00016,
  emissive:0xb7795c,emissiveIntensity:.116})
 const source=flat(0xffd8c1,4.05)
 const cap=flat(0xffdcbe,1.83)
 for(let k=0;k<4;k++){
  const r=k*pi/2,dx=Math.sin(r),dz=Math.cos(r)
  function rail(id:string,mat:Material,at:number,y:number,length:number,h:number,d:number){
   b.box(id+'-'+k,mat,at*dx,y,at*dz,length,h,d,r)
  }
  // Butt joint. A long fascia passes the end of each short one.
  const span=2*R+(k%2?-t:t)
  for(const [name,sgn,base] of [['BASE',-1,0],['HEAD',1,H]] as const){
   const y=(distance:number)=>base+sgn*distance
   const outer=setback-lens/2,inner=setback+lens/2
   rail('RETURN-'+name+'-FACE',lining,R,y(outer/2),span,outer,t)
   rail('RETURN-'+name+'-THROAT',lining,R,y((depth+inner)/2),span,depth-inner,t)
   rail('RETURN-'+name+'-SOFFIT',m.dark,R,y(depth+.007),span,.014,t)
   rail('LIGHT-'+name,source,R+.002,y(setback),span,lens,t-.004)
   for(const side of [-1,1]){
    rail('RETURN-'+name+'-CHANNEL'+side,m.steel,R-.005,y(setback+side*(.003+lens/2)),span,.006,.008)
   }
  }
  // The overhead strip sits outside the case. At the foot the matching
  // edge is a narrow non-emissive bead against an exposed steel lip.
  rail('WELL-OVER',cap,G+.048,H-.004,2*G+(k%2?.001:.191),.012,.094)
  rail('PIT-CAP',m.steel,(Q+R-t/2)*.5,-.003,opening+(k%2?0:2*(R-Q)-t),.006,R-Q-t/2)
 }
}

// E1 L289–295 puts machinery on both sides of the occupied storey. ART15
// hides the joints. These are inferred site fittings, separate from the
// 4.5 m column and its inventory. Depth is measured away from each reveal.
export function fitWell(b:Batch,m:ChamberMaterials){
 const inside=recess.radius+recess.liner/2,skin=G-inside
 const edge=inside-.004,face=.594,back=.638,bore=.229,port=1.134,bank=.86
 // A butt-jointed lining stops at the walking grid on the outside. Keep
 // the lap off the grating and clear the cube backers above and below.
 const depth=back+.010
 for(let k=0;k<4;k++){
  const r=k*pi/2,x=Math.sin(r)*(G-skin/2),z=Math.cos(r)*(G-skin/2)
  const span=2*(k%2?inside:G)
  b.box('PIT-'+k,m.black,x,-depth/2,z,span,depth,skin,r)
  b.box('PIT-UP-'+k,m.dark,x,H+depth/2,z,span,depth,skin,r)
 }
 const diagonal=(i:number)=>(i+.5)*pi/2
 const panel=new Shape()
 panel.moveTo(-edge,-edge).lineTo(-edge,edge).lineTo(edge,edge).lineTo(edge,-edge).closePath()
 const centre=new Path()
 centre.absarc(0,0,bore,0,2*pi,false)
 panel.holes.push(centre)
 for(let i=0;i<4;i++){
  const r=diagonal(i),u=Math.sin(r),v=Math.cos(r)
  const corners=[[-.145,port-.031],[.145,port-.031],[.145,port+.031],[-.145,port+.031]]
  const cut=new Path(corners.map(([t,d])=>new Vector2(u*d+v*t,v*d-u*t)))
  cut.closePath()
  panel.holes.push(cut)
 }
 const deck=new ExtrudeGeometry(panel,{depth:.016,curveSegments:24,bevelSegments:1,
  bevelThickness:.002,bevelSize:.002})
 const turn=(points:number[][])=>new LatheGeometry(points.map(([r,y])=>new Vector2(r,y)),48)
 // The flange seats on the cut plate, leaving a dark annulus down to the
 // backing around the narrower continuation of the spindle.
 const collar=turn([[.17,.612],[.17,.581],[.174,.575],[.204,.575],[.209,.578],
  [.231,.578],[.236,.573],[.313,.573],[.319,.579],[.319,face],[.22,face],[.22,.612],[.17,.612]])
 const shaft=turn([[.134,0],[.134,.09],[.131,.12],[.116,.15],[.116,.19],[.121,.21],
  [.121,.28],[.117,.3],[.117,1]])

 // Each pair of three formed conductors leaves a narrow terminal row and
 // bends into a through-slot. The two legs stop at actual mating faces.
 const path=new CurvePath<Vector3>()
 const point=(r:number,d:number)=>new Vector3(0,d,r)
 path.add(new LineCurve3(point(bank,.478),point(bank,.463)))
 path.add(new QuadraticBezierCurve3(point(bank,.463),point(bank,.419),point(bank+.044,.419)))
 path.add(new LineCurve3(point(bank+.044,.419),point(port-.044,.419)))
 path.add(new QuadraticBezierCurve3(point(port-.044,.419),point(port,.419),point(port,.463)))
 path.add(new LineCurve3(point(port,.463),point(port,back)))
 const returnTube=new TubeGeometry(path,20,.0075,7,false)
 for(const s of [-1,1]){
  const id=s>0?'WELL-CROWN':'WELL-FOUNDATION'
  const datum=s>0?H:0,flip=s>0?0:pi
  const at=(d:number)=>datum+s*d
  const end=s>0?plan.lab.base+instrumentSpec.height-H:-plan.lab.base
  b.put(deck,m.dark,id,0,at(face+.002),0,1,1,1,0,-s*pi/2)
  b.box(id+'/SHADOW',m.black,0,at((back+depth)/2),0,2*inside,depth-back,2*inside)
  b.put(collar,m.bronze,id+'/COLLAR',0,datum,0,1,1,1,0,flip)
  b.put(shaft,m.steel,id+'/STEM',0,at(end),0,1,back-end,1,0,flip,0,0x988d80)
  for(let j=0;j<12;j++){
   const r=j*pi/6
   b.cyl(id+'/STUD'+j,m.steel,Math.sin(r)*.274,at(.568),Math.cos(r)*.274,.011,.010)
  }
  for(let i=0;i<4;i++){
   const r=diagonal(i),u=Math.sin(r),v=Math.cos(r),key=id+'/BANK'+i
   b.box(key,m.dark,u*bank,at(.544),v*bank,.348,.100,.130,r)
   for(const k of [-1,1]){
    const z=bank+k*.059
    b.box(key+'/LIP'+k,m.steel,u*z,at(.489),v*z,.348,.010,.012,r)
    b.box(key+'/TAB'+k,m.steel,u*bank+v*k*.154,at(.489),v*bank-u*k*.154,.018,.010,.106,r)
   }
   for(let j=0;j<6;j++){
    const offset=(j-2.5)*.039+(j<3?-.010:.010)
    const x=v*offset,z=-u*offset
    b.cyl(key+'/FERRULE'+j,m.steel,x+u*bank,at(.486),z+v*bank,.014,.016)
    b.put(returnTube,m.champagne,key+'/LOOP'+j,x,datum,z,1,1,1,r+flip,flip,0,0xdcab99)
   }
  }
 }
}

// Square openings in the dark grating. Integrating the repeating top bars
// over the projected pixel keeps them visible at shallow angles without
// drawing a moiré pattern. The cut cells are optically deep, with a dark
// backing, so this material never opens a route through the walking floor.
export const lattice={cells:36,bar:.00285,depth:.0185,frame:.008}
export function grating(m:ChamberMaterials){
 const {cells,bar,depth,frame}=lattice
 const pitch=G/cells
 const grille=metal(0x776961,.46,.704,{roughnessMap:m.micro,envMapIntensity:.48})
 extend(grille,'press-locked-grille',shader=>{
  shader.fragmentShader=`
   vec2 railIntegral(vec2 x, float w){
    return floor(x)*w+min(fract(x),vec2(w));
   }
   float railArea(vec2 x,vec2 pixel,float w){
    vec2 a=x+.5*w;
    vec2 l=(railIntegral(a+.5*pixel,w)-railIntegral(a-.5*pixel,w))/pixel;
    return clamp(1.-(1.-l.x)*(1.-l.y),0.,1.);
   }
   `+shader.fragmentShader.replace('#include <color_fragment>',`
    #include <color_fragment>
    const float pitch=${pitch.toFixed(7)},stopAt=${(depth/pitch).toFixed(5)};
    const float steelWidth=${(bar/pitch).toFixed(6)};
    vec3 gridView=(vec4(vViewPosition,0.)*viewMatrix).xyz;
    vec2 grid=(cameraPosition-gridView).xz/pitch;
    vec2 screenSpan=max(fwidth(grid),vec2(.002));
    float metalBand=railArea(grid,screenSpan,steelWidth);
    float flange=railArea(grid/${cells}.,screenSpan/${cells}.,${(frame/G).toFixed(6)});
    vec2 across=fract(grid);
    vec2 backward=gridView.xz/max(.01,abs(gridView.y));
    vec2 reach=mix(1.-across,across,step(vec2(0.),backward));
    vec2 gap=max(vec2(0.),reach-.5*steelWidth)/max(vec2(.0001),abs(backward));
    float d=min(gap.x,gap.y);
    float face=1.-smoothstep(.0,stopAt,d);
    float grazing=1.-inversesqrt(1.+dot(backward,backward));
    float spread=max(screenSpan.x,screenSpan.y);
    float inside=.032+face*face*(.154+.03*step(gap.x,gap.y));
    float shade=mix(inside,.035+.069*grazing,smoothstep(.09,.6,spread));
    float returnSide=mix(shade,.79,metalBand);
    float grilleResponse=mix(returnSide,.44,flange);
    diffuseColor.rgb*=grilleResponse;
   `).replace('#include <opaque_fragment>',`
    outgoingLight*=mix(.281,.805,smoothstep(.005,.395,grilleResponse));
    #include <opaque_fragment>
   `)
 })
 return grille
}
