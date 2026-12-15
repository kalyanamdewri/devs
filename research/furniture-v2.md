# Furniture detail study

The shared [shot ledger](shots.json) links the underlying reference-only material. These models, textures and screen graphics are generated locally from the editable sources in [furniture.ts](../src/world/furniture.ts), [furniture-forms.ts](../src/world/furniture-forms.ts) and [furniture-finishes.ts](../src/world/furniture-finishes.ts). No reference pixels enter the build.

## Evidence and interpretation

| Ledger ID | Observed | Construction decisions and limits |
| --- | --- | --- |
| DESK22 | Long rows of metal-framed tops, opposed monitor orientation, fastened bases and dark five-spoke chairs | Keep the six existing station and seat transforms. Bevel the alloy sections, add foot adjusters and vary the rolling direction of each caster. The chair contour, gas lift, swing bracket, cable chase and raceway routes are inferred. |
| DESK10 | Tall side stanchions, a dark reveal, an open gap above a crossbar and a subdivided blue-grey display | Separate cover glass, LCD, recessed seal, lower rail and pivots. The rear lid, louvres, lead, ties, fasteners, key legends and track surface are design estimates. Channel readings and traces are original local signals. No new action targets. |
| BENCH | A long reddish cushion with a turned edge, narrow reflective trim and a slender leg visible beneath | Use a single closed pad with a pressed shoulder and a low bronze base. The support spacing, rear legs and type of upholstery are inferred. |
| PROJ00, PROJ07 | A wide luminous image in a dark enclosure, skirting and two low, separated seated silhouettes | Keep both viewing positions and the screen plane. The chair covers, runners, recline, rug, acoustic relief and screen surround are inferred. No reliable upholstery close-up establishes a manufacturer, exact hue or seam. |

## Construction and review

The cushion faces have a rectangular load-bearing grid, a rounded perimeter, a recessed seam and an underside. Separate texture coordinates set stitch pitch around the edge and grain scale over the face. Shoulder compression, corner tension, lumbar relief and contact shading are static. The task chair uses a shaped front, a rolled return, a molded rear and a support behind the shell. All 414 keycaps use one instance batch. The stamp, brushing, fine wear and tonal variation use fixed seeds. Distant views omit a group of small fittings once the camera crosses X = −1.75 m.

The original study exposed overlapping caps at the space key, square chair profiles and broad bench supports. The next pass exposed an X-shaped highlight on the seat, a rear bracket breaking through the chair and overbright runners. Replacing the radial UV fan with a rectangular grid, separating the grain coordinates, moving the bracket and darkening the runners resolved those defects in the close views. A further pass removed periodic bands in the specular highlight. A held odd eighth-second sample now agrees with the inspection panel. Unused LCDs update at most four times per second and an awakened display samples at eight.

The avatar rests near the front of the wide theatre seat, with space behind its upper body. No cloth compression or pose-dependent footrest movement is simulated. The AO marks are soft contact approximations, subject to the renderer's additional room lighting. Colour, specular response and seam visibility vary with exposure and distance. These studies establish the shapes and local defects seen during integration. The surrounding room and avatar were being revised concurrently.

## Verification and cost

Run from the repository root with the usual pinned dependencies.

```sh
npm run typecheck
node --import tsx --test tests/furniture-forms.test.ts tests/components.test.ts tests/edge.test.ts
```

The combined run passed 17 tests. The [furniture tests](../tests/furniture-forms.test.ts) check the manifold cushion boundaries, face winding, keyboard spacing, caster contact, rays through all ten seat anchors, mirrored mounting, display timing and the size of the full assembly. The Node tests record canvas label calls. The actual appearance was checked independently with the browser study.

| Full assembly before frustum culling | Before detailing | Detail pass |
| --- | ---: | ---: |
| Unique part IDs | 1,881 | 2,320 |
| Mesh batches | 64 | 83 |
| Triangles counting instances | 57,398 | 99,908 |
| Attribute, index and instance array bytes | 496,360 | 674,080 |

