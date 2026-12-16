import * as T from 'three'
import {startZ} from './plan'
import {localTexture} from '../visual/local'

/**
 * The URLs are build-local, including on a relative-path static host. The
 * auxiliary study viewer lives two levels below the application entry point.
 * Each plate is applied only as a complete colour / normal / packed ORM set.
 */
const plates = ['bark', 'needles', 'trail'] as const
const channels = ['diff', 'nor_gl', 'arm'] as const
type Plate = typeof plates[number]
type PlateSet = { diff:T.Texture; nor_gl:T.Texture; arm:T.Texture }
export type GroveImageSource = (file:string, signal:AbortSignal)=>Promise<T.Texture>

const readLocal:GroveImageSource=(file,signal)=>localTexture('grove/'+file,signal)

/** Small all-or-nothing groups prevent sampling an unloaded normal map or a
 * procedural fallback with the UV scale and colour response of another scan. */
export async function loadGrovePlates(signal:AbortSignal, read:GroveImageSource) {
  const loaded:Partial<Record<Plate,PlateSet>>={}
  const missing:string[]=[]
  await Promise.all(plates.map(async key=>{
    const maps:Partial<PlateSet>={}
    await Promise.all(channels.map(async channel=>{
      const file=key+'-'+channel+'.webp'
      try {
        const tex=await read(file,signal)
        tex.name='GROVE/'+file
        tex.colorSpace=channel==='diff'?T.SRGBColorSpace:T.NoColorSpace
        tex.wrapS=tex.wrapT=T.RepeatWrapping
        tex.anisotropy=channel==='diff'?4:2
        tex.needsUpdate=true
        maps[channel]=tex
      }catch{missing.push(file)}
    }))
    if(!signal.aborted && maps.diff && maps.nor_gl && maps.arm)loaded[key]=maps as PlateSet
    else for(const map of Object.values(maps))map.dispose()
  }))
  return {loaded,missing:missing.sort()}
}

type Motion = 'grass'|'fern'|'sorrel'|'branch'|'sapling'|'canopy'|'ridge'|'still'
type Shader = Parameters<T.Material['onBeforeCompile']>[0]
const windVertex = `
uniform vec4 groveWind; // elapsed seconds, visitor X and Z, animation weight
varying vec3 grovePoint;
`
const shadeFragment = `
uniform vec4 groveWind;
uniform sampler2D groveGaps;
varying vec3 grovePoint;
float shadeFromCrown() {
  // Approximate the projection of a moving canopy across sloped ground,
  // upright trunks and low vegetation. Static geometric shadows stay intact.
  vec2 at = grovePoint.xz + grovePoint.y * vec2(.86,.48);
  float t = groveWind.x;
  vec2 drift = vec2(.012 * sin(.85*t+.61*at.y),.008 * sin(1.26*t+.53*at.x));
  vec2 mask = texture2D(groveGaps,at*.084+drift).rg;
  float holes = smoothstep(.41,.68,mask.r+.24*(mask.g-.5));
  float shelter = smoothstep(${(startZ-31.5).toFixed(1)},${(startZ-18.5).toFixed(1)},grovePoint.z) * (1.-smoothstep(7.,14.,grovePoint.y));
  return mix(1.,.72 + .84*holes, shelter);
}
`

/** Anchors are authored in component space. Bend in world space so instances
 * with opposite orientation move in the same gust. The inverse scale and
 * rotation below assume the regular translation, rotation and scale instances
 * made by grove.ts, with no shear. No per-instance matrices change at runtime. */
