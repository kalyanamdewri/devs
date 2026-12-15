# Instrument study

[Editable geometry and finish](../src/world/instrument.ts) · [Metal response](../src/world/instrument-optics.ts) · [Fabrication evidence](./instrument-evidence.json) · [Component inventory](./instrument.json) · [Section tests](../tests/instrument-assembly.test.ts)

## Evidence and fit

ART13 and ART14 show a dark flared comb, a visible gap down to the projecting wire carriers, a narrow central spindle and two tiers of looping wires around the base. ART15 shows those groups continuing above and below the grating, inside a narrow glass shaft. The upper carriers in the earlier `glazed-instrument` study read as a conical bundle. They now project horizontally in eight bays. Each has diverging rails and seventeen graduated arches at close range. The taper follows the separate frames in ART06. Their rotation, count and angle in the installed assembly are estimates.

In ART13, the approximate projected span of the carriers is 517 of 1,400 pixels (37% of image width). The frontal study G spans about 474 of 1,320 pixels (36%). Two lower plate centers sit at about 57% and 75% of image height in the photograph and 57% and 76% in the study. This checks framing only. The front pair of projected wire fans still make a stronger V in the study. The source cannot resolve every wire or the hidden sides of the spindle.

* ART03 and ART08 informed the radial slots and stepped, smoked comb. Five blades per bracket are visible on the workshop piece. The count of 72 brackets around the full assembly is inferred.
* ART04 shows four inserts around the axis of one plate. The model repeats these across P01–P10 to distribute the 40 documented illuminated panels. The narrow inward-facing lip at a plate edge is a separate lighting approximation, recessed behind the rim and extending at most 1.7 mm beyond each plate face.
* ART01 and ART11 show silvery rims with dark undercuts above fine vertical conductors. A folded silver-colored profile now catches a moving highlight. A filtered reflection of the modeled square floor and ceiling reveals supplements the room probe. A local distance function estimates warm bounce from the inner acrylic and darkening under the plates. This adds no texture, light or render pass. The highlights omit some occlusion. The lighting color in the workshop photographs was excluded from the installed palette.
* ART05 and ART12 inform the rack sockets, small right-angle wires and stepped piston with a helical spring. Low camera checks exposed wires cutting through P03 and unsupported spring cages. Two groups of 13 and 14 runs now leave each 27-position bed under P03. The cages have four ties each. The upper wire returns terminate in short crimps and the saddle under the upper rim meets the adjoining post.

The 4.5 m height, eleven 15 mm gold-plated aluminum discs, approximately 3,000 connectors and 40 acrylic panels come from Artem. The modeled maximum span is 1.516 m in all three levels, within a centimeter of the designer's approximate five-foot width. Exact internal spacing and topology remain estimates. There is no animation of the mechanism.

## Cost and verification

Only one level draws per camera. Counts include socket instances in the triangle totals. Bytes include index, vertex and instance buffers and exclude driver overhead. Distances are from the foot of the column. The baseline uses the earlier, simpler assembly.

| Level | Distance | Batches | Earlier triangles | Current triangles | Stored vertices | Buffer bytes | Socket instances |
|---|---:|---:|---:|---:|---:|---:|---:|
| Close | 0 m | 5 | 306,218 | 303,964 | 191,983 | 9,468,168 | 3,000 |
| Room | 4.8 m | 5 | 68,372 | 68,084 | 56,312 | 2,449,224 | 840 |
| Distant | 11.5 m | 4 | 15,032 | 14,904 | 13,719 | 583,308 | 0 |

The three resident levels together use 487,848 fewer buffer bytes. The room and distant geometries preserve the envelope but group wires and omit tiny hardware. The close model has 3,000 distinct socket positions. Fine wires can alias, and the smoked vanes use a single double-sided transparent pass with order-dependent overlap.

The generator check passed for finite geometry, normals, winding, size, deterministic generation and camera level selection. Expected geometry SHA-256 is `f000b5e21218a715d337486dff18bbdc4371577ecf81e2b8b30438b728a736b7`. The new test cuts the actual meshes at several heights to check P03 clearance, spring ties, the radial carrier count and all 40 panel locations. It also checks socket transforms, the comb and per-level cost.

```sh
npm run typecheck
node --import tsx --test tests/instrument-assembly.test.ts
npm run instrument
```

## Camera review

The initial checks used `floor-office.png` and `glazed-instrument.png`. Iterations A–G covered the frontal span, oblique office view, side views, low angles, spring, crown and sockets. Studies are ignored local files in `output/playwright/scratch/inst2-g-*.png`. To repeat with `npm run dev` on port 5178, run this in another shell.

