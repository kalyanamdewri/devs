import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'


const folders=['v2','views']
const root='output/playwright/'
const groups={
 'Redwoods and clearing':'forest visitor rings nocturne understory posts clearing meadow bunker rear flank access',
 'Inside the chamber':'threshold entry suspension traverse passenger departure registration capsule landing below',
 'Inside the laboratory':'office corner gallery instrument wiring underplate reverse workstations terminal bench alcove scanner pantry wash projection seated',
 'New studies':'diagonal span crown foot phones seatline rosette oblique sugar'
}
const captions={
 "forest": "The walk now starts 74 m from the front face. The tree-mounted rings retain the same spacing from the start, across a longer pasture.",
 "visitor": "The same visitor walks between taller banks and staggered lights. Costume, hairstyle and gait are original.",
 "rings": "Look back along the route. The stand moved 20 m away from the facade. All 24 lamp centres keep their spacing relative to the path.",
 "posts": "Three measured centres guide this long lens. Watch the two shafts merge on the left. The reflections use the local grove.",
 "clearing": "The distant canopy frames the entrance above the same continuous walking route.",
 "bunker": "The narrow approach and the twin pairs of uprights are stable landmarks. Check how much of the roof is screened by the new planting.",
 "rear": "Neither the rear elevation nor the hidden wall thickness follows from the front view. The shield section in the walk tests that conflict.",
 "flank": "Seven fin heads mark six bays on the long side. The denser rhythm under the front canopy continues toward the clearing.",
 "access": "The reader and the recessed threshold lead to the passage. A green confirmation now accompanies entry.",
 "nocturne": "At night each ring illuminates the bark and forest floor from its revised mounting height.",
 "understory": "Look across the path at the difference in slope, undergrowth and scattered light between the two banks.",
 "meadow": "Six staggered groups of gold posts replace the earlier scattering. Two possible overlaps bring the count to 27. The wider clearing exposes the worn centre trail.",
 "threshold": "The low angle resolves a recessed pair of lamps and inset glass joins. V3 shows the red state seen in DOCK15. The normal crossing uses warmer light.",
 "entry": "Look back from beyond the parked cabin. The closer lens studies the two flower tracks at night, with the stepped passage in between.",
 "suspension": "The camera and the car follow the wider enclosure. Look above and below the illuminated rails for the inlay and darker openings.",
 "traverse": "The car crosses between two light fields. Check its taper, the opposing wall and the width of the separation.",
 "passenger": "The passenger and the glass move together. The new composition fits the side view in C07 and checks six further landmarks.",
 "departure": "Look for the narrow sill, a visible through-line across the car and the wall relief at a grazing angle.",
 "registration": "The glass now reveals another window around the corner. The transmitted patch is still narrower than in the frontal reference.",
 "capsule": "Look through the vented head and two layers of glass at the outer portal. The new lens favours the dock. The nearer pair of glass lines is still too widely spaced.",
 "landing": "Compare the illuminated rails, darker upper recesses and floor level as the moving cabin approaches the dock.",
 "below": "The camera stayed fixed. The opposed fittings now leave eight yards clear on the central vertical line.",
 "office": "The lit work bays surround the glass enclosure. The side doors now open into the central aisle nearer the back.",
 "instrument": "The suspended sheets, drilled supports and wire bundles have been revised against the fabrication stills.",
 "wiring": "Follow the revised wire guides through the rings and up the column. Hidden routing is an estimate.",
 "underplate": "The lower carrier has a shorter toe and overlapping blades. The material no longer fills the opening with a single bright flare.",
 "reverse": "Look past the shaft into the landing. The layered panes and the end windows give separate reflections.",
 "workstations": "The two banks now have four places each. Use the near frame and the far pair of windows to judge the new spacing.",
 "terminal": "One operator can hold the live computation at any station. The displayed data and source are original.",
 "bench": "The west window stays clear. The earlier red seat in the southwest corner now stands in the opposite corner across the aisle.",
 "alcove": "The low red seat now shares the southeast bay with the scanning table. Compare the aperture pattern in Along the bench.",
 "corner": "The glass corner frames the illuminated column. Look along the opposite wall for the end workstations and the shifted door.",
 "gallery": "The view through the column separates the case from the room enclosure. The six sloping cases now sit near the centre of the east bay. Their purpose remains unclear.",
 "scanner": "The revised table stands west of its first trial position to clear the view through two windows. This angle looks back across the sample toward the desks.",
 "pantry": "The rear aisle links the cooler bank to the other service bay. Their order and dimensions remain assumptions.",
 "wash": "The flush plate and tap operate independently. The room is supported by set reporting. Its position remains uncertain.",
 "projection": "The screen shows an original pendulum at the same instant in both versions. New controls can isolate audio recovery and stop the image.",
 "seated": "The seated eye is closer to the screen. Two silhouettes constrain the apparent spacing of the chairs. Room capacity remains unknown.",
 "span": "The same view as The two belts. Here two braced panels reach across the entire gap. C02 does not establish their purpose.",
 "diagonal": "Count nine lamps on each complete run. The car is in ordinary transit. The production image shows a different state.",
 "crown": "The upper shaft enters a pierced plate. Episode 1 places further apparatus above the visible unit but supplies no connection drawing.",
 "foot": "The return extends below the grating. A low view checks whether the stays and blade roots meet the assembly.",
 "phones": "Listen at any desk. The five events share their source times with the projection. The physical headset is placed on one desk by choice.",
 "seatline": "The eastern view brings the base centre within 2.5 px on a 1,600 px image. The position of the far end and the room itself remain uncertain.",
 "rosette": "Look for 16 paired flowers on each dial. The wall control sits just inside the berth. Its screen content is invented.",
 "oblique": "Compare the upper and lower edges from the side aisle. The 26 mm bow and position of the door remain estimates.",
 "sugar": "The sample is an original section study. Episode 5 distinguishes the sugar result from an uncertain gap in a shell."
}
// Camera changes and scene changes are distinct. A known refit can never
// silently invalidate the other pairs or excuse a changed exposure.
const refits={
 forest:'pos at',visitor:'pos at',rings:'pos at',nocturne:'pos at',understory:'pos at',
 suspension:'pos pod',traverse:'pos at fov pod',passenger:'pos at fov pod stance',
 registration:'pos at fov pod',below:'pod',workstations:'pos at fov',terminal:'pos at',
 threshold:'pos at fov aspect height buffer pod redStudy',entry:'pos at fov night',
 capsule:'pos at fov pod',scanner:'pos at fov',alcove:'pos at fov',posts:'pos at fov',
 meadow:'pos at fov',rear:'pos at fov',flank:'pos at fov',projection:'pos at fov',seated:'pos at fov'
}
const fields=['pos','at','fov','aspect','width','height','buffer','time','quality','exposure','pod','open','visitor','simulation','frame','night','stance','scene','redStudy','spanStudy']
const ids=Object.values(groups).flatMap(s=>s.split(' '))

