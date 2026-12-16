# Which glass lines meet the floor?

**Two doors can have the same appearance when closed and different clear widths when open.** The visible lines are about 1.50 m apart on the current scale. Keep the 1.94 m travel opening and treat a line 0.75 m each side of centre as an inferred join carried by the moving glass. A narrower working door on set remains quite plausible. Avoid a fixed bar where the visitor can walk.

## Which layer carries the pair?

In [DOCK15](shots.json), the near pair of dark lines terminates at approximately (740, 915) and (1266, 912) on a 2,000 × 1,334 canvas. Thinner lines lie just inside them. The broad centre line reaches about (1001, 916). The dark floor trim runs from the sides to the outer pair, with only a fine line across the middle. A second pair starts near the glowing header and ends around row 830, where the car deck is visible. The nearer pair continues below that deck and across the exposed landing.

Project the [tunnel camera](tunnel-fit.md) onto each candidate plane at Y 0. Hold the car centre at Z 15.2316 m. The table compares the two floor contacts using root mean square distance in original pixels. Projecting a roof or cheek coordinate down to the floor tests its depth only.

| Plane | Z in m | Centre at row | Lines ±0.97 m | Lines ±0.75 m |
| --- | ---: | ---: | ---: | ---: |
| Fixed outer pane | 18.410 | 913 | 80.1 | 5.6 |
| Outer sliding leaves | 18.370 | 911 | 76.5 | 5.4 |
| Car roof tip | 17.060 | 875 | 40.3 | 78.3 |
| Foot of the raked cheek | 16.647 | 867 | 55.5 | 95.0 |
| Car glazing facing the tunnel | 16.550 | 866 | 59.2 | 98.5 |
| Inner edge of that cheek | 16.180 | 860 | 72.7 | 111.1 |
| Car glazing facing the lab | 13.505 | 832 | 141.3 | 169.7 |
| Lab dock | 10.245 | 815 | 184.6 | 205.6 |

The closest match at the outer dock gives a half-spacing of 0.752 m. A 40 mm difference between fixed and moving panes is too small to distinguish here. Forcing 0.97 m and allowing any depth between docks finds Z 17.49, still 31.6 px RMS away. At this depth the feet would have to extend about 101 mm below the floor to reach the photographed rows. Moving the car cannot put these edges at the same depth as both landing jambs.

### Other angles

For a frontal view, the ratio of two coplanar widths is relatively insensitive to focal length. The uncertain choice of the bordering line matters more. Use the inner seal, jamb axis and nominal 12 ft envelope as three possible rulers. The figures below combine the smallest and largest. C09 has one side partly hidden. Its centre and jamb are estimates.

| View | Line spacing / border spacing in px | Implied separation in m | Border required for a 1.94 m pair |
| --- | ---: | ---: | ---: |
| DOCK15, outer dock | 526 / 1,236 | 1.42–1.56 | 4.56 m |
| C08, lab dock | 224 / 521 | 1.44–1.57 | 4.51 m |
| C09, outer dock, right half | 84 / 211 | 1.33–1.46 | 4.87 m |

In C08, the centre line is stronger than the pair around it. The pair is faint near the head and stronger through the overlapping reflections. The two positions at row 625 give 15.4 px horizontal RMS error for the closer spacing and 52.6 for the wider one. In the 1,024 × 512 VIS03 crop, the faint verticals near x 218 and 788 fit the smaller spacing to 6.0 px. The more prominent pair at 249 and 756 still misses by 35.4 px. Those could be other leaves or reflected edges. At the revised C09 lens the far right seam projects to (1132, 723) against approximately (1110, 703). Its depth remains uncertain.

In DOCK15, above the floor at rows 880–909, the dark side lines are about six pixels wide. The centre has a very dark core of roughly eight pixels with softer borders. At this lens those widths correspond to about 17 and 23 mm. Glare, overlap and filtering affect all three measurements. The data support a visibly stronger central meeting.

### The car itself

The luminous car head in DOCK15 sits above the second pair of dark lines. In C09 the outer end of the same car is seen from the other side, beneath a louvred head. In both views use the span of the two lines just below that head and near the deck. Divide by the visible height, correct for the model camera angle, and assume the [2.79 m opening height](../src/world/plan.ts). This removes common magnification. The left foot in DOCK15 is partly occluded.

