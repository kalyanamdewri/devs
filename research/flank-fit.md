# The bunker from the back and side

**The strongest correction is the change of rhythm along the side.** In [GR10](shots.json), two broad fins bracket five narrower ones. That gives six bays. Beyond the end of the reflective roof, the uprights bunch together and turn across the canopy over the entrance. The older model had seven bays and brought the reflective roof almost to the doorway.

[Inspect the flank](../output/playwright/views/flank.jpg) · [Rear elevation](../output/playwright/views/rear.jpg) · [Front elevation](../output/playwright/views/bunker.jpg) · [Landmarks and results](flank-fit.json)

## Which observations can locate a wall?

The primary views here are the [published oblique still, GR10](https://www.inverse.com/entertainment/devs-theories-title-meaning-deus), [rear still, GR07](https://jackbandy.medium.com/to-understand-alex-garlands-devs-you-need-the-both-and-principle-88fc3cf3791a) and [final VFX front view, GR02](https://beforesandafters.com/2020/05/20/behind-the-vfx-of-devs/). The [ledger](shots.json) gives the inspected copies and their dimensions. Only hand picks and browser renders ship in this study.

- **High confidence.** GR10 separates seven fin heads at x = 1259, 1359, 1451, 1534, 1610, 1681 and 1746 px on a 2554 px image. Six closer light edges follow to the right, around x = 1779 through 1896. GR02 supports the upper steps. GR07 shows two rear fins on either side of the central casting. The lower circular opening and upper slot appear in both rear views.
- **Medium confidence.** The cap looks nearly square once perspective is accounted for. The grass cuts the side progressively higher towards the rear. The raised slab overhangs the roof with visible air beneath it. Its exact junction with the casting is partly occluded.
- **Low confidence.** The common slope, metric dimensions, buried edges, depth of the recesses, material of the reflective surface and far-side symmetry are estimates. The English subtitles at E1 lines 272–283 supply a thickness and a separation. They leave the positions of the external ribs and the height of the meadow open. See the [concrete section](shell-check.md) for the remaining conflict.

## One change to the model across all three views

Keep the entrance lip at Z +29.5 m, west and east walls at X ±20.04 m and rear curtain at Z −24.5 m. The [plan](../src/world/plan.ts) and [exterior](../src/world/exterior.ts) now separate the reflective span from the doorway setback.

| Measurement in this coordinate system | Earlier | Installed |
|---|---:|---:|
| Length of the main roof | 50.30 m | 39.00 m |
| Front edge of the roof, Z | +25.80 m | +14.50 m |
| Distance from roof edge to facade | 3.70 m | 15.00 m |
| Fin heads on each long side | 8 at two heights | 7 at Y 19.45 m |
| Top of the projecting return | Y 25.18 m | Y 26.10 m |
| Projection past rear wall at crown / foot | 6.10 / 12.18 m | 7.20 / 16.20 m |
| Length of upper spine | 35.82 m | 30.75 m |
| Grade behind the entrance, near the building | Level | 0.085 m rise per metre |

The six upright returns use 2.50 m spacing ahead of the roof edge. Between them the backing retreats by 0.75 m each side, to a continuous span of 38.58 m. The shoulder transition is visible from the side. The full-width upper canopy and the recessed door share their centreline. The doorway still sits 3.70 m behind the front face.

The [grade](../src/world/grove.ts) starts behind the entrance lip and blends into the existing hills. In the simplified fit, it gives a 4.59 m rise under the rear wall and 5.97 m at the farthest foot. The walk along the centre of the trail stays level. Mild surface variation remains on the actual meadow mesh. The raked face runs from the upper edge at Z −31.7 to the toe at Z −40.7. The circular cut has a 3.74 m model radius on that face. Its vertical radius in world XY is shorter by the cosine of the slope angle. The slot ends use the same construction. The opaque backs and cantilever support are inferred.

## What the other angles rule out

The [solver](../scripts/flank-fit.py) uses a pinhole lens with a centred optical axis, square pixels and zero roll. It refits an eye, yaw, pitch and vertical field of view for each still. For the simultaneous solve, seven exterior parameters are common across the images. Point weights reduce the influence of grass and uncertain edges. Heights are normalized to 1246 px inside the robust loss. All results below are **unweighted** errors in the native image size. RMS is the square root of the mean squared distance between each observed and projected point.

| Constraint across the three images | Main roof length | Grade | GR10 RMS | GR07 RMS | GR02 RMS |
|---|---:|---:|---:|---:|---:|
| Level ground, lenses free | 43.10 m | 0 | 27.80 px | 17.71 px | 5.81 px |
| Grade and lenses free | 39.64 m | 0.0816 | 10.98 px | 3.91 px | 6.08 px |
| Grade free, rear and side camera Z limited by the grove | 37.08 m | 0.1032 | 10.67 px | 11.00 px | 6.69 px |

The level solution pushes the foot of the casting to the 24 m search limit. Allowing a rise improves both rear views with a small cost in the front view. A slope is one way to reconcile image heights. The images alone cannot distinguish a steady grade from local earthworks, a perspective change or differences between composites. The installed span and rise stay close to the unconstrained fit, while leaving room for the changes suggested by the nearer lenses.

Removing GR10 and solving with just GR02 and GR07 gives a 43.0 m roof. Applying those dimensions to GR10 and fitting only its camera gives 33.54 px RMS. Leaving out GR07 gives a 39.69 m roof and 3.95 px RMS on the missing rear angle. Leaving out GR02 gives 38.84 m and 6.23 px RMS on the missing front angle. These checks show why GR10 is especially valuable for depth.

**A second check uses just the GR10 roof.** Intersect the two pairs of projected edges. Their vanishing directions must be perpendicular in camera coordinates. That fixes a candidate focal length under the centred-lens assumption. Back-projecting the corners to one plane and fixing the width at 40.08 m gives a depth of 41.35 m. In 1,200 seeded trials with independent offsets up to 2 px on both axes, the 5th and 95th percentiles were 38.44 and 46.29 m. At 4 px the range widened to 36.21–53.89 m. These describe sensitivity to the picks. The distribution of errors in the photographs is unknown.

## Lenses that actually work in the grove

With the first planting, the best unconstrained shell fits put the cameras in or behind trees. Browser checks showed the flank partly covered, and branches covered nearly all of the rear and front images. The two rear lenses therefore move inside the planted ridge. The front retains its original camera to compare with the earlier edition and has a second lower view inside the trees. The entire grove and all three views use the same terrain.

| Inspector view | Eye XYZ in metres | Target XYZ | Vertical field | Centred crop |
|---|---|---|---:|---|
| Flank, GR10 | −57.8263, 28.4088, −76 | −53.2457, 27.6481, −69.4855 | 32.138° | Remove 31 px each side to 2492 × 1246 |
| Rear, GR07 | 3.7496, 40.9573, −96 | 3.6121, 39.1913, −88.1985 | 53.6387° | Remove 9 px each side to 1382 × 691 |

The twelve structural points per rear view guided the lens and dimension studies. Approximate placements of the bores and an end fin also informed framing. The five inner fin heads in GR10 and four rear fin toes in GR07 were reserved from those lens solves. They remain observations from the same two stills. Their count and general appearance informed the architecture. GR02 uses sixteen landmarks, extending the separate [eight-point frontal lens study](lens-fits.json) farther across the roof.

| View and native size | Earlier camera and model | Earlier model with refitted lens | Installed camera and model | Reserved points |
|---|---:|---:|---:|---:|
| GR10, 2554 × 1246 | 183.58 / 229.21 | 51.40 / 84.72 | 20.93 / 27.73 | 12.06 RMS |
| GR07, 1400 × 691 | 60.62 / 58.11 | 16.99 / 26.22 | 7.54 / 14.56 | 4.90 RMS |
| GR02, 1170 × 585 | 9.43 / 21.02 | 5.87 / 7.83 | 11.88 / 20.82 | See the door test in [shell-check.md](shell-check.md) |

Each pair is the median / RMS in pixels. The refitted lenses constrain Z to the same clear distances as the installed inspector for GR07 and GR10. GR02 has no such constraint in the refit. For like-for-like refits of both geometries, the installed model gives 21.73 / 27.67, 6.40 / 14.62 and 4.33 / 6.21 px respectively. The active front camera still misses the offset of the projecting spine. Its median error on this larger set increased despite little change to RMS.

### The second front view

In the first sweep I fixed Z at eight distances and refitted the other five lens values to all 16 architectural points. Each point has a weight for edge readability. The RMS distances at Z = 77, 84, 91, 98, 115, 128, 143 and 162 m are 16.96, 14.75, 12.93, 11.43, 8.78, 7.50, 6.63 and 6.21 px in the full GR02 frame. With the earlier 54 m approach, the 162 m fit looked into a tree. At 143 m the nearer crowns obscured many foreground posts. These observations describe the first lens selection.

I then tested the [meadow layout](meadow-check.md) against the larger GR02H copy. Both frames use the upper-left origin and a 2:1 aspect. The mixed trials scale the tip residuals by 1170/2500 to share the same image coordinates as the 16 structural landmarks. Each structural coordinate has unit weight. Each of the 27 tip coordinates receives the multiplier in the table before a soft L1 penalty with a 19 px scale. The building-only fits retain the original structural weights. All points contribute to the reported distances, including the two estimated overlaps. The table recomputes each lens trial on the current terrain. These are fitted comparisons from the same view.

| Trial | Eye Z | Eye Y | Tip multiplier | Building RMS at 1170 × 585 | Paired tip RMS at 2500 × 1250 |
|---|---:|---:|---:|---:|---:|
| Earlier clearing lens | 91 | 29.05 | 0 | 12.93 | 119.81 |
| 106w | 106 | 27.14 | 0.25 | 11.43 | 50.59 |
| 118 | 118 | 30.56 | 0 | 8.43 | 51.76 |
| 118w | 118 | 28.49 | 0.25 | 9.19 | 33.98 |
| 118h | 118 | 31.00 held | 0.30 | 9.46 | 38.74 |
| Longer perspective | 143 | 31.99 | 0 | 6.63 | 17.76 |
| Longest perspective | 162 | 33.29 | 0 | 6.21 | 1.67 |

**[Approach over the clearing](../output/playwright/views/meadow.jpg)** retains the rounded 118h camera from the 54 m approach. In that planting it exposed more central shafts than 118w. The eye is (9.2519, 31, 118), looking at (8.4522, 28.946, 110.3096) with a vertical field of 39.0097°. The fixed lens gives 6.96 px median structural error, 9.46 px RMS and 15.88 px maximum. The original frontal lens remains for the separate entrance check.

The [tree clearance study](meadow-check.md#how-much-is-visible-through-the-trees) compares this lens across two plantings. After the five-tree trim, the conservative test cleared 23 tips and 19 lower shafts. The 23 clear tips gave 32.85 px RMS at full GR02H size. The original all-tip error was 38.50 px. Moving the lamp grove and start 20 m farther from the portico, to a start distance of 74 m, opens all 27 tips and 26 lower shafts. Post 013 hides the lower centre of 008. Small ground-height changes under the same post coordinates bring the all-tip error to 38.77 px. The installed camera stays fixed while the 118h row above refits to these revised heights.

The cutout-aware pass excludes neighbouring posts. It clears 2,835 of 2,835 samples from each front camera, up from 2,412 on the approach and 1,745 in the elevation. These counts describe the planting alone. The [study data](flank-fit.json) keeps the checkpoint and current results together under `meadow.clearing`.

### Remaining differences

The near GR10 corner of the reflective plate agrees within 2 px, while the far edge sits some 40–44 px to the right. The near sloping foot finishes about 36 px left and 35 px low. In GR07, perspective shortens the far roof edge by about 56 px. The four edges of the lower opening's bounding box give 8.72 px RMS in GR10 and 7.43 in GR07. The slot gives 3.97 and 2.07 px. The two images show different light and sky conditions. The 8.5% ground grade reconciles the rear foot with the entrance level while leaving the walking strip flat. Its nominal rise of 5.967 m under the projecting foot is an inference. The grass line, roof glint, blade thickness and distant treeline still differ.

The [shared daylight grade](../src/visual/light-shaders.ts) cools deep shadows. The [sky](../src/visual/daylight.ts) supplies one cloud field and atmosphere across angles. A check on the pre-trim renders found the median sky depth near 18% of image height at the rear, versus 4% in GR07. The flank gave 14% against 21% in GR10. To estimate sky depth, scan each full-frame column from 0.5% below the upper edge until display luma falls below 168 out of 255, then take the median row. Luma uses RGB weights 0.2126, 0.7152 and 0.0722. Haze and dark cloud can move that boundary. The errors point in opposite directions, which argues against raising the whole ridge.

## Reproduce

Run from the project root with the Node dependencies installed and a Python environment with NumPy and SciPy.

```sh
npm run plans
.venv/bin/python scripts/flank-fit.py
.venv/bin/python scripts/meadow-check.py
node --import tsx --test tests/flank-fit.test.ts tests/grove-assets.test.ts
node --import tsx scripts/grove-audit.mjs
```

The [JSON](flank-fit.json) stores the two rear guide overlays in cropped coordinates. Its two clearing guides use the full frames of GR02 and GR02H. The script reads the tip picks and the actual post transforms from the [meadow study](../scripts/meadow-check.py). The opening and fin diagnostics use the uncropped source coordinates. The [tests](../tests/flank-fit.test.ts) compare the overlays to the live Three.js cameras, check both aperture rims and opaque backs with rays, verify the fin count and grade against the terrain, and check the head alignment. The separate grove audit probes the foreground planting and margins at all three elevated viewpoints.
