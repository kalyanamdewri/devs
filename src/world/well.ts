import type {Material} from 'three'
import {extend} from '../visual/local'
import {Batch,metal,flat,pi} from '../visual/kit'
import type {ChamberMaterials} from '../visual/materials'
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
