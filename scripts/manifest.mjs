import {readFileSync,writeFileSync} from 'node:fs'
const shots=JSON.parse(readFileSync('research/shots.json','utf8'))
const records=Object.fromEntries(shots.map(r=>[r.id,{observation:r.observation,source:r.sourceId,status:r.status,confidence:r.confidence,creator:r.creator,timecode:r.timecode,conflicts:r.conflicts,interpretation:r.interpretation}]))
const limits=JSON.parse(readFileSync('research/view-limits.json','utf8'))
const manifest={study:'Amaya architectural study',views:shots.filter(r=>r.counted).length,records,limits}
writeFileSync('public/ledger.json',JSON.stringify(manifest,null,2)+'\n')

import {createHash} from 'node:crypto'
const bytes=path=>readFileSync(path)
const file=path=>{
 const data=bytes(path)
 return {path,bytes:data.length,sha256:createHash('sha256').update(data).digest('hex')}
}
const kit=[
 ['SHELL','Chamber, Menger-inspired skin, field arrays and collars','world/chamber world/plan visual/foil','C07 C08 C02 FXU07 T1-LAYERS T1-GAP T1-FLOAT'],
 ['TRANSIT','Capsule, asymmetric reveals, call pads, both doors and a tracking view','world/transport world/span systems/capsule visual/crossing-camera visual/cabin-optics','POD-A POD-B POD-D C02 C07 C08 C09 VP02'],
 ['APPROACH','Redwood planting, lamp toruses, bark, soil, litter, meadow and marker shaders','world/grove world/grove-materials world/grove-probe visual/night','GR02 GR02H GR06 GR08 GR09 GR11 GR12'],
 ['EXTERIOR','Concrete shell, sky dome, fins, roof, apertures','world/exterior world/profile visual/daylight','GR02 GR07 GR10'],
 ['FOYER','Decorative rosettes, threshold and invented reader interface','world/threshold world/filigree','FX27 FX33 VIS03 DOCK15 C09 T7-TUNNEL T7-GREEN'],
 ['LAB','Glass partitions, floor grating, equipment stands, ceiling and layout','world/layout world/laboratory world/stands world/interior world/well','MODEL10 ART13 ART14 ART15 DESK22 T1-CORE T1-OPEN T4-TIME'],
 ['STATIONS','Chairs, workstation arrays, bench, side bays, display content and scanner sample','world/furniture world/provisions world/headphones world/water systems/services world/furniture-finishes world/furniture-forms world/swivel systems/experiment systems/sweep systems/specimen world/specimen ui/sweep ui/instruments','DESK10 DESK22 SET-ROOMS BENCH T1-READ T4-PHONES T1-FLUSH T5-SUGAR T5-SHELL T5-INOUT'],
 ['INSTRUMENT','Column, connector instances, inserts, plate optics, rods and shaped copper conductors','world/instrument world/instrument-optics','ART-FAB ART11 ART12 ART13 CORE14'],
 ['VISITOR','Original adult researcher. Hand-coded skin, pose solver, hood, knit, hair, shoes and contact','visual/body-view player/visitor-ao player/visitor-gait player/visitor-garments player/visitor-hair player/visitor-hand player/visitor-head player/visitor-jacket player/visitor-reach player/visitor-motion player/visitor-pattern player/visitor systems/seating','VIS01 VIS02 VIS03'],
 ['LIGHT','Hand-authored relief field, materials, light rigs, ambient return, probes and optical passes','visual/kit visual/finishing visual/irradiance visual/materials visual/reflection visual/reflected-detail visual/stage visual/light-shaders visual/zones visual/local visual/surfaces visual/bounce visual/pane visual/portals visual/entry-volume visual/contact','C07 C08 ART15 GR02'],
 ['REELS','Isolated pendulum scenes, reconstruction shader and timeline','systems/timeline systems/projection ui/player systems/media visual/spill visual/reconstruction world/tabletop','PROJ00 PROJ01 PROJ07 T2-DISTANCE T2-PRIVATE T3-STOP T3-RULES T4-AUDIENCE T4-LIGHT T6-BOTH T7-CLEAR T7-SECOND T7-OFF T8-ROOM T8-STATE'],
 ['CROSSING','Optional session-only replay of the latest complete ride in a dedicated scene','systems/crossing-record world/crossing-film','POD-A POD-B C07 PROJ07'],
 ['SOUND','Seeded synthetic forest, sealed room, foot, machine, chair, pad, capsule, projector, cooler and basin sounds','systems/audio systems/audio-space systems/audio-samples systems/audition ui/listen','T1-FLUSH T3-EAR T4-NOISE T4-PHONES T4-RECOVERY T4-CONTROL T7-TUNNEL'],
 ['TRAVERSAL','Walking controller, simulation, orbit and settings','player/input player/physics systems/journey systems/legacy-floor systems/storage visual/follow',''],
 ['SURVEY','Camera fitting assumptions, model coordinates, surface probe and in-app plan','visual/cameras visual/probe visual/photograph ui/inspection ui/plan ui/section','MODEL10 T1-LAYERS T1-GAP']
]
const models=kit.map(([id,description,src,refs])=>({
 id,description,source:src.split(' ').map(s=>file('src/'+s+'.ts')),
 guidedBy:refs?refs.split(' '):[],origin:'Local implementation. External data and material origins are listed separately.'
}))
for(const model of models)for(const s of model.guidedBy)if(!records[s])throw Error('Missing evidence '+s)
const deps=JSON.parse(readFileSync('package.json','utf8')).dependencies
const thirdParty=Object.entries({
 three:'Three-MIT','@dimforge/rapier3d-compat':'Rapier-Apache-2.0',
 '@fontsource-variable/manrope':'Manrope','@fontsource/ibm-plex-mono':'IBM-Plex-Mono'
}).map(([name,f])=>{
 const mod=JSON.parse(readFileSync('node_modules/'+name+'/package.json','utf8'))
 if(mod.version!==deps[name])throw Error('Dependency version drift '+name)
 return {name,version:mod.version,license:mod.license,homepage:mod.homepage,notice:file('public/licenses/'+f+'.txt')}
})
const packs=['grove','surfaces'].map(pack=>{
 const path='public/'+pack+'/',manifest=path+'credits.json'
 const {materials,license,rights}=JSON.parse(readFileSync(manifest,'utf8'))
 return {id:pack,license,rights,credits:file(manifest),generator:file(pack==='grove'?'scripts/grove-textures.mjs':'scripts/surfaces.mjs'),
  maps:materials.map(m=>({name:m.name,url:m.url,creators:m.creators??[m.creator],files:m.files.map(a=>file(path+a.filename))}))}
})
const motion={id:'MOTION01',creator:'Riglet et al. (2024)',license:'CC0-1.0',rights:'distributable',
 url:'https://doi.org/10.6084/m9.figshare.25592865.v1',observed:'Measured overground motion averaged to two cycles. No performer likeness.',
 generator:file('scripts/visitor-gait.py'),output:file('src/player/visitor-gait.ts'),notes:'research/visitor-motion.md'}
