# V2 verification

[Walk the three routes](walk.html) · [Inspect 38 studies](comparison.html) · [Compare V1 and V2](upgrade.html) · [Explore frame times](timing.html) · [Engine checks](engine-checks.md)

[Node v22.14.0 and Playwright](test-results.json) recorded **121 passing component and simulation tests** and **26 passing Chromium tests**. The Chromium run used one worker and had no skips or retries. The tests of walking use physical collision and the production input handlers. The named camera studies use a separate, frozen capture mode.

## Public walkthrough

The [public walkthrough](https://kalyanamdewri.github.io/devs/) serves the same files as the production build. Run `node scripts/check-pages.mjs` to compare the entry page and all 35 files with the [manifest](budgets.json). The [check](../scripts/check-pages.mjs) verifies the HTTP status, media type, size and SHA-256 digest of each response.

A fresh Chromium session opened the public walkthrough without query parameters or saved progress. The visit used keyboard input and the on-screen prompts. No developer camera or position changes were used. Chromium logged zero errors and zero warnings. The measurements below come from separate local tests.

| Route | Public screenshots |
|---|---|
| Enter | [Forest](../output/playwright/published/01-forest.jpg) · [Entrance](../output/playwright/published/02-entrance.jpg) · [Boarding](../output/playwright/published/03-capsule.jpg) |
| Cross and inspect | [Side camera](../output/playwright/published/04-crossing.jpg) · [Dock](../output/playwright/published/05-dock.jpg) · [Laboratory](../output/playwright/published/06-laboratory.jpg) · [Computer panel](../output/playwright/published/07-instrument.jpg) |
| Return | [In the capsule](../output/playwright/published/08-return.jpg) · [Outside](../output/playwright/published/09-outside.jpg) |

## What the walks established

| Visit | Record | Checks |
|---|---|---|
| [Full visit](walk.html#01-trail) | [24 samples](../output/playwright/journey/path.json) · 136.01 m | Forest, entrance, both sides of the capsule, arrival, instrument, scanning aisle, three reconstructions, left and right seats, reverse crossing and exit at z 33.17 m. |
| [Resume and work](walk.html#01-after-reload) | [12 samples](../output/playwright/recovery/path.json) | Backgrounding in motion, save and reload, bench, pulling out a desk chair, hand contact, landscape controls, scanner, the same held channel from the other side, both rear rooms, and a fourth transit. |
| [Service rooms](walk.html#01-basin) | [5 samples](../output/playwright/service/path.json) | Walk around the case, run the tap, transfer between all three sliding cabinets, restore the visit and leave through the rear aisle. |

Each run logged zero rescues. Distances exclude the car's motion. The [state and image list](test-results.json) contains a SHA-256 digest for each PNG. Positions are sampled just before screenshots. The [driver](../tests/e2e/driver.ts) corrects a delayed release using an ordinary walk along the same axis. See [the input timing review](input-qa.md) for the intentionally late scanner turn, the corrected photo boundary and the earlier failed runs.

- **Transit.** The [side view](walk.html#07b-side) and [return](walk.html#16b-side) occur during a continuous moving-floor crossing with the doors shut. The driver also checked both docks, an empty dispatch, obstructions, save state and background suspension.
- **Projection.** In the [paused replay](walk.html#14b-crossing) the recorded car is travelling at z 14.04 m and the live car is docked at z 12.07 m. This is frame 121 at 5.05 s in a 10.10 s session recording. Two additional original pendulum sequences have separate initial conditions. None predicts real events. See the [recording model](../research/crossing-record.md).
- **Local media.** Chromium decoded synthetic PNG, JPEG and WebP stills, VP8/Opus WebM and H.264/AAC MP4. The tests also covered timeline seek and pause, interrupted and corrupt imports, resource release and absence of offsite requests. A separate [signal test](../research/tabletop.md) isolates the development modules. With a 16-step neutral scale at five aspect ratios, the [fifteen measurements](projection-check.json) show matching image boundaries and a peak difference of 2 levels out of 255 between the projected PNG and its two video encodings.
- **Audio.** The [48 kHz stereo fixture](audio-study.json) measured a peak of −13.16 dBFS over 47 seconds of regional samples. The maximum dispatch delay for 21 pendulum impacts was 15.67 ms. This measures the game clock and signal levels. Speaker and device latency remain unmeasured. See the [method](../research/audio.md).
- **Controls and resilience.** The suite used keyboard and pointer input, backup look controls, a narrow emulated touch walk into the lab, orbit, photo focus and export, the map, inspection, night lighting, preferences, explicit and automatic saves, safe reset, denied storage or audio, missing assets, unavailable and lost graphics contexts, and failure and retry of the physics dependency.

## Visual checks

The [source ledger](../research/shots.json) includes 73 observations across 24 sources, 55 distinct local image hashes and 51 counted views. The two FX featurettes contributed sampled frames. No source material is required at runtime. The [38-camera manifest](../output/playwright/views/manifest.json) records exposure, aspect ratio, lens, field of view, time, pose, evidence keys and browser hashes.

| Comparison | Meaning |
|---|---|
| [Source review](comparison.html) | 25 source studies and 13 indirect studies with 152 observations about silhouette and scale, openings, height and lens, and light and materials. Every paired image was inspected locally. The archive provides links and notes in place of restricted reference images. |
| [V1 and V2](upgrade.html) | 32 shared cameras with the same aim, exposure, aspect and playback time plus six new angles. All images in this viewer are real WebGL screenshots. |
| [Regression snapshots](../tests/e2e/baseline/darwin) | Nine reviewed PNGs including a phone layout, night approach and underside. The Metal run compares to these images. Other renderers check repeated frames for stability. |
| [Projection and lens estimates](../research/lens-fits.json) | Seven sets of fitted correspondences. [RGB luma](tonal-checks.json) uses the fitted image rectangles. It is sensitive to lighting and composition, so a close median alone cannot demonstrate geometric accuracy. |

The two rows of chamber lights, the terminal silhouettes and the position of the glass return in ART15 are useful alignment checks. GR06 has a brighter field, ART11 has denser overlapping conductors under the flared stack, and DOCK15 shows red lighting while this comparison uses amber. The [red recovery signal](../src/world/interior.ts) during play is an invented response to an obstructed door. The photographed screen and the original demonstrations differ in content. See [limitations](../research/unknowns.md) for the inferred passages, sloping covers, bench, scanner and service rooms. The visitor has original movement and styling. The facial model, hair, cloth and hand contact remain visibly stylized at close range.

High and Cinematic use one selected glass plane, a separate horizontal reflection or vanity, fixed probes and deliberately reduced detail in some secondary views. They can omit moving objects on other planes. Low trades optical passes for cost. The [17-view return study](optical-cost.md#looking-back-through-the-instrument) measures an additional close inspection independent of the walking benchmark. Eight more [matched walks and 32 view pairs](optical-cost.md#from-the-redwoods-through-the-dock) check the new entrance visibility calculation. Among the 19 views where it lowered the draw count, no channel changed by more than two levels out of 255. These compare two local builds.

## Checking the standalone file

The [standalone builder](../scripts/portable.mjs) compared the current Vite entry, CSS and fonts against the HTTP build before bundling the assets. The HTML has its own digest. The [pixel check](portable/frames.json) started two clean Chromium contexts. The first used the audited site bytes. The second opened a local file with the network disabled. Each pair had the same camera, buffer, playback frame, draw count and submitted triangle count.

| Frozen view | Screen pixels | Pixels with any RGB difference | Largest channel change out of 255 |
|---|---|---:|---:|
| Title | 1280 × 720 | 13 | 4 |
| Narrow title | 390 × 844 | 14 | 5 |
| Forest, Low | 1080 × 608 | 0 | 0 |
| Night | 1080 × 608 | 0 | 0 |
| Crossing | 1080 × 540 | 15 | 3 |
| Lab corner | 1080 × 720 | 9 | 1 |
| Wiring | 1080 × 720 | 21 | 4 |
| Theatre | 1080 × 540 | 0 | 0 |

In all, 72 of 5,285,640 pixels differed across eight views. The largest difference was 5 levels out of 255. No pixel crossed the 12-level comparison threshold. This measures visual differences between the two packages. Pixel equality can vary across graphics drivers. See [engine checks](engine-checks.md) for the separate interactive walks.

## Measured performance

[Explore the frame times](timing.html) or open the interval files below. All four tests used a local production server and headless Playwright Chromium 160.0.8195.19 using the Metal backend through ANGLE. Each test used a fresh browser with a 1920 × 1080 viewport at device scale 1. The internal drawing buffers differ. The clock measures wall time between animation callbacks after entering and settling for 0.78 seconds. Tracing and screenshots were off. A GPU can finish work later. These measurements cannot establish physical presentation times or performance on another machine.

| Walk | Buffer | Seconds | Intervals | Mean fps | P50 ms | P95 ms | P99 ms | Worst ms | Above 50 ms |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|
| [Low](performance/Low.json) | 1357 × 763 | 49.19 | 2,952 | 60.01 | 16.6 | 19.3 | 21.6 | 27.5 | 0 |
| [High](performance/High.json) | 1920 × 1080 | 49.19 | 2,952 | 60.01 | 16.7 | 18.2 | 20.4 | 26.6 | 0 |
| [Cinematic](performance/Cinematic.json) | 2400 × 1350 | 49.27 | 2,346 | 47.62 | 20 | 28.9 | 32.9 | 44 | 0 |
| [High · Night](performance/evening.json) | 1920 × 1080 | 47.39 | 2,844 | 60.01 | 16.6 | 17.7 | 18.6 | 31.5 | 0 |

The [daylight route](../scripts/benchmark.ts) includes the trail, the gate, the capsule, the computer, two automatic doors, sitting down, 3.8 seconds watching the pendulum and five seconds replaying the crossing. The [night route](../scripts/evening.ts) is a separate visit. It includes a third-person orbit, the cabin and side cameras, a seated workstation transfer, the hand at the touchpad and a return to the computer. The orbit and side view averaged 59.91 and 60.05 fps respectively.

| Walk | Intervals | Playable after, s | Most draws | Most submitted triangles | Graphics estimate, MiB |
|---|---|---:|---:|---:|---:|
| Low | [CSV](performance/Low.csv) | 3.348 | 400 | 595,039 | 259.79 |
| High | [CSV](performance/High.csv) | 4.458 | 929 | 1,755,326 | 512.52 |
| Cinematic | [CSV](performance/Cinematic.csv) | 4.439 | 929 | 1,755,326 | 649.37 |
| High · Night | [CSV](performance/evening.csv) | 4.509 | 930 | 1,923,484 | 512.52 |

On this machine High reached the 60 fps target on average. The forest, transit and replay averaged 60.02, 60.01 and 60.00 fps. Cinematic drew 56% more pixels than High. Its crossing and laboratory averaged 39.18 and 39.76 fps. High is the suggested preset for walking. Cinematic is most useful for studying fine wires and taking stills.

The playable time runs from navigation to the ready flag. Surface maps may finish later. All maps, fonts and the evidence index were ready before each timed walk. Each peak is an independent maximum across the main camera and secondary passes in a frame. Initial shader and probe work is recorded separately. Allocation estimates count buffers and texture storage. They exclude drivers, programs, temporary allocations and local media. WebGL does not report actual residency.

For context, the [earlier V1 visit](performance/prior/v1-release-summary.json) on High took 41.5 s and averaged 60 fps. Its peaks were 494 draws and 976,648 submitted triangles with an estimated 294.28 MiB. The V2 walk includes additional actions and a second 3D scene for replay. The [paired approach study](optical-cost.md#measured-approach-cost) isolates the entrance change on identical 25.5 m routes within V2.

## Transfer, budgets and identity

All 13 [resource checks](budgets.json) passed. The three day walks have caps of 1,000 draws per frame and 300, 640 and 850 MiB respectively. The 38 steady studies peaked at 836 draws against 1,300 and 1,948,357 submitted triangles against a shared 2,400,000 triangle ceiling. There are 21,798 distinct [assembly identifiers](performance/assembly.json). Frame rates are measured goals, separate from the resource checks.

The site contains 35 files totalling 14.71 MiB against 28 MiB. Program and metadata are 1.99 MiB with gzip against 2.7 MiB. Loading all 28 startup files including textures and lighting totals 14.68 MiB before HTTP compression or an estimated 11.33 MiB with gzip on compressible content. The estimate excludes request headers, caching and local media.

| Output | Identity |
|---|---|
| HTTP site, [ordered file fingerprints](../scripts/build-id.mjs) | `1d81258eb4c49b36cd78a8c14ccbef4b24f89dcc70221bb2bee536e1e46e101a` |
| Single-file walk, 18.12 MiB, SHA-256 | `ce9f65a018ab455ef1ad9cddf6c30d37a0df166accc0526af512f880a525be06` |

The [release check](../scripts/check-static.mjs) verifies the manifest, recorded hashes and site contents, starts the unpacked site under a nested path, then checks readiness and keyboard movement. The [additional checks](../scripts/check-extras.mjs) cover the standalone file, the independent comparison, frame and compatibility records, projected signals and the recorded tour.
