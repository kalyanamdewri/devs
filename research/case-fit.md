# The six east-bay cases

**The two groups of three read most convincingly near the centre of the opening.** Keep X 7.34 m and both cameras. Moving the first case from Z −2.744 to −1.340 m, changing the pitch from 0.587 to 0.520 m and scaling the housings to 85% in plan reduces the centre error from 127.40 to 4.03 pixels RMS in `DESK22`. This measures six selected horizontal positions in one production still. Their true depth, construction, purpose and orientation remain uncertain.

[Measurement data](case-fit.json) · [CPU study](../scripts/case-fit.py) · [Shot ledger](shots.json) · [Related bench sightlines](bench-reverse.md) · [Physical model study](maquette.md)

## What moves in the photograph

The [workstations camera](lens-fits.json) uses desk and building landmarks. None of its 23 fitted landmarks is one of the six cases. With its lens fixed, the study projects the convex outline of each sloping housing onto the 2,500 × 1,668 image. The midpoint of its horizontal bounds is compared to a hand-marked interval, in order of increasing Z. The first outline overlaps a jamb. Edge picks are approximate where glass and dark surfaces meet.

| Trial | X | First Z | Pitch | Plan scale | Centre RMS | Width RMS |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Earlier placement | 7.340 | −2.744 | 0.587 | 1.000 | 127.40 | 8.26 |
| Adjust X alone, reaches bound | 9.380 | −2.744 | 0.587 | 1.000 | 15.44 | 6.08 |
| Adjust first Z alone | 7.340 | −1.514 | 0.587 | 1.000 | 13.22 | 11.96 |
| Fit first Z and pitch to centres | 7.340 | −1.316 | 0.518 | 1.000 | 3.40 | 11.88 |
| Joint fit at fixed X | 7.340 | −1.315 | 0.518 | 0.831 | 3.40 | 5.23 |
| Joint fit with X free | 8.363 | −1.951 | 0.552 | 0.883 | 3.43 | 5.23 |
| **Installed, centred on opening** | **7.340** | **−1.340** | **0.520** | **0.850** | **4.03** | **5.36** |

All lengths are metres and errors are native pixels. The joint fit divides centre, width and approximate floor-line residuals by 5, 6 and 9 pixels respectively before least squares. Those weights describe pick quality. The floor-line term compares eight estimated feet or rail ends to the mean projection of the two floor edges at the same x. Reflections obscure which uprights belong to each edge. The 0.079 m extra space between triplets is held fixed. Small bevels, fittings and optical distortion are omitted.

At the installed pose the six horizontal residuals are +1.8, −2.5, −4.5, −5.1, −5.6 and +3.1 px. The tops project 3–6 px low. A separate width check takes the dark spans at y 751 by thresholding the three-row RGB mean below 105. Excluding the first housing, the still gives widths 41, 41, 45, 40 and 41 px. At 30% down their projected outlines, the installed housings give 43, 45, 47, 48 and 50 px. At the same centres, full-size housings give 51, 53, 55, 57 and 59 px. The rightmost housing remains too wide. Low in the photograph each triplet merges with its supporting rails. Bare outlines at 90% height still leave gaps up to 7 px within a group. These checks share the original image and depend on the threshold.

## Why keep X

The centre fit barely changes as depth varies. Holding X at six places from 7.05 to 9.25 m and refitting each time gives 3.39–3.45 px RMS. Pitch runs from 0.508 to 0.581 m. The floor picks favour X 8.36 m with the installed camera, but X 7.14 m with the alternative [paired desk lens](maquette.json). That second lens still reduces the old centre error from 140 to 15 px at the installed layout. The evidence favours the change along Z much more strongly than another move along X.

In 96 seeded trials the 23 camera landmarks varied independently by up to 3 px per axis on the 775 × 517 study canvas. The six case centres varied by up to 3 native pixels during each subsequent fit. With X and plan scale fixed at their installed values, the middle 90% of solutions gave first Z −1.45 to −1.19 m and pitch 0.512 to 0.525 m. In all 96 perturbed cameras the installed centres projected closer to the original picks than the old centres. These trials exclude systematic errors. For example, using the assumed inner corner of the opening at X 9.80 and Z −3.375 projects its edge about 47 px left of the bright boundary near x 2,140. Attributing the entire difference to a common image shift would move the fitted first Z to −1.82 m. The visible boundary could belong to a deeper return.

## Independent gallery and model checks

The [gallery camera](lens-fits.json) looks approximately along +X. For each housing the study mirrors its vertices across each side pane, projects their bounds and traces a ray to the mean of the mirrored vertices. The bounce has to land on the finite panel. The following x positions use the 1,600 × 1,067 `ART14` still. The gallery observations were excluded from the numerical fits.

| Area | Observation | Installed projection |
| --- | --- | --- |
| Left side of machine glass | Two dark forms around x 397–435 and 444–491 | Centres 419 and 474. No earlier centre ray reached this pane. |
| Right side of machine glass | Prominent wedge near x 1,093 with considerable glare beside it | Centres 1,088 and 1,141. Only the first has a clear candidate. |
| Outer left | Three profiles close to x 0–171 | Centres 36, 100 and 156. Slopes disagree with two visible profiles. |
| Outer right | Dark shapes around x 1,421–1,584 | Centres 1,447, 1,508 and 1,561. Another centre near 1,394 is close to an upright. |

Direct rays to the six centres pass within 0.05–0.43 m of the machine axis. The four candidate inner reflections pass no closer than 0.79 m, just outside the machine’s nominal 0.76 m radius. At X 8.36 m only one left inner centre ray survives the panel test. At X 8.80 m neither does. This supports keeping X provisionally. Smaller fittings, glass frames, multiple reflections, surface brightness and dressing changes can all affect these shapes. No extra bank or handedness reversal is justified by this image.

Projecting the installed footprints at their top height into `MODEL10` puts them around x 1,183–1,308, y 463–521. The miniature shows an open bay with a nearby figure. There is no distinct six-case group to calibrate against there. The miniature supports the bay but cannot establish cabinet placement.

## Clearance and reproducibility

The two frame colliders span X 7.0115–7.6685 and Z −1.6085–1.6075 m in total. The 0.062 m gap between their feet is impassable. North clearance grows from 0.272 to 1.709 m and south clearance drops from 2.746 to 1.710 m. The east aisle retains 2.132 m, against just 0.092 m for the X-only trial. On the doorway centreline at X 5.10 the equipment leaves 1.617 m beyond the 0.295 m walking radius including inset. These are static measurements. The [bench study](bench-alternatives.md) checks the affected camera and seating hypotheses.

Run from the project root with the generated world, NumPy and SciPy. The optional second command also checks the three local source hashes and both dark-span rows with Pillow. It requires the original private references.

```sh
.venv/bin/python -B scripts/case-fit.py > research/case-fit.json
.venv/bin/python -B scripts/case-fit.py --images | cmp research/case-fit.json -
```

The scripts emit landmark data and geometric predictions. Browser rendering and navigation tests are separate.
