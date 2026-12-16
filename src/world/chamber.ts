import * as T from 'three'
import {plan as p} from './plan'
import {Batch,box,flat,group,mesh,metal,pi,rng} from '../visual/kit'
import {ChamberMaterials,repousse} from '../visual/materials'

/** The chamber has separate contiguous boundaries, including a real opening at the entrance. */
export function buildChamber(m:ChamberMaterials,stamp?:T.DataTexture){
 const root=group('CHAMBER')
 const leaf=repousse(stamp),{tile:q,radius:R,centreY:Y}=p.chamber
 const b=new Batch(root)
 for(let f=0;f<6;f++){
  const turn=f*pi/2
  for(let i=0;i<16;i++)for(let j=0;j<16;j++){
   const u=(i-7.5)*q,v=(j-7.5)*q
   const id='RELIEF-'+f+'-'+i+'-'+j
   if(f===0&&Math.abs(u)<q&&Math.abs(v)<q)continue
   const near=f===0&&Math.abs(u)<6*q&&Math.abs(v)<3*q
   if(f<4){
    const x=Math.cos(turn)*u+Math.sin(turn)*R,z=Math.cos(turn)*R-Math.sin(turn)*u
    b.put(near?leaf.detail:leaf.coarse,leaf.mat,id,x,Y+v,z,q,q,1,turn+pi)
   }else b.put(leaf.coarse,leaf.mat,id,u,Y+(f===4?R:-R),v,q,q,1,0,f===4?pi/2:-pi/2)
  }
 }
 // Trim four exposed cut panels to the 3.9 × 3.58 m opening.
 const ex=p.entry.width/2
 for(const side of [-1,1])
  b.put(leaf.detail,leaf.mat,'RELIEF-RETURN-'+side,side*(q+ex)/2,Y,R,q-ex,2*q,1,pi)
 b.put(leaf.detail,leaf.mat,'RELIEF-OVER',0,(p.entry.height+Y+q)/2,R,ex*2,Y+q-p.entry.height,1,pi)
 b.put(leaf.detail,leaf.mat,'RELIEF-UNDER',0,(Y-q)/2,R,ex*2,q-Y,1,pi)
 const base=Y-R,cap=p.chamber.fieldCap
 b.box('FIELD-BASE',m.dark,0,base+.19,0,20.9,.38,20.9)
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
  const x=i*p.cube.third,z=j*p.cube.third,dim=i||j?1.46:2.16
  const id='FIELD-'+i+'-'+j
  b.box(id+'-BED',m.carbon,x,base+.4,z,6.71,.1,6.71)
  for(let r=0;r<5;r++){
   b.cyl(id+'-DRUM'+r,r===2?m.bronze:m.dark,x,base+.47+r*.048,z,dim*(1.33-r*.128),.06)
  }
  b.cyl(id+'-RIM',m.white,x,base+.70,z,dim*.61,.044)
  b.cyl(id+'-COIL',m.champagne,x,base+.735,z,dim*.54,.083)
  b.cyl(id+'-CAP',m.bronze,x,base+cap.centre,z,dim*.36,cap.thickness)
  for(let k=-10;k<=10;k++){
   if(Math.abs(k)>5)b.box(id+'-RIB'+k,m.bronze,x+.301*k,base+.48,z,.044,.04,6.4)
  }
 }
 b.finish()
 return {root,leaf}
}
/** One 0.75 m panel, divided into nine. Each of the eight outer cells has
 * a smaller gold centre. Duty cycle varies by level and adjacency to light rails. */