| View | Head / foot / height in px | Spacing estimated at head / foot | Four-corner RMS at 1.94 m / 1.50 m |
| --- | --- | --- | --- |
| DOCK15 | 309 / 322 / 594.5 | 1.46 / 1.47 m | 72.2 / 31.1 px |
| C09 | 328 / 332 / 586 | 1.55 / 1.59 m | 35.9 / 31.8 px |

The fitted car in DOCK15 places the head too high and the deck too low. In C09 the projected car deck is about 36 px too high. The scale readings depend on correct identification of the header, glass and deck.

### Recess under the hood

The two lamp centres in DOCK15 are near (812, 159) and (1192, 155). Hold the low camera, car position and lamp layout fixed. In the model their centres are at X ±0.822, Y 3.088, and the luminous fronts sit 12 mm forward of the outer shutter. How far back from the roof tip should this shutter sit?

| Shutter inset | Mean lamp row | Centre separation in px | Lamp RMS | Car glass RMS at 1.50 m |
| --- | ---: | ---: | ---: | ---: |
| Measured in DOCK15 | 157.0 | 380.0 | — | — |
| Earlier 0.205 m | 124.6 | 393.7 | 33.7 px | 48.5 px |
| Revised 0.510 m | 158.4 | 373.1 | 8.2 px | 31.1 px |

The mean row alone implies a recess of 0.497 m. The separation gives 0.404 m and the joint fit gives 0.486 m. This favours a deeper recess. The exact 0.510 m is a model choice. A change in lamp spacing or height would also change the estimate. With the earlier shutter the dark landing lines missed by 47.7 px at ±0.97 m and 86.9 px at ±0.75 m. Neither version places those lines on the car.

### Glass at the lab-facing end

In DOCK15, a fainter pair at x 900 and 1116 runs from near row 390 toward row 796. In C09 the nearest glazing is more ambiguous. One pair around x 810 and 1242 continues above the header. A companion pair around x 794 and 1273 becomes visible near row 107 and runs down to the crop. Its lower end near row 1018 is an estimate. A strong central line is visible at the far end of the car. **C09 gives little support to a heavy central bar on the nearest glass.** A faint joint is compatible with this view. It cannot establish whether the panels slide apart, overlap, or are already partly open.

| View | Width / estimated height in px | Spacing from shape | Spacing using model depth |
| --- | ---: | ---: | ---: |
| DOCK15 | 216 / 406 | 1.48 m | 1.44 m |
| C09 companion pair | 479 / 911 | 1.47 m | 1.14 m |

The shape estimate multiplies the image ratio by the assumed clear height of 2.79 m. A 20 px change in height gives 1.42–1.56 m in DOCK15 and 1.44–1.50 m in C09. This assumes the same glass carries both ends of the measured vertical. At the revised camera the near glass would extend from row 29 to 1183 in C09, substantially taller than the measured interval. Using the other pair around x 801 and 1246 at mid-height gives 1.07 m at that depth. The disagreement can come from depth, lens distortion, reflections or pairing the wrong edges. Keep the same nominal spacing at both ends and the near join subtle.

## The reverse camera through the car

For C09 the eye is now just beyond the lab gate looking toward positive Z. This removes an extra layer across the middle of the view. The study uses the full 2,048 × 1,024 frame with zero roll. The eye is at (−0.025, 1.716631, 10.425), looking at (0.016871, 1.492779, 18.421758). Vertical field of view is 48.88355° and the car centre is at Z 14.86015 m. The many decimal places reproduce the study in the browser.

Fit the glazing, louvres, dock, dial, central joint, four right-hand corners and two pairs of foreground edges. The two edge pairs constrain horizontal position only. The bright dock is the clearest rectangle, so each of its residuals gets a 2.5 multiplier. The [record](threshold-check.json) gives all bounds and weights. Eye X, eye Z and yaw reach their chosen bounds. A wider search would allow a camera behind the gate or a less central composition. This is a constrained comparison with several competing matches.