A direct comparison of the two generated ID sets found zero missing previous IDs. The fine fittings account for 13 batches and 7,800 triangles. The five new procedural finish maps and key legend add 4,423,680 bytes at base level as RGBA8, approximately 5.63 MiB with a full mip chain, excluding canvas and driver overhead. The six live LCDs retain their prior resolution. These are resource counts, separate from measured frame times.

### Browser studies

Local PNGs are ignored under `output/playwright/scratch/furn2-*`. Pass A captured the original arrangement, B through D tested revisions and E captured the integrated result at 1152 × 768 on High. One D capture timed out waiting for a screenshot. A complete 20-view E run then succeeded. With `npm run dev` on port 5178, the same views can be generated under a new prefix.

```sh
PREFIX=furn2-review- W=1152 H=768 node scripts/study.mjs \
  workstations terminal bench projection seated office instrument wiring \
  key/-7.14,1.24,6.53,-6.76,.779,6.41,42 close/-8.33,1.33,7.34,-7.19,.72,6.37,42 \
  rearStation/-6.07,1.39,5.81,-6.48,1.09,6.4,56 cast/-8.01,.25,6.69,-7.22,.25,6.38,48 \
  chair/-6.84,1.02,5.88,-7.42,.73,6.4,47 support/-7.89,.8,6.75,-7.5,.72,6.4,47 \
  theatre/4.26,1.46,-7.39,6.53,.62,-5.47,47 seat/6.07,.95,-4.03,5.61,.63,-5.32,47 \
  backrest/6.27,.77,-4.31,5.63,.70,-5.13,43 cushion/5.18,.73,-6.43,5.51,.52,-5.55,57 \
  figureDesk/-8.12,1.37,-2.1,-6.91,.83,-3.1,55 figureSeat/4.65,1.12,-6.73,5.53,.74,-5.56,49
```

| E capture | Whole scene calls | Whole scene triangles | Visual check |
| --- | ---: | ---: | --- |
| workstations | 499 | 489,678 | Alternating rows, open desk frames and floor contact |
| terminal | 199 | 373,642 | Cool inset display, reflected structure and open lower rail |
| key | 255 | 450,154 | Key spacing and seated orientation |
| rearStation | 208 | 366,882 | Lead routing, clipped support, vent slots and lid |
| bench | 201 | 373,142 | Narrow legs and perimeter stitching |
| theatre | 99 | 151,248 | Back profiles, separated arms and subdued runners |
| cushion | 225 | 174,590 | Shoulder shading, grain and welt |
| figureDesk | 385 | 663,568 | Seated clearance around the arms and back |
| figureSeat | 128 | 262,330 | Height and sightline in the wider chair |
| seated | 69 | 139,524 | Unobstructed projection surface |

These are full-scene renderer counters from the study runner. The release benchmark and source comparison remain separate checks.

## Clearance revision

The original office chair axis was 0.75 m from the desk axis. A rise from that location passed through the near edge of the desktop. The occupied chair and seated pose use the 1.11 m offset in plan.lab.seatOffset, selected from the measured movement envelope of the original visitor. A 1.06 m trial cleared the desktop by 37 mm, but the low ankle rail still caught the front of a shoe. The revised setback adds 50 mm to the trial. It is an inferred seated position. The six screens, alternating handedness and bay centres are unchanged. The two theatre chairs keep their existing relationship to the projector.

## Small rooms and moving glass

SET-ROOMS mentions chilled food storage and a washroom. The positions, cabinet design, taps, contents, colors and controls here are original. Press **E** or tap the action to work the nearest bay. The current pane lifts 21 mm forward and moves 990 mm to its neighbor. It returns before another panel can move. Leaving the room or waiting 14 seconds closes it. A six-second valve can also be stopped early. Pausing stops the timers. A restored walk starts with quiet fixtures. The 16-sided cans and bottles carry 65 sleeves. The artwork for these and the cartons uses one local 2048 × 1024 canvas and 15 slots. No third-party packaging or external imagery is used.