function tessera(){
 return new T.ShaderMaterial({name:'Inlaid charcoal tile',vertexShader:`
  varying vec2 v;varying vec3 wp,n;
  void main(){
   mat4 m=modelMatrix*instanceMatrix;
   v=uv;wp=(m*vec4(position,1.)).xyz;n=normalize(mat3(m)*normal);
   gl_Position=projectionMatrix*viewMatrix*vec4(wp,1.);
  }`,fragmentShader:`
  varying vec2 v; varying vec3 wp,n;
  float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
  float max2(vec2 x){return max(x.x,x.y);}
  void main(){
   float d=abs(wp.y-${p.cube.centreY.toFixed(5)});
   vec2 uv=v*3.;
   vec2 brick=fract(uv);
   vec2 edge=min(brick,1.-brick);
   float broad=max2(abs(uv-1.5));
   float small=max2(abs(brick-.5));
   float dist=smoothstep(4.,18.,length(cameraPosition-wp));
   float a=clamp(max2(fwidth(uv))*(.61+.28*dist),.001,.23);
   float fill=1.-smoothstep(.46-a,.46+a,broad);
   fill+=1.-smoothstep(.145-a,.145+a,small);
   fill=clamp(fill,0.,1.);
   vec3 V=normalize(cameraPosition-wp);
   float bevel=smoothstep(.001,.017,min(edge.x,edge.y));
   float band=exp(-pow((d-3.)*(d-3.),.84));
   float rand=hash(floor((wp.xy+wp.zy*vec2(1.,0.)+.13)*1.333333));
   float phase=hash(wp.yx*493.2+wp.zy*109.);
   float shine=.34+.585*pow(max(0.,abs(dot(V,n))),2.);
   float belt=1.-smoothstep(2.1,7.3,d);
   float below=smoothstep(1.15,2.77,wp.y);
   float shoulder=.24+.76*smoothstep(.82,3.1,d);
   float edgeSpill=.32+.68*below;
   float core=(.47*belt+.118*band+.0021)*(.65+.55*rand)*shine;
   float headOn=smoothstep(.48,.76,abs(dot(V,n)));
   core*=mix(edgeSpill*shoulder*.63,1.57-1.28*smoothstep(1.09,3.69,d),headOn);
   core*=mix(.105,1.,min(1.,smoothstep(-.21,2.55,wp.y)+.65*headOn));
   core*=mix(.41+.59*smoothstep(.79,3.16,wp.y),1.,headOn);
   float rim=1.-smoothstep(.39,.72,abs(dot(n,V)));
   float towardCorner=smoothstep(.69,3.1,dot(wp.xz-n.xz*dot(wp,n),V.xz));
   float low=1.-smoothstep(1.74,3.11,d);
   float finish=pow(max(0.,abs(dot(n,V))),6.);
   float soffit=smoothstep(1.21,2.97,d);
   core*=mix(.073,.69,1.-rim)*(.39+.61*low);
   core*=1.-.53*soffit*headOn;
   vec3 base=vec3(.0075,.0054,.0037)*(.24+.72*belt+.24*rand+.19*phase);
   base+=vec3(.061,.025,.006)*low*mix(finish,headOn,.87)*(.42+.74*rand+.62*phase);
   vec3 inlay=vec3(1.,.548,.132)*core*(1.14+phase*.126);
   vec3 col=mix(base,inlay,fill)*(.63+.37*bevel);
   col+=vec3(.024,.013,.004)*band*(1.-.72*headOn)*(.1+.9*below);
   col+=vec3(.017,.009,.0038)*edgeSpill*shoulder*(1.-headOn);
   float engraved=(1.-smoothstep(.004,.024,min(edge.x,edge.y)))*(.17+.83*bevel);
   col+=vec3(.017,.008,.004)*engraved*belt*below;
   col*=.32+.68*smoothstep(.43,2.5,wp.y)+.51*low*headOn;
   col*=1.-.68*soffit*headOn;
   col*=.76+.24*low+.16*headOn;
   col+=vec3(.0018,.0015,.001)*low;
   col*=1.-towardCorner*(.70-.35*soffit);
   col+=vec3(.016,.009,.0024)*dist*band*(.5+.5*below);
   // C02 and the edge of POD-D still resolve the inset squares high
   // above and below the service band. Estimate the broader return from
   // the opposing rails as a function of level and pane orientation.
   float service=smoothstep(1.22,2.42,d);
   float across=smoothstep(.31,.75,abs(dot(n,V)));
   float wall=exp(-.044*(d-2.8)*(d-2.8));
   float returnLight=(.14+.41*across+.45*finish)*(.54+.46*low);
   float glimmer=(.0035+.097*wall*returnLight)*(.36+.89*rand+.16*phase);
   col*=1.-.84*service*smoothstep(.43,.83,abs(dot(n,V)))*(1.-fill);
   col*=1.-.26*headOn*(1.-service)*(1.-fill);
   col+=vec3(1.,.54,.17)*fill*low*headOn*(.032+.193*rand)*smoothstep(.61,.86,abs(dot(V,n)));
   col+=vec3(.023,.012,.004)*wall*(.17+.83*soffit)*(1.-headOn)*across;
   col+=vec3(.039,.019,.007)*exp(-.46*(d-3.)*(d-3.))*across*(1.-headOn*.89)*(.18+.82*(1.-below));
   col+=vec3(1.,.502,.115)*glimmer*fill*(.77+bevel*.31)*(1.-.77*service*headOn);
   col+=vec3(.009,.0052,.0017)*wall*(1.-headOn*.89)*(.35+.65*below);
   col*=1.-.955*smoothstep(.39,.74,abs(dot(n,V)))*service*(1.-fill);
   gl_FragColor=vec4(col,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`})
}

