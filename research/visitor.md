# Visitor study

## Wardrobe evidence

The selected motif is the dark zip hoodie from the projection and chamber stills. [VIS01, The Credits](https://www.motionpictures.org/2020/05/devs-production-designer-embellishes-big-tech-aesthetic-in-alex-garlands-gorgeous-beguiling-series/) shows its side profile and the way the sleeves gather. [VIS02, KQED](https://www.kqed.org/arts/13876658/beautiful-but-oh-so-cold-devs-delivers-arty-take-on-silicon-valley-dystopia) resolves the zipper, hood and cords. [VIS03, Gizmodo](https://gizmodo.com/alex-garlands-tech-horror-series-devs-series-drops-an-e-1840905404) shows the relative waist and hip values from the front. These are stills only. None establishes the shoes, exact cloth colour under neutral light or body measurements. The [ledger](visitor-evidence.json) identifies the files and credits. Photographs are restricted to reference use and excluded from distribution.

## Character design

The [visitor](../src/player/visitor.ts) wears a sage shell with a rust yoke, tapered trousers and pale-soled shoes. The contrasting panels keep the shoulders visible in the forest shade and under the amber ceiling. The face and proportions are original. The [motion notes](visitor-motion.md) describe how the rig uses measured strides.

## Current rig and rendering

The authored patterns use millimetres and convert once to metres. The visitor faces local −Z with Y up. The root is the floor datum under the hips. Resting height including the top knot is about 1.75 m. The nominal seat datum is 0.46 m. These are design dimensions for this figure.

| Editable source | Responsibility |
| --- | --- |
| [Main rig](../src/player/visitor.ts) | Leg and toe support, torso and gaze, shoulder and wrist counterrotation, seated corrections, contact weights |
| [Pattern builder](../src/player/visitor-pattern.ts) | Indexed skin, joint bindings, crease normals, UVs, woven surface, pore and strand variation |
| [Outer layers](../src/player/visitor-jacket.ts) | Knit insert, turned hood, lining, yoke, welt pockets, cords, fasteners and teeth |
| [Limbs and shoes](../src/player/visitor-garments.ts) | Shaped sleeves, raglan shoulder, trouser panels, friction folds, socks, laces and flexible sole |
| [Hands](../src/player/visitor-hand.ts) | Shaped palms, nails and thirty finger joints that curl, point and relax |
| [Head](../src/player/visitor-head.ts) and [hair](../src/player/visitor-hair.ts) | Original facial contours, eyes, brows, ears, wire frames, lenses, swept locks, loose strands and a tied knot |
| [Motion](../src/player/visitor-motion.ts) | Phase interpolation, pace and live continuity. [Provenance and regeneration](visitor-motion.md) |
| [Ambient visibility bake](../scripts/visitor-bake.mjs) | Local ray tests against the skinned surface. [Generated field](../src/player/visitor-ao.ts) |

The [skinned body](https://threejs.org/docs/pages/SkinnedMesh.html) has 61 bones. It takes one colour draw. Clear lenses add a draw, and a short contact patch adds one while seated. The main stage separately draws local moving shadows. Surfaces share a packed 256×2048 texture containing relief, roughness, metalness and colour variation. Hair and cloth have different grazing responses. A second 64×64 texture softens seated contact.

| Part | Vertices | Triangles | Attribute and index bytes |
| --- | ---: | ---: | ---: |
| Body and wardrobe | 56,456 | 98,598 | 4,543,508 |
| Spectacle lenses | 82 | 80 | 2,448 |
| Seat and foot contact | 12 | 6 | 276 |

The two textures use 2,097,152 and 16,384 bytes at base resolution. The counts exclude mipmaps, skeleton storage, driver overhead, temporary arrays and shadow or reflection passes. The compressed sizes of the two generated source files are 36,992 bytes for [ambient visibility](../src/player/visitor-ao.ts) and 3,494 bytes for [motion](../src/player/visitor-gait.ts) using Node's gzip default. These are source measurements only.

The bake traces 96 cosine-weighted rays per body vertex to 58 mm in each of two poses, for 10,839,552 rays. One byte per vertex stores two four-bit values. During development a changed geometry signature safely disables stale shading. The unit test rejects a stale field. Rebuild the field after changing geometry **or** the default seated or standing pose. The current signature is `b7cbd882`. Two full bakes produced SHA-256 `a03af8c1ca714fbdfd730e8a1d350fec99aac708fb5336eed4dea53dbc72843c` on Node 22.14.0.

The close-view changes reuse the packed surface texture. The shader follows the hair's UV direction to broaden the highlights along each lock. Its sky term and the cloth sheen scale with indirect lighting. Eye pigment and catchlights share the skinned material. They respond to illumination and approximate corneal reflections. The last few millimetres of blink curvature are a colour-pass correction. The shadow mesh uses the joint motion alone. The bake inputs were compared before and after this pass, including positions, indices, normals, skin weights, joint indices and both bone palettes at time zero. All matched, so the ambient field was retained.

## Pose contract

`createVisitor()` returns `root`, `pose`, `feet` and `dispose`. Pass absolute time in seconds, cumulative horizontal travel in metres, signed forward and right speeds, signed turn rate in radians per second, reach from zero to one and the seated flag. Pass the shared stride count as `phase` and the furniture kind as `seatKind` where available. Enable `live` for adjacent controller frames. Omit it for deterministic single-frame inspection or arbitrary replay seeks. Each foot exposes a root-local centre and a visual contact weight. The returned vectors are reused. Call `dispose()` on removal.

With `seated: true`, pass `sit` from zero to one for descent and in reverse for rising. Zero means standing at the chair with the feet staggered. Omitting `sit` gives the original seated pose. The rig ignores `sit` during walking. The transfer is authored separately from the measured walking motion. Use linear progress because the hips, shoulders, fingers, jacket hem, hood and cords already ease independently. The chest leans forward before the hips descend. As the chest straightens the hands settle over the thighs, and the weight on the cushion changes the trouser shape and contact shading. The model has no speech system, cloth physics or object-fitted finger grasp.

Use `a = seatAdvance(sit, kind)` metres, with `yaw` the current chair direction. Set the root to `(seat.x - sin(yaw)*a, 0, seat.z - cos(yaw)*a)` and rotate it by `yaw` around Y. The initial advance is 428 mm for the office or 425 mm elsewhere. It ends at zero. The leg solve subtracts that offset from fixed ankle targets. With fixed yaw both feet stay planted during descent and rise. They move with the seat during a swivel. The shoes rise 11.5 mm onto the projection rug. The camera helper `seatedEyeHeight(sit, kind)` includes the forward dip, starting at 1.58 m plus any rug height, passing about 1.33 m halfway through and ending at 1.22 m.

## Verification and limits

- The [isolated browser study](../scripts/visitor-study.mjs) replayed nine sheets in Chromium under neutral, shaded and warm light. The two PNG captures of each sheet were byte-identical within that run. This tests pose seeking and rendering in the fixture. The shaded and warm rigs are diagnostic lighting estimates. Production camera and room lighting require separate checks. Gaze and blinking read the pose clock, so a frozen pose does not continue scanning. The motion adds no camera effects or new input requirements.
- [Rig tests](../tests/visitor-rig.test.ts) check skin weights, indices, the current ambient field, periodic gait, sustained ankle planting, grounded slow turns, joint motion, repeatability, live reversals, furniture clearance and disposal. Eleven level-ground conditions each use 129 phase samples. The flat-ankle positions must remain within 0.1 mm of their world anchors during steady travel. Running includes a short flight interval. The separate live input trace caps frame-to-frame joint jumps and checks rewind and seek behaviour.
- [All-vertex sweep](../scripts/visitor-verify.mjs) tested 65 samples in 15 conditions, totalling 975 poses and 55,044,600 skinned vertex checks. The furthest sampled point was 1.087 m from the centre of the 1.10 m culling sphere. No sampled body vertex crossed the local floor within the 0.001 mm tolerance. The measured sole minimum agreed with the reported foot height to that tolerance.
- [Chair checks](../scripts/visitor-contact.ts) sample the deformed vertices against the upholstery and backrest triangles at 0, 0.714 and 2.142 seconds. Minimum seated body-to-cushion gaps were 0.231 mm on the left bench position, 0.238 mm in the office and 0.274 mm in the projection chair. The closest downward hand-to-thigh distances across those samples ranged from 1.0 to 3.3 mm. The office proxies gave 6.2 mm armrest, 5.1 mm wheel and 172.1 mm desktop clearance in the resting pose.
- [Transfer checks](../tests/visitor-stand.test.ts) sampled 241 frames down and up in each of four chair orientations. Ankle drift stayed below 0.001 mm. The camera height helper differed from the gaze joint by at most 7.86 mm in this trace. The denser upholstery pass sampled 121 positions at four breathing phases on the office seat, projection chair and both bench positions. Across 1,936 poses and 109,298,816 body vertices, the smallest hand-to-thigh gap was 1.19 mm. One trouser vertex pressed about 0.15 mm into the right bench cushion. Its uneven cloth surface is allowed up to 0.2 mm at that one vertex. The other sampled cushion gaps remained positive.
- The same sweep measured minimum office clearances of 4.50 mm at the armrests, 5.12 mm at the caster envelope, 32.41 mm at the spokes and 75.44 mm at the desktop proxy. A radial bound around the stationary lift covers both swivel directions. It leaves 69.97 mm to the upper trim and 1.52 mm at the ankle rail. The rail clearance is 10 mm when facing the desk. These isolated checks begin at the aligned standing position. They do not measure the walk up to the chair.
- [Production stage study](../scripts/visitor-stage.mjs) rendered the Cinematic preset with Playwright 1.66.0 Chromium through ANGLE Metal. The viewport was 1320×825 and the drawing buffer was 1650×1031. The sequence starts at the real spawn, advances Rapier and Journey by fixed input, and uses the walking camera. The three foot studies and frontal view move only the inspection camera at a frozen tick. No missing assets or console errors were reported. Frame timing is measured separately.

The figure remains visibly stylised at portrait distance. The hands and feet are checked at sampled instants. Intersections between samples, during abrupt direction changes or against other geometry remain possible. The support solve assumes a locally level floor under each stance. Approximated contacts can drift over uneven surfaces and through the brief live turn blend. The ambient field cannot reproduce all moving self-shadowing. No actor dimensions, production assets or accuracy percentage are implied.

## Reproduce

After `npm ci`, run from the repository root.

```sh
npm run typecheck
node --import tsx --test tests/visitor-rig.test.ts tests/visitor-stand.test.ts tests/components.test.ts
VISITOR_DENSE=1 node --import tsx --test tests/visitor-stand.test.ts
node --import tsx scripts/visitor-verify.mjs
node --import tsx scripts/visitor-contact.ts
node --import tsx scripts/visitor-bake.mjs
```

The bake is optional for normal use. With Playwright Chromium installed, the isolated browser fixture compiles the visitor and Three.js in memory using esbuild from the locked development dependencies. It needs no server.

```sh
VERIFY=1 PREFIX=study-after- node scripts/visitor-study.mjs face upper blink orbit amber glance pose walk back
```

For the seat and production views, run `npm run dev`, then in another shell run the following.

```sh
node scripts/visitor-sit.mjs
node scripts/visitor-stage.mjs
PREFIX=vis2-final- W=1250 H=780 node scripts/study.mjs \
  figureWalk/1.12,1.53,81.43,0,1.07,83.5,44/Cinematic \
  figureSeat/6.56,1.36,-7.58,5.55,.77,-5.52,43/Cinematic \
  figureDesk/-8.49,1.28,-4.73,-7.2,.73,-3.12,43/Cinematic \
  figureBack/1.16,1.47,86.33,0,1.03,83.42,49/Cinematic \
  figureClose/.41,1.64,82.83,0,1.49,83.5,42/Cinematic
```

Local checks are in the ignored `output/playwright/scratch/` directory. Compare `vis2-study-before-*.png` and `vis2-study-after-*.png` for face, blink, upper garment and orbit. The final pass adds amber, glance, pose, walk and back. The thirteen visitor test results are in `vis2-study-tests.tap`. Earlier production views use `vis2-stage-*.png` and `vis2-final-figure*.png`. See `vis2-stage.json` for inputs, camera and foot positions, and `vis2-vertices.json` for mesh, texture and motion measurements.

The [isolated seat study](../scripts/visitor-sit.mjs) writes `vis2-sit-office.png`, `vis2-sit-bench.png`, `vis2-sit-projection.png` and `vis2-sit.json`. Each sheet shows side and oblique views at 0, 29, 54, 76 and 100 percent of the descent. It uses the production upholstery and backs, simplified furniture supports and desk, and neutral lights. The local dense test output was saved as `vis2-sit-dense.tap`.

### How the seat connects to the walk

The [approach solver](../src/systems/seating.ts) tries the destination and each side of the armrest, then checks the straight portions against the same Rapier world at 55 mm intervals or closer. The final short step onto the seating datum uses the measured foot and upholstery envelope. The standing capsule reserves the last valid walkway position while the visible body and both cameras animate. A save resumes there. Swivelling an office chair moves the parts fixed to the upper plate. The axle and casters move in the initial pull and final return. During the swivel only the upper frame turns. Returning follows the same route backwards. Press E during the return to sit back down. Reduced motion cuts straight to the seated position.

The [sampled approach checks](../tests/seating.test.ts) cover 878 floor points, complete reversals, interruptions, resets and reduced motion. The first sweep missed ten positions at the ends of the shared bench. A turn around the appropriate end now covers them. This is a discrete sample. The solver can still encounter a point without an approach and use the stationary seating interaction. Full-body collision is not being solved continuously for every textile vertex. The door facing the theatre now follows the visible occupant.

## First-person view and desk work

While walking, the eye sees the same sleeves, hands and shoes that appear in third person. The [wearer mesh](../src/visual/body-view.ts) uses a second index buffer that skips the head and glasses. It shares vertex attributes, weights, skeleton and surface shader with the complete figure. Reflections and the local shadow pass still use the whole body. A 105 mm swept sphere with 15 mm contact distance and 45 mm stopping margin protects the near plane. The forward eye offset is 129 mm plus up to 70 mm when looking down. At the desk the eye moves another 86 mm forward and 21 mm down during the lean. These are comfort adjustments. They are independent of the walker's collision radius.

At the end of the office swivel the [two-link arm solver](../src/player/visitor-reach.ts) drives a 690 ms reach in the local chair frame. The upper body leans forward, the left wrist keeps its position over the lap, and the right forearm lifts before the fingers cross the desk trim. A reversible transfer retracts the arm before turning. The first-person view and the reflected figure read the same pose clock. Reduced motion uses the settled hand with no press animation.

The [244-pose sample](../tests/desk-contact.test.ts) includes the full reach and finger depression at four breathing phases. In this frame the closest sleeve vertex cleared an armrest by 2.49 mm. The edge clearance was 16.01 mm and the pressing fingertip ended 0.073 mm above the inlay. These are distances between authored surfaces. They do not measure a performer or imply anatomical precision. This solve applies only to the six seated workstations. Gestures toward other controls use an indicative reach with no contact constraint.

## Taking hold of the chair

The hand closest to the backrest rises over the upper edge while the visitor turns to face the desk. A 496 ms straight pull precedes the pivot. The wrist tracks a point on the same curved mesh that renders the chair, transformed by the parked angle and the changing caster position. A short lift clears the lip before release. The arm then swings back and the visitor turns to sit. Reversing time returns the chair along the same track. A short seeded rumble with paired wheel contacts follows the transfer and stops early on interruption. The motion is an authored interpretation. It does not measure force or simulate clothing pressure.

The [crest test](../tests/desk-contact.test.ts) samples 1,524 hand poses across the six chairs from both sides, moving in both directions. In 672 moving samples the closest measured fingertip stayed within 0.065–0.074 mm above the triangulated crest. The [cushion test](../tests/visitor-stand.test.ts) allows soft contact on the second bench position. It measured 0.149 mm of overlap at the cushion folds there. These values describe this mesh at the sampled times. The physical walking capsule stays at the reserved standing position through all seating sequences.

### Seated camera continuity

A test with the visitor at 65° behind L1 exposed a 178.69° single-step turn. The interpolator was selecting the shortest arc separately on each tick. The transfer now chooses one bearing relative to the starting view and interpolates through the grip, seat and final aim in that frame. Turning through a large angle takes longer. The wearer eye moves toward the active arm during the hold. Even with the controls open, the framing shifts attention from hand to monitor as the chair moves.

The [continuous heading test](../tests/seating.test.ts) uses 3,328 approaches including 2,496 to the desk chairs and samples 1,328,128 forward and reverse simulation steps. The largest measured change in the first-person target yaw was 6.13° on entry and 7.23° on the quicker return. This excludes user-generated camera input. Separate [projection checks](../tests/seated-view.test.ts) exercise the in-world panels, all 896 settled screen corners and 36 desk approaches across three viewport shapes. They measure the projection of the wrist inside the visible area. The [keyboard route](../tests/e2e/lifecycle.spec.ts) records the actual hand view.

## Standing inspections

From the west scanner aisle the line of sight to the calibration solid can be over 110° from the player's approach. Turning the eye with the jacket and neck still fixed to the aisle obscured the foreground. The model and first-person eye now take their standing orientation from the object for the duration of an inspection. The walking yaw, pitch and position are preserved. The shoulder pose, shadows and reflected body follow the same orientation. Seated turns still use the transfer path.

The [standing test](../tests/body-view.test.ts) covers the six desks, four points around the scanner and five around the case with six headings and four pitches at each point. A rear approach to a monitor opens its live signal copy. The LCD stays on the opposite face. The walking test [returns to the held channel](../reports/walk.html#03b-station) after leaving the chair and inspecting the scanner.
