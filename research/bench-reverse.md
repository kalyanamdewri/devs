# Checking the bench from the opposite side of the laboratory

**Keep the east-wall interpretation provisional and move the scanner west to X 5.55.** From the gallery the red bench can appear at the far right. The corresponding region of the production photograph is much darker. The strongest new geometric constraint comes from the view through two apertures in `C08`, where the earlier scanning table would have cut into the bright pattern.

[Bench fit](bench-alternatives.md) · [Source ledger](shots.json) · [Reverse measurements](bench-reverse.json) · [Offline study](../scripts/bench-reverse.py)

## What is the amber shape?

In `ART14`, the 967-pixel-wide preview point near (740, 402) corresponds to about (1,224, 665) on the original 1,600 × 1,067 image. The [gallery camera](lens-fits.json) was solved from room edges independently of the bench. Tracing that ray gives the following results.

| Surface tested | Intersection or apparent position |
| --- | --- |
| Floor Y 0 | X 5.86, Z 3.68 |
| Top of a seat at Y 0.4605 | X 3.33, Z 2.62 |
| Side partition Z 3.375 | Y 0.13 |
| Nearest side of the installed seat at Z 6.328 | The ray would be 1.15 m below the floor |
| Nearest end of the turned seat at Z 5.245 | The ray would be 0.68 m below the floor |

The lower bright lines slope −0.460 and +0.466 on opposite sides. Extended, they meet near (799, 466), 23 px from the fitted X vanishing point. Intersecting their rays with the floor puts them near Z −3.5 and +3.7, close to the edges of the 6.75 m core. This supports a low illuminated strip, its reflection, or both. The upper bright edge on the right projects near Y 0.36 at the partition. Its exact construction is unresolved.

In 128 seeded repeats of the established gallery fit, each room landmark moved by up to ten pixels per axis on the 1,100 × 733 study canvas. The leftmost projected cushion pixels were x 1,324 for the installed bench and 1,315 for the turned bench. Even these extremes miss the queried shape by over 90 pixels. This test fixes the room dimensions, point assignments and photograph orientation.

## What should appear at the right edge?

| Object | Native `ART14` x | Native y |
| --- | ---: | ---: |
| Installed cushion | 1,339–1,698 | 573–637 |
| Cushion turned 90° | 1,330–1,804 | 591–619 |
| Core corner upright | 1,325–1,379 | 154–742 |
| Door jamb on the west side of the southeast room | 1,577–1,615 | 306–738 |
| Moved scanner top and edge | 1,642–2,159 | 541–583 |

The image ends at x 1,600. Between the corner and the jamb, a ray through (1,490, 605) crosses the south glass of the core near (2.07, 0.98, 3.375), then the west glass of the corner room near (3.375, 0.81, 4.25). Both screens affect what reaches the viewer. The two cushion silhouettes share 3,419 sampled pixels within x 1,430–1,589. The photograph has no clear support or corner that selects one orientation.

The historical 1,440 × 960 gallery capture, taken before the stand adjustment, gives a useful **lighting discrepancy**. The samples below are median decoded RGB in the installed projected cushion footprint and the same mask shifted vertically. They include reflected and intervening objects. The values describe these two images under their respective exposure and grading.

| Region | `ART14` | Browser sample |
| --- | --- | --- |
| 25 px above | 38, 18, 5 | 103, 80, 39 |
| Cushion footprint | 29, 11, 4 | 93, 65, 42 |
| 25 px below | 33, 15, 4 | 51, 33, 18 |

The production band is darker than its neighbours. In that build the rendered band was brighter than the lower region and slightly darker than the upper one. The full build signature and file hash are recorded in the JSON. The turned footprint also gives a source median of 29, 11, 4. The next useful rendering check is the balance of transmitted room light and reflections across both panes. This evidence gives no basis for hiding the bench at a particular camera or globally darkening its fabric.

## Are the six cases hidden?

