# Occupied floor, three independent views

**The strongest change is to divide each west-side bank into four shorter workstations.** The near bank in DESK22 has five distinct table boundaries, four mounted display housings and alternating screen faces. MODEL10 independently shows four upright frames in the opposite bank. The paired views also favor placing both core entrances toward negative Z. The room scale, precise desk ends and door widths remain estimates.

This is a floor study for the original project. It uses the inspected MODEL10, DESK22 and ART15 stills identified in [the evidence ledger](shots.json). No other imagery enters the calculation. All picks are in native pixels from the upper left. Run from the project root with NumPy and SciPy installed.

```sh
.venv/bin/python -B scripts/maquette.py > research/maquette.json
```

The [script](../scripts/maquette.py) holds the picks and [results](maquette.json) include numerical checks. The coordinate frame follows [the plan](../src/world/plan.ts), with the origin on the active floor at the machine axis, +Y up and the arrival side at +Z. The comparison baseline in [layout.ts](../src/world/layout.ts) was two three-place runs at X −6.51, with centres at |Z| 3.12, 4.76 and 6.40. The west and east glass openings began at centre Z +1.63 and −1.63 respectively. Those are earlier project choices.

## Reading the roofless model

In MODEL10 (2000 × 1334), associate the long bank with −X and the loose transport form with +Z. The second assignment is provisional. A loose object does not locate an installed threshold. The near-left rim corner at (245,599) maps to (−X,−Z), followed clockwise by (946,116), (1803,401) and (1268,1246). The last corner is particularly soft. Assign the square the project's 19.6 m clear width. A single oblique photograph cannot establish absolute metres independently. For example, assigning the 20.25 m shell width to the same rim increases all consistently scaled distances by 3.3%.

A homography directly through the four rim corners would put objects at the wrong depth. Instead, use the orthogonal horizontal vanishing points and an assumed centred square-pixel lens to estimate the vertical direction. The two horizontal scale estimates differ by 0.7%. Four exposed seam picks on each of the north and east walls put the floor 6.43–6.58 m below the **model rim**. That drop includes the raised sides of the miniature. It gives no reason to raise the walkable room's 3.46 m ceiling. The central partitions, grating, inset case and furniture were omitted from the rim and floor calibration.

| Feature | Recovered model geometry in project metres | Interpretation |
| --- | --- | --- |
| Outer grating and glass, CORE | Three floor corners give spans X 6.70 and Z 7.04, about one third of each wall | Supports the 6.75 m central bay. No evidence for nine equally enclosed rooms. |
| Inner glazed sleeve, WELL | Apparent footprint 2.34 × 2.48 | The model exceeds the installed 2.12 m sleeve. The visible edge may include part of the opening or grating. ART15 distinguishes the inner sleeve and the larger glazed boundary. Retain separate envelopes and avoid enlarging the sleeve solely from the miniature. |
| West and east frames, CORE-W and CORE-E | West frame Z −2.65 to −1.65. Opposite frame Z −2.49 to −1.41 | Both lie near the negative-Z end. A separate west opening at Z −4.74 to −3.48 falls outside the core. Its presence does not prove the passage needs a working door. |
| Rear partition, WASH-S and BAR-S | With tops at Y 3.46, the front edge lies near Z −5.8, giving about 2.4 m to the core. The earlier project used Z −6.47 and 3.10 m. | The top elevation is assumed. The curved subdivision and short wall do not identify which service goes where. Preserve the distinction between this recess and the core. |
| East corners, SCAN and CINEMA | One partition returns at about (+3.1,+3.5). The opposite corner has angled returns near (+8,−9.4) and (+9.4,−7.1). | Evidence for corner subdivisions. The photo cannot settle room purposes, finishes or exact door swings. The clipped inner wall is an option if later supported by a set view. |
| West bank, DESK-L | Four upright centres at X ≈ −6.66 and Z −6.89, −5.62, −4.32, −3.03 for assumed centre Y 1.223 | Pitch 1.29. In the nearer positive-Z run, foreground panels hide much of the furniture. No count from that side of the model. |

