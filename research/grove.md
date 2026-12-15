# Woodland and clearing

## Elevated views of the clearing

The first review above the trees exposed cut upper stems on the young stand and sparkling geometry in the distance. A tapered second trunk section now carries a gradient of shade. A spiral of 16 folded sprays wraps the upright cards on 127 leaders. The 2,032 added sprays share the existing cutout texture. One new mesh batch and 10,160 triangles cover the revision across both quality paths. A local deterministic audit and the isolated browser fixture both passed on December 14, including Metal and SwiftShader with and without the nine woodland maps. The tables below use these newer counts.

Thin grass geometry tapers back to its origin between 13 and 30 m from the eye. At greater distances a field of varying straw colours takes its place. Branch coverage is modeled, while the species, height and placement of individual stems remain inferred. A screen-sized fragment of grass can still shimmer at intermediate ranges. To inspect the crown transition with the development server running, use

```sh
PREFIX=stand- W=1140 H=570 node scripts/study.mjs meadow 'timber/-6.2,24,91,-12,11,74,38' 'crown/12,18,92,.1,9,67,58' 'shoulder/-1,1.56,56,18,1.34,46.4,57'
```

## Evidence

[Grove ledger](grove-evidence.json) holds nine inspected images. GR01 and GR02 document one angle before and after compositing, so the ledger supports eight distinct views. GR03–05 are reserved for chamber views handled separately. Published stills provide visual evidence only. Separate CC0 material sources are listed below.