| Landmark | Previous camera RMS | Revised camera RMS |
| --- | ---: | ---: |
| Lit dock rectangle | 53.3 | 9.4 |
| Right dial | 59.3 | 35.9 |
| Inside of near posts, X only | 40.0 | 26.5 |
| Outer cheek silhouette, X only | 22.4 | 67.2 |
| Louvre corners | 18.4 | 32.2 |
| Far car joins | 19.2 | 31.8 |
| Four right-hand returns | 21.2 | 35.3 |
| Dock seam at floor | 67.1 | 29.6 |
| Left control | 60.9 | 87.2 |

Both columns use the 0.510 m recess, so they isolate the camera and car pose. The earlier 0.205 m recess with the earlier lens gave 22.1 px for the far joins. The revised framing prioritises the unobstructed view and dock. The nearest car appears too wide and the louvres are too low. The left control appears about 85 px too close to centre. Repetition through glass makes the assignment of that control uncertain.

The optional guide shows an unweighted subset of 16 fitted marks (30.16 px RMS). Its last four marks are the floor seam, left control and two lower lamps (61.91 px RMS). Those four stayed out of the numerical objective. They were still available for visual review. These errors measure selected landmarks in the photograph.

## What a closed view leaves unresolved

The [transport model](../src/world/transport.ts) moves its two leaves apart by half the clear width at full opening. A 1.50 m opening and an inset line on a 1.94 m opening both give the same **5.37 px** error for the two closed lines in DOCK15. These two positions previously served as checks in the [first camera fit](tunnel-fit.json). They now inform this alternative, so the improvement is a fit to those marks.

| Interpretation | Half-open right meeting / line in m | Fully open right meeting / line in m |
| --- | --- | --- |
| 1.50 m aperture, actual outer edge | 0.375 / 1.125 | 0.750 / 1.500 |
| 1.94 m aperture, line 0.22 m inside the outside edge | 0.485 / 1.235 | 0.970 / 1.720 |

The narrower opening costs 0.22 m per side. A centred walking capsule with radius 0.283 m and 0.012 m controller inset retains a nominal 0.455 m per side under the narrow interpretation, or 0.675 m under the wider one. These are geometric comparisons. They do not certify movement on a changed layout. A frontal sequence that follows the two outer lines as the glass retracts would distinguish a moving edge, fixed rail and inset join. Keeping the current travel is a conservative interaction choice. The pictures give stronger support to the spacing than to the mechanics.

## Is the dark rectangle a raised step?

The lower transition in VIS03 lies around rows 407–411 on the original still, or 405–409 on the guide crop. The distant dark region in C09 has two fine horizontal highlights around rows 619 and 626. Compare the two vertical coordinates, provisionally treating them as the same feature. Give each image the same weight after converting vertical error to the equivalent of a 1,024 px wide frame.

| Candidate | VIS03 row | C09 row | Vertical RMS per 1,024 px |
| --- | ---: | ---: | ---: |
| Top of the present 50 mm sill | 465.0 | 602.3 | 41.7 |
| 170 mm rise at the door | 448.5 | 593.6 | 31.1 |
| Best common line on the door, 425 mm above the floor | 413.3 | 574.9 | 17.4 |
| Concrete edge at Z 29.50, floor level | 416.6 | 581.7 | 16.0 |
| First metre of trail at Z 30.50, floor level | 406.0 | 576.6 | 16.2 |

At the last door plane VIS03 implies a rise of 456–485 mm and C09 a line 179–275 mm below the floor. On level ground VIS03 gives Z 30.20–30.60 m. The revised C09 gives Z 23.68–24.35 m, inside the tunnel. These intervals are incompatible. The earlier camera behind the lab gate gave a misleadingly close common ground fit at Z 30.39 m. The old result is retained under `previousStudy` to make that sensitivity explicit. The VIS03 camera also admits only x 371–647 through the last opening, against visible dark edges near 358–663. Lateral extent remains unresolved.

**Keep the route level.** A soft transition between sheltered concrete and the first metre of the path is credible. There is little support for a raised obstacle, a separate access door or a bright new fixture. A shadow, a reflection or a different plane could explain the lower band. The [subtitle reading](room-reading.md) supplies no step height.

Run `npm run plans` followed by `.venv/bin/python scripts/threshold-check.py --write`. The [script](../scripts/threshold-check.py) uses NumPy, SciPy and the existing tunnel projector. The [numeric record](threshold-check.json) contains the plane tests, observed pixels, camera projections and opening poses. No images are required.
