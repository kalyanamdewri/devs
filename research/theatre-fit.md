# How wide is the visualization chamber?

**The screen has a documented size. The room has no established width.** The practical surface was 16 by 8 ft, or 4.8768 × 2.4384 m, according to [Andrew Whitehurst’s production account](https://beforesandafters.com/2020/05/20/behind-the-vfx-of-devs/). A frontal still gives a useful ratio for the seating. The centres of the two silhouettes are separated by about half the width of the screen in that picture. Repositioning the chairs brings their projected separation down from 1,919 to 838 px at the same lens, against roughly 832 px measured.

## What the text adds

The [reading ledger](reading.json) uses line numbers in the indexed edition, including headings and blanks. E4 1883–1888, 2219–2222 and 2229 support the possibility of other people entering and multiple listeners. They do not locate a door or give a seat count. The invitation to sit in E4 2278–2282 belongs to another setting. E8 4418–4424 supports sitting for a demonstration. E8 4543–4549 distinguishes the visualization chamber from the place being displayed. A cabin image on the screen therefore gives no physical line of sight from the chairs to the transport. E7 3818–3833 supports a temporal offset, with no stated viewing angle. See [screen behavior](screen-reading.md) for the other episodes.

The [still ledger](shots.json) identifies the front view PROJ07, side view PROJ00, close projection PROJ01 and backlit photograph VIS01. Only the first two have useful screen boundaries. The front view establishes at least two places for viewers in that setup. Neither the silhouettes nor the text settles total capacity, chair shape or the presence of further rows.

## Two lenses on one surface

The [calculation](../scripts/theatre-fit.py) uses the screen dimensions above, the same 26 mm return toward the audience at both sides and the current [room coordinates](world.json). Each point on an edge is compared to the nearest point on that projected boundary. The checks reserve every third pick starting at index one on each edge. These are within-image consistency checks. Neighbouring pixels are correlated. Errors refer to the source canvases and do not score the picture content.

| Camera | Eye and target in metres, vertical field | Fitted RMS | Reserved RMS |
| --- | --- | ---: | ---: |
| Prior rear lens on PROJ07 | (6.56, 1.11, −3.59) to (6.56, 1.414, −9.45), 31° | 83.45 px | 82.37 px |
| Current rear lens on PROJ07 | (6.68, 1.35, −3.59) to (6.516, 1.562, −9.45), 27.6202° | 11.38 px | 12.21 px |
| Current side lens on PROJ00 | (4, 1.45137, −6.05238) to (6.06559, 1.4136, −9.45), 39.16688° | 2.28 px | 1.93 px |

PROJ07 uses rows 4–943 of the 1,880 × 962 file. The 2:1 crop stays inside the picture and avoids an extra dark strip at the bottom. The rear fit has 47 picks plus 24 reserved points. The low inspection eye shows the tops of the empty backs. They can hide the lower hem. The optional upper and side overlay omits the bottom edge, leaving 37 picks and 19 checks at 9.52 and 9.76 px RMS. Both views of the numbers use the same fitted camera. A standing eye at Y 1.58 and Z −3.76 clears the wall collision margin and gets 11.89 px across the full set of rear checks. It loses the empty chair backs below the picture.

PROJ00 uses 1,250 × 834, 31 picks and 15 checks. The left edge is missing in the still. The unconstrained optimum on the three visible edges placed the eye at the search boundary X 3.71. Its initial browser render exposed a narrow vertical strip along the left. The projected strip was 27–31 px wide. Selecting X 4 moves that edge 12–16 px outside the picture, with only 0.04 px change in reserved RMS. A seated first-person viewpoint and this side inspection angle serve different purposes.

## Why the curve remains tentative

At the centre the front image is about 868 px tall. Near the outer edges it falls to about 820–825 px. A simple pinhole fit to that picture alone favours pushing the edges roughly 298 mm **away** from the camera. Applied to the side angle with its own refitted camera, this gives 6.12 px reserved error. A flat screen gives 1.86 px at that angle and the 26 mm return gives 1.89 px before adjusting the crop. The side view alone prefers about 15 mm toward the audience.

Allowing a single radial lens term with the installed shape lowers the front error to 3.69 px. A flat panel and radial term achieve 3.53 px. The radial factor is 1 + k r² with radius in half-image widths. This is a diagnostic for one possible image distortion. No lens calibration, perspective correction metadata or screen survey establishes the cause. A large physical bend would harm the side match. Keep the shallow return provisional and leave the walkthrough lens free of this effect.

## The two chairs

At mid-height PROJ07 spans roughly x 149 to 1,796. The two foreground centres are near x 513 and 1,345. Their spacing is imprecise because hair, clothing and posture affect each outline. Compare these estimates to the horizontal projection of the two sitting axes at Y 1.22. The camera's X position and the row placement were chosen with those silhouettes in mind. That makes their close match part of the fit.

| Layout at the current rear lens | Centre spacing | Row Z | Separation in the picture |
| --- | ---: | ---: | ---: |
| Earlier chairs | 2.08 m | −5.52 | 1,919 px |
| Move together only | 1.18 m | −5.52 | 1,089 px |
| Move together and forward | 1.18 m | −6.14 | 838 px |

With their original lens the earlier chairs give 1,696 px. In the revised arrangement the axes project at x 511 and 1,350. A purely illustrative 170–210 mm wide shape at each head position spans 119–151 px. No performer height or width sets the scale. The two existing 1.15 m wide collision shells leave a 30 mm joint. Use the outside aisles for access.

The new sitting datum is Z −6.285, 2.955 m in front of the central plane. Sliding the rear inspection lens from Z −3.54 to −4.50, retaining the 1.18 m pitch and matching the same separation, gives inferred distances of 2.96 to 2.46 m. The reserved screen error varies by less than a pixel over that sweep. Moving the chairs and changing the pitch can compensate for each other. The 2.955 m choice preserves useful circulation and thickness for the backs.

At the seated camera's 129 mm forward offset the horizontal screen angle changes from 67.72° to 80.67°. The new 0.12 radian upward aim needs at least 50.24° of vertical field to include the nearest top corner and about 132.60° at 344 × 882 to include both sides. The [first-person tests](../tests/seated-view.test.ts) check the live seated camera with controls open and closed. The [transfer logic](../src/systems/seating.ts) checks real approach paths.

## The surrounding bay

The [maquette reading](maquette.md) finds a clipped corner in the adopted northeast bay. Its three visible upper facets measure 3.06, 2.78 and 2.75 m under that calibration. No one facet can carry the full documented screen flush. That limits a literal interpretation of the model. The side returns, wall orientation, projection enclosure and door position remain estimates.

The browser uses a 6.425 m square structural bay, floor at Y 0 and ceiling at Y 3.46 before the acoustic lining. The image runs from Y 0.3808 to 2.8192, leaving 0.6408 m to that ceiling. The screen's 2.4384 m height is a lower bound on room height. The photographs give no upper bound. The dark band below the side view alone cannot calibrate a floor joint. A reverse angle linking the screen to the seating, doorway and aisle would best separate these alternatives.

## Reproduction

Run from the repository root after refreshing the plans. The [output](theatre-fit.json) contains camera poses, crop-relative measurements and model coordinates, fits, independent pose alternatives, and the active and historical seating calculations. The final entries of each point array hold its reserved checks.

```sh
npm run plans
.venv/bin/python -B scripts/theatre-fit.py > research/theatre-fit.json
```