The revised housings project directly at x 626–939 and y 486–512, clear of both seats and behind the apparatus. On the outer panels at Z ±3.375, three complete projected tops on each side span x 7–183 and 1,420–1,590 at y 486–513. The central rays for those six meet the finite glass rectangles. Further silhouettes may be clipped by the photograph or a glass frame. The right-side support projections cross 1,812 of the 5,113 cushion-mask pixels in the sampled strip. Before the [case fit](case-fit.md), 1,631 samples overlapped and the direct extent was x 471–828. These counts describe a possible overlay of transmitted and reflected images. Brightness and simultaneous visibility depend on the renderer and glazing.

The calculation explains the location of the dark forms better than their exact shape. The left model reflection slopes down toward the left. Two dark shapes at the left of the still descend toward the right. Several outlines also overlap near the centre. Multiple reflections, the set dressing and casing orientation remain uncertain. The [single-plane reflection pass](../src/visual/pane.ts) does not capture all these planes simultaneously.

In `DESK22` there are six separable tops. The earlier layout put their projected centres 121–132 px left of the observed centres on the 2,500 px image. Keeping the same lens and revising the two banks of three brings the centre residuals within 6 px. The [joint fit and independent gallery check](case-fit.md) leave depth and orientation uncertain. The bench lies beyond the right crop in both alternatives, at x ≥ 3,012. `ART13` and `ART15` put both candidate seats behind their fitted eyes. None of those direct views rules out the quarter-turn alternative.

## The aperture check that changed the layout

The [through-window study](through-window.json) fitted the illuminated patch at mid-height. This check samples all pixel centres in its right-hand opening on the original 2,500 × 1,250 `C08` frame. A ray must clear the front and back jambs, head and sill of both the +Z and +X openings. The table and seat use conservative projected solids. No glass opacity or reflections enter this test.

| Table centre X, Z | Board pixels through first opening | Board pixels in both openings | Consequence |
| --- | ---: | ---: | --- |
| 6.79, 6.35 | 0 | 0 | Original placement collides with the relocated bench |
| 6.96, 8.76 | 7,594 | 1,989 | Cuts through projected gold cells near the lower edge |
| **5.55, 8.76** | **1,099** | **0** | Keeps the computed through-view open |
| 5.55, 8.83 | 1,466 | 0 | Same clear view, more of the board against the sill |
| 4.74, 6.96 with the seat turned south | 0 | 0 | Also clears the light, with a tighter approach |

The registered double opening contains 26,939 pixel centres. The earlier east-room board would cover part of x 2,187–2,312, y 714–742, with a median decoded channel average of 78 there in the still. Including the small raised trims brings the earlier geometric conflict to 2,140 samples. Every tested part clears those rays after the move. The more distant diagnostic lens also clears them, despite projecting a wider opening. Neither lens places either cushion across the computed double opening.

This retains a small source mismatch. Interpolating the lower bright boundary independently from the photograph places 102 of the revised board pixels on the bright side, compared with 4,411 before the shift. The photographed patch is wider than the model predicts. See the later [four-lens comparison](portal-depth.md), including the size of the frame around the machine. The threshold, bloom, VFX compositing and lens choice all affect that boundary. These counts test sightlines and cannot establish a canonical table location.

Keeping Z 8.76 gives a 0.845 m bench aisle, 0.793 m clear to the west glass and 0.300 m behind the scanner. At Z 8.83 the aisle would grow to 0.915 m and rear clearance fall to 0.230 m. There is no added visibility benefit. The [bench passage study](bench-alternatives.md) records the turn via (4.65, 7.50).

## Reproduce

Run at the project root with the current plan, NumPy and SciPy.

```sh
.venv/bin/python -B scripts/bench-reverse.py > research/bench-reverse.json
```

With Pillow, the original local references and an existing gallery capture, the optional command below checks the stored source statistics and reports medians for that browser image. It identifies whether the browser file matches the earlier sample by hash.

```sh
.venv/bin/python -B scripts/bench-reverse.py --images
```

Both outputs contain measurements only. This is a CPU projection study with observations from an existing browser frame. It does not exercise rendering or walking.