const generated=[
 {id:'BOUNCE',inputs:['scripts/bake.ts','scripts/trace.cpp'].map(file),outputs:['public/lighting/diffuse.bin','public/lighting/bake.json'].map(file)},
 {id:'CLOTHING_AO',inputs:['scripts/visitor-bake.mjs'].map(file),outputs:[file('src/player/visitor-ao.ts')]},
 {id:'ASSEMBLY',inputs:['scripts/instrument.ts','scripts/plans.ts'].map(file),outputs:['instrument.json','world.json','plan.svg','section.svg','adjacency.svg'].map(n=>file('research/'+n))}
]
const value={
 purpose:'Independent architectural study. Authorship describes the implementation. Underlying production design, marks, characters and photography remain third-party material. No distribution permission for them is represented.',
 runtime:'Editable geometry, shaders, canvas artwork, skeletal poses and sound are generated on device. Locally bundled CC0 scans, motion curves and a precomputed diffuse field complement the procedural assets. No character scan, episode, reference photograph, soundtrack, paid SDK, cloud service or runtime model.',
 evidence:'research/shots.json identifies the reference-only material. The ignored local study cache is excluded from both archives. Optional local media stays in browser memory during use.',
 models,thirdParty,motion,packs,generated,
 graphicDesign:['index.html','src/main.ts','src/experience.ts','src/visual/backend.ts','src/ui/dom.ts','src/ui/style.css','src/ui/overlay.ts','src/ui/settings.ts','src/visual/inventory.ts','public/cube.svg'].map(file),
 bundledMetadata:file('public/ledger.json'),
 machineInventory:'research/instrument.json',roomInventory:'research/world.json',visiblePartIndex:'reports/performance/assembly.json',
 qaOnly:{purposes:'Moving calibration dot and synthetic sine. Original local fixtures for decoder and timing tests. Excluded from the application.',generator:file('scripts/fixture.mjs'),files:['tests/fixtures/oscillation.webm','tests/fixtures/oscillation.mp4'].map(file)},
 screenshots:'Original browser renders under output/playwright. See views/manifest.json for cameras, settings, hashes and buffer sizes.'
}
writeFileSync('research/assets.json',JSON.stringify(value,null,2)+'\n')
console.log(models.length+' local asset groups, '+thirdParty.length+' bundled dependencies')
