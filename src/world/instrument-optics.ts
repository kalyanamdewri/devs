import type {MeshStandardMaterial} from 'three'
import {extend} from '../visual/local'
import {plan} from './plan'

type Stations=readonly (readonly [number,number])[]

// Select the two physical decks bounding a fragment. The end faces open
// onto the room. The last plate has no illuminated inserts.
function deckPairs(stations:Stations){
 const pair=([h,r]:readonly number[])=>'vec2('+h.toFixed(4)+','+r.toFixed(4)+')'
 return stations.map((s,i)=>'if(y<'+s[0].toFixed(4)+')return vec4('+
   pair(stations[i-1]??[-2,.4])+','+pair(s)+');').join('\n')+
   '\nreturn vec4('+pair(stations.at(-1)!)+',vec2(7.,.4));'
}

const vertex=`
 #include <project_vertex>
 #ifdef USE_INSTANCING
  propDatum=(instanceMatrix*vec4(transformed,1.)).xyz;
 #else
  propDatum=transformed;
 #endif
`
const grain=`
 #include <roughnessmap_fragment>
 float propRadius=length(propDatum.xz);
 float propFilter=length(fwidth(propDatum));
 float cutPhase=propRadius*5393.+propDatum.y*2165.;
 float tool=sin(cutPhase)*(.5+.5*cos(propDatum.y*883.))*(1.-smoothstep(1.,3.14,fwidth(cutPhase)));
 float polish=sin(dot(propDatum,vec3(79.,29.,37.)))*cos(dot(propDatum,vec3(-36.,89.,47.)));
 roughnessFactor=clamp(roughnessFactor+.03*polish+.041*tool,.081,.38);
`

const library=`
 // Tangential distance to the nearest radial loom and its distance along
 // that arm. The support rods are half a sector out of phase with the looms.
 vec2 propBay(vec2 p){
  vec2 d=abs(p);
  vec2 q=vec2(min(d.x,d.y),max(d.x,d.y));
  return q.x>.41421356*q.y?vec2(q.y-q.x,q.y+q.x)*.70710678:q;
 }
 // Sample the cable bank in the polished face. Trace a ray against the
 // cylinder through a row of connector beds. Its vertical extent ends at
 // the next carrier. A second, staggered row represents the outer stays.
 vec4 propBank(vec2 from,vec3 ray,float radius,float height,float blur,float posts){
  float a=max(.0001,dot(ray.xz,ray.xz));
  float b=dot(from,ray.xz);
  float c=dot(from,from)-radius*radius;
  float disc=b*b-a*c;
  if(disc<=0.)return vec4(0.);
  float t=(-b-sign(c)*sqrt(disc))/a;
  float h=t*abs(ray.y);
  if(t<=0.||h>height)return vec4(0.);
  vec2 hit=from+t*ray.xz;
  vec2 q=propBay(hit);
  float fade=(1.-smoothstep(.81*height,height,h))*smoothstep(.0,.17,sqrt(disc/a)/radius);
  float ramp=smoothstep(.0,.007,h);
  float filterWidth=min(.028,blur+.012*t);
  float incidence=clamp(sqrt(disc/a)/radius,0.,1.);
  float rod=abs(q.x*.92388-q.y*.38268);
  float tip=1.-smoothstep(.005,.009+filterWidth,rod);
  float line=1.-smoothstep(.001,.002+filterWidth,abs(rod-.002));
  float bank=1.-smoothstep(.045,.057+filterWidth,q.x);
  float strandStep=radius*.047/.716;
  float stripe=abs(fract((q.x+.008*sin(h*22.))/strandStep+.5)-.5);
  float strands=mix(1.-smoothstep(.06,.27,stripe),.32,smoothstep(.003,.012,filterWidth));
  float gleam=pow(incidence,6.)*fade;
  vec3 sleeve=vec3(.06,.036,.023)+vec3(2.88,2.08,1.48)*(.21+.79*gleam)*line;
  vec3 cables=vec3(.126,.043,.019)+vec3(.31,.165,.102)*incidence;
  cables*=.15+strands*(.87+2.6*gleam);
  return mix(vec4(cables,.38+.58*strands)*bank,vec4(sleeve,.9)*tip,posts)*fade*ramp*clamp(.011/filterWidth,.04,1.);
 }

 // Catch the seven-turn dark spring in the narrower polished piston.
 // At this distance a single ray to its inner envelope is sufficient.
 vec3 propSpring(vec3 colour,vec3 p,vec3 ray,float blur){
  float a=dot(ray.xz,ray.xz);
  if(a<.0001)return colour;
  float b=dot(p.xz,ray.xz);
  float t=(-b+sqrt(max(0.,b*b-a*(dot(p.xz,p.xz)-.007569))))/a;
  vec3 hit=p+ray*t;
  float h=hit.y-1.86;
  float phase=h*(7./.241)-atan(hit.x,hit.z)*.15915494;
  float dr=abs(fract(phase+.5)-.5)*(.241/7.);
  float visibility=(1.-smoothstep(.005,.016,blur))*(1.-smoothstep(.118,.127,abs(h-.1205)));
  float shadow=1.-smoothstep(.002,.005+blur,dr);
  float glint=1.-smoothstep(.0004,.0012+blur,abs(dr-.0025));
  vec3 spring=vec3(.037,.017,.014)+vec3(.37,.213,.154)*glint;
  return mix(colour,spring,visibility*shadow*.72);
 }

 // Reflected silhouette of the spindle, resolved separately from the
 // wire rings. Highlight position follows the reflected ray on the barrel.
 vec4 propHub(vec2 from,vec3 ray,float height,float blur){
  float a=max(.0001,dot(ray.xz,ray.xz));
  float b=dot(from,ray.xz);
  float disc=b*b-a*(dot(from,from)-.007569);
  if(disc<=0.||b>=0.)return vec4(0.);
  float t=(-b-sqrt(disc))/a;
  float h=t*abs(ray.y);
  if(h<=0.||h>=height)return vec4(0.);
  vec2 p=from+ray.xz*t;
  vec2 slot=propBay(reflect(ray.xz,p/.087));
  float spec=1.-smoothstep(.018,.121+blur,slot.x);
  float fade=smoothstep(.0,.00022,disc)*(1.-smoothstep(.9*height,height,h));
  return vec4(vec3(.089,.036,.025)+vec3(1.6,.826,.522)*spec,.865)*fade;
 }
`