| Reference | What informs the reconstruction | What remains uncertain |
|---|---|---|
| GR01 and GR02, [Whitehurst in befores & afters](https://beforesandafters.com/2020/05/20/behind-the-vfx-of-devs/) | Real UC Santa Cruz meadow, squared practical opening, thin worn track flanked by irregular upright markers. DNEG extended a concrete facade into the grass. | The plate includes temporary screens and equipment. A moving metal-panel scheme was abandoned. Use the final shot for architectural massing and shadows. |
| GR06, [FX image via Inverse](https://www.inverse.com/entertainment/devs-episode-1-recap-explained-ending-spoilers-computer) | Sparse straw along a footpath through finer, longer seed heads. Narrow gold pillars ripple the reflected ground and dark treeline. | Perspective and occlusion prevent exact height, count or spacing. |
| GR07 and GR10, [rear](https://jackbandy.medium.com/to-understand-alex-garlands-devs-you-need-the-both-and-principle-88fc3cf3791a) and [oblique roof](https://www.inverse.com/entertainment/devs-theories-title-meaning-deus) | Dry meadow on multiple sides, mixed conifer silhouettes and a projecting central spine above a dark reflective slab. | These angles do not establish an accessible rear route or the material of the roof. |
| GR08 and GR09, [day forest still](https://aster.hn/side_projects/embedded_eng/mmwave_presence_detection) and [Architectural Digest](https://www.architecturaldigest.com/story/devs-fx-series-set-design) | Rust-colored litter, furrowed flaring trunks, broad horizontal warm rings, patches of green on saplings, shaded slope. | Shape of the bend between the forest and clearing is inferred. |
| GR11 and GR12, [night still](https://m.imdb.com/title/tt8888568/characters/nm0644406/) and [Digby in The Credits](https://www.motionpictures.org/2020/05/devs-production-designer-embellishes-big-tech-aesthetic-in-alex-garlands-gorgeous-beguiling-series/) | Practical lights sit above the walker, mostly illuminating bark and understory beneath them. Some trees are unlit. | Night contrast differs from the daylight approach. Lamp hardware and spacing are uncertain. |

## Image-space checks

In GR02 the bunker spans about 425 pixels near its base and 375 at its upper front edge in the 1170 × 585 copy. The front rises roughly 180 pixels above the ground. Its central recess measures about 100 × 46 pixels, while the illuminated inner opening measures about 34 × 33 pixels. These are approximate perspective observations. They do not define building dimensions. In GR08–09 several ring diameters appear about three to four times the width of their host trunks. Trunk widths, ring size, meadow depth and grade are reconstruction decisions.

All working references are private to the ignored local-reference/grove directory. Their URLs, versions and SHA-256 fingerprints are in the ledger. Copyright remains with the creators.

## Build and asset provenance

[grove.ts](../src/world/grove.ts) generates the terrain, trunk and root surfaces, rings, beams, fronds, debris, scrub, oat stems, gold posts and their instance transforms. Its small rasterizer draws the cutout maps and fallback surfaces from fixed seeds. No frame or texture from the show is in the renderer. Three CC0 materials supplement these drawings in V2. The [public manifest](../public/grove/credits.json) lists each contributor, the original file and its SHA-256, the local dimensions, conversion settings and shipped hash. Access and [Poly Haven's asset terms](https://polyhaven.com/license) checked for these three materials. The license applies to the material assets. The site’s editorial and preview images stay outside the project.

| Local stem | Material and creator | Source tile | Use and uncertainty |
|---|---|---|---|
| bark | [Metasequoia Bark](https://polyhaven.com/a/metasequoia_bark) by Charlotte Baglioni | 1.94 m | A visual analogue for furrowed redwood bark. The scanned tree is a different species. The trunk adds fluting and an asymmetric base flare. |
| needles | [Forest Ground 03](https://polyhaven.com/a/forrest_ground_03) by Rob Tuytel | 2.00 m | Dry, reddish pine litter below the grove. The shader shifts hue by forest coverage and adds a second field of coarser laid straw in the meadow. |
| trail | [Forest Ground 06](https://polyhaven.com/a/forest_ground_06) by Charlotte Baglioni | 2.11 m | Rocky compacted material for the meandering track. A plant and soil mask breaks up its edge against dry duff. |

The nine local WebPs total **6,697,212 bytes**. Albedo uses sRGB. Normals and packed occlusion, roughness and metalness use linear samples. The bark and ground are dielectric, so their shader reads the red and green channels. The optional source conversion needs Node, curl and cwebp. The current outputs used cwebp 1.6.0. A changed upstream hash stops conversion. Runtime and ordinary builds use the checked-in WebPs.

```sh
node scripts/grove-textures.mjs --cache
```

The command reuses matching originals in `output/playwright/scratch` and fetches missing files from the fixed Poly Haven download URLs. Omit `--cache` to refresh the source copies. This conversion is independent of the reference images.

## Layout and rendering choices

- One local metre-based coordinate system has +Y up and +Z outwards from the front lip. The current options are `{start:54, halfWidth:23.4, depth:54}`. Translate the group and local obstacles by the same `plan.bunker.face` Z. At this revision the spawn is at world Z 83.5 m. A terrain cutout leaves the interior void clear.
- The 159 principal trunks, 24 luminous rings, 19 gold markers and 7,069 main oat clumps are reconstruction choices. Ring centers are approximately 2.8–3.5 m above the soil and diameters approximately 2.4–3.5 m. A dark upper reflector, three thin stays and a lower warm diffuser are inferred. The pillars have a 0.284 m square section, 4 mm edge rounding and 3.02 m height including the buried end. Plausible ranges are 0.2–0.4 m wide and 2.5–3.5 m high.
- The shared grove transitions from young edge trees to taller stands beyond the sides. A lower western bank and a band of younger growth over the center preserve the three upper sightlines. The 37 colliders cover the principal trees and markers beside the accessible strip. The actual path geometry and route length remain inferred. Every viewing position uses the same age distribution, slope and tree centers.
- Foreground trunks carry furrowed surfaces, fluted roots, dead stubs, open whorls, tapered supporting branches and folded needle sprays. Secondary shoots follow attachment points along the curved ribs. Open, irregular groups of conifer and scrub silhouettes soften the upper ridge. Fern leaves, sorrel, low shoots, hazel, scattered scales, redwood sprays, pebbles, upright panicles and pressed straw add close parallax. Repeated distant stems and foliage use intersecting alpha-tested planes.
- The ridge revision follows the open pasture in GR02, the overlapping stands in GR07 and the isolated tall leaders in GR10. It adds a low saddle behind the spine, a folded rise beyond the approach and irregular groups of older conifers along the shoulders. All four elevated views use the same geometry. The heights, slope and species distribution are inferred. Four seeded conifer drawings share a 1024 × 512 cutout map. On the inner slopes each conifer uses two crossed planes. Beyond 119 m from the center of the facade, mature leaders use a single plane oriented towards the valley. Closely spaced plants share a 2.46 m cell in distant stands and a 2.2 m cell along the outer scrub. The taller specimen occupies the cell. The approach, ring transforms and collision plan are unchanged.
- The ground mesh is deliberately coarse on distant slopes. Plants there sit on the interpolated surface of the actual triangle. The second UV set samples a generated 768 × 768 two-channel mask covering a 256 m square. Red attenuates indirect light near roots. Green approximates the daylight footprint of each far canopy opposite the horizontal component of [solarVector](../src/visual/daylight.ts). The length scales with tree height and the ratio of horizontal to vertical sunlight, limited to 28 m. Both ends determine the mask bounds, including for a negative X or Z projection. A 6–16 m transition leaves direct path shading to the real shadow map. The far mask uses the sun angle at construction and stays fixed as the wind moves.
- [GroveMaterials](../src/world/grove-materials.ts) uses the scene lights and a warm backside transmission term on two-sided foliage. World-space gusts bend the upper parts of stems and sprays while nearby grass yields to a passing visitor. A drifting shade pattern overlays static geometric shadows. It approximates moving canopy light. The warm collar spill in bark, ground and leaves is an authored response. The host supplies sky, atmosphere, directional shadows and final grading.
- [MeadowProbe](../src/world/grove-probe.ts) captures six 384 px faces once on High or Cinematic. Sampling projects against an approximate ground, facade and treeline box, with small irregular folds on the gold surfaces. The visitor, fine planting layers and posts are omitted from the capture. Reflections omit moving actors, precise mutual reflections, door changes and wind after capture. Low uses a procedural prefiltered environment. No live per-frame reflection pass is required.
- Low keeps trunk roots and subsets of the low foliage, including 56% of the main oat clumps. Hidden detail stays allocated for quick restoration. Both higher presets share the same grove geometry. Two close groups switch off approximately 26 m from their respective centers. At aerial distance a coarse and fine directional straw field replaces the obvious repeated bands that close soil and grass maps produced in earlier captures.

## Integration

`buildGrove(options)` returns the group, obstacles and a synchronous fallback. `land.ready` resolves to an array of missing filenames. An empty array indicates normal browser success. Node skips image loading for geometry checks. The bark set and paired soil sets activate independently once complete. Incomplete sets are released and leave the procedural material in place. Relative URLs work under a nested static path. The local image helper supports cancellation and a timeout.

`land.update(time, px, pz, reduced)` accepts elapsed seconds and **world-space** player coordinates. The reduced-motion flag freezes wind, shade and contact motion. `land.setLow(low)` preserves planting centers and obstacle locations. Call `land.capture(renderer, scene, night)` after the exterior is visible and its lights are ready. The optional night flag selects the corresponding probe fog. Repeated calls reuse the result. Call `land.invalidate()` after a lighting or texture change to request a fresh capture. `land.textures` exposes the live set of maps used outside ordinary material properties, for host-side preparation. On teardown, `land.dispose()` aborts image requests and owns these extra maps and the probe. The host releases scene geometry and standard material properties, including the contact mask, through `disposeTree()`.

## Ground and understory at walking height

GR08 shows a rusty mat of overlapping fragments that continues into the central path. GR06 and GR12 show thin seed heads in the meadow and small patches of leaf detail in the dark. The species, fragment sizes and distribution here are artistic estimates.

The 2 m litter scan supplies the fine relief. A second sample rotated about 44° at a 4.24 m period breaks up its orientation. The shader uses the existing straw mask to pick out pale exposed fibres and varies roughness across the clumps. The gravel contribution drops from a maximum of 76% to 27% on the fully wooded trail near the camera. The extra detail fades from 7 to 29 m. The meadow retains a distinct gravel track.

An 896 × 224 generated texture holds eight drawings of scales, bark strips and broken sprays. The 9,321 bent patches share it with 136 pieces of litter around each of 25 tree bases. Moving the raised vertex off-center and varying the footprint gives a shallow profile under changing views. The Low preset keeps a reduced root sample and drops the fine patches. Two 256 × 112 cutouts add vein detail and irregular edges to hazel and fern leaves. Close foliage still thins at the lens. The wild oat drawing uses finer stalks and separate light and dark strokes for the seeds.

## Reproducible checks

From the repository root after `npm ci` run the module tests, the Rapier check and the deterministic geometry audit.

```sh
node --import tsx --test tests/grove-assets.test.ts
node --import tsx --test --test-name-pattern='authored grove' tests/edge.test.ts
node --import tsx scripts/grove-audit.mjs
```

All four asset and geometry tests and the focused body and camera collision test passed. [The geometry audit](../scripts/grove-audit.mjs) built the grove twice and verified identical hashes, finite buffers, unique obstacle IDs and restoration after a Low preset switch. Its report is `output/playwright/scratch/grove2-geometry.json`.

| Measurement | High or Cinematic | Low |
|---|---:|---:|
| All visible mesh batches before camera culling and LOD selection | 43 | 35 |
| Triangles before camera culling and LOD selection | 599,059 | 273,931 |
| Geometry, indices and instances in those batches | 6,795,696 bytes | 4,046,096 bytes |
| Optical fixture at the start, rendered calls and triangles | 41 / 526,195 | 34 / 272,363 |

A 160 × 9 downward ray sample across local Z 0–67.575 m, X −6–6 m found ground 1.5–8.9 mm below the nominal walking plane. All 204 rays into the central bunker footprint missed the terrain. Minimum centerline clearance to a collision boundary was 1.426 m and adjacent ring footprints separated by at least 0.578 m. The audit checks all 84 lines over the oblique roof frame for 44 m, 45 lines over the rear field for 15 m and 54 central lines from the meadow camera for 39 m. All cleared even the transparent portions of the foliage geometry. The audit sampled 139 plants and verified their bases were 0.045–0.53 m below the actual mesh. At 53 of those locations inside the contact map it sampled both channels through the terrain UVs. The pass thresholds are red below 176 and green below 218 on a 0–255 scale. Both channels must remain at 255 along the 18 sampled points on the centerline.

An additional Node check rebuilt the mask under an overhead sun and under each of four cardinal sun directions at 45° elevation. Root contact stayed byte-identical. The centroid of the far shadow mask shifted 22.22 m towards negative X when moving the sun from negative to positive X, and 24.14 m towards negative Z under the corresponding Z reversal. The direct-light channel stayed clear across the full 12 m wide walking strip in all five cases.

The ridge revision alone used 64 fewer triangles and one more mesh batch than the 588,963-triangle grove before culling. The audit requires at most 44 batches and 600,000 triangles on High. Low must stay below 60% of that High triangle count. The walking-height revision kept both triangle and batch counts and added 19,008 bytes of geometry and 1,032,192 bytes of generated maps. The updated local report is `output/playwright/scratch/grove24-geometry.json`. The asset test checks that each of the eight litter drawings fills 14–50% of its cell at the material's alpha cutoff and that both layers share the same material.

Standard material texture bytes before loading local scans are 14,829,568, excluding the shared 512² motion and shade map. The new maps require no download. The nine scan textures with full RGBA8 mip chains require an estimated 68 MiB. An HDR cube with mips and depth adds approximately 12.4 MiB. Actual allocation varies with browser, texture storage, PMREM generation, transient decode buffers, driver copies and device. These are engineering estimates, separate from hardware timing.

### Browser checks

With `npm run dev` serving port 5178, run the optical fixture on the installed Playwright Chromium renderer. The second command selects software rendering.

```sh
node scripts/grove-review.mjs
SOFTWARE=1 node scripts/grove-review.mjs
```

The 720 × 360 [fixture](../tests/grove-browser.ts) isolates the grove and two lights. The fixture passed on ANGLE Metal and ANGLE SwiftShader. In the Metal run, loading all nine maps changed 134,694 pixels by more than five summed RGB units. Wind changed 85,176 pixels at eye height and 95,208 facing up at a tree. Moving a visitor near the meadow changed 11,636. Reversing time, releasing contact, switching High → Low → High, and changing time or player position under reduced motion each restored the respective frame with zero changed pixels at that threshold. The separate one-time cube pass drew 110 calls and 954,748 triangles across all faces. A second capture added zero calls. Both renderers also passed a forced WebGL context loss, disposal, restoration and clean reconstruction with local maps.

When the fixture intercepted all nine WebPs with HTTP 404, it reported their names, retained the fallback frame exactly and still showed wind and contact motion. No GL errors were reported. These checks verify function and local repeatability. Frame-time and full-route testing belong to the main application. The raw outputs are `grove2-verification.json` and `grove2-verification-software.json` in `output/playwright/scratch`.

The ridge revision was checked again on ANGLE Metal. The local result is `grove23-verification.json` in the same scratch directory. The normal run changed 132,832 pixels on image load, 85,236 with wind, 95,163 looking up and 11,636 with visitor contact. Reversing time, releasing contact, returning from Low and using reduced motion all restored their comparison frames. One cube capture took 116 draws and 972,508 triangles summed over six faces. A repeated capture took zero draws. The context recovery and missing-image checks passed. The SwiftShader numbers above refer to the earlier vegetation.

The final walking-height check on the same Metal renderer is `grove24-verification.json`. Image load changed 129,812 pixels, wind 84,171, the upward view 95,146 and visitor contact 11,280. All restoration and reduced-motion comparisons returned zero changes at the fixture threshold. Context recovery, all nine missing files, the first and repeated probe checks passed. The cube still took 116 draws and 972,508 triangles on its first capture. This check covers the isolated renderer only.

### Camera positions

The local scratch images below are actual 1100 × 550 Chromium renders. The main project's matched camera comparisons use the framing and reference records in the central ledger. The additional inspection angles here help assess off-axis, seam, crown and ground quality.

```sh
PREFIX=grove24-final- node scripts/study.mjs forest rings nocturne understory posts clearing \
  'duff/0,1.58,83.5,.09,-.25,81.95,56' 'roots/-1.01,1.13,79.65,-2.17,.01,78.25,60' \
  'track/.43,1.58,45.62,.12,-.12,43.91,55' 'brush/-1.07,1.51,78.49,-2.39,1.64,76.85,47'
PREFIX=grove23-final- node scripts/study.mjs rear flank bunker meadow forest rings posts clearing
PREFIX=grove2-final- node scripts/study.mjs forest rings posts bunker rear flank clearing visitor
PREFIX=grove2-up-final- node scripts/study.mjs \
  'forest/0,1.58,83.5,-2.56,7.18,78.6,64' 'rings/0,1.58,83.5,3.51,7.65,78.62,64' \
  'posts/0,1.58,83.5,.04,9,83.27,74' 'clearing/.24,1.5,69.1,-5.8,7.58,66.1,62' \
  'visitor/1.27,1.58,85.9,5.09,7.81,90.1,61'
PREFIX=grove2-detail-final- node scripts/study.mjs \
  'forest/-1.24,1.58,79.46,-2.02,.72,78.65,58' 'rings/.39,1.58,82,.84,-.38,80.07,55' \
  'posts/1.45,1.46,40.9,1.37,.08,38,55' 'clearing/.49,1.58,50.8,1.47,.3,48.4,62' \
  'visitor/-.61,1.58,62.2,-2.14,.55,61.2,67' 'flank/-2.29,1.58,79.56,-2.45,2.41,78.64,60'
PREFIX=grove2-low-final- node scripts/study.mjs forest//Low posts//Low rings//Low
PREFIX=grove2-cinematic-final- node scripts/study.mjs forest//Cinematic posts//Cinematic rings//Cinematic
```

| Render suffix and reference | Reviewed result | Remaining difference |
|---|---|---|
| bunker · GR02 | The visible building base spans about 395 px at 1100 px wide, near GR02's scaled 400 px. Lower growth now exposes the facade, markers, opening, roof and shoulders. | The continuous playable grove still occupies more of the foreground than in the aerial plate. |
| rear and flank · GR07, GR10 | Compare `grove23-orig-` and `grove23-final-`. Overlapping crowns now cover the bare slope. The lower rear shrubs meet the grass with contact shading and the upper profiles split into several depths. Both rear apertures, roof and fins remain visible. | The right shoulder sits higher in the oblique frame than in GR10. Four repeated cutouts remain discernible when magnified. At extreme developer angles the most distant crowns can appear edge-on. |
| meadow · GR02 | The shorter elevated flight exposes the posts and gives a second look at the western margin. An intermediate pass exposed a brown hillside in the reverse view. Additional mixed trees cover that strip. | The tree line begins closer to the building and occupies more foreground than in the source. The rise and the off-axis approach are interpretive. |
| forest and rings · GR08, GR09 | Approximately 3:1 ring-to-trunk size in foreground. The reverse angle has warm pools on vertical boles and darker depth beyond. Ground litter and visible roots sit on the same terrain. | The forward view reveals a section of the bunker. The walkable grade is gentler than in the hillside still. |
| posts and clearing · GR06 | Taller seed heads interrupt the reflective field around the posts. The oblique and axial views show different reflections as the observer moves. | The blade coverage is sharper than the reference, local reflections share one capture point and the simulated fold pattern is interpretive. |
| visitor and detail views | The path beneath the lights and near-field approaches to bark, roots, ground and gold were inspected. Contact pushes at ankle height and the cards thin around the path. | The original visitor and planting arrangements are design choices. Individual folded or crossed foliage planes, sparse needle shapes and small triangles can become visible close up. |
| Upward inspection views | The first overhead pass had low, broad clumps. The replacement exposes longer boles, supported tiers of sprays and gaps between crowns. Compare `grove2-up-old-forest.png` and `grove2-up-final-forest.png` locally. | Crown heights near the walking axis are constrained by the aerial sightline. Needle density is approximated by the authored atlas. |
| Low and Cinematic studies | Low retains the route, lamps, principal roots, soil and a thinner sample of understory. Cinematic keeps the fuller vegetation and local reflection. | Low shows stronger edge aliasing, more visible ground, simplified reflections and weaker contact shading. |

### Walking-height review

Compare `grove24-orig-` and `grove24-final-` in the scratch directory. The final forest, rings and roots frames show more distinct overlapping rusty fragments and twig shadows. In nocturne and understory the floor retains visible texture between the pools of light. The track still reads as compacted gravel in the clearing. In the brush view the serrated leaf edges and midribs appear on folded geometry. In very close views repeated twigs, faceted pebbles and the flat profiles of individual leaflets remain visible. Fine grass can shimmer at subpixel sizes.

As a check on how much small detail survives the render, each number below is the mean absolute difference between luma values four pixels apart horizontally. Luma uses 0.2126 R + 0.7152 G + 0.0722 B on the 8-bit PNG. Crop coordinates start at the upper left. Scene daylight changed during the comparison, so the values describe the combined visible change. They do not measure agreement with the references.

| View | Crop x, y, width, height | Earlier | Final |
|---|---|---:|---:|
| forest | 401, 405, 296, 133 | 2.77 | 6.44 |
| rings | 425, 394, 219, 138 | 3.06 | 7.09 |
| duff | 350, 180, 400, 290 | 2.27 | 5.47 |
| roots | 705, 303, 355, 232 | 3.53 | 11.82 |
| nocturne | 405, 402, 239, 111 | 2.60 | 3.87 |
| understory | 324, 449, 257, 84 | 2.99 | 5.80 |