The final furnishing group contains 89 mesh batches and 104,004 triangles before culling. [Fixture tests](../tests/furniture-forms.test.ts) check registration, radial clearance and all seven parts of every moving leaf over 96 positions. A separate [flow mesh](../src/world/water.ts) is hidden when the valve is dry. Surface height follows the inside profile. A tapered jet and ballistic beads animate an approximate splash. The shader does not model refraction through a liquid. The original two-channel mix follows the spout and the active cabinet. The [offline audio check](../scripts/audio-study.mjs) verifies both valve cues, both slide cues, panning and a return to silence.

At walking distance the old 576 × 384 planar image broke the reflected spectacle rims. High and Cinematic now scale the reflection with the actual drawing buffer, up to 2.10 and 3.55 million pixels respectively. They share the same cap of 4096 per dimension. Low retains the brushed metal insert. The [native route](../tests/e2e/service.spec.ts) walks the west aisle from the dock, pauses a flow, watches it time out and uses all three panels in succession. The inspector and the [camera notes](view-limits.json) mark these as indirect comparisons.

## Using a station

The front edge of the keyboard now sits about 50 mm back from the aluminum fascia. The touchpad is offset to the operator's right. The glass over each display has its own filtered reflection response so the live digits remain legible beneath moving highlights. The six seats face slightly different directions at rest, guided by the informal workstation parking in DESK22 and ART13–15. All angles, input hardware dimensions, labels and the channel trace are invented.

The visitor first takes hold of the curved back with the nearer hand and draws the chair out from the desk. The upper chair then revolves on the lift to meet you and aligns to the display. Only after the last turn does the visitor [reach over the edge](visitor.md#first-person-view-and-desk-work). Channel selection and holding a trace move the index finger. If you select a channel while sitting down, the screen responds immediately and the finger follows when the hand arrives. The simulated tap uses two short, damped tones with noise, panned toward the pad. Reverse the move with **E** after closing the controls. After the swivel, the visitor returns the chair to its parked position.

The [screen test](../tests/seated-view.test.ts) exercises eight seats, two panel states, four screen corners and 14 viewport sizes. On a narrow screen the desk controls sit below the monitor. In a wide view the camera frames the monitor and reaching hand beside the controls. The [production route](../tests/e2e/lifecycle.spec.ts) checks the visible button positions against the actual dialog.

## The empty lab

The [fixed camera study](lens-fits.json) preserves one floor plan. In DESK22 the centre of the closest chair is just outside the edge of the worktop. In ART15 the outer monitors also seem to face the lens despite the opposite viewing side. The reconstruction gives precedence to DESK22 for the work surfaces. The empty seat axes are 0.452–0.513 m from their desk centres. The motion sweeps the chairs out to 1.11 m before turning and sitting. Moving the front ankle rail inboard kept it clear of the wheels. Both the upper and lower parts translate. Only the upper plate swivels. The seat shadow and tread batches move with the base. The small amount of static occlusion under the unoccupied seat remains in the baked field.

The [equipment model](../src/world/stands.ts) has six ventilated sloping shells, open frames, covered connections and two low frames below the small windows at the far end of the workstation runs. The count and silhouette come from the right edge of DESK22, using ART14 as a check on crossbars. Profile, spacing, connections, hidden faces and finish are estimates. Nothing in either picture identifies their function. The apparent copies in ART14 may include reflections. One row of six is modelled. The two tables and six housings together use 340 parts in 12 batches with 9,888 triangles. The new red return is on the work side of the southwest core post.

The long padded seat is visible in BENCH. DESK22, ART13 and ART15 show the central west glass down to the floor without that long seat. The current estimate puts it inside the southwest bay against the south wall, facing the desks. An adjacent lamp and two small cutouts can be seen beyond the end. Its former angle remains in the [comparison viewer](../reports/upgrade.html#bench). The separate [window seat view](../reports/upgrade.html#alcove) shows the new placement.

The [gallery checks](../tests/gallery.test.ts) measure outer geometry against contact volumes, test a passage to the screening room and exercise version-one floor saves. To move a blocked save, first check the old floor without the added furniture, then validate the neighboring aisle with every collider enabled. Points inside a permanent wall, desk or glass partition are rejected. There is no repair for arbitrary invalid poses.