const response=`
 {
  vec4 pair=propPair(propDatum.y);
  float below=propDatum.y-pair.x,above=pair.z-propDatum.y;
  vec2 deck=below<above?pair.xy:pair.zw;
  float gap=min(below,above);
  vec3 sight=normalize(vViewPosition);
  vec3 face=inverseTransformDirection(normal,viewMatrix);
  vec3 ray=inverseTransformDirection(reflect(-sight,normal),viewMatrix);
  float side=abs(dot(normal,sight));
  float r=propRadius;
  float ratio=r/deck.y;
  float faceUp=abs(face.y);
  float edge=1.-smoothstep(.021,.034,gap);
  float rim=edge*smoothstep(.958,.99,ratio)*(1.-smoothstep(.005,.011,r-deck.y));
  float plate=(1.-smoothstep(.010,.014,gap))*smoothstep(.975,.999,faceUp)*smoothstep(.208,.248,ratio)*(1.-rim);
  // Filter turned striations and a slight sweep of the polished face.
  vec2 grainAxis=propDatum.xz/max(r,.001);
  float waviness=.004*sin(r*212.+propDatum.y*28.)+.0024*polish+.005*tool;
  // The exposed edge of a turned band carries a very shallow roll.
  float halfBand=deck.x>3.7?.023:(deck.x>3.4?.017:.011);
  float roll=smoothstep(.57,.94,gap/halfBand)*rim*(1.-smoothstep(.31,.81,faceUp));
  ray=normalize(ray+plate*vec3(grainAxis.x,0.,grainAxis.y)*waviness+
    vec3(0.,.094*roll*sign(propDatum.y-deck.x),0.));
  float crown=smoothstep(2.55,2.9,propDatum.y);
  // Curvature distinguishes a sub-centimetre lead from a rolled sleeve
  // without another per-vertex attribute or a new draw for every finish.
  float curvature=max(length(dFdx(face))/max(length(dFdx(propDatum)),.00001),
                      length(dFdy(face))/max(length(dFdy(propDatum)),.00001));
  float wire=smoothstep(86.,245.,curvature);
  float unresolved=wire*smoothstep(.81,2.2,length(fwidth(face)));
  float hood=smoothstep(.44,.595,r)*(1.-smoothstep(.128,.254,abs(propDatum.y-3.136)));
  float nest=mix(.57,1.,smoothstep(.08,.425,r));
  float shadow=mix(.23,1.,smoothstep(.009,.138,gap));
  float envelope=mix(pair.y,pair.w,below/(above+below));
  float cavity=nest*mix(shadow,1.,smoothstep(.67,1.08,r/envelope));
  float reach=1./max(.003,abs(ray.y));
  vec2 next=ray.y>0.?pair.zw:pair.xy;
  float distanceToPlate=abs(next.x-propDatum.y)*reach;
  vec2 projected=propDatum.xz+ray.xz*distanceToPlate;
  // Clamp the softening by actual footprint and length of the reflected
  // segment, then intersect the four clear panels at the next plate.
  float blur=min(.056,.0018+propFilter*.58+distanceToPlate*roughnessFactor*roughnessFactor);
  vec2 cell=abs(projected);
  vec2 d=abs(vec2(min(cell.x,cell.y),max(cell.x,cell.y)-.394*next.y))-next.y*vec2(.1125,.0945);
  float rectangle=max(max(d.x,d.y),(d.x+d.y+.027*next.y)*.7071);
  float valid=step(.35,next.x)*step(next.x,4.19);
  float lamp=(1.-smoothstep(-blur,blur,rectangle))*valid;
  float halo=(1.-smoothstep(0.,.12+blur,rectangle))*valid;
  // Well coves reflected off convex hardware or the outermost deck.
  float rail=ray.y>0.?${(plan.lab.ceiling+.025-plan.lab.base).toFixed(4)}:${(-.023-plan.lab.base).toFixed(4)};
  float travel=max(0.,(rail-propDatum.y)*sign(ray.y))*reach;
  vec2 intercept=abs(propDatum.xz+ray.xz*travel);
  float miss=abs(max(intercept.x,intercept.y)-${(plan.lab.grid-.024).toFixed(4)});
  float width=.014+min(.14,travel*roughnessFactor*roughnessFactor);
  float strip=1.-smoothstep(.012,.023+width,miss);
  float second=abs(max(intercept.x,intercept.y)-${(plan.lab.cell+.15).toFixed(4)});
  strip+=.39*(1.-smoothstep(.018,.036+width,second));
  float escape=smoothstep(next.y-.067,next.y+.028,length(projected));
  float exposed=mix(.115,1.,escape);
  // The baked room diffuse term has limited resolution between plates.
  // Keep its colour, with the specular component dominant on the metal.
  vec3 stock=diffuseColor.rgb;
  float metal=smoothstep(.018,.22,stock.r+stock.g);
  vec3 dye=mix(vec3(1.,.963,.905),vec3(1.,.637,.467),wire*.29+crown*.59);
  vec3 surface=totalSpecular*dye*(.925-.386*wire)+totalDiffuse*vec3(.31,.248,.231);
  float flank=(1.-smoothstep(1.69,1.91,propDatum.y))*smoothstep(.21,.316,r);
  surface*=mix(vec3(1.),vec3(.476,.379,.328),flank*(1.-rim));
  surface*=mix(vec3(1.),vec3(.91,.69,.59),crown*(1.-rim));
  vec3 base=surface*mix(cavity,.445,rim)*(1.-.53*hood)+totalEmissiveRadiance;
  vec2 fold=propBay(propDatum.xz);
  float mask=1.-smoothstep(.035,.142,fold.x);
  float heat=(1.-smoothstep(.031,.229,gap))*(1.-smoothstep(.16,.44,r));
  base+=heat*(.27+.73*mask)*vec3(.145,.041,.021)*(.21+stock.r);
  // Four real window beds and their local returns on sleeves, uprights
  // and the risers of the spring cage. Each has a softer silver shoulder.
  vec2 principal=abs(propDatum.xz);
  vec2 toWindow=abs(vec2(min(principal.x,principal.y),max(principal.x,principal.y)-.394*deck.y));
  float distanceToWindow=length(vec3(max(toWindow-deck.y*vec2(.112,.094),vec2(0.)),gap));
  float glow=(1.-smoothstep(.01,.149,distanceToWindow))*step(deck.x,4.19);
  vec2 incident=propDatum.xz+ray.xz*.41;
  float slot=1.-smoothstep(.004,.101+propFilter,min(abs(incident.x),abs(incident.y)));
  float narrow=1.-smoothstep(.001,.018+propFilter,abs(incident.x*.38268-incident.y*.92388));
  float shaft=1.-smoothstep(.114,.144,r);
  float nickel=smoothstep(.16,.572,stock.b+.124*stock.g);
  float pillar=1.-smoothstep(.5,.972,faceUp);
  float waist=smoothstep(1.66,1.874,propDatum.y)*(1.-smoothstep(2.38,2.59,propDatum.y));
  vec3 glint=vec3(.112,.071,.054)+slot*vec3(.705,.364,.291)+narrow*vec3(1.947,1.49,1.31);
  base+=glint*pillar*shaft*(.12+.76*waist)*(.21+.89*nickel);
  // Reflect warm copper between the four diagonal racks. The clear
  // ends of the projecting pins catch a sharper highlight from above.
  vec2 rack=abs(vec2(principal.x+principal.y,principal.x-principal.y))*.70710678;
  float level=propDatum.y<2.1?(lowerRack-propDatum.y)/.337:(propDatum.y-upperRack)/.378;
  float board=(1.-smoothstep(.017,.064,abs(rack.x-.184)))*(1.-smoothstep(.047,.104,rack.y))
    *(1.-smoothstep(.418,.57,abs(level-.5)));
  float pin=(1.-smoothstep(.037,.16,abs(fract(level*15.)-.5)))
    *(1.-smoothstep(.002,.009,propFilter));
  vec3 glaze=vec3(.23,.049,.023)+vec3(.836,.49,.39)*pow(abs(ray.y),5.);
  base+=board*glaze*(.65+.51*level+.49*pin)*(.24+.85*stock.r);
  vec2 windowXZ=principal.x>principal.y?vec2(sign(propDatum.x),0.):vec2(0.,sign(propDatum.z));
  vec2 toward=windowXZ*(.394*deck.y)-propDatum.xz;
  vec3 aim=normalize(vec3(toward.x,deck.x-propDatum.y+.000001,toward.y));
  float coupling=max(0.,dot(face,aim));
  float spread=pow(max(0.,dot(ray,aim)),9.);
  vec3 bodyLight=vec3(.275,.136,.083)*(.49+coupling)+vec3(2.64,1.76,1.27)*spread;
  base+=glow*glow*bodyLight*metal*(1.-.84*plate);
  base+=vec3(.202,.154,.124)*(slot+1.5*narrow)*pillar*(nickel*.43+wire*.4);
  base+=rim*roll*vec3(.238,.182,.138)*(.36+slot);
  float transmission=1.;
  if(plate>.001){
   float height=abs(next.x-deck.x);
   float pitch=.5*(deck.y+next.y);
   vec4 bank=vec4(0.),posts=vec4(0.);
   if(height<.6){
    bank=propBank(propDatum.xz,ray,.716*pitch,height,propFilter+.001,0.);
    posts=propBank(propDatum.xz,ray,.825*pitch,height,propFilter+.001,1.);
   }
   vec4 hub=propHub(propDatum.xz,ray,min(.63,height),propFilter);
   transmission=1.-plate*clamp(bank.a+posts.a+hub.a,0.,.93);
   vec2 footprint=fold/deck.y;
   float mount=1.-smoothstep(.14,.192,max(footprint.x,abs(footprint.y-.716)));
   float band=1.-smoothstep(.001,.006+propFilter,abs(ratio-.89));
   vec3 sheen=surface*mix(.085,.224,exposed)*vec3(1.,.731,.593)*transmission;
   vec3 image=hub.rgb*(1.-bank.a)+bank.rgb*(1.-posts.a)+posts.rgb;
   sheen+=image*mix(vec3(1.,.798,.567),vec3(.76,.71,.65),mount);
   sheen+=vec3(.106,.036,.016)*(.45+.55*mask)*(1.-smoothstep(.41,.99,ratio));
   sheen*=1.-.52*(1.-smoothstep(.001,.023,abs(max(footprint.x,abs(footprint.y-.716))-.158)));
   base=mix(base,sheen*(1.-.31*band),plate);
  }
  vec3 reflection=vec3(7.75,5.98,4.87)*lamp+vec3(.481,.118,.052)*halo;
  reflection+=vec3(2.84,2.54,2.23)*strip*exposed;
  base+=reflection*mix(vec3(.39),stock,.69)*(.69+.31*side)*(1.-.63*hood)*transmission*(1.-.64*wire)*metal;
  // The ports under the inverted U manifolds face the adjacent acrylic
  // beds. The bases are baffled, the curved returns catch the light.
  if(propDatum.y>1.833&&propDatum.y<2.112){
   float radial=max(principal.x,principal.y),offset=min(principal.x,principal.y);
   float feeder=(1.-smoothstep(.04,.061,offset))*(1.-smoothstep(.063,.08,abs(radial-.241)))
     *(1.-smoothstep(.133,.183,propDatum.y-1.835));
   vec3 gleam=vec3(.051,.028,.019)+vec3(1.64,1.18,.954)*pow(abs(ray.y),5.);
   base+=feeder*gleam*(.13+.58*wire+.28*nickel)*metal;
   if(r<.078&&r>.025)base=propSpring(base,propDatum,ray,propFilter+.001);
  }
  // Very thin wires can span an entire specular lobe per pixel.
  base=mix(base,base/(vec3(1.)+.56*base)+vec3(.048,.034,.028)*stock,unresolved*.85);
  // The folded frames sit in the shadow of the skirt and catch narrow
  // highlights on the machined edges. The plate-return estimate is too
  // bright for these thin, partly occluded strips and the dark fin edges.
  float outside=smoothstep(deck.y+.003,deck.y+.043,r);
  float frame=outside*(1.-smoothstep(.065,.083,abs(propDatum.y-carrierY)));
  float flare=outside*(1.-smoothstep(.158,.185,abs(propDatum.y-combY)));
  float occlusion=max(frame*(1.-wire),flare);
  vec3 satin=base*mix(vec3(.52,.56,.59),vec3(.29,.32,.34),faceUp);
  base=mix(base,satin/(1.+satin*.72),occlusion);
  float contact=flare*smoothstep(.56,.69,stock.r)*(1.-smoothstep(.25,.33,stock.b));
  base+=contact*vec3(.39,.246,.159)*(.09+.91*(1.-side*side));
  outgoingLight=max(vec3(0.),base);
 }
 #include <opaque_fragment>
`

