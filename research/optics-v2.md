# Crossing and envelope · second optical pass

## Reference and limits

The [board](reference-board.html) records the licensed status, source, actual observed frame and confidence of each view. All measurements below except the nominal 12 ft prop envelope are estimates. One build serves every lens. No shot hides a wall or uses an alternative model.

| Views | Observations used | Corresponding check |
|---|---|---|
| C07, VP02, POD-D | Vertical inner post and a wider, inclined outside member. A standing occupant occupies a small part of the illuminated gap. | `passenger` and `traverse` give a full profile. A second view below the car checks the return and base. The 0.88 m top and 0.467 m foot are optical estimates, with working ranges 0.70–1.04 and 0.35–0.60 m respectively. |
| C08, C09, POD-A, POD-B | Glazed head, upper slits, dark shoe, central leaf split and two opposed openings. | `registration`, `capsule` and the axial walk. The inside rail remains visible on return, with the upper glass unobstructed. The opposing cheek returns 0.422 m, plausible range 0.32–0.53. At oblique angles real blades occlude the inset lamp. The number of blades, small fittings, sill profile and tinted glass response are interpretations. |
| VIS03, FX33, DOCK15 | Circular lighting assemblies and etched ornament in the gallery. A red state is visible in one view. | Radial sockets, a stepped metal surround, etched interlaces and a warm interior cone. `recovery` drives the red response. This coupling to a simulated obstruction is an invented interaction. No production wiring, switch logic or legible circuit legend is assumed. |
| GR02, GR07, GR10 | Front recess, battered vertical sides, a reflective folded cap and solid rear spine. | `bunker` and `meadow` retain two different distances. The nearer lens reduces the foreground stand and shows the grass around the markers. The rear and flank checks resolve gaps in projecting fins, grey cap and near-parallel roof intersections. Rib spacing, cap joints, slope and trees remain uncertain. |

## Light and reflections

The 18 by 19 sheet grid is a fitted repeat. Ten pressed cells span each side of a sheet. The analytic height derivatives use a periodic edge transition and two puckered seams. A bright band crossing the real lower wall supplies the perception of depth. The coat does not geometrically displace the walking or collision surface.

The inner floor and most legible cabin, gate or well pane each get a clipped reflection from a virtual eye. The opposite pane samples the local chamber or workstation probe. Each aperture is checked from the reflecting camera before omitting the distant room. Transparent layers use a low-opacity facing response. Reflections have a finite capture area, lack recursive bounces and can change source as the primary pane changes. Diffuse probes have spatial resolution limits near dividers. The exterior roof has its own reflection from above and uses the same cloud field as the main view.

The outdoor key and sky use the same direction and a fixed cloud seed. Exterior and enclosed materials select separate sky and directional illumination while the avatar blends between the two through the concrete recess. This also keeps the trees lit when viewed out through the inner dock. Depth precision increases with altitude above the building. No substitute shutter closes the sightline as the walker reaches the threshold.

## Daylight and stamped metal review

The long shadow in GR02 and the direction of the roof highlight led to five daylight studies. The chosen low sun is at (92, 43, 24) m relative to the shared world origin. Its target is (0, 2, 18) m. The apparent sun, moving canopy shadows and distant canopy mask use that direction. Uneven runoff on the concrete and the softened roof reflection are material interpretations. See [ground details](grove.md).

The broad amber return in C07 and POD-D was missing around the lower lamps. The raised lips and broadening footprint on the distant die field now shape the returned light, and the apparent brightness of the metal inlays depends on height. A low-resolution level of the real highlight pyramid contributes optical glare. The small shadow lift in the display transform is an exposure choice. It is excluded in neutral mode. There is no simulated fog or wind in the vacuum.

Thirty-five initial pairs were reviewed before revising the chamber. The table tracks the main development changes using 5th, 50th and 95th percentiles of 8-bit luma. Last column uses 1260 × 630 High studies from the development renderer. The final production measurements use the [release pairs](../reports/tonal-checks.json). Framing, occupants, resolution, codec and production grading differ. These are diagnostics for exposure, never an accuracy score.

