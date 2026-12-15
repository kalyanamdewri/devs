import * as T from 'three'
import {plan} from '../world/plan'
import {parkedShift,stands,lowTables,seats,stations,scanner,projector} from '../world/layout'

/** Approximate diffuse return under the square windows. One texel covers 8 cm.
 * R carries warm scatter, G carries contact visibility, B carries the cove.
 * The occluders are the same objects used for walkable space. The smaller
 * pedestal and tyre shadows live on the actual furniture.
 */
const sat=(v:number)=>Math.max(0,Math.min(1,v))
const square=(x:number)=>x*x
function windowRow(x:number,z:number){
 const a=Math.abs(x),end=Math.abs(z)
 const large=Math.max(0,a-2.47)
 const main=.79*Math.exp(-square(large/1.34))
 const flank=.67*Math.exp(-square((a-plan.cube.third)/1.5))
 const slot=.12*Math.exp(-square((a-4.5)/.62))
 return (main+flank+slot)*Math.exp(-square((end-10.12)/4.07))
}
export function bakeRoom(){
 const size=256,diam=plan.cube.radius*2
 const map=new Uint8Array(size*size*4)
 for(let j=0,i=0;j<size;j++)for(let k=0;k<size;k++,i+=4){
  const x=((k+.5)/size-.5)*diam,z=((j+.5)/size-.5)*diam
  const ax=Math.abs(x),az=Math.abs(z)
  const rim=Math.max(ax,az),dist=plan.lab.wall-rim,core=Math.abs(rim-plan.lab.cell-.14)
  const access=z< -6.42&&ax<3.38
  const blackBox=x>3.35&&z< -3.38
  const lit=blackBox||access?0:windowRow(x,z)*(z>0&&ax<2.3?.55:1)+windowRow(z,x)
  let vis=.7+.3*sat(dist*4)
  for(const st of stations)vis-=.37*Math.exp(-square((x-st.x)/.76)-square((z-st.z)/1.17))
  for(const s of seats)vis-=.34*Math.exp(-square((x-s.x-parkedShift(s))/.54)-square((z-s.z)/.53))
  for(const t of stands)vis-=.27*Math.exp(-square((x-t.x)/.48)-square((z-t.z)/1.23))
  for(const t of lowTables)vis-=.35*Math.exp(-square((x-t.x)/.94)-square((z-t.z)/.4))
  vis-=.68*Math.exp(-square((x-scanner.x)/1.48)-square((z-scanner.z)/.87))
  vis-=.50*Math.exp(-square((x-projector.x)/2.57)-square((z-projector.z)/.49))
  const returnLight=.47*Math.exp(-core*5.4)+.22*Math.exp(-Math.abs(dist)*2.5)
  map[i]=255*sat(lit);map[i+1]=255*sat(vis);map[i+2]=255*sat(returnLight);map[i+3]=255
 }
 const texture=new T.DataTexture(map,size,size)
 texture.minFilter=texture.magFilter=T.LinearFilter;texture.needsUpdate=true
 const backstop={value:1}
 function apply(mat:T.MeshStandardMaterial,amount:number){
  mat.onBeforeCompile=shader=>{
   shader.uniforms.irradianceMap={value:texture}
   shader.uniforms.indirectGain={value:amount}
   shader.uniforms.backstop=backstop
   shader.vertexShader='varying vec2 labUV;\n'+shader.vertexShader.replace('#include <project_vertex>',`
     #include <project_vertex>
     vec4 worldDatum=vec4(transformed,1.);
     #ifdef USE_INSTANCING
      worldDatum=instanceMatrix*worldDatum;
     #endif
     labUV=(modelMatrix*worldDatum).xz/${diam.toFixed(2)}+.5;
   `)
   shader.fragmentShader='uniform sampler2D irradianceMap;uniform float indirectGain,backstop;varying vec2 labUV;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 field=texture2D(irradianceMap,labUV).rgb;
    vec3 bounced=vec3(.31,.203,.076)*field.r+vec3(.26,.18,.094)*field.b;
    outgoingLight=mix(outgoingLight,(outgoingLight+bounced*indirectGain)*mix(.27,1.,field.g),backstop);
    #include <opaque_fragment>
   `)
  }
  mat.customProgramCacheKey=()=>'window-irradiance-v1'
 }
 return {apply,texture,setBackstop:(n:number)=>{backstop.value=n}}
}
