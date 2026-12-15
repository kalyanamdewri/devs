# The tabletop projection

[Editable scene](../src/world/tabletop.ts) · [24 Hz script](../src/systems/timeline.ts) · [Projection host](../src/systems/projection.ts) · [Mechanical tests](../tests/tabletop.test.ts) · [Study runner](../scripts/tabletop-study.mjs)

## Scope and provenance

The two reels share an original study of a suspended five-ball cradle. The past demonstration releases one end ball in amber daylight. The fictional alternative releases two together in cool light. Both replay the existing deterministic angle function. Neither is a prediction or a recording of someone’s play. This asset supplies only the isolated stage, its motion and its lighting.

PROJ00, PROJ01, PROJ07 and DIM-SCR in [the evidence ledger](shots.json) informed the progression from rough luminous forms toward recognizable pictures and the 2:1 surface. The design of the cradle, books, window, forest light and desk is original. All geometry, finishes and procedural signals are generated locally. No production imagery, film, downloaded texture, external model or music is used by the scene.

## Mechanics and appearance

All dimensions below use the local replay coordinate system. They preserve the camera scale of the scripted demonstration.

* Each suspension begins at a real pivot at height 1.34, offset by ±0.225 in depth. Each pair ends at the center of a steel ball 0.98 below the axis at rest. The two turned filaments share a length of `hypot(0.98, 0.225)`. Their incline is `atan2(0.225, 0.98)` with opposite signs. The earlier reversed orientation left a gap of about 0.10 between the wire and ball.
* The assemblies rotate about their own horizontal axes. A clevis supports each end pin. Turned shoulders, screw heads and foot collars join the rails to the base. Turned ferrules overlap the spheres, which keep the existing 0.124 radius and 0.25 center spacing. The 0.002 gap at rest and the angle function are artistic simplifications of collision and energy transfer.
* Wood grain, the three bound notebooks and their paper edges, metal grain, the sill, folded curtains and the slatted window are generated. Soft layers of reflected forest light sit behind the diffusing window. The slats and larger vertical bars are real geometry. Reducing the number of mullions in pass C made the fine wires easier to follow on both trajectories.
* A local reflection calculation supplements the shared studio environment on the steel and brass. A reflected ray can meet nearby balls and the four posts. The window, opposite wall and lacquered base use simplified shapes. Reflections do not recursively trace the whole scene. The smaller fittings and areas beyond the model can be missing.
* A receiver calculation on both the plinth and wood uses all five current ball positions. A shadow can run off the edge of the plinth onto the lower surface. This replaced floating shadow cards. A soft approximation also darkens the wood near post feet, books and base. The remaining specular glints and fine wires can alias on a small screen.
* Source framing and screen processing are independent. A far swinging ball can pass behind a post in the original camera trajectory. The integrated camera, grain, light spill, audio, local-media controls and projection room live in separate modules.

## Projection tests

Run these from the project directory.

```sh
npm run typecheck
node --import tsx --test tests/tabletop.test.ts
```

The mechanical tests cover both releases at 24 Hz through the 16 s endpoint, giving 770 sampled poses. They check the two end rings of all ten wires against the actual instanced pins and ball centers. They also test clearance from neighboring balls, support against the wood, repeatable scrubbing, distinct palettes, bounded draw and triangle counts and disposal. Both tests passed.

For local WebGL captures start `npm run dev` on 5178. In another shell run the following.

```sh
PREFIX=table-direct- node scripts/tabletop-study.mjs
PREFIX=table-film- INTEGRATED=1 node scripts/tabletop-study.mjs
```

The runner writes to the ignored `output/playwright/scratch/` folder. Append one or more shot names for a partial run. The 1200 × 600 Chromium check used `table-d-` for seven trajectory samples and three detail cameras called `clamp`, `steel` and `plinth`. The seven `table-d-film-` images also used the actual High projection target, timeline, shader and automatic clarity on a face-on display. This checks the projected image independently from the room and final scene grading. The script rejects shader and page errors and verifies that a repeated or hidden frame submits no extra tabletop draws.

The complete scene uses 38 mesh batches and 36,250 submitted triangles before culling. Fifteen instanced batches contain 170 parts. The 18 distinct geometries and instance buffers total 262,568 bytes excluding driver overhead. It adds no image textures, per-frame environment captures, shadow maps or render targets. The existing projection host supplies its own render target and studio environment.

After initial environment filtering, direct trajectory captures registered 37–38 calls and 35,562–36,250 triangles. Sampling the screen in the integrated study added one draw and two triangles. The first standalone warm-up registered 79 calls including environment preparation. No frame-rate claim follows from these counts. These studies were made during integration, so later camera and screen revisions can change the image and the culling totals.

## Integrated screen and light

The fixed screen is 4.8768 × 2.4384 m. A 26 mm curved return at each side is an optical estimate from PROJ07. Matte wings and an apron prevent the room perimeter light from showing through the lower edge. The two moving study cameras approach the cradle axis in opposite directions and preserve the gap above the base. The screen shader reconstructs the actual rendered or imported image. A slow noise field deforms a finer displaced sample of the light. The spread, colour of the granular component and veil density fall with increasing clarity. All phases use the source frame at 24 Hz. Turn automatic mode off and set clarity to its maximum for the unscattered image.

A small point source represents reflected light from the screen. For the authored reels the intensity and colour interpolate between measured mean colours of the dispersed and resolved study frames. For imports, a temporary 12 × 6 canvas estimates colour locally, once per still or every six source frames for video. It clears after the average, and a seek refreshes the estimate. No covered file, pixel or path is saved. A single light cannot reproduce all spatial variations in a bright picture.

The [screen measurements](../reports/projection-check.json) cover five aspect ratios and 16 neutral steps per format. The test isolates the importer and screen shader on a flat target in the development server. The [test script](../scripts/projection-check.mjs) records the hashes of the relevant source files and lockfile. It generates neutral steps, makes PNG, VP9 WebM and H.264 MP4 versions and passes all three through the actual importer. With the first shader a dark patch differed by 115 code values out of 255. The corrected video-only transfer produced a maximum difference of 2 and a mean absolute difference of 0.25 across all five aspect tests. Raster bounds agreed, including both portrait and wide margins. These measurements apply to the procedural SDR fixture in Chromium on this Mac. Other codecs, HDR clips, colour profiles and decoder support can vary.

Run the integration checks against the local development server. The second command needs FFmpeg with VP9 and H.264 encoders.

```sh
PREFIX=film- INTEGRATED=1 node scripts/tabletop-study.mjs
PREFIX=corrected node scripts/projection-check.mjs
```