| Pose | Source | First V2 | Revised development view |
|---|---|---|---|
| Passenger, C07 | 7 / 35 / 212 | 4 / 24 / 196 | 9 / 39 / 205 |
| Axis, C07 | 7 / 35 / 212 | 4 / 23 / 198 | 9 / 38 / 206 |
| Portal, C08 | 9 / 20 / 140 | 4 / 15 / 123 | 6 / 18 / 142 |
| Through the cabin, C09 | 16 / 78 / 195 | 20 / 61 / 201 | 25 / 72 / 214 |

The virtual gate has straighter, cleaner lines than the recorded twin leaves. The occupant is absent in the through-car study and the tunnel still has daylight at its far end. The alternate low angle in POD-D has a darker recess, people at the landing and a much more diffuse source at the closest rail. The current lighting favors the long C07 elevation. Pitch and exact lining depths remain uncertain.

## Light through the laboratory

Using the same pose and 1020 × 680 buffer, sample the foil behind the computer over x 357–430, y 262–336 in ART13. For the lateral view of ART15 use x 78–159, y 248–297. The source copies are resampled to the same width and stay in the ignored study folder. The three numbers are p05, median and p95 of weighted sRGB code values, with horizontal mean absolute neighbour difference in parentheses. These small windows diagnose contrast lost in a bright return. They do not establish geometric correspondence or physical light levels.

| Sample | Production photo | Before | Broad fill trial | Final lighting |
|---|---|---|---|---|
| ART13 | 188 / 230 / 254 (7.9) | 144 / 210 / 235 (5.2) | 193 / 233 / 245 (4.0) | 171 / 225 / 249 (7.6) |
| ART15 | 158 / 224 / 253 (10.2) | 121 / 178 / 215 (6.7) | 182 / 217 / 237 (5.1) | 163 / 214 / 246 (9.1) |

The broad fill washed out small ridges. The retained response lights the upper shoulder of each stamp on the two lateral walls. Window-source radiance in the static integration is stronger on that same axis. Rechecked the side view, the reverse crossing and both sides of the workstation run. Frontal return through all the panes, furniture occlusion and overhead brightness still differ.

## Repeat

Use `npm run dev` on 5178 from the repository root and a second terminal for the local optical studies. The untracked scratch images include unpublished angles.

```sh
PREFIX=transfer- W=1230 H=615 node scripts/study.mjs traverse passenger registration capsule
PREFIX=site- W=1230 H=615 node scripts/study.mjs forest meadow bunker flank rear
node --import tsx scripts/grove-audit.mjs
```

The grove audit requires unobstructed oblique and rear reference frusta, a solid approach and an open terrain cutout. The optically fitted poses are separate from the native-input walk. `tests/e2e/route.spec.ts` boards from the gallery and returns to the clearing through those same doors.

## The two returns around the shaft

The [recesses and grating](../src/world/well.ts) follow the visible break at the top and bottom of the computer in ART11, ART13, ART14 and ART15. The lamp sits in a vertical face. A neighboring bright line appears in the polished surface at the case foot. This implementation lowers the dark trim, exposing that reflection on High and Cinematic. There is no matching continuous strip of light painted on the walking floor. The two smaller four-point clusters at the desk side derive from the overhead and lateral views. Their spacing and the optics of the two layers remain estimates.

Each lamp is 83 mm tall with its axis 188 mm beyond the floor or ceiling. A 362 mm return hides the edge from a grazing eye. [Mesh tests](../tests/room-glass.test.ts) check both sets of four lights against their channels. The grating uses two perpendicular runs of press-locked steel. A 31.25 mm pitch, 2.85 mm bar width and 18.5 mm optical depth sit inside the 1.125 m structural rhythm. The near shader intersects a ray with the sides of the square cells and integrates narrow bars over each pixel in the distance. The base stays opaque beneath the holes. This approximation cannot show the space through individual cells.
