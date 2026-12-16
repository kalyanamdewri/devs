import * as T from 'three'

/** One fixed probe for the whole meadow. Rays from the actual rippled surface
 * meet a proxy floor, facade or treeline before sampling the cube. This keeps
 * the horizon tied to eye height as the player moves between markers. */
const projected=T.ShaderChunk.envmap_physical_pars_fragment.replace(
  'return envMapColor.rgb * envMapIntensity;',`
    if (meadowReady < .5) return envMapColor.rgb * envMapIntensity;
    vec3 at = meadowPoint - meadowEye;
    // A shallow vertical roll redirects a narrow strip of the field
    // on each face. Use the same object-space slope from every eye.
    float bow=meadowFold.x*2.;
    reflectVec.y-=bow*(1.-reflectVec.y*reflectVec.y);
    reflectVec=normalize(reflectVec);
    vec3 signR = step(vec3(0.),reflectVec)*2.-1.;
    vec3 safeRay = signR * max(abs(reflectVec),vec3(.0001));
    vec3 target = mix(vec3(-43.,-1.34,-14.),vec3(43.,31.,25.),step(vec3(0.),reflectVec));
    vec3 distanceToFace = (target-at)/safeRay;
    float t=max(.01,min(distanceToFace.x,min(distanceToFace.y,distanceToFace.z)));
    vec3 sampleDir=at+t*reflectVec;
    vec3 reflection=textureLod(meadowCube,sampleDir,1.31+.94*smoothstep(2.,28.,length(meadowPoint-cameraPosition))+roughness*3.).rgb;
    // Bound the gain to the reflected floor, leaving trees, the
    // building and the fallback environment in their own exposure.
    float field = 1.-smoothstep(-1.34,-.78,sampleDir.y);
    reflection*=mix(1.22,2.24*meadowFold.z,field);
    return mix(envMapColor.rgb,reflection,.914)*envMapIntensity;`
)

/** Refresh on context restoration, a lighting change or late asset delivery.
 * Low quality samples the procedural PMREM alone. */
export class MeadowProbe {
  private target?:T.WebGLCubeRenderTarget
  private canvas?:HTMLCanvasElement
  private captured=false
  private low=false
  private readonly map = new T.Uniform<T.CubeTexture|null>(null)
  private readonly ready = new T.Uniform(0)
  private readonly eye = new T.Vector3()
  readonly invalidate=()=>{
    this.captured=false
    this.map.value=null
    this.ready.value=0
  }
  constructor(private posts:T.InstancedMesh<T.BufferGeometry,T.MeshStandardMaterial>) {
    const m=posts.material
    m.customProgramCacheKey=()=>'meadow-reflection-v3'
    m.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,{meadowCube:this.map,meadowReady:this.ready,meadowEye:{value:this.eye}})
      shader.vertexShader='attribute vec3 tension; varying vec3 meadowFold; varying vec3 meadowPoint;\n'+shader.vertexShader
        .replace('#include <uv_vertex>',`
          #include <uv_vertex>
          // Unequal stretching between the edge folds of each foil face.
          vec2 phase=instanceMatrix[3].xz;
          meadowFold=mix(vec3(0.,.97,.255),tension,max(-normal.z,0.));
          vNormalMapUv += phase * vec2(.81,.23) + normal.xz * vec2(.12,.43);`)
        .replace('#include <begin_vertex>',`
          #include <begin_vertex>
          meadowPoint=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;`)
      shader.fragmentShader=`
        varying vec3 meadowPoint;
        varying vec3 meadowFold;
        uniform vec3 meadowEye;
        uniform samplerCube meadowCube;
        uniform float meadowReady;
      `+shader.fragmentShader.replace('#include <envmap_physical_pars_fragment>',projected)
        .replace('#include <normal_fragment_maps>',`
         vec3 beforeFoil=normal;
         #include <normal_fragment_maps>
         normal=normalize(mix(beforeFoil,normal,meadowFold.y));`)
    }
  }
  setLow(value:boolean) {
    this.low=value
    this.ready.value=Number(!value&&this.captured)
  }
  capture(renderer:T.WebGLRenderer,scene:T.Scene,night=false) {
    if(this.captured||this.low)return
    if(!this.canvas){
      this.canvas=renderer.domElement
      this.canvas.addEventListener('webglcontextrestored',this.invalidate)
    }
    const hdr=renderer.extensions.has('EXT_color_buffer_float')
    this.target??=new T.WebGLCubeRenderTarget(384,{
      type:hdr?T.HalfFloatType:T.UnsignedByteType,
      minFilter:T.LinearMipmapLinearFilter,generateMipmaps:true
    })
    const camera=new T.CubeCamera(.08,495,this.target)
    this.posts.getWorldPosition(this.eye)
    this.eye.y+=1.62
    this.eye.z+=14
    camera.position.copy(this.eye)
    const actor=scene.getObjectByName('VISITOR-SHADOW')
    const fine=this.posts.parent?.getObjectByName('GROVE/FINE')
    const medium=this.posts.parent?.getObjectByName('GROVE/MID')
    const wasMedium=medium?.visible
    const mat=this.posts.material
    const writeColour=mat.colorWrite,writeDepth=mat.depthWrite
    const wasActor=actor?.visible,wasFine=fine?.visible
    const fog=scene.fog
    const old=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),level=renderer.getActiveMipmapLevel()
    const xr=renderer.xr.enabled
    try{
      // A distant viewer may be in cool understory fog when the probe is
      // captured. Use the actual meadow haze independent of that viewpoint.
      scene.fog=night?new T.FogExp2(0x1a2334,.0098):new T.FogExp2(0xb3b3a6,.00195)
      if(actor)actor.visible=false
      // Omit sub-pixel debris and seed heads from this single prepass.
      // Keep the post mesh in the static sun shadow pass while suppressing
      // its colour and depth in the cube, avoiding reflected copies of itself.
      if(fine)fine.visible=false
      if(medium)medium.visible=false
      mat.colorWrite=mat.depthWrite=false
      camera.update(renderer,scene)
      this.map.value=this.target.texture
      this.ready.value=1
      this.captured=true
    }finally{
      scene.fog=fog
      mat.colorWrite=writeColour
      mat.depthWrite=writeDepth
      if(fine)fine.visible=wasFine!
      if(medium)medium.visible=wasMedium!
      if(actor)actor.visible=wasActor!
      renderer.xr.enabled=xr
      renderer.setRenderTarget(old,face,level)
    }
  }
  dispose(){
    this.canvas?.removeEventListener('webglcontextrestored',this.invalidate)
    this.target?.dispose()
    this.target=undefined
    this.invalidate()
  }
}
