# Running V2 over HTTP and from a file

The [compatibility driver](../scripts/compatibility.ts) made five complete visits at 1152 × 648, device scale 1, High. Each visit used a fresh Playwright browser. The [Chromium suite](verification.md) also tested the production preview independently. See the [matched frames](verification.md#checking-the-standalone-file) for a separate packaging comparison with frozen cameras.

## Production preview

| Stage | [Firefox 162.0](engines/firefox.json) | [WebKit 27.2](engines/webkit.json) |
| --- | --- | --- |
| Graphics backend | ANGLE Metal | Apple GPU |
| Title | [cover](../output/playwright/engines/firefox/cover.jpg) | [cover](../output/playwright/engines/webkit/cover.jpg) |
| Walk in third person | [grove](../output/playwright/engines/firefox/grove.jpg) | [grove](../output/playwright/engines/webkit/grove.jpg) |
| Moving capsule | [crossing](../output/playwright/engines/firefox/crossing.jpg) | [crossing](../output/playwright/engines/webkit/crossing.jpg) |
| At the instrument | [arrival](../output/playwright/engines/firefox/arrival.jpg) | [arrival](../output/playwright/engines/webkit/arrival.jpg) |
| Fictional alternative | [projection](../output/playwright/engines/firefox/projection.jpg) | [projection](../output/playwright/engines/webkit/projection.jpg) |
| Replay in left chair | [replay](../output/playwright/engines/firefox/replay.jpg) | [replay](../output/playwright/engines/webkit/replay.jpg) |
| Outside after return | [return](../output/playwright/engines/firefox/return.jpg) | [return](../output/playwright/engines/webkit/return.jpg) |
| Recorded car / live car at replay, z in m | 15.04 / 12.07 | 15.04 / 12.07 |
| Exit z in m | 33.24 | 33.24 |
| Warnings retained | 8 | 0 |

## Opening a local HTML file

| Stage | [Chromium 160.0.8195.19](portable/chromium.json) | [Firefox 162.0](portable/firefox.json) | [WebKit 27.2](portable/webkit.json) |
| --- | --- | --- | --- |
| Graphics backend | ANGLE Metal | ANGLE Metal | Apple GPU |
| Title | [cover](../output/playwright/portable/chromium/cover.jpg) | [cover](../output/playwright/portable/firefox/cover.jpg) | [cover](../output/playwright/portable/webkit/cover.jpg) |
| Walk in third person | [grove](../output/playwright/portable/chromium/grove.jpg) | [grove](../output/playwright/portable/firefox/grove.jpg) | [grove](../output/playwright/portable/webkit/grove.jpg) |
| Moving capsule | [crossing](../output/playwright/portable/chromium/crossing.jpg) | [crossing](../output/playwright/portable/firefox/crossing.jpg) | [crossing](../output/playwright/portable/webkit/crossing.jpg) |
| At the instrument | [arrival](../output/playwright/portable/chromium/arrival.jpg) | [arrival](../output/playwright/portable/firefox/arrival.jpg) | [arrival](../output/playwright/portable/webkit/arrival.jpg) |
| Fictional alternative | [projection](../output/playwright/portable/chromium/projection.jpg) | [projection](../output/playwright/portable/firefox/projection.jpg) | [projection](../output/playwright/portable/webkit/projection.jpg) |
| Replay in left chair | [replay](../output/playwright/portable/chromium/replay.jpg) | [replay](../output/playwright/portable/firefox/replay.jpg) | [replay](../output/playwright/portable/webkit/replay.jpg) |
| Outside after return | [return](../output/playwright/portable/chromium/return.jpg) | [return](../output/playwright/portable/firefox/return.jpg) | [return](../output/playwright/portable/webkit/return.jpg) |
| Recorded car / live car at replay, z in m | 15.04 / 12.07 | 15.04 / 12.07 | 15.04 / 12.07 |
| Exit z in m | 33.24 | 33.24 | 33.24 |
| Warnings retained | 0 | 8 | 0 |

The driver put each file context offline before opening it. It required `navigator.onLine` to be false, both font families and all surface maps to load, the evidence index to be ready and seven bundled notices to be present. The request listener allowed the entry file, data URLs and locally created blobs. No on-disk siblings were needed. The [standalone build](../scripts/portable.mjs) and HTTP site have distinct digests.

## What was tested

The driver checked the entrance, both view modes, containment during the ride, the instrument panel, two automatic partitions, playback while standing, seeking to the end, the alternate experiment, sitting, replaying the same visit and taking the car back. The two car coordinates at the replay checkpoint belong to separate scenes. At that point the recorded car was moving and the live car remained docked.

There were no rescue resets in the 35 captured states and no script exceptions, console errors or unexpected external page requests. Browser warnings are separate. Firefox reported microtask scheduling and lazy WebGL texture initialization. The logs keep the first eight warnings per run. In WebKit over HTTP the walk stopped 12 cm past the requested return boarding position at z = 12.20 m. The driver corrected the stop with normal walking input.

Run `npx playwright install chromium firefox webkit`, then follow the [verification sequence](../README.md#verify-or-extend). These checks cover the listed desktop Playwright engines on one GPU. They leave shipping Safari, real touch hardware, other GPU families, all combinations of file-origin storage policies and local media codecs on other browsers unverified. The projection and failure tests in Chromium cover more cases than these five compatibility visits.