The deterministic 512 perturbations vary the principal point by up to 50 px per axis, rim corners by 5 px (12 at the blurred corner), seam picks by 4 px, other architectural picks by 5 px, monitor picks by 3 px and monitor height by 0.22 m. The 5th to 95th percentile spans are X −6.85 to −6.47 for the row and 1.25–1.32 m for pitch. These express sensitivity to the chosen perturbations. They exclude lens distortion, changes in set dressing, scale bias, nonparallel model boards and wrong landmark assignments.

## How many desks fit the set photographs?

1. In DESK22 (2500 × 1668), read the near tabletop edge at x 780, 870, 1023, 1252 and 1696. Independently follow the legs down to x 785, 874, 1027, 1258 and 1680. Equal intervals project to a cross-ratio of 4/3 for successive groups of four points. The top gives 1.285 and 1.359, the feet 1.284 and 1.347. A one-dimensional perspective fit to five equally spaced boundaries gives horizontal RMS error of 3.1 and 3.6 px respectively. This tests the four bays without relying on a lens or a guessed human height.
2. Four casings on this run are centred near x 902, 1096, 1227 and 1697. The farther run has separable forms near x 581, 634 and 704. A count of three visible forms alone would miss the possible overlap. No chair parts, reflections or six sloping units at the far right were counted as desks.
3. In ART15 (2400 × 1601), the view changes sides. At x 511 and 300 the nearest clear housings present a face and back. A further face is cut off at the left edge. The fourth place would be farther outside the image. Alternating the operators from the glass side on the innermost positive-Z station and the wall side on the innermost negative-Z station accounts for this reversal.

### Joint tabletop fit

Fit two pinhole cameras and a common X, pitch, width and two independent inner ends. Use the near frame edges and feet in DESK22, the opposite tabletop ends, and ART15 leg and tabletop junctions. Architectural picks carry 0.55 times the coordinate weight of table picks. The cost uses a soft L1 loss with a 16 px transition. The starting 0.944 m desk width and X −6.51 have weak penalties. Removing both changes pitch by under 0.001 m. The four-per-run interpretation is an input to this joint fit, checked separately by the five boundaries and model frames above.

| Parameter | Fitted estimate |
| --- | --- |
| Common X, width and pitch | −6.73, 0.92 and 1.28 m |
| Near row, from the aisle out | Z +2.28, +3.56, +4.84, +6.11 m |
| Far row, from the aisle out | Z −2.59, −3.87, −5.15, −6.43 m |
| Aisle along Z | 3.59 m between −1.95 and +1.64 m |
| Median / maximum frame error | DESK22 9.7 / 22.5 px. ART15 6.8 / 9.6 px |
| Median / maximum architectural error | DESK22 10.3 / 52.0 px. ART15 32.2 / 42.4 px |

Changing the assumed tabletop height from 0.74 to 0.81 m changes fitted pitch from 1.24 to 1.32 m. Forcing the previous 1.64 m pitch **on four modules** raises the same robust objective from 2,379 to 5,892. The model's far bank sits roughly 0.45 m farther toward −Z than the paired set estimate. The two agree more closely about spacing than absolute ends. Prioritize the set for placement, and allow clearance to the central wall and chairs. These camera fits serve the measurement only.

### Checks outside the tabletop fit

* Monitor centres were excluded from the objective. Trialling a 0.12 m offset toward the back of alternating tables projects the DESK22 near casings to x 909, 1103, 1231 and 1666. The far pair at x 637 and 641 overlap between the outer projections at x 709 and 585. ART15 projects the near row to x 507, 300, 2 and −352. The offset was explored visually. Overlap is plausible and the second middle casing is inferred. The opposite row in ART15 is partly obscured by glazing, with discrepancies of several tens of pixels. Heights, rear cable routes and every seat position cannot be resolved from this test.
* On X −3.375, projecting the ART15 fitting pair at x 1290 and 1383 to Y 2.55 gives Z −1.19 and −2.29. The weaker DESK22 seam picks at x 1156 and 1226 give Z −2.38 and −1.31. Their midpoints agree in sign with MODEL10. Place both core openings toward negative Z. The photographed fittings need not coincide with the edges of the clear passage, and aligned door centres remain an implementation choice.
