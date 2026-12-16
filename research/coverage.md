# Coverage
[Reference board](reference-board.html) · [sources](sources.json) · [observations](shots.json) · [uncertainties](unknowns.md)

The [inventory](shots.json) contains 117 records from 25 sources, including 56 reference images reviewed separately and ten sampled frames from the official FX featurettes. 51 count as distinct useful views. GR02H is a larger copy of GR02 and adds no new angle. Redundant views, five concepts, the alternate wardrobe, some behind-the-scenes views and text are excluded. Featurette times are slider readings to the second.

The [dialogue index](reading.json) contributes 43 in-app records out of 80 annotated findings. The [eight sections](../reports/reading.html) cover lines 1–4,713 in 68 adjacent intervals. Those numbers include headings, cues and blank lines. They cannot identify a frame or measure travel time. The full text and local photography stay outside the source archive and runtime.

Two detailed studies trace the [approach lights and planting](grove-pass.md) and the [computer’s acrylic fins and carriers](column-pass.md) to their source views.

| Area | Primary views and use | Limits |
|---|---|---|
| Grove, clearing, facade | GR02, GR02H, GR06–12, MODEL12, FX05, FX30 | GR01 is the same angle before VFX. Roof extent and tree placement estimated. |
| Portal and control | FX27, FX33, FX35, VIS03, DOCK15 | Functional simulated entry. Indicator lettering unreadable. |
| Chamber and inner shell | C02, C07–09, FX61, FXU07, POD-D, MODEL11 | Some faces not visible. Structure in C02 is an alternate state. |
| Lift and two docks | VP02–03, POD-A–D, C07–09, FX33, DOCK15 | Taper at outer wall. No trolley or removable ceiling. |
| Lab and reverse | MODEL10, DESK22, ART13–15, FX38, CORE14 | Model supplies adjacency. Worktop depth, door states and service bays inferred. |
| Workstations, seating | DESK22, DESK10, FXU10, BENCH | Screen copy original. Stool and seat spacing estimated. |
| Equipment frames | DESK22 east and rear crops, ART14 reverse | Six angled cases and two low frames. The crops add detail to existing records. Their role and internal construction remain unknown. |
| Table and amenities | SET-ROOMS, MODEL10, C08, T1-FLUSH, T5-SUGAR | Table position constrained by two apertures. Assignment of rooms and props to dialogue is uncertain. |
| Machine and glass | ART01–15, ART-FAB, ART-WIDTH, CORE14 | ART02 is a crop. Most conductive paths are hidden. |
| Screen | PROJ00, PROJ01, PROJ07, VIS01, DIM-SCR | Grain, luminous silhouettes and two seated viewers. Rear upholstery and entrance side uncertain. |
| Clothing | VIS01–03, DG01 | Original visitor uses wardrobe cues only. |
| Design evolution | CON1–5, VP03, FX47, GR01 | Evidence of alternatives and stage construction. Finished images override these. |

## Engineering checks
Checked [Three.js renderer](https://threejs.org/docs/pages/WebGLRenderer.html), [Vite](https://vite.dev/guide/), [Rapier controller](https://rapier.rs/docs/user_guides/javascript/character_controller/) and [Playwright screenshots](https://playwright.dev/docs/test-snapshots) against installed type declarations and npm version metadata. [Blender manual](https://docs.blender.org/manual/en/latest/) was unavailable via the text reader. No Blender binary in PATH or Applications. Geometry is editable TypeScript. Sony Pro returned text in web search but denied an independent cache request. S13 supplies parallel camera coverage.

## Release review

The [review](../reports/comparison.html) pairs 47 frozen WebGL captures with the local sources used to judge them. Thirty-one are source studies. Sixteen are marked indirect, where only a related view, a detail or an approximate room assignment is available. The [notes](../reports/review.json) separate silhouette and scale, openings and partitions, heights and lenses, and material and lighting differences. Their labels also apply in the clean archive when the left photograph is unavailable.

The [browser manifest](../output/playwright/views/manifest.json) includes the camera coordinates, exposure, frozen time, dimensions, browser and hashes. [Display luma measurements](../reports/tonal-checks.json) compare the fitted image bounds with letterboxing removed. They do not measure geometric correspondence. The [lens studies](lens-fits.json) use manually selected landmarks with a fixed environment. [Frozen regression frames](../tests/e2e/baseline/darwin) test changes against this implementation separately.

### Current camera set

All 47 studies include a local scope note in [view-limits.json](view-limits.json). An expanded evidence row in the app exposes the creators, frame cues, conflicts and confidence for each supporting record. A high-confidence source can still support only an indirect study. For instance, SET-ROOMS confirms the existence of the amenities, while the placement of the pantry in this plan remains a working assumption. No photograph is required to read those notes.

The [edition viewer](../reports/upgrade.html) compares 38 older views with their successors and adds nine V3 views. Read the camera notes before moving the divider. When a lens changes, an apparent change in dimensions can be a change in perspective alone. Use the [shot review](../reports/comparison.html) for evidence comparisons.

## Current limits

The [clearing](meadow-check.md) is open from both elevated cameras at the [chosen distance](clearing-fit.json). Post depths, absolute path length, the two overlaps and the transition to the meadow remain estimates. [Two facade lenses](flank-fit.md) also suggest a higher rear return. Behind the facade, a continuous 13-yard thickness will not fit under this roof. See the [section test](shell-check.md).

Inside, [glass and lighting](threshold-check.md) offer several useful controls on the chamber and cabin. [C02](diagonal.md) helps reject a narrower gap without resolving small differences. [Fitting the bench](bench-alternatives.md) exposed the value of [testing across two windows](bench-reverse.md). C08 still shows more gold through the far wall. The [four camera trials](portal-depth.md) use two separate depth cues in this one photograph. The additional development renders have their own manifest. The [rear and side lenses](theatre-fit.md) constrain the presentation surface more than the room behind the spectator.

See [accuracy by area](accuracy.md), the [camera notes](camera.md) and [open issues](unknowns.md).
