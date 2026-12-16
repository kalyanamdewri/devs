# Gold posts at the meadow threshold

**The finished wide shot supports a wider, deeper field of posts.** I can distinguish 25 vertical traces. Two unusually long traces appear to include overlapping posts. The walk uses **27 posts**, with the two extra placements marked as estimates. The number on the set and the exact arrangement remain uncertain.

[Approach over the clearing](../output/playwright/views/meadow.jpg) · [Meadow detail](../output/playwright/views/posts.jpg) · [Point records](meadow-check.json) · [Lens trials](flank-fit.json) · [Source ledger](grove-evidence.json)

## Reading the images

- **GR02H and GR02** are two copies of one finished image. The [larger copy](https://www.intjournal.com/mark-digby), `devs101_016_1025_comp.jpg`, provides the 2500 × 1250 coordinate frame for post measurements. The [1170 × 585 copy](https://beforesandafters.com/2020/05/20/behind-the-vfx-of-devs/) provides 16 independent architectural landmarks for the initial lens estimate. Both use the full frame with the origin at top left, X to the right and Y down.
- **GR01** shows the same angle before compositing. Its track and posts extend much farther into the foreground. A post near (536, 530) on the 1170 × 588 plate occupies open grass in the final. Combining the two patterns would overpopulate the walk.
- **GR06**, a [production photograph](https://www.inverse.com/entertainment/devs-episode-1-recap-explained-ending-spoilers-computer), shows two overlapping upright forms at left, a large nearer one at right and part of a fourth at the far right. The flat faces reflect grass and dark woodland. **MODEL12** supports square sections and staggered spacing in the approach study. Its printed backdrop makes a count from that model unreliable.
- **The subtitles** indicate the approach and the security layers. They supply no post coordinates or dimensions. The small direct observations here carry greater weight for placement.

### Counting traces

The field occupies X 911–1502 and tip Y 740–876 in GR02H. For isolated traces I picked the top centre and approximate last visible metal through the grass. The median span is 47 px over 20 usable traces. At X ≈ 1500 and 1290 the upright bands each run for roughly 100–110 px, with changes in lateral position and reflected colour. I split these long traces at approximately Y 827 and 864. The inferred lower tips are `GROVE/PILLAR/018` and `026`. A possible extra overlap near (1497, 799) and a long trace near X 924 remain unresolved. Colour changes can also be reflections. The render keeps one continuous shaft at X 924.

| Group from doorway | Approximate tip Y in GR02H | Modeled posts | Local Z from lip |
|---|---:|---:|---:|
| 1 | 740–744 | 2 | 4.25–4.75 m |
| 2 | 761–768 | 4 | 8.50–10.25 m |
| 3 | 786–799 | 5 | 13.00–17.25 m |
| 4 | 813–827 | 7 | 18.00–19.75 m |
| 5 | 835–849 | 5 | 22.25–23.50 m |
| 6 | 864–876 | 4 | 26.25–28.50 m |

The six loose groups describe visible spacing. There is no evidence for an exact grid. Two broad mirrored pairs flank the entry. The next posts draw closer to the path. The foreground spacing opens out again. The [installed plan](../src/world/plan.ts) uses local X across the path and positive Z toward the grove. Add 29.5 m to get world Z.

## Estimating the planting

The [shell study](flank-fit.md) fits a camera to 16 architectural points. With depth free, the eye lands at (13.086, 33.324, 162.431) with vertical field 26.668°. Rays through the tips intersect a level plane 2.50 m above grade. They give X from −13.34 to +13.19 m and Z from 4.20 to 28.98 m. Coordinates round to 0.25 m with the farthest post pulled back to 28.50 m near the original edge of the stand. The earlier 19-post pattern spanned X −9.76 to +9.10 m and Z 4.05 to 21.83 m.

**Height is the largest source of depth uncertainty.** Using the last visible point as a flat datum gives a median exposed length of 2.19 m, with 10th and 90th percentiles of 2.07 and 2.39 m. The 2.50 m choice allows grass to cover the bottoms. The previous 2.94 m exposed height would place the outer tip almost 30.5 m down the trail. Moving the assumed top plane between 2.2 and 2.8 m changes the near limit from 2.95 to 5.46 m and the far limit from 27.97 to 30.00 m. Actual camera and terrain uncertainties are additional.

Apparent width across 25 traces runs about 5–7 px between the 10th and 90th percentiles. For each, I compared the stripe to either side in three short horizontal profiles below the tip, retaining the median width above half of peak local RGB contrast. The 0.284 m square projects to a geometric span of 6.13–8.16 px including rotation, using a sharp enclosing box around the 4 mm folds. Grass, blur, reflected edges and partial overlaps limit that comparison. Width remains an estimate.

## Testing the model against the image

All results here are in **2500 × 1250 pixels**. Each nearest-point pair gives RMS from observed tips to the closest model tips and then in the opposite direction. A shorter list can match the middle of the image while missing the edges. Both directions are useful. The previous layout uses its nominal flat-ground tops. The installed layout uses actual terrain-adjusted instance transforms.

| Lens | Earlier 19 posts, both directions | Current 27 posts, both directions | Current paired RMS |
|---|---:|---:|---:|
| Free architectural fit | 55.29 / 27.24 | 1.70 / 1.70 | 1.70 |
| Original front inspector | 54.18 / 28.69 | 31.66 / 34.98 | 46.25 |
| Selected clearing inspector | 48.52 / 26.89 | 25.56 / 36.38 | 38.77 |

The first row tests the back-projection and rounding on the very points that informed placement. Trees blocked that camera in the first planting. The table compares projections before any foliage test. In the playable inspection angles the wider pattern covers more of the missing field, while perspective pushes some posts too far toward the foreground. This worsens the reverse comparison for both inspector views. The [camera study](flank-fit.md#the-second-front-view) records the alternative lenses and their tradeoffs.

### How much is visible through the trees?

**The walk now begins 74 m from the portico, at world Z 103.5.** The lamp trees moved 20 m farther along the path with the starting point. The western fringe opens out to leave more of the pasture visible. The 27 posts keep their X and Z coordinates and the three inspection cameras stay fixed. Ground height shifted slightly under some posts. The 74 m choice is an estimate guided by GR02H and the approach views. The photographs do not establish a measured walking distance.

The [grove](../src/world/grove.ts) retains the earlier trim on five trees at the lit walk. Their low cross-path boughs reach at most 3.5 m. The upright sprays have 82% of their original length. The first two rows below isolate that trim. The third includes the longer approach, changed western fringe and revised ground together.

| Planting | Clear tips of 27 | Clear lower shafts of 27 | Clear facade rays of 42 | Clear shaft samples, approach | Clear shaft samples, elevation |
|---|---:|---:|---:|---:|---:|
| 54 m before trim | 22 | 17 | 41 | 2,325 | 1,583 |
| 54 m after trim | 23 | 19 | 41 | 2,412 | 1,745 |
| 74 m with trim | 27 | 26 | 42 | 2,835 | 2,835 |

The [CPU audit](../scripts/grove-audit.mjs) casts from **Approach over the clearing** to the centre of each tip and to the shaft 0.25 m above local grade. This conservative pass treats the full foliage cards as opaque and includes other posts, lamp geometry and trunks. A second ray test against the posts alone shows that 013 obscures the lower centre of 008. At the 54 m checkpoint after trimming, tips 018, 024, 026 and 027 were blocked. The 23 clear tips gave 32.85 px paired RMS against 38.50 px for all 27. All 27 tips clear the 74 m planting and give 38.77 px RMS. The visible subset changed, so comparing only the visible errors would conflate framing and obstruction.

The last two columns use 2,835 samples per camera. Five horizontal offsets across each shaft are sampled at the midpoints of 21 bands from 0.15 m to 2.50 m above grade. This pass uses the nearest full-resolution foliage alpha texel and the material threshold. It includes trunks and solid lamp parts, omitting light spill, grass and neighbouring posts. That explains why the 008–013 overlap appears only in the lower-shaft check. Neither test simulates wind, texture filtering or shading.

The [JSON](meadow-check.json) records the earlier trim measurements and live counts under `clearing`. Individual results are in `cpu.uncutFoliage`, `cpu.lowerOverlaps` and `cpu.shaftCoverage`.

The [clearing sweep](clearing-fit.json) varies starting distance on the revised terrain. At 54 m the new fringe and ground yield 1,737 clear elevation samples. The archived trim above cleared 1,745. The 74 m trial is the shortest tested distance that clears every shaft sample from both cameras. In the western pasture window, 273 of 273 rays pass through the trees to a level ground plane, up from 88 at 54 m. Extending to 78 m adds just one clear ray in the lower left and none in the other five windows. The two woodland windows still show dense cover, with 11 clear rays on the east and zero on the west at 74 m.

The model has 45 physical obstacles in this section. Post colliders leave 1.566 m from the centreline to the nearest edge, with 1.505 m minimum across all obstacles. Rays at the 108 foot corners found the bottoms 59–87 mm below the actual terrain mesh. This checks support and path clearance separately from the lens fit.

### Near view

The close camera looks from the clearing back toward the grove. The [GR06 photo](grove-evidence.json) uses a 600 × 400 working frame scaled from 3000 × 2000. A camera trial uses three visible centres at X ≈ 70, 108 and 449, the corresponding widths and three vertical landmarks. The model posts numbered 020, 025 and 013 provide compatible overlapping silhouettes. Their identities are guesses. With the selected 6.958° vertical field, the centres project to 70.4, 107.8 and 448.9. Widths are 61, 46 and 72 px against approximately 50, 46 and 72 px. The left shaft remains broad. The partial fourth post at the far right is absent in this view. The earlier 54 m browser trial showed a closer redwood trunk, leaves and lit rings behind the posts. In GR06 the background is a more distant, dark mass. The photographed faces turn from deep green to pale gold. The pre-trim render carried a darker ochre reflection farther down both shafts. Reflectance changes are separate from the geometric fit. The camera fit does not identify the original focal length.

## Reproduce

Use the repository's Node dependencies and a Python environment with NumPy and SciPy. These commands use coordinates and local geometry only.

```sh
npm run plans
.venv/bin/python scripts/meadow-check.py
.venv/bin/python scripts/flank-fit.py
node --import tsx scripts/grove-audit.mjs
node --import tsx scripts/clearing-fit.mjs --save
```

The [script](../scripts/meadow-check.py) stores coordinates, visibility masks and model projections. Images remain reference-only in the ignored local source folder. The study ships no source pixels.