function bending(kind:Motion) {
  const weight={
    grass:'clamp(position.y,0.,1.)',
    fern:'clamp(length(position.xz)*1.47,0.,1.)',
    sorrel:'clamp(position.y*5.,0.,1.)',
    branch:'clamp(position.x,0.,1.)',
    sapling:'clamp(position.y,0.,1.)',
    canopy:'clamp(position.y,0.,1.)',
    ridge:'clamp(position.y,0.,1.)',
    still:'0.'
  }[kind]
  const gain={grass:'.159',fern:'.028',sorrel:'.009',branch:'.033',sapling:'.032',canopy:'.007',ridge:'.007',still:'0.'}[kind]
  const press={grass:'.45',fern:'.137',sorrel:'.041',branch:'0.',sapling:'.037',canopy:'0.',ridge:'0.',still:'0.'}[kind]
  const bend=kind==='still'?'':`
    float pin=${weight};
    vec2 q=grovePoint.xz;
    float t=groveWind.x;
    float gust=.47+.37*sin(1.1*t-dot(q,vec2(.91,.45)))+.16*sin(2.05*t+q.y*1.3);
    float flick=.47*sin(t*3.27+.74*q.x+1.73*q.y)+.19*cos(t*5.24+q.x*4.78);
    float span=min(17.,length(groveFrame[${kind==='branch'?'0':'1'}]));
    float amplitude=${gain}*span;
    vec2 shift=amplitude*vec2(gust+.34*flick,.44*gust+.38*flick);
    float fall=0.;
    ${press==='0.'?'':`
      vec2 away=q-groveWind.yz;
      float d2=dot(away,away);
      float push=(1.-smoothstep(.018,.54,d2))*${press}*min(span,1.);
      shift+=away*inversesqrt(max(.028,d2))*push;
      fall=push*.67;
    `}
    float flex=pin*pin;
    ${kind==='branch'?'flex+=groveBaseFlex/max(.01,span);':''}
    vec3 offset=vec3(shift.x,-fall,shift.y)*flex*groveWind.w;
    vec3 lengths=vec3(dot(groveFrame[0],groveFrame[0]),dot(groveFrame[1],groveFrame[1]),dot(groveFrame[2],groveFrame[2]));
    transformed+=transpose(groveFrame)*offset/max(lengths,vec3(.00001));
    grovePoint+=offset;
  `
  return `
    #include <begin_vertex>
    #ifdef USE_INSTANCING
      mat4 groveMatrix=modelMatrix * instanceMatrix;
    #else
      mat4 groveMatrix=modelMatrix;
    #endif
    grovePoint=(groveMatrix * vec4(transformed,1.)).xyz;
    mat3 groveFrame=mat3(groveMatrix);
    ${bend}
  `
}

/** Replace only the diffuse response of Three's Lambert pass. Direction,
 * irradiance and shadow visibility still come from the active scene lights.
 * Thin leaves transmit warm filtered light from the back and scatter forward. */
const leafLighting = T.ShaderChunk.lights_lambert_pars_fragment.replace(
  'float dotNL = saturate( dot( geometryNormal, directLight.direction ) );',`
  float incidence = dot(geometryNormal,directLight.direction);
  float dotNL = saturate((incidence+.38)/1.38);
  float back = saturate(-incidence+.18);
  float toward = saturate(dot(-directLight.direction, geometryViewDir));
  float transmission = back * (.51 + 1.36 * pow(toward,6.));
  reflectedLight.directDiffuse += directLight.color * BRDF_Lambert(material.diffuseColor)
    * vec3(1.13,1.10,.76) * transmission;`
)