/** The room and machine stay in the same +Y orientation. Only the foot
 * origin differs. No captured images, extra reflection passes or texture
 * channels are used for these short-range optical approximations. */
export function applyInstrumentOptics(metals:MeshStandardMaterial[],fins:MeshStandardMaterial,stations:Stations){
 const header='varying vec3 propDatum;\n'
 const rack='const float lowerRack='+stations[4][0].toFixed(4)+',upperRack='+(stations[5][0]-.396).toFixed(4)+';\n'
 const shade='const float carrierY='+stations[5][0].toFixed(4)+',combY='+stations[6][0].toFixed(4)+';\n'
 const helpers=rack+shade+'vec4 propPair(float y){\n'+deckPairs(stations)+'\n}\n'+library
 for(const mat of metals)extend(mat,'column-returns-4',shader=>{
  shader.vertexShader=header+shader.vertexShader.replace('#include <project_vertex>',vertex)
  shader.fragmentShader=header+helpers+shader.fragmentShader
   .replace('#include <roughnessmap_fragment>',grain)
   .replace('#include <opaque_fragment>',response)
 })
 extend(fins,'column-smoke-4',shader=>{
  shader.fragmentShader=shader.fragmentShader.replace('#include <opaque_fragment>',`
    // Longer paths through smoke absorb more light at grazing incidence.
    // Bound the path length as light bends into the sheet. Filter the bare
    // room probe to account for the shadow cast by the adjacent hangers.
    float viewCos=abs(dot(normal,normalize(vViewPosition)));
    float path=inversesqrt(.44+.56*viewCos*viewCos);
    diffuseColor.a=1.-pow(1.-diffuseColor.a,path);
    outgoingLight*=vec3(.42,.328,.292);
    outgoingLight/=1.+outgoingLight*2.5;
    outgoingLight+=vec3(.009,.004,.002);
    #include <opaque_fragment>
  `)
 })
}