```sh
PREFIX=inst2-review- W=1320 H=880 node scripts/study.mjs \
  instrument \
  office \
  wiring \
  upper/2.03,1.57,-.375,0,2.851,0,42 \
  wings/1.81,2.025,-.127,0,2.45,0,36 \
  mid/1.58,1.52,.417,0,1.373,0,33 \
  base/1.95,.79,.335,0,.42,0,39 \
  throat/1.74,1.71,-.668,0,1.88,0,37 \
  fromWest/-2.9,1.57,.2,0,1.55,0,52 \
  threshold/0,1.58,11.9,0,1.64,0,33 \
  low/1.23,.66,.01,0,.46,0,43 \
  under/.51,.16,1.16,0,2.73,0,37 \
  rim/1.34,2.67,.198,0,3.42,0,46 \
  rack/1.215,1.044,.024,.185,1.126,0,29
```

In the 1320 × 880 High G pass, the office view registered 565 calls and 729,000 triangles. The frontal view registered 424 calls and 1,445,670 triangles. From the west the counts were 469 and 1,517,862. These are whole-scene submissions including optical passes during integration. Several close views exceeded the earlier 1.1 million triangle target despite the smaller model. These counters do not establish frame rate. Subsequent lighting and reflection changes can affect screenshots and pass counts.

## Polished plates and reflected wiring

In ART11 the upper undersides carry dark gold reflections separated by bright glints. In CORE14 rose wire runs cross a cooler silver piston and warm socket banks. The earlier browser views showed a fairly even tan on the plates and pale bundles on the lower assembly. The current material uses the eleven station heights and radii to find the adjoining plate in the reflected direction. It tests the four window beds there, including their clipped corners. The final plate carries no inserts. Short analytical intersections approximate the posts, wire banks and barrel that interrupt those highlights. A separate calculation follows the pitch of the seven turns around the central piston. The model stays fixed with the well axes and its origin at the foot.

The response runs on the existing meshes, including every instanced terminal. Curvature and footprint control the strength of fine glints. Close views resolve turned grain, the slight roll of the exposed lip and warmer light around the copper racks. These reflections simplify the wire paths, skip some blockers and omit successive bounces. Fine leads still break up in Low. ART11 has darker surroundings and a different projected comb position. The lower harness in the current view has deeper shadows than CORE14, and the glass can still veil the spindle from the office.

### Checks

Local studies at 1000 × 650 are in `output/playwright/scratch/`. Compare `inst3-pre-*.png` and `inst3-f-*.png` for High. The Low and Cinematic repeats use `inst3-f-low-*` and `inst3-f-cinematic-*`. The four fixed cameras ran on all three presets. The supplementary angles ran on High.

For a repeatable check on highlight range, the table gives the 10th, 50th and 99th percentiles of 0.2126 R + 0.7152 G + 0.0722 B on the stored 8-bit channels, rounded down. Pixel rectangles give the upper left and exclusive lower right in the High studies. These rectangles include gaps and reflections. They describe changes between builds only.

| View and region | Previous | Revised |
|---|---|---|
| underplate, upper stack (416,16)–(581,175) | 58 / 113 / 247 | 37 / 88 / 248 |
| wiring, spindle (444,112)–(558,336) | 32 / 82 / 208 | 33 / 86 / 216 |
| wiring, lower bank (368,387)–(632,567) | 43 / 93 / 201 | 39 / 76 / 223 |

The geometry digest above stayed identical. The shader adds arithmetic without new textures, lights, passes or changes to bake inputs. The room lighting extensions still use their existing Three shader hooks. High whole-scene submissions matched before and after for underplate (403 calls, 1,191,616 triangles), wiring (741, 2,177,957), instrument (373, 1,202,598) and reverse (738, 2,167,275). These counts do not measure shading time.

```sh
PREFIX=inst3-review- W=1000 H=650 node scripts/study.mjs \
  underplate wiring instrument reverse office \
  rim/1.34,2.67,.198,0,3.42,0,46 \
  mid/1.58,1.52,.417,0,1.373,0,33 \
  spindle/1.08,1.32,-.67,0,1.55,0,24 \
  low/1.23,.66,.01,0,.46,0,43 \
  side/1.13,1.33,.12,.03,1.125,0,27 \
  throat/1.74,1.71,-.668,0,1.88,0,37
for preset in Low Cinematic
do
  PREFIX="inst3-review-$preset-" W=1000 H=650 node scripts/study.mjs \
    "underplate//$preset" "wiring//$preset" "instrument//$preset" "reverse//$preset"
done
```
