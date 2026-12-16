# Diagonal view across the chamber

**C02 resolves the lamp count more strongly than the chamber depth.** The [published still](shots.json) shows nine bright squares from the central bay to the near corner on each exposed face, both above and below the occupied floor. The corresponding [cube tiles](../src/world/chamber.ts) are the fifth through thirteenth from the centre in each direction. The active model uses a 0.75 m pitch and places the bands 3 m above and below the cube centre. Those dimensions follow the fitted cube.

The [eight-yard clearance](room-reading.md) is measured between the central caps in the current model. Its **8.3647 m face gap** fits C02 more closely than the alternative 7.3152 m face gap with a centred lens. C02 alone cannot resolve the 89.7 mm difference from V2.

## How the estimate was checked

The [reproducible calculation](../scripts/diagonal.py) uses the 2500 × 1250 source and reports pixel distances at **1330 × 665** for comparison with [C07](clearance-fit.json). It uses the entire 2:1 composition. Only the fixed cube and surrounding planes enter the study.

The fit uses 16 lamp centres, four far cube corners, and the horizontal positions of three vertical edges. These are the two opposing outer wall seams and the near cut edge of the entrance. I reserved 31 other light centres, eight corners at the heads of openings, and both ends of the entrance edge. The last two points share the fitted horizontal constraint. These are checks within the image. The second angle, C07, supplies a separate observation.

Each row uses the same pinhole model with a centred lens, camera rotation including roll, and a 120 mm minimum setback from the walls. The solver minimises squared pixel errors. The table gives root mean square distances by group. Each vertical edge contributes one horizontal distance to the fit.

| Interpretation | Face gap in m | Fit | Reserved lamps | Opening heads | Entrance ends |
|---|---:|---:|---:|---:|---:|
| Alternative with eight yards between planes | 7.3152 | 29.8 | 22.2 | 21.2 | 69.2 |
| V2 | 8.2750 | 19.6 | 11.5 | 15.8 | 28.9 |
| Current, 7.3152 m between caps | 8.3647 | 19.0 | 10.5 | 15.5 | 26.1 |
| Gap fitted freely to C02 | 8.9117 | 17.3 | 6.2 | 14.5 | 13.4 |

## Why a single distance fails

Fitting only the cube, without confining the camera, puts the eye at (13.56, 1.70, 18.84). The eye lies 0.353 m beyond the present entrance wall, 0.443 m beyond V2 and 1.402 m beyond the alternative wall. With this camera the left seam and entrance imply gaps of 9.60 and 9.61 m. The right seam implies just 4.80 m. These incompatible numbers diagnose a perspective or correspondence problem.

The free centred solution still misses the right seam by 49.7 px. Downweighting large residuals moves the fitted gap to 9.39 m and increases that miss to 98.6 px. Allowing a horizontal optical-centre shift of up to 7% of frame width moves the estimate to 7.84 m at the shift limit. There is no camera metadata here to establish a crop or a shifted lens. Any of the frame-edge choices, optical model or assumed concentric geometry could contribute.

In [C07 with the cabin position fitted](clearance-fit.json), the six reserved points give 20.94 px for the alternative, 12.68 px for V2 and 11.74 px for the current gap. Its free estimate of 8.51 m is closer to the installed choice. Keep one layout and treat the endpoints of the spoken measurement as an interpretation.

## Camera for the browser

Use a level horizon, 2:1 frame, eye (12.2862, 1.6740, 17.7433), target (7.1265, 1.6983, 11.6297) and 73.6242° vertical field of view. This compromise clears the entrance wall by 0.7464 m. Reserved lamps differ by 10.57 px RMS. The two outer seams project 19.36 and 37.21 px to the right. This camera checks geometry and leaves the walkthrough in its ordinary operating state.

Run `python scripts/diagonal.py` with NumPy and SciPy after `npm run plans`. No reference images need to ship.
