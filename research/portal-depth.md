# Where could a camera see the inner portal?

[Try four viewpoints](../reports/reading.html#view-berth) using **Compare four camera positions**. [Measurements](portal-depth.json) · [Window edges](through-window.json) · [Clearance past the bench](bench-reverse.md) · [Shot data](shots.json)

**The front pattern fits, but the overlapping windows suggest a deeper view.** A separate measurement of the frame around the machine favours almost the same lens as the windows, conditional on the present ceiling and well dimensions. In both cases the car itself would appear in the picture. Keep the frontal inspection angle and show the competing fits alongside it. The walk still uses a complete cabin and the same wall on all sides.

## What C08 shows

The 2,500 × 1,250 composite has several nested outlines. The first is the large square containing the lower and upper recesses. Inside it, the collar surrounds a double glass door. Farther in, dark and bright lines frame the machine. There are also two trapezoids of gold relief at the extreme left and right. The right one has a partial dark obstruction, which makes that edge a weaker measurement.

The [first solve](lens-fits.json) uses eight landmarks on the front and the collar and keeps a margin of 13 cm ahead of the parked car. Four other front marks test that placement. The [window test](through-window.json) then projects four edges through the two pairs of perpendicular openings. At 1,330 × 665 the left bright patch should be about 121 px wide. Only 66 px clear the two sets of jambs. This study uses the **original 2,500 px width** to avoid another resampling of the much smaller centre marks.

At the current camera, a hypothetical reveal widened by 20 cm per side at the back would admit about 176 px of a 227 px wide left patch. Even a sheet with no thickness or edge trims admits only 181 px. These two trials retain the outline and centre of the outer opening. Cutting back the reveals alone cannot reconcile that interpretation of the photograph.

## What if we ignore the side windows?

Keep the apparent size of the front face, direction and camera height. Vary only the eye's distance from the front plane and its corresponding focal length. Use two apparent heights and one width near the centre, with equal weights in original pixels. No window edge participates in this solve. The markings are small, softened by the glazing and partly obscured by the apparatus. The tentative assignments matter as much as pixel precision.

| Extent picked in C08 | Apparent length | Assumed feature in the model | Z suggested by this one length |
|---|---:|---|---:|
| Rows 502–770 | 268 px | Full 3.46 m occupied height at the nearer core partition at Z 3.375 | 16.09 m |
| Rows 529–745 | 216 px | Same height at the front of the instrument sleeve at Z 1.06 | 15.64 m |
| Columns 1,173–1,316 | 143 px | The two edges of the 2.12 m sleeve | 16.39 m |

These assignments are hypotheses. For example, the two horizontal light bars could be reflections of the base and head rather than the true boundaries. The script can check the picks against the strongest luminance changes in two strips on either side of the shaft. It checks the two upright locations on a lower band. Those checks confirm the presence of image edges. They cannot tell us their identity or depth.

| Fixed scene | Lens Z, m | Vertical field | Window edge RMS px | Three lengths RMS px | What gets in the way |
|---|---:|---:|---:|---:|---|
| [Clear gap](../output/playwright/portal-depth/gap.jpg) | 14.582 | 80.68° | 72.44 | 32.63 | Only the building |
| [Just inside](../output/playwright/portal-depth/glass.jpg) | 15.300 | 72.37° | 35.75 | 15.52 | A second glass meeting line and strong reflections |
| [Fit three lengths alone](../output/playwright/portal-depth/core.jpg) | 15.945 | 66.08° | 11.47 | 5.89 | Two near uprights and parts of the call boxes |
| [Fit four window edges alone](../output/playwright/portal-depth/sides.jpg) | 15.972 | 65.84° | 11.34 | 5.92 | Similar obstructions |

The two best-fitting lenses are 27 mm apart along Z in this model. They rely on the same photograph and the same assumed front scale. Agreement is encouraging, but it cannot establish a filming position to that precision. The numbers in the two error columns are different tests. The window values refer to rays that would clear both building openings **before** the cabin itself blocks any of them. The pictures show the actual occlusion.

## Can that lens see past the car?

When the car is parked at Z 16.5409, the inner end is at 14.7121. The sliding glass plane is at 14.8141 with joins at X ±0.75. At Z 15.300 the lens spans X −0.689 to +0.733 there. The first join centre enters the picture near Z 15.313, ignoring its thickness. At Z 15.945 the field spans −1.449 to +1.495. It cannot avoid the frame by a small lateral adjustment. These are constraints of the current door design, which is itself an interpretation of [several views](threshold-check.md).

Changing only the assumed ceiling to 3.20, 3.46, 3.70 and 3.90 m gives Z 16.67, 15.95, 15.39 and 15.00 m. A broader grid varies the two depths, ceiling and picks. Out of 144 deliberately chosen settings, three admit an enclosure fit ahead of the car and 51 admit a fit ahead of the first join. These are sensitivity tests. The settings have no probability weights. The [data](portal-depth.json) records their ranges.

The composite could have used an unobstructed virtual camera. The actual car position and any assembly change between views are unknown. No indexed line identifies this camera. An image showing the cabin, both windows and the edge of the instrument surround together would be more useful than further adjustment to one image.

## Reproduction

Run from the project root. The first command requires NumPy and SciPy. Add `--source` to check the original file with Pillow if the private reference cache is present.

```sh
.venv/bin/python -B scripts/portal-depth.py | cmp - research/portal-depth.json
```

After `npm run build` and `npm run capture`, keep the dev server running on 5178 and run `npm run reading:depth`, then `npm run reading:report`. The [optical fixture](../scripts/portal-depth.mjs) records four additional 1,330 × 665 WebGL renders in High. They come from the development harness with the parked car, shared scene sources and frozen time. The [diagnostic manifest](../output/playwright/portal-depth/manifest.json) records the reference build, camera settings, input hashes and render hashes. These are distinct from the 47 production captures and do not increase the number of production references.