/** Re-read the frozen source manifests and the bytes of all matched and additional frames.
 * The old camera and hash table is fixed to the original V2 release. */
export function alignedViews(signature,portable=false){
 const reviews=JSON.parse(readFileSync('reports/review.json','utf8'))
 const limits=JSON.parse(readFileSync('research/view-limits.json','utf8'))
 const plates=portable?{}:undefined
 assert.equal(createHash('sha256').update(readFileSync(root+'v2/manifest.json')).digest('hex'),
  '0968f978daf81f346982588185427ab54b71823815a89e45c3336a457a046082','Changed V2 camera manifest')
 const [v2,v3]=folders.map(f=>JSON.parse(readFileSync(root+f+'/manifest.json','utf8')))
 assert.equal(v2.signature,'1d81258eb4c49b36cd78a8c14ccbef4b24f89dcc70221bb2bee536e1e46e101a','Expected the original V2 archive')
 assert.equal(v3.signature,signature,'Capture the current production build before comparing')
 assert.deepEqual([...ids].sort(),Object.keys(v3.views).sort())
 assert.deepEqual(ids.filter(id=>!groups['New studies'].split(' ').includes(id)).sort(),Object.keys(v2.views).sort())
 const views=ids.map(id=>{
  const old=v2.views[id],now=v3.views[id]
  for(const [i,r] of [old,now].entries()){
   if(!r)continue
   assert.equal(r.image,id+'.jpg')
   const path=folders[i]+'/'+r.image
   const image=readFileSync(root+path)
   const sha=createHash('sha256').update(image).digest('hex')
   assert.equal(sha,r.sha256,id+' V'+(i+2))
   if(plates)plates[path]=image.toString('base64')
  }
  const changes=old?fields.filter(k=>JSON.stringify(old[k])!==JSON.stringify(now[k])):[]
  assert.equal(changes.join(' '),refits[id]??'',id+' has different capture settings')
  const detail=entry=>entry&&Object.fromEntries(['pos','at','fov','pod','stance','width','height','night','redStudy','spanStudy'].map(k=>[k,entry[k]]))
  assert.ok(captions[id])
  assert.equal(Object.keys(reviews[id]??{}).length,4,'Camera observations missing for '+id)
  assert.ok(limits[id]?.note&&now.refs.length)
  return {id,title:now.title,pair:!!old,w:now.width,h:now.height,fov:now.fov,caption:captions[id],time:now.time,
   changes,earlier:detail(old),current:detail(now),refs:now.refs,scope:limits[id],review:reviews[id]}
 })
 assert.equal(views.filter(v=>v.pair&&!v.changes.length).length,15)
 assert.equal(views.filter(v=>v.changes.some(k=>['pos','at','fov'].includes(k))).length,22)
 assert.equal(views.filter(v=>!v.pair).length,9)
 let shell=readFileSync('scripts/upgrade-template.html','utf8')
 if(plates){
  const icon='data:image/svg+xml;base64,'+readFileSync('public/cube.svg').toString('base64')
  shell=shell.replaceAll('../public/cube.svg',icon).replace('href="comparison.html"','hidden')
 }
 const data={views,groups,plates,signatures:[v2.signature,v3.signature]}
 return {html:shell.replace('/*DATA*/null',()=>JSON.stringify(data).replaceAll('<','\\u003c')),views}
}