const floorVaryings = 'varying vec3 groveTrack;\n'
const groundMaps = `
uniform sampler2D trailSurface, trailRelief, trailArm;
`
const groundSample=`
    vec2 uvA = vMapUv;
    // Slightly meandering UVs and an independent gravel period avoid a
    // repeated left and right edge to the compacted centre of the path.
    vec2 uvB = uvA*.948 + vec2(.024*sin(uvA.y*1.45), .036*sin(uvA.x*1.32));
    vec3 needleRGB = texture2D(map,uvA,-.38).rgb;
    vec3 gravelRGB = texture2D(trailSurface,uvB).rgb;
    vec3 matA = texture2D(roughnessMap,uvA).rgb;
    vec3 matB = texture2D(trailArm,uvB).rgb;
    float forest = groveTrack.x;
    float disturbance = texture2D(groveGaps,grovePoint.xz*.38).g;
    float strip=smoothstep(7.,29.,length(grovePoint-cameraPosition));
    // The lightest flakes and split wood stand out against decomposed
    // needles. Keep the scan's physical scale for the fine relief. The
    // rotated sample brings the larger clumps back at glancing angles.
    float bed=forest*(1.-strip);
    mat2 fallAxis=mat2(.72,.694,-.694,.72);
    vec2 fallUv=fallAxis*uvA*.472;
    vec3 clumps=texture2D(map,fallUv,-.43).rgb;
    float streak=clamp(4.17*(clumps.r-.355)+2.12*(needleRGB.g-.224),-.66,1.73);
    float gravelMix = smoothstep(.14,.86,groveTrack.y + .54*(disturbance-.48)
        + .55*(groveTrack.z-.5) + .10*(1.-forest));
    gravelMix *= 1.-.24*forest-.49*bed;
    vec3 packedSoil = mix(matA,matB,gravelMix);
    vec3 dry = needleRGB * mix(vec3(1.63,2.04,2.45),vec3(1.67,1.67,1.32),forest);
    vec3 compact = gravelRGB * mix(vec3(3.77,6.03,9.18),vec3(4.62,4.43,4.01),forest);
    vec3 ground = mix(dry,compact,gravelMix) * (.63+.37*packedSoil.r);
    // Coarser ranks of small flattened strands remain distinct at a
    // shallow angle to the ground. Pull fine fibres towards the lit face.
    vec2 m = grovePoint.xz;
    vec2 weather=texture2D(groveGaps,m*.0097).rg-.5;
    vec2 fibre=texture2D(groveGaps,mat2(.213,.041,-.041,.213)*m+.085*weather,-.72).ba;
    float glint=clamp(3.62*(fibre.x-.47)+2.56*(fibre.y-.44),-.53,1.38);
    float cover=mix(.18+.24*gravelMix,1.,forest)*(1.-strip);
    ground*=max(vec3(.27),1.+bed*streak+cover*glint*vec3(1.,1.03,1.13));
    // The bleached inner grain of split scales remains pale against the
    // rust surface. Only the exposed tips get this diffuse contribution.
    float split=bed*smoothstep(.61,.87,fibre.y+.16*streak);
    ground=mix(ground,vec3(1.54,1.27,.91),.62*split);
    packedSoil.g=clamp(packedSoil.g-.13*bed*max(0.,streak),.46,1.);
    // At long range the 2m ground scans become conspicuous repetitions.
    // Integrate the grass colour over a footprint warped by two broad scales
    // of meadow growth, retaining high frequency variation in the surface.
    vec2 straw=texture2D(groveGaps,mat2(.021,.036,-.041,.029)*m + weather*.17).rg-.5;
    vec2 chaff=texture2D(groveGaps,m*.106 + .093*straw).rg-.5;
    vec2 grainUV = mat2(.028,.015,-.011,.036)*m+.11*weather+.028*straw;
    float tuft=texture2D(groveGaps,grainUV).b-.5;
    vec2 chaffMask = texture2D(groveGaps,grainUV+.014*straw+weather*.07,-1.19).ba-.5;
    float chop = texture2D(groveGaps,m*vec2(.0164,.032)+.068*weather+.017*straw,-.88).a-.44;
    float density = clamp(.94+.23*weather.x+.48*straw.x+.17*straw.y+.72*chaff.y+.87*tuft
                        +.83*chaffMask.x+.52*chaffMask.y+.87*chop,.31,1.82);
    // The meadow reads as a field of dry straw at grazing and high angles.
    // Use the same bed colour beneath the visible stems and into the distance.
    float growth=smoothstep(-.23,.28,chop+.41*straw.x+.25*chaff.x+.62*weather.y);
    vec3 strawTone=mix(vec3(.53,.61,.486),vec3(.85,.799,.67),growth);
    vec3 average=mix(strawTone,vec3(.63,.43,.36),forest);
    // Keep the compacted strip legible after individual stalks fade.
    float wear=smoothstep(.17,.87,groveTrack.y+.53*(disturbance-.5))*(1.-forest);
    vec3 fieldTone=mix(average*density,vec3(.964,.847,.637)*(.85+.21*density),wear*.53);
    diffuseColor.rgb *= mix(ground,fieldTone,strip);
    packedSoil.g = mix(packedSoil.g,.95,strip);
`
const groundNormals=`
    vec3 relief = mix(texture2D(normalMap,uvA).xyz,texture2D(trailRelief,uvB).xyz,gravelMix)*2.-1.;
    vec2 clumpNormal=texture2D(normalMap,fallUv).xy*2.-1.;
    relief.xy=relief.xy*(1.+.52*bed)+bed*1.08*transpose(fallAxis)*clumpNormal;
    relief.xy *= normalScale * (1.-strip);
    normal = normalize(tbn * relief);
`

