# Sources and camera coverage
[Reference board](reference-board.html) · [sources](sources.json) · [observations](shots.json) · [uncertainties](unknowns.md)

The inventory contains 73 evidence records, including 55 locally verified reference files and ten sampled video frames. 51 qualify under the distinct-view count. Redundant angles, five concepts, the alternate wardrobe, some behind-the-scenes views and text are excluded. Use the counted field. S7/S8 refer to two FX featurettes played in the in-app browser. Times are slider readings with second precision. No episode or private frame was provided. Reference-only cache must stay outside the build.

| Area | Primary views and use | Limits |
|---|---|---|
| Grove, clearing, facade | GR02, GR06–12, MODEL12, FX05, FX30 | GR01 is the same angle before VFX. Roof extent and tree placement estimated. |
| Portal and control | FX27, FX33, FX35, VIS03, DOCK15 | Functional simulated entry. Indicator lettering unreadable. |
| Chamber and inner shell | C02, C07–09, FX61, FXU07, POD-D, MODEL11 | Some faces not visible. Structure in C02 is an alternate state. |
| Lift and two docks | VP02–03, POD-A–D, C07–09, FX33, DOCK15 | Taper at outer wall. No trolley or removable ceiling. |
| Lab and reverse | MODEL10, DESK22, ART13–15, FX38, CORE14 | Model supplies adjacency. Worktop depth, door states and service bays inferred. |
| Workstations, seating | DESK22, DESK10, FXU10, BENCH | Screen copy original. Stool and seat spacing estimated. |
| Equipment frames | DESK22 east and rear crops, ART14 reverse | Six angled cases and two low frames. The crops add detail to existing records. Their role and internal construction remain unknown. |
| Machine and glass | ART01–15, ART-FAB, ART-WIDTH, CORE14 | ART02 is a crop. Most conductive paths are hidden. |
| Screen | PROJ00, PROJ01, PROJ07, VIS01, DIM-SCR | Grain, luminous silhouettes and two seated viewers. Rear upholstery and entrance side uncertain. |
| Clothing | VIS01–03, DG01 | Original visitor uses wardrobe cues only. |
| Design evolution | CON1–5, VP03, FX47, GR01 | Evidence of alternatives and stage construction. Finished images override these. |

## Engineering checks
Checked [Three.js renderer](https://threejs.org/docs/pages/WebGLRenderer.html), [Vite](https://vite.dev/guide/), [Rapier controller](https://rapier.rs/docs/user_guides/javascript/character_controller/) and [Playwright screenshots](https://playwright.dev/docs/test-snapshots) against installed type declarations and npm version metadata. [Blender manual](https://docs.blender.org/manual/en/latest/) was unavailable via the text reader. No Blender binary in PATH or Applications. Geometry is editable TypeScript. Sony Pro returned text in web search but denied an independent cache request. S13 supplies parallel camera coverage.

## Release review

The [review](../reports/comparison.html) pairs 38 frozen WebGL captures with the local sources used to judge them. Twenty-five are source studies. Thirteen are marked indirect, where only a related view, a detail or an approximate room assignment is available. The [notes](../reports/review.json) separate silhouette and scale, openings and partitions, heights and lenses, and material and lighting differences. Their labels also apply in the clean archive when the left photograph is unavailable.

The [browser manifest](../output/playwright/views/manifest.json) includes the camera coordinates, exposure, frozen time, dimensions, browser and hashes. [Display luma measurements](../reports/tonal-checks.json) compare the fitted image bounds with letterboxing removed. They do not measure geometric correspondence. The [lens studies](lens-fits.json) use manually selected landmarks with a fixed environment. [Frozen regression frames](../tests/e2e/baseline/darwin) test changes against this implementation separately.

### Current camera set

All 38 study poses include a local scope note in [view-limits.json](view-limits.json). An expanded evidence row in the app exposes the creators, frame cues, conflicts and confidence for each supporting record. A high-confidence source can still support only an indirect study. For instance, SET-ROOMS confirms the existence of the amenities, while the placement of the pantry in this plan remains a working assumption. No photograph is required to read those notes.

The [edition viewer](../reports/upgrade.html) holds framing, time and exposure fixed at 32 shared cameras. Six further studies cover nighttime rings, low branches, the meadow, the near laboratory corner, the reverse gallery and the revised seat location. The 70 images in this viewer are browser renders. The [source review](../reports/comparison.html) checks the independently authored environment against references. A matched V1 frame measures neither agreement with a photograph nor performance.

The aerial GR02 and forward GR08 studies remain competing constraints on the clearing. In V2 the foreground trees interrupt the long aerial shot. The elevated meadow study gives a second check without changing the scene. The lab has an estimated near post from ART15 and sloping housings cross-checked against the reverse view in ART14. [Current lighting and lens notes](../reports/review.json) include the higher contrast below the pictured machine, the lighting-state difference at the threshold and the estimated screen edge return.
