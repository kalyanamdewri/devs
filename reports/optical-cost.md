# What draws a crossing frame

The mirror in a glass leaf can see the approach even when the whole forest is behind the player's back. The polished floor sees a different set of surfaces. The development [draw study](../scripts/draw-study.mjs) counts the WebGL submissions for each optical path separately. Its poses use a stationary test camera. The timing and functional reports use normal movement in the production build.

## Before and after

The instrumented fixture ran on Chromium, Metal, High, 1280 × 720. Counts here include the optical passes and the visitor shadow. The separate benchmark covers a moving route and different resolution.

| Test eye | Before | After | Main eye after | Vertical mirror after | Horizontal mirror after |
|---|---:|---:|---:|---:|---:|
| Entrance | 1,905,595 | 1,377,436 | 466k | 498k | 315k |
| Outer berth | 1,798,067 | 1,269,908 | 398k | 528k | 245k |
| Midspan passenger | 1,811,575 | 1,283,416 | 398k | 542k | 245k |
| Laboratory | 1,534,267 | 1,300,732 | 288k | 627k | 287k |
| Computer glass | 1,957,059 | 1,487,932 | 521k | 587k | 281k |
| Gallery looking out | 2,084,914 | 1,558,931 | 570k | 555k | 336k |
| Side of capsule | 1,137,962 | 843,338 | 270k | 353k | 122k |
| Clearing approach | 881,797 | 881,797 | 882k | — | — |

- In the midspan glass capture alone, 500,411 triangles belonged to the exterior, including 54,846 for sorrel and 38,880 for ferns. Lower foliage groups now sit out reflected passes. Ground, standing oat cover, canopy, lamps, principal trunks, pillars and sky remain.
- The fine wall batch submitted 147,456 triangles each time a mirror saw the wall. Reflected panels use the same surface shader with a planar base. The walking camera retains its displaced folds.
- A close inspection at the case still submits the full computer. The oxide reflection below uses the intermediate wiring mesh when the main eye is close. The glass and floor have their own camera transforms. The main camera's model-selection history is restored after each pass. [Regression test](../tests/reflected-detail.test.ts).
- In the outward gallery view, meadow seed heads switched at the near detail threshold under the influence of the other eye. The group is now hidden in reflections, so walking through the transition uses the main eye's distance history. The primary geometry count changed only there in this fixture.
- Ten successive images of the revised fixture differed by at most eight 8-bit channel steps in any pixel across two runs. The earlier revision visibly differed in the distant meadow, surface reflections and eye shading. This check concerns stability and cost. Fidelity is assessed in the [camera review](comparison.html).

Run `npm run dev` in one shell and `PREFIX=draw- node scripts/draw-study.mjs` in a second. The PNGs and per-submission JSON go into `output/playwright/scratch`. The instrumentation adds overhead. Use `npm run benchmark` on the production preview for timings.

## Looking back through the instrument

An inspection from the north side exposed five poses above 2.4 million triangles. For example, an eye at x 0 and z −2 m submitted 2,440,823. The active pane contributed 603,218 of those, including the computer **behind** the mirror. The bounding spheres of the tall, narrow mesh batches crossed the oblique near plane. Their triangles reached the GPU and were then clipped.

The [pane code](../src/visual/pane.ts) computes a world box from all three instrument levels and the connector instances. It checks the corner farthest along the pane normal. The mirror may omit the stack only when this corner is more than 30 mm behind the plane. Intersecting or near-contact geometry stays in the draw. The primary eye, floor and shadow pass still use their own visibility rules. A fallback restores the original visibility even if the return pass throws.

In the [17 matched studies](performance/pane-check.json) on Chromium with Metal at 1280 × 720, ten returns saved four submissions and 303,244 triangles apiece. The north case fell to 2,137,579 triangles. Its RGB pixels matched exactly. The peak of this set fell from 2,465,161 to 2,161,917. The non-pane draw lists were identical in every pair. Twelve images matched pixel for pixel. The other five differed by at most five levels in an 8-bit channel. The measurements describe the sampled views. Any new camera path deserves a separate check.