// C07 has hot rails along the face. They are absent head-on in C08.
// A louvred amber lens gives an oblique beam in both directions along the
// strip. This is a material hypothesis, independent of any selected view.
function railLamp(){
 return new T.ShaderMaterial({name:'Amber side-emitting lens',uniforms:{approach:{value:0},motion:{value:0}},vertexShader:`
  varying float oblique;
  void main(){
   mat4 m=modelMatrix*instanceMatrix;
   vec4 v=m*vec4(position,1.);
   oblique=abs(dot(normalize(m[0].xyz),normalize(cameraPosition-v.xyz)));
   gl_Position=projectionMatrix*viewMatrix*v;
  }`,fragmentShader:`
  varying float oblique;
  uniform float approach,motion;
  void main(){
   float beam=max(approach,smoothstep(.185,.525,oblique)*motion);
   beam*=3.5-3.054*smoothstep(.42,.812,oblique);
   gl_FragColor=vec4(vec3(.106,.051,.014)+vec3(10.7,8.0,3.26)*beam,1.);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
  }`})
}
export function buildCube(m:ChamberMaterials,frontOnly=false){
 const root=group('CUBE')
 const {radius:R,centreY:Y,wall:t,third,lampDepth,reveal}=p.cube,unit=third/9
 const skin=tessera(),belt=flat(0xffcf79,5.88),edgeLens=railLamp()
 // A short streak stays below the fixed sill across C07 and POD-A.
 // Model the polished return of the two lower hubs. The true attachment
 // and the distinction between reflection and fixture are unknown.
 const chrome=metal(0xedbd84,.22,.74,{emissive:0xffe4bb,emissiveIntensity:1.72})
 const status=[flat(0x487ed9,1.22),flat(0x54c151,1.36),flat(0xff6337,2.48)]
 const amber=flat(0xffaa44,1.45)
 // A cool return from the status indicators is visible inside the two
 // central recesses in C08. Restrict the fill to their backing plates.
 const behind=m.black.clone()
 behind.emissive.setRGB(.0007,.0065,.0042)
 // The end wall of the desk aisle reads as a dark wine-coloured
 // lining in DESK22. Keep the service levels and exposed face dark.
 const endPlate=new T.MeshStandardMaterial({color:0x230906,metalness:.41,roughness:.68,
  bumpMap:m.micro,bumpScale:.0012,envMapIntensity:.086})
 const random=rng(384)
 for(let f=0;f<(frontOnly?1:4);f++){
  const face=group('FACADE-'+f,root)
  face.rotation.y=pi/2*f
  const b=new Batch(face)
  function pane(id:string,x:number,y:number,width:number,height:number){
   // A very slight projection of the charcoal frame, recessed pane and inner bead.
   const {bead,jambProjection,headProjection}=reveal
   const service=Math.abs(y-Y)>2,lining=service?m.black:m.dark
   b.box(id+'-h',lining,x,y+(height-bead)/2,R-t/2,width,bead,t+headProjection*2)
   b.box(id+'-l',service?m.black:m.bronze,x,y-(height-bead)/2,R-t/2,width,bead,t+headProjection*2)
   for(const s of [-1,1])
    b.box(id+'-v'+s,lining,x+s*(width-bead)/2,y,R-t/2,bead,height,t+jambProjection*2)
   b.face(id+'-pane',m.outerGlass,x,y,R-t*.57,width-.05,height-.05)
  }
  for(let i=-13;i<=13;i++)for(let j=-13;j<=13;j++){
   const x=unit*i,y=Y+j*unit,id='F'+f+'/T'+(i+13)+'.'+(j+13)
   if(Math.abs(i)<=4&&Math.abs(j)<=4)continue
   const large=(k:number)=>Math.abs(k%9)===0
   const nearest=(k:number)=>Math.round(k/9)*9
   if(Math.abs(i-nearest(i))<=1&&Math.abs(j-nearest(j))<=1){
    if(large(i)&&large(j))pane(id+'-2',x,y,unit*3,unit*3)
    continue
   }
   // Large groups are glazed through at the work level, upper and lower levels have recesses.
   if(i%3===0&&j%3===0){pane(id+'-1',x,y,unit,unit);continue}
   const westEnd=(f===2&&i>4||f===0&&i< -4)&&Math.abs(j)<3
   b.box(id,Math.abs(j)>=3?m.black:westEnd?endPlate:m.dark,x,y,R-t/2-.002,unit-.001,unit-.001,t)
   b.face(id+'/gold',skin,x,y,R+.0002,unit,unit)
   // C02, C07 and POD-D each resolve nine lamps on a complete belt.
   if(Math.abs(j)===4&&Math.abs(i)>=5){
    b.box(id+'/housing',m.black,x,y,R+.016,.251,.251,.045)
    b.box(id+'/lamp',edgeLens,x,y,R+lampDepth,.234,.234,.021)
   }
  }
  // Centre third in each face is an office window with deep service reveals.
  for(const side of [-1,1]){
   const floor=side<0?-.067:p.lab.ceiling+.067
   b.box('BAND-RETURN-'+f+side,m.bronze,0,floor,R-.155,third,.13,.39)
   const y=side<0?-.9:p.lab.ceiling+.9
   b.box('FASCIA-'+f+side,f===0?behind:m.black,0,y,R-.97,third,1.75,.15)
   b.box('FASCIA-EDGE-'+f+side,m.dark,0,y+side*.717,R-.45,third,.071,1)
   if(f===0){
    // C08. A dim upper annulus and two small groups of indicators sit over
    // the collar. The cooler recess below it contains a pair of radial grilles.
    const drum=new T.CylinderGeometry(1,1,1,44),z=R-.49
    if(side>0){
     b.box('UPPER-RETURN',behind,0,y,z-.32,6.55,1.52,.24)
     for(let k=-3;k<=3;k++){
      const tx=k*.233
      b.put(drum,m.carbon,'HEADER-CORE-'+k,tx,y,z,.591,.198,.591,-pi/2,0,pi/2)
      b.box('HEADER-VANE-'+k,m.dark,tx,y,z+.166,.031,1.07,.32)
     }
     for(const sign of [-1,1]){
      const id='ARC-'+sign
      for(let n=0;n<2;n++)for(let k=-3;k<=3;k++){
       const a=k*.279
       const x=sign*(.803+.077*n+.073*Math.cos(a))
       b.box(id+'/trace'+n+'.'+k,status[1],x,y+.582*Math.sin(a),z+.307+.125*Math.cos(a),.024,.116,.026,0,0,sign*.128*Math.sin(a))
      }
      for(let n=0;n<3;n++){
       const x=sign*(1.23+n*.233)
       b.box(id+'/driver'+n,m.carbon,x,y,z,.228,1.30,.43)
       for(let j=-3;j<=3;j++){
        b.box(id+'/face'+n+'.'+j,m.dark,x,y+j*.169,z+.224,.217,.125,.031)
        if((n+j)%2===0)b.box(id+'/pilot'+n+'.'+j,status[0],x,y+j*.169,z+.243,.021,.05,.01)
       }
      }
      for(let n=0;n<4;n++){
       const x=sign*(2.03+n*.33)
       b.box(id+'/cabinet'+n,m.black,x,y,z,.30,1.236,.514)
       for(let j=-2;j<=2;j++){
        b.box(id+'/slot'+n+'.'+j,m.carbon,x,y+.198*j,z+.282,.253,.151,.05)
        if(n===0||n===2)b.box(id+'/alert'+n+'.'+j,n===0?status[2]:m.bronze,x+.061*sign,y+.198*j,z+.312,n?.081:.028,.027,.01)
       }
      }
     }
    }else{
     for(const sign of [-1,1]){
      const x=sign*1.805,id='EXTRACT-'+sign
      b.box(id+'-BAY',behind,x,y,z-.08,2.44,1.394,.29)
      for(let n=0;n<4;n++){
       b.put(drum,[m.dark,m.bronze,m.carbon,m.black][n],id+'/rim'+n,x,y,z+.065+n*.016,.616-.022*n,.021,.616-.022*n,0,pi/2)
      }
      b.cyl(id+'-rail',m.carbon,x,y,R-.024,.042,.805,pi/2)
      b.cyl(id+'-tip',m.dark,x,y,R+.39,.049,.041,pi/2)
      b.face(id+'-return',chrome,x+sign*.042,y,R-.016,.778,.022,sign*pi/2)
      b.put(drum,m.dark,id+'-hub',x,y,z+.16,.167,.096,.167,0,pi/2)
      b.put(drum,m.dark,id+'-bolt',x,y,z+.228,.117,.05,.117,0,pi/2)
      for(let n=0;n<16;n++){
       const a=n*pi/8
       b.box(id+'/fan'+n,m.dark,x+.346*Math.cos(a),y+.346*Math.sin(a),z+.173,.361,.069,.07,0,.49,a+.31)
      }
      for(const s of [-1,1]){
       b.box(id+'/brace'+s,m.carbon,x,y,z+.258,.034,1.66,.035,0,0,s*1.021)
       b.box(id+'/cage'+s,m.dark,x+.908*s,y,z+.06,.058,1.29,.315)
      }
      for(let j=0;j<8;j++)b.box(id+'/vertical'+j,j===2?m.bronze:m.dark,sign*(.08+j*.069),y,z+.13,.029,1.29,.057)
      for(let j=0;j<6;j++)b.box(id+'/louvre'+j,m.black,sign*2.825,y+(j-2.5)*.17,z+.15,.57,.031,.184,0,-.36)
     }
     for(const end of [-1,1])b.box('LUG-'+end,m.champagne,0,y+.607*end,z+.226,.378,.041,.035)
    }
   }else for(let k=-13;k<=13;k++){
    const x=.226*k, z=R-.38-random()*.28
    const id='RACK-'+f+'.'+side+'.'+k
    b.box(id,m.carbon,x,y,z,.18,1.31,.26)
    for(let j=0;j<5;j++){
     b.box(id+'/fin'+j,m.dark,x,y+.24*(j-2),z+.14,.16,.044,.034)
     if(random()<.33)b.box(id+'/pilot'+j,status[Math.floor(random()*3)],x+.041,y+.24*(j-2),z+.163,.017,.024,.009)
    }
   }
  }
  if(f!==0){
   for(let i=-1;i<=1;i++){
    b.face('WINDOW-'+f+i,m.outerGlass,i*2.25,Y,R-t*.51,2.248,p.lab.ceiling)
    b.box('GASKET-'+f+i,m.dark,i*2.25-1.125,Y,R-.17,.012,p.lab.ceiling,.022)
   }
  }else{
   for(const sign of [-1,1]){
    b.face('LATERAL-'+sign,m.gateGlass,sign*2.602,Y,R-.16,1.545,p.lab.ceiling)
    b.box('DOCK-SILL-'+sign,m.steel,sign*2.6,.022,R-.16,1.55,.045,.25)
   }
  }
  b.finish()
 }
 if(frontOnly)return {root,signal}
 // Recess backers above and below the occupied level.
 const b=new Batch(root)
 for(const s of [-1,1]){
  b.box('SHADOW-VOLUME-'+s,m.black,0,Y+s*5.95,0,18.24,7.1,18.24)
  const y=Y+s*R
  b.box('DECK-'+s,m.carbon,0,y-s*.12,0,2*R,.236,2*R)
  for(let i=-13;i<=13;i++)for(let j=-13;j<=13;j++){
   if(Math.max(Math.abs(i),Math.abs(j))===13)
    b.box('BEACON-'+s+i+j,belt,i*unit,y+s*.03,j*unit,.277,.057,.277)
   else if(i%3===0||j%3===0)
    b.box('INSET-'+s+i+j,m.dark,i*unit,y+s*.004,j*unit,.72,.017,.72)
  }
  for(let i=-1;i<=1;i++)for(let k=-1;k<=1;k++){
   const x=i*third,z=k*third,id='NODE-'+s+i+k
   const scale=i||k?1:1.66
   for(let n=0;n<3;n++){
    b.cyl(id+n,n===2?m.champagne:m.dark,x,y+s*(.04+.046*n),z,(1.05-.174*n)*scale,.05)
   }
   b.cyl(id+'-ring',m.white,x,y+s*.17,z,.626*scale,.036)
   const cap=p.chamber.cubeCap
   b.cyl(id+'-cap',m.carbon,x,y+s*cap.centre,z,.53*scale,cap.thickness)
   for(let a=0;a<16;a++)b.cyl(id+'-pin'+a,amber,x+scale*.84*Math.cos(pi*a/8),y+s*.134,z+scale*.84*Math.sin(pi*a/8),.018,.04)
  }
  for(const i of [-1,1])for(const j of [-1,1]){
   const coupler=['COUPLER',s,i,j].join('.')
   b.cyl(coupler,m.white,i*2.81,y+s*.053,j*2.81,.392,.051)
   b.cyl(coupler+'-IN',m.bronze,i*2.81,y+s*.093,j*2.81,.316,.081)
  }
 }
 b.finish()
 // The row responds to the carrier position, including empty journeys.
 // Lamp logic is inferred from C07, C08 and the near-dock appearance in POD-D.
 function signal(distance:number,remaining:number){
  edgeLens.uniforms.motion.value=T.MathUtils.smoothstep(distance,.02,.95)
  edgeLens.uniforms.approach.value=T.MathUtils.smoothstep(remaining,.03,.28)*(1-T.MathUtils.smoothstep(remaining,.65,1.83))
 }
 return {root,signal}
}
