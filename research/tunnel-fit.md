# Looking both ways through the entrance tunnel

> This study fixes the VIS03 approach and preserves the first C09 trial for comparison. The [subsequent fit](threshold-check.md) tests the glass seams, paired lights and travel clearance independently. Its C09 lens is used in the current walk.

**The two walls carry circles of lights with alternating radii. The rear opening narrows in steps.** Camera placement accounts for much of the apparent size of the circles. It cannot explain the alternating lamp pattern or the sequence of rectangular heads. The revised passage keeps the exterior door and capsule on one axis.

## What can be located

In the [English subtitle reading](room-reading.md), E7 line 4049 singles out the acoustics. Lines 4228–4233 place the recitation in a tunnel on the way in. They give no dimensions. The 13 yards in E1 272–283 concern the concrete. The [shell study](shell-check.md) explains why that number cannot fix the distance from the entrance leaves to the dock. Using the 7.4303 m passage for the tunnel is a project interpretation. The model adds no underground approach or extra branch.

| View in the [ledger](shots.json) | Evidence used |
| --- | --- |
| [VIS03, FX via Gizmodo](https://gizmodo.com/alex-garlands-tech-horror-series-devs-series-drops-an-e-1840905404) | A view back through glass. The right circle preserves most of the arc, the opposite side a shorter piece. Three successively smaller returns surround the dark opening. |
| [DOCK15, FX and Miya Mizuno](https://www.intjournal.com/mark-digby) | Low production photograph into the chamber. The cut ends of the two circular panels lie in front of small blue wall displays. Pale engraving occupies the outer margin. A small socket shows overlapping circular tracery. |
| [C09, FX and DNEG](https://www.intjournal.com/mark-digby) | Across the car in the opposite direction, the nearer portal encloses the circles. The right one and several smaller returns are visible through the glass. |
| [POD-B](https://www.adamsquires.co.uk/drawings) and [VP02](https://beforesandafters.com/2020/05/20/behind-the-vfx-of-devs/) | Oblique views link the radial panel and the small display to the outer berth. They support mounting the circles along the walls. The controls facing down the corridor are harder to identify. |

FX33 and FX27 have descriptions and cue times in the ledger. No local frames from them were available to measure in this pass. This study uses no actor sizes or episode footage.

## Light placement from the reverse view

Start with the 1,024 × 516 VIS03 still. Trace the right circle from the point furthest down the corridor and count clockwise or anticlockwise consistently. The [script](../scripts/tunnel-fit.py) gives positive indices to points going down towards the floor first. Twenty-seven approximate centres remain discernible on this side. Clipped, blurred and partially overlapping lamps introduce several pixels of uncertainty. The count test assumes consecutive visible neighbours and even angular spacing. The gaps at the crop and behind the mullion remain estimates.

The fit projects a circle on a wall parallel to the viewing axis. If the front-facing scale gives a projected radius of *r* pixels at the hub, the relative depth of a station at angle *a* is 1 + *r* cos(*a*) / *f*, with *f* the fitted focal length in pixels. The hub and the axis vanishing point can move independently in this first test. The fit leaves the size of the corridor in metres open.

| Stations around one panel | Radii allowed | Root mean square error in VIS03 pixels |
| ---: | ---: | ---: |
| 30 | 2 | 9.13 |
| 32 | 1 | 8.03 |
| 32 | 2 | 1.57 |
| 34 | 2 | 11.30 |
| 36 | 2 | 29.96 |

The 32-station solution stays inside the solver limits. Some other counts reach limits on the phase or centre. The two radii project to 249 and 227 px. With an assumed socket distance of 1.804 m from the corridor axis, they suggest approximately 1.01 and 0.92 m. The [installed layout](../src/world/plan.ts) alternates 16 lamps at 1.02 m with 16 at 0.93 m. The larger radius carries the smaller lamps. The plate has a nominal radius of 1.32 m. The exact rim, 0.19–0.48 m central light band and [engraving](../src/world/filigree.ts) remain estimates.

A second fit uses both wall planes, all 27 right and nine left landmarks, a centred lens and zero roll. A common 0.975 m radius leaves 8.47 px RMS. The two installed radii give **2.94 px RMS**. Looking outward from the chamber places the eye 0.30 m beyond the car at the inner berth. The 2:1 camera crops two rows from both top and bottom of the reference.

## The smaller rectangular openings

The first equal-depth ribs projected mostly above the frame with that lens. Their replacement uses five nested returns in the last 3.45 m. In metres, the first three inner widths are 3.24, 2.82 and 2.56. The last two are 2.30 and 2.00. Their heads step down from Y 3.24 to 2.70. The 3.90 × 3.58 m envelope still determines the outer frame. All these dimensions are inferred. The camera observes projected widths and heights, leaving many combinations of depth and opening size possible.

To compare openings, allow each profile its best matching planes in order. The earlier one offers all four ribs and its door head. The revised one offers the five returns. Compare corresponding nominal corners, excluding bead and trim thickness. Each row uses a single camera for both profiles. The earlier geometry is applied at the current dock position. This isolates the profile and differs from comparing archived screenshots.

| Source marks | Earlier profile, px RMS | Installed profile, px RMS |
| --- | ---: | ---: |
| VIS03, both ends of two interior heads | 77.06 | 1.99 |
| C09, right ends of four heads | 58.80 | 21.22 |

The heads helped select the design. Neither row is an independent validation. Through the car, the four heights agree within about 8 px. Their right edges sit 16–24 px too far left on a 2,048 px canvas. The right circular panel also projects about 48 px too far right, spanning about 335 px vertically against 264 px observed. At this lens the model makes the circles too prominent. The opposing signs of the two errors make a simple overall zoom a poor remedy.

The guide shows 12 dispersed sockets and four head corners at **2.69 px RMS**. For a check, compare the lower corners of the dark rectangle with the model opening at floor level. Those two observed points, excluded from the lens and head fits, fall about 69 px above the model floor on a 512 px high crop. Their two-dimensional RMS error is **69.84 px**. A shadow, glazing edge, different plane or actual change in level could contribute. The evidence does not justify introducing a raised sill.

## Low camera and controls

The 2,000 × 1,334 DOCK15 photograph has a different aspect and lighting state. The browser uses a 1.5 aspect, a standing-height wall control seen from a low camera, and ordinary lighting. The fit measures the pale edge of each disc across 17 image rows, the two jambs and the small controls. For the initial solve, each disc was approximated by a radius of 1.33 m at a lateral distance of 1.837 m. The guide projects the final 1.32 m face just in front of the 1.818 m backing plane. Points sampled by row measure horizontal error only.

Letting the half-width to the jamb vary from 1.67 to 1.95 m puts the display centre at Y 1.70–1.77 and its width near 0.19–0.20 m. The wall offset from the gate is much less certain at 0.20–0.54 m. The model uses Y 1.72, width 0.20 and offset 0.40. A fainter blue rectangle deeper in the scene could be a reflection. A second pair of opaque posts at that location would block the sightline. The control graphics and functionality are original.

The final camera fit fixes roll. Before squaring the errors, the solver halves the right display errors because of occlusion and divides the four car corner errors by seven. The car's uncertain position is fitted independently of the room, giving Z 15.2316. Its four corners still give about 52 px RMS. The guide's 14 selected wall, jamb and control points give **6.53 px RMS**. At the floor, two glass edges left out of the camera fit fall at x 740 and 1,266. The corresponding model leaf edges project to 660 and 1,339. The **76.54 px RMS** discrepancy could reflect a narrower opening or a different pair of surfaces. The moving opening remains 1.94 m wide.

## Reproduction

After generating the world data with `npm run plans`, run `python scripts/tunnel-fit.py --write` with NumPy and SciPy. Without the flag the script prints the [same measurements](tunnel-fit.json). The `guide` entries use original image coordinates after the VIS03 crop. Each row gives observed x and y followed by projected x and y. The final two rows in each guide entry are the checks. All positions and fields of view come from [the actual cameras](../src/visual/cameras.ts) via the world data. Pixel estimates quantify geometry under those assumptions. They exclude reflections, rolling shutters, camera distortion, glare and grading.
