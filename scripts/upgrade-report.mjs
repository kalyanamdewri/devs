import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'


const folders=['v1','views']
const root='output/playwright/'
const groups={
 'Redwoods and clearing':'forest visitor rings posts clearing bunker rear flank access',
 'Inside the chamber':'threshold entry suspension traverse passenger departure registration capsule landing below',
 'Inside the laboratory':'office instrument wiring underplate reverse workstations terminal bench scanner pantry wash projection seated',
 'New studies':'nocturne understory meadow corner gallery alcove'
}
const captions={
 forest:'Raking sunlight breaks through the canopy. Compare the bark below the lamps and the texture of the path in shadow.',
 visitor:'Look at the hood, elbows, hem and shoes. The new rig casts a moving shadow onto the same terrain.',
 rings:'The reverse angle catches the diffusion rings and the spaces between the redwoods.',
 posts:'Look for grass seed heads, softened bends in the gold reflections and a less uniform ground surface.',
 clearing:'The transition out of the trees uses the same light and terrain as the walk back.',
 bunker:'The central roof, twin pairs of uprights and narrow approach share a single model with the walking view.',
 rear:'Look at the edge of the roof and where the clearing gives way to distant trees.',
 flank:'The reflective roof and wooded skyline are visible together at this angle.',
 access:'Compare the slab edges, concrete, metal trim and reflection at the entry.',
 threshold:'The medallions now have separate metal leaves, recessed rings and illuminated faces.',
 entry:'The walk back toward daylight reveals the side walls, the reader and the garden through two doors.',
 suspension:'Compare the illuminated rails, the thin glazing of the cabin and the way the corner returns into shadow.',
 traverse:'The low side view holds the capsule midway between the two berths.',
 passenger:'The visitor gives a second check on headroom, foot contact and the scale of the moving cabin.',
 departure:'Look at the rake of the jambs and where each frame touches the berth.',
 registration:'The view down the transfer axis catches overlapping glass and the machine beyond.',
 capsule:'Look through the car and back toward the two leaves of the outer door.',
 landing:'The arriving floor, dark underside and receiver all use the moving cabin’s position.',
 below:'The low view resolves the rows of lights and the gap below the inner shell.',
 office:'The ceiling grid, glazing and floor return share light from the same interior.',
 instrument:'The eleven discs and their harnesses are visible through the case, with a separately filtered floor reflection.',
 wiring:'Compare the wire runs at the edge of the discs, the upper carrier and the reflections on the case.',
 underplate:'The camera looks up through the stays, wiring, lower frame and light at the base of the computer.',
 reverse:'The opposite direction includes the moving doors, outer office and depth of the room.',
 workstations:'Look at the tabletops, casters, shadows under the chairs and the monitor backs.',
 terminal:'The near view resolves the display surround, cable and the control surface.',
 bench:'The floor at the central west opening is now clear. The low seat has moved to a corner by the square perforations.',
 alcove:'The revised position of the padded bench gives a sightline back to the entrance. This location is an estimate.',
 scanner:'Look at the joints in the scanning surface and the room beyond the table.',
 pantry:'The small service bay tests light and texture in the corners. Its placement is an estimate.',
 wash:'Compare the sink, fittings and reflected depth of this inferred service room.',
 projection:'Both frames use the same point in a scripted replay. Look at the cradle, room lining and local light spill.',
 seated:'Compare the seat backs and reflected light as the original demonstration comes into focus.',
 corner:'The revised view aligns the near glass corner with the laboratory well. Look through both panes to the chairs under the west tables.',
 gallery:'From the opposite side of the computer, look for the sloping metal housings in front of the broad opening.',
 nocturne:'N switches on the nighttime look outdoors. The underside of each ring lights the trunk and path below it.',
 understory:'Looking across the trail reveals how light breaks over needles, brush and the bases of adjacent trees.',
 meadow:'An elevated look toward the concrete roof and the clearing from the approach side.'
}
const fields=['pos','at','fov','aspect','width','height','buffer','time','quality','exposure','pod','open','visitor','simulation','frame']
const ids=Object.values(groups).flatMap(s=>s.split(' '))

/** Re-read the frozen source manifests and the bytes of all matched and additional frames.
 * The V1 manifest pins the reference cameras and image hashes. */
export function alignedViews(signature,portable=false){
 const reviews=JSON.parse(readFileSync('reports/review.json','utf8'))
 const limits=JSON.parse(readFileSync('research/view-limits.json','utf8'))
 const plates=portable?{}:undefined
 assert.equal(createHash('sha256').update(readFileSync(root+'v1/manifest.json')).digest('hex'),
  '0300c4a4b8b1424dc49002b54d2174697493e5c6d126e3bae3142914e82a2aa0','Changed V1 camera manifest')
 const [v1,v2]=folders.map(f=>JSON.parse(readFileSync(root+f+'/manifest.json','utf8')))
 assert.equal(v1.signature,'135e7e36977a1921f6121f83b73c45285494a5fdddc26c1143a0664d25b11e62','Expected the original V1 archive')
 assert.equal(v2.signature,signature,'Capture the current production build before comparing')
 assert.deepEqual([...ids].sort(),Object.keys(v2.views).sort())
 assert.deepEqual(ids.filter(id=>!groups['New studies'].split(' ').includes(id)).sort(),Object.keys(v1.views).sort())
 const views=ids.map(id=>{
  const old=v1.views[id],now=v2.views[id]
  for(const [i,r] of [old,now].entries()){
   if(!r)continue
   assert.equal(r.image,id+'.jpg')
   const path=folders[i]+'/'+r.image
   const image=readFileSync(root+path)
   const sha=createHash('sha256').update(image).digest('hex')
   assert.equal(sha,r.sha256,id+' V'+(i+1))
   if(plates)plates[path]=image.toString('base64')
  }
  if(old)for(const field of fields)assert.deepEqual(old[field],now[field],id+' has a different '+field)
  assert.ok(captions[id])
  assert.equal(Object.keys(reviews[id]??{}).length,4,'Camera observations missing for '+id)
  assert.ok(limits[id]?.note&&now.refs.length)
  return {id,title:now.title,pair:!!old,w:now.width,h:now.height,fov:now.fov,caption:captions[id],time:now.time,
   refs:now.refs,scope:limits[id],review:reviews[id]}
 })
 let shell=readFileSync('scripts/upgrade-template.html','utf8')
 if(plates){
  const icon='data:image/svg+xml;base64,'+readFileSync('public/cube.svg').toString('base64')
  shell=shell.replaceAll('../public/cube.svg',icon).replace('href="comparison.html"','hidden')
 }
 const data={views,groups,plates,signatures:[v1.signature,v2.signature]}
 return {html:shell.replace('/*DATA*/null',()=>JSON.stringify(data).replaceAll('<','\\u003c')),views}
}
