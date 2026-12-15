import * as T from 'three'
import {plan} from '../world/plan'
import {extend} from './local'
import type {RingLight} from './night'

type Lit=T.MeshStandardMaterial|T.MeshLambertMaterial|T.MeshPhongMaterial

function materials(root:T.Object3D){
 const set=new Set<Lit>()
 root.traverse(node=>{
  if(node instanceof T.Mesh)for(const m of Array.isArray(node.material)?node.material:[node.material]){
   if(m instanceof T.MeshStandardMaterial||m instanceof T.MeshLambertMaterial||m instanceof T.MeshPhongMaterial)set.add(m)
  }
 })
 return set
}

/** Keep both lighting rigs in the scene. Sun/shade on the trail should
 * stay put when viewed through the cabin, and studio light must not place
 * a second sun in the polished roof. Marks each directional light by its
 * direction and the two hemispheres by their cool/warm sky chromaticity.
 * No reliance on WebGLRenderer's sorting order or the shadow preset. */
export function separateRigs(indoor:T.Group,outdoor:T.Group,character:T.Group,sky:T.Texture,sun:T.Vector3,ring:RingLight){
 const inside=materials(indoor),outside=materials(outdoor),mobile=materials(character)
 const lighting=T.ShaderChunk.lights_fragment_begin
 const beam='getDirectionalLightInfo( directionalLight, directLight );'
 const hemisphere='getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal );'
 if(!lighting.includes(beam)||!lighting.includes(hemisphere))throw Error('Incompatible Three lighting library')
 const light=lighting
  .replace(beam,beam+`
    directLight.color*=mix(1.-outdoorLight,outdoorLight,
     step(.997,dot(directLight.direction,mat3(viewMatrix)*solarDirection)));`)
  .replace(hemisphere,`getHemisphereLightIrradiance( hemisphereLights[ i ], geometryNormal )
   *mix(1.-outdoorLight,outdoorLight,step(hemisphereLights[ i ].skyColor.r,hemisphereLights[ i ].skyColor.b));`)
 for(const mat of new Set([...inside,...outside,...mobile])){
  const shared=mobile.has(mat)||(inside.has(mat)&&outside.has(mat))
  const kind=shared?'threshold':outside.has(mat)?'exterior':'interior'
  if(kind==='exterior'&&mat instanceof T.MeshStandardMaterial&&!mat.envMap){
   mat.envMap=sky
   mat.envMapIntensity=.47
  }
  extend(mat,'two-zones-'+kind,shader=>{
   shader.uniforms.solarDirection={value:sun}
   const weight=shared?`
    vec3 lightPosition=cameraPosition-(vec4(vViewPosition,0.)*viewMatrix).xyz;
    float outdoorLight=smoothstep(${(plan.entry.door-.47).toFixed(2)},30.2,lightPosition.z);`:
    'const float outdoorLight='+(outside.has(mat)?'1.0;':'0.0;')
   shader.fragmentShader='uniform vec3 solarDirection;\n'+shader.fragmentShader.replace('#include <lights_fragment_begin>',weight+'\n'+light)
   if(kind!=='interior')ring.bind(shader,mat.name,mobile.has(mat))
  })
 }
}