For the closest reproduction, start `npm run dev` and run `PREFIX=verify- node scripts/draw-study.mjs bodyCheckS/0,-2,0,-1.2 bodyToward/0,-2,3.141,0`. The [probe tests](../tests/reflected-detail.test.ts) check a full turn, both sides of the conservative margin and restoration after a simulated exception.

## From the redwoods through the dock

The glass entrance keeps a line of sight to the central computer. The first walking profile on build `86e56a03` showed the heaviest sustained load in the redwoods. At z = 80 m, 356 of 446 commands in a first-person frame belonged to the interior. Even rooms hidden behind concrete and furniture beyond the side of the entrance were being submitted. We tried reordering trunks and ground first. The effect varied by position, so the ordering is unchanged.

The [entry filter](../src/visual/entry-volume.ts) projects the four edges of the outer dock away from the current eye, expanding the aperture by 380 mm per edge. For each mesh, it considers the near and far ends of a world-space box expanded by another 80 mm. Only a box entirely beyond one projected edge is excluded. The algorithm runs from the trail side, within the width of the solid front, with the eye between 80 mm and 5 m above the floor. It leaves the vestibule visible. It has no effect on the occupancy map, vegetation, lens, texture resolution, lighting or collision.

The local bounds follow matrix revisions, changes of geometry and instance counts. The eye mask is removed before another camera builds a list and at the end of the pass. [Three tests](../tests/entry-volume.test.ts) cover 47,040 rays including the edges of the aperture, a rotating box with a vertex on each ray, changes to an instance batch, a moving panel, a deliberately hidden panel, an elevated camera and a nested second view. Future geometry with vertex motion beyond the 80 mm allowance needs independent bounds.

The [32-image check](performance/entry-views.json) uses the stationary developmental fixture at 1280 × 720, including low, off-axis and 18° telephoto views. Nineteen views submitted less geometry. Twenty-four images matched exactly. The peak difference in the nineteen changed draw lists was 2 out of 255 per colour channel. Across all 32 pairs, the peak was 5, in the unchanged transit view. The renderer has a small amount of run-to-run variation. In the forest reference pose, 131 submissions and 108,254 triangles were saved with a byte-identical PNG. Each record contains the input pose, both PNG hashes and change counts. Use `node scripts/draw-study.mjs forest visitor` with `npm run dev` to repeat the first two poses.

### Measured approach cost

![Sorted frame intervals on paired 25.5 m walks](performance/approach.svg)

The [eight trials](performance/approach.json) used real input from z = 83.5 to z = 58 m. Each trial started a fresh Chromium instance, served the bytes of the selected build through the same local request handler, waited 0.82 s after entering the scene and recorded callback intervals through deceleration. The daylight order was earlier, revised, revised, earlier. At night the order was reversed. Both versions used High at 1920 × 1080 with the Metal renderer. Both runs used V2 builds.

| View | Trial means before, fps | Trial means after, fps | Combined P95 before → after | Peak draws before → after |
|---|---|---|---|---|
| Day, first person | 50.41 · 51.99 | 60.03 · 60.03 | 25.3 → 17.7 ms | 446 → 328 |
| Night, third person | 43.95 · 43.98 | 60.04 · 60.02 | 27.8 → 17.7 ms | 447 → 328 |

The combined percentile uses all intervals from both trials in a cell. The final package has the same content fingerprint as the revised build `1d81258e`. This short trial measures only the opening path. For the complete visits use [the timing explorer](timing.html). Local driver scheduling, screen refresh rate, thermal conditions and power settings can all affect the results.

To inspect the saved values, run `node scripts/approach-report.mjs`. To compare two local production folders using the same public assets, use the [paired driver](../scripts/approach.mjs) with `PREFIX=day node --import tsx scripts/approach.mjs path/to/earlier dist`. For the second pair use `THIRD=1 NIGHT=1 PREFIX=night node --import tsx scripts/approach.mjs dist path/to/earlier`. The compact per-run samples go to ignored scratch storage.