export class GroveMaterials {
  readonly wind = new T.Vector4(0,0,-1000,1)
  private readonly controller = new AbortController()
  readonly extraMaps = new Set<T.Texture>()
  private trail?:PlateSet
  private ground?:T.MeshStandardMaterial
  private rind?:T.MeshStandardMaterial
  private distant?:T.MeshStandardMaterial

  constructor(private gaps:T.DataTexture) {this.extraMaps.add(gaps)}
  update(time:number,x:number,z:number,reduced:boolean) {
    this.wind.set(reduced?0:time,x,z,reduced?0:1)
  }
  private base(shader:Shader, mode:Motion) {
    shader.uniforms.groveWind={value:this.wind}
    shader.uniforms.groveGaps={value:this.gaps}
    shader.vertexShader=windVertex+shader.vertexShader.replace('#include <begin_vertex>',bending(mode))
    if(mode==='branch')shader.vertexShader='attribute float groveBaseFlex;\n'+shader.vertexShader
    shader.fragmentShader=shadeFragment+shader.fragmentShader
      .replace('#include <opaque_fragment>',`
        outgoingLight *= shadeFromCrown();
        #include <opaque_fragment>`)
  }
  limb() {
    const m=new T.MeshStandardMaterial({color:0x4f3322,roughness:.95,envMapIntensity:.13})
    m.customProgramCacheKey=()=>'redwood-limb-v2'
    m.onBeforeCompile=shader=>this.base(shader,'branch')
    return m
  }
  foliage(mode:Motion,map?:T.Texture,alphaTest=0) {
    const m=new T.MeshLambertMaterial({
      vertexColors:true,side:T.DoubleSide,map:map??null,alphaTest,alphaToCoverage:!!map
    })
    m.name='GROVE/'+mode
    m.customProgramCacheKey=()=>'leaf-v2-'+mode
    m.onBeforeCompile=shader=>{
      this.base(shader,mode)
      if(mode==='grass'&&!map){
        // Fold thin individual stalks back into the sward before their heads
        // alias. Independent of the coarse LOD group's centre and orientation.
        shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
          float reach=length(groveMatrix[3].xyz-cameraPosition);
          transformed*=1.-smoothstep(13.,30.,reach);
          #include <project_vertex>`)
      }
      if(mode==='sapling'&&map){
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          'diffuseColor *= texture2D(map,vMapUv,-.66);')
      }
      if(mode==='still'&&map){
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          'diffuseColor *= texture2D(map,vMapUv,-.76);')
      }
      if(map&&(mode==='sapling'||mode==='branch'||mode==='canopy'||mode==='fern')){
        // Narrow the cutout coverage at the lens. A single spray across
        // the 36 mm near plane can otherwise hide the complete field.
        shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`
          vec3 lensToSpray=grovePoint-cameraPosition;
          diffuseColor.a*=smoothstep(.023,.241,dot(lensToSpray,lensToSpray));
          #include <alphatest_fragment>`)
      }
      if(mode==='ridge'){
        // All faces of one tree share a leader. The four independently
        // drawn outlines stay in one batch, without per-frame billboarding.
        shader.vertexShader=shader.vertexShader.replace('#include <uv_vertex>',`
          #include <uv_vertex>
          vMapUv.x = .25*(vMapUv.x+mod(float(gl_InstanceID),4.));`)
        shader.fragmentShader=shader.fragmentShader.replace('#include <map_fragment>',
          'diffuseColor *= texture2D(map,vMapUv,-.54);')
      }
      if(mode==='grass'&&map)shader.fragmentShader=shader.fragmentShader
        .replace('#include <map_fragment>',`
          vec4 head=texture2D(map,vMapUv,-.77);
          float awn=smoothstep(.57,.83,vMapUv.y)*smoothstep(.53,.85,head.r);
          head.rgb*=mix(.987,1.26,awn);
          diffuseColor*=head;`)
        .replace('#include <alphatest_fragment>',`
        float bladeRange=length(grovePoint-cameraPosition);
        float grassCover=1.-smoothstep(12.,41.,bladeRange);
        float margins=smoothstep(.03,.27,min(vMapUv.x,1.-vMapUv.x));
        // Blend into the integrated straw at distances where individual
        // clumps would become visibly separated dark strokes on the slopes.
        diffuseColor.a*=grassCover*margins*smoothstep(.0,.22,vMapUv.y);
        diffuseColor.a*=mix(.46,1.,smoothstep(.10,.61,vMapUv.y));
        #include <alphatest_fragment>`)
      shader.fragmentShader=shader.fragmentShader
        .replace('#include <lights_lambert_pars_fragment>',leafLighting)
        .replace('#include <lights_fragment_end>',`
          #include <lights_fragment_end>
          reflectedLight.indirectDiffuse *= 1.62;
          // Grazing light catches the dry seed heads above their own
          // shadows. Keep shade and the darker understory independent.
          reflectedLight.directDiffuse *= ${mode==='grass'?'3.42':'1.2'};`)
    }
    return m
  }
  terrain(tile:T.Texture) {
    const m=new T.MeshStandardMaterial({
      vertexColors:true,map:tile,bumpMap:tile,bumpScale:.012,roughness:.94,envMapIntensity:.19
    })
    this.ground=m
    m.name='GROVE/forest-floor'
    m.customProgramCacheKey=()=>'forest-floor-v2'
    m.onBeforeCompile=shader=>{
      this.base(shader,'still')
      shader.fragmentShader=shader.fragmentShader.replace('#include <aomap_fragment>',`
        // grove-light-return
        #ifdef USE_AOMAP
          vec2 groundCover=texture2D(aoMap,vAoMapUv).rg;
          reflectedLight.indirectDiffuse*=groundCover.r;
          reflectedLight.indirectSpecular*=groundCover.r;
          reflectedLight.directDiffuse*=groundCover.g;
          reflectedLight.directSpecular*=groundCover.g;
        #endif`)
      if(!this.trail || !m.normalMap)return
      const trail=this.trail
      Object.assign(shader.uniforms,{
        trailSurface:{value:trail.diff},trailRelief:{value:trail.nor_gl},trailArm:{value:trail.arm}
      })
      shader.vertexShader='attribute vec3 grovePath;\n'+floorVaryings+shader.vertexShader
        .replace('#include <begin_vertex>','#include <begin_vertex>\n groveTrack=grovePath;')
      shader.fragmentShader=floorVaryings+groundMaps+shader.fragmentShader
        .replace('#include <map_fragment>',groundSample)
        .replace('#include <normal_fragment_maps>',groundNormals)
        .replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n reflectedLight.indirectDiffuse += diffuseColor.rgb * (.08+.046*forest);')
        .replace('#include <roughnessmap_fragment>','float roughnessFactor = clamp(.33+.68*packedSoil.g,.64,1.);')
    }
    return m
  }
  trunk(tile:T.Texture) {
    const m=new T.MeshStandardMaterial({
      map:tile,bumpMap:tile,bumpScale:.052,roughness:.96,envMapIntensity:.17,vertexColors:true
    })
    const far=m.clone()
    far.vertexColors=true
    far.bumpMap=null
    m.name='GROVE/bark'
    far.name='GROVE/distant-bark'
    this.rind=m
    this.distant=far
    m.customProgramCacheKey=()=>'redwood-v2'
    m.onBeforeCompile=shader=>{
      this.base(shader,'still')
      if(m.normalMap)shader.fragmentShader=shader.fragmentShader
        .replace('#include <roughnessmap_fragment>',`
          vec3 barkOrm = texture2D(roughnessMap,vRoughnessMapUv).rgb;
          float roughnessFactor = clamp(.18+.83*barkOrm.g,.63,1.);
          // Superpose the broad vertical furrows of a mature bole on the
          // finer metasequoia surface. Integer U periods meet at the seam.
          vec2 fluting = vMapUv * vec2(2.,.106);
          float trough = texture2D(groveGaps,fluting).r-.5;
          float channel = smoothstep(.0,.11,abs(trough));
          float rim = texture2D(groveGaps,fluting+vec2(.005,0.)).r
                    - texture2D(groveGaps,fluting-vec2(.005,0.)).r;
          diffuseColor.rgb *= (.56+.44*barkOrm.r) * (.63+.49*channel);
          `)
        .replace('#include <normal_fragment_maps>',`
          vec3 rind = texture2D(normalMap,vNormalMapUv).xyz * 2.-1.;
          rind.xy *= normalScale;
          rind.x -= 1.74 * sign(trough)*rim*(1.-.61*channel);
          normal = normalize(tbn * rind);`)
        .replace('#include <emissivemap_fragment>',`
          #include <emissivemap_fragment>
          // Warm diffuse return integrated over the nearby luminous collar.
          // The baked colour term falls below one outside that short band.
          float spill=smoothstep(.79,1.54,vColor.r);
          totalEmissiveRadiance+=vec3(.41,.31,.19)*diffuseColor.rgb*spill;`)
    }
    return {near:m,far}
  }
  async load(read?:GroveImageSource) {
    if(!read && typeof document==='undefined')return []
    const signal=this.controller.signal
    const {loaded,missing}=await loadGrovePlates(signal,read??readLocal)
    // dispose() owns all maps until they are successfully handed to the
    // ordinary material properties traversed by the scene's disposeTree().
    for(const plate of Object.values(loaded))for(const map of Object.values(plate))this.extraMaps.add(map)
    if(signal.aborted){this.dispose();return missing}
    const use=(m:T.MeshStandardMaterial,plate:PlateSet,relief:number)=>{
      m.map?.dispose()
      m.map=plate.diff
      m.normalMap=plate.nor_gl
      m.normalScale.setScalar(relief)
      m.roughnessMap=plate.arm
      m.bumpMap=null
      for(const t of Object.values(plate))this.extraMaps.delete(t)
      m.needsUpdate=true
    }
    if(this.rind && this.distant && loaded.bark){
      use(this.rind,loaded.bark,1.13)
      this.distant.map=loaded.bark.diff
      this.distant.needsUpdate=true
    }
    if(this.ground && loaded.needles && loaded.trail){
      this.trail=loaded.trail
      use(this.ground,loaded.needles,.84)
    }else{
      for(const plate of [loaded.needles,loaded.trail])if(plate)for(const map of Object.values(plate)){
        this.extraMaps.delete(map)
        map.dispose()
      }
    }
    return missing
  }
  dispose() {
    this.controller.abort()
    for(const map of this.extraMaps)map.dispose()
    this.extraMaps.clear()
  }
}
