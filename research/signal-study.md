# Testing the image on the projection surface

Start `npm run dev` on port 5178. From another terminal in the same project, run `node scripts/signal-study.mjs`. Use `node scripts/signal-study.mjs --report` to replace the [recorded result](../reports/signal-study.json) after a successful run. The command launches Playwright Chromium, permits requests only to the local Vite origin and exits after readback. No local user media is needed.

## Measurement

The [fixture](../tests/study/signal.ts) constructs the actual `Projection`, tabletop, environment, timeline, spill estimate and screen material. The Low preset produces a 640 × 320 scene texture. An orthographic camera maps the screen to a 640 × 320 WebGL2 canvas with ACES filmic mapping and exposure 1.03. We inspect both the ungraded render target and the displayed pixels. The test omits the room, display perspective and the walkthrough's finishing pass.

Every pair covers 204,800 opaque pixels. A changed pixel has at least one different RGB channel. Peak and mean absolute error use 8-bit channel levels. Equality requires every channel to match. Difference checks require a minimum mean absolute error in the fixture to reject blank, stale or barely changed frames. Byte equality is evaluated within a single run. Browser, renderer and shader precision can change the hashes across machines.

## Controls

- At 1.395 seconds, lookback 0.6, the early and sound-restored states use frame 33. The audio model changes its impact gain and noise. The source texture, projected picture and spill must agree. This test checks the sound parameters. The separate audio study renders the signal.
- A fixed viewpoint allows the pendulum to move without moving the camera. A second viewpoint at the same time must preserve the pendulum pose. A one-second offset at 0.395 seconds must reproduce the directly selected frame 33 while preserving the playhead. A late offset clamps to the last frame.
- The fictional alternative loses the picture at frame 288. The test clears the source texture to opaque red, then cyan, and verifies every input texel. Both masked images must agree. Changing the viewpoint and clarity must also preserve the mask. With the boundary disabled, the same texture substitution must become plainly visible. Rewinding to frame 287 must recover the earlier source, picture and spill.
- A generated PNG passes through the local importer after a masked frame. Study controls must leave its image intact. At reduced manual clarity, a fixed PNG isolates the shader's grain. Adjacent phases must differ. Two seeks inside a frame and a later return to that frame must match.

These checks establish behavior for the authored demonstration. They provide no measurement of episode fidelity or gameplay performance.

## Signal comparisons

The Chromium fixture makes 32 comparisons across 31 captures. Five additional checks cover a separate off state, a source switch while dark and recovery of the held sample. Blank suppresses the synthesized projection signal and the estimated screen spill. It leaves the room ambience in place.

| Test | Changed pixels | Mean absolute channel change |
|---|---:|---:|
| Early to restored audio | 0 | 0 |
| Early to resolved picture | 204,791 | 41.1071 |
| Fixed to high viewpoint | 204,227 | 63.7239 |
| Time change at a fixed viewpoint | 24,376 | 2.3848 |
| One-second offset against a direct seek | 0 | 0 |
| Opaque red to cyan under static | 0 | 0 |
| Same substitution with the cutoff disabled | 204,800 | 146.6667 |
| Return to the last visible frame | 0 | 0 |
| Local PNG after study control changes | 0 | 0 |
| Local PNG at the next grain phase | 203,196 | 42.2319 |
| Return to the starting grain phase | 0 | 0 |
| Local image to blank | 204,800 | 155.9354 |
| Restore the held local image | 0 | 0 |
| New source while off | 0 | 0 |
| New colour under the off state | 0 | 0 |
| Resume on a masked frame | 0 | 0 |

The initial positive control expected a mean change of 150. ACES mapped input red and cyan to display RGB (255, 67, 36) and (187, 238, 237). The revised criterion requires at least half the 8-bit range of mean separation, a change at every pixel and the correct order of all three channels everywhere. Equality under the mask still allows zero differing channel values.
