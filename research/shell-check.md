# Can the spoken concrete thickness fit the bunker?

**Keep the exterior and show the 13-yard shell as a separate section study.** A full uniform shell protrudes through the present walls and roof. Enlarging the exterior can preserve its silhouette. The problem then shifts to the size of the practical entrance and its connection to the cabin.

## What fits behind the visible walls

E1 lines 272–283 give 13 yards of concrete and 8 yards of vacuum. The [active study](room-reading.md) measures the latter between the central caps. That gives 8.3647 m between the bare faces. Applying the concrete uniformly around the [20.25 m inner cube](layout.md) and its chamber puts the outer surface at 10.125 + 8.3647 + 11.8872 = **30.3769 m from the centre**. The calculation leaves both metal thicknesses at zero to give the smaller envelope. It assumes horizontal entry at the occupied floor and a cube centre 1.72 m above that floor.

| Datum in the [exterior model](../src/world/exterior.ts) | Installed | Needed | Consequence |
|---|---:|---:|---|
| Width across broad side walls | 40.08 m | 60.7538 m | Missing 10.3369 m on each side. Even the flared outline is only about 46.8 m. |
| Broad roof elevation | 22.30 m | 32.0969 m | Missing 9.7969 m. The narrow spine reaches a nominal 26.10 m. |
| Rear wall distance from the axis | 24.50 m | 30.3769 m | Missing 5.8769 m. The projecting return covers only part of the wall. |
| Front face distance from the axis | 29.50 m | 30.3769 m | Missing 0.8769 m. The door itself sits 3.70 m farther in. |

The wall width uses the generous full-width rear block. At the fluted end it reduces to about 38.58 m between the outer backing faces. Hiding the bottom underground solves only the lower face. Lowering the entire chamber would still leave the width conflict and would change the level approach. Even the low end of the inferred 18–22.5 m cube range needs 58.5038 m across. At the high end it needs 63.0038 m.

**Alternative endpoints.** Measuring eight yards directly between the bare faces gives a 29.3274 m half-span including concrete, a width of 58.6548 m and roof at Y 31.0474 m. Its front face falls just 0.1726 m short of the facade datum. The side and roof conflicts remain.

**Source conflict.** Adam Rogers's [WIRED set visit, S10](sources.json) describes 12 **feet** of concrete in its story summary. Substituting that for the spoken 13 **yards** around the active chamber gives a 44.2946 m envelope and roof at 23.8673 m, still wider and taller than the continuous shell. The article gives no survey for this figure. Retain the dialogue for the fictional specification and keep the two readings separate.

## Test the entrance at the same time as the roof

The [GR01 plate and GR02 composite](shots.json) show the same practical entrance. They count as one camera. At 1170 × 585 the smaller frame in GR02 spans approximately x 570–602 and y 318–350. Edge placement, dark trim and the sill allow roughly three pixels of uncertainty in each span. The [grove study](grove.md) records about 34 × 33 px. This measurement concerns the full illuminated frame around the passage. The 2 m moving doorway is inside it.

I left that frame out of the fit, then projected the [3.90 × 3.58 m housing](../src/world/plan.ts) at its actual setback. The passage has that clear section near the berth. The final 3.45 m of stepped lining narrow to 2.00 × 2.70 m inside the housing. See [both tunnel views](tunnel-fit.md). The frame has no independent survey.

| Candidate | Change to the exterior | Predicted frame in GR02 | Passage to outer gate |
|---|---|---:|---:|
| Installed | Current wall positions | 34.0 × 30.6 px | 7.43 m |
| Similar, passage held fixed | Uniform 1.5158× enlargement around the floor origin | 22.4 × 20.1 px | 20.74 m |
| Flush, passage held fixed | Fit the continuous body to the required width, roof and depth. Scale X, Y, Z by 1.5158, 1.4393, 1.2078 and centre the body on Z. | 22.3 × 19.7 px | 12.01 m |

**The absolute size is ambiguous.** Multiplying every exterior point and the camera position by the same factor preserves every projected point. Enlarging the frame too would give the original picture with a 5.91 × 5.43 m opening. That option would require a wider passage or a transition to the existing dock. Neither transition nor passage length is established by the subtitles. The tabulated lengths depend on the candidate's placement along Z.

Excluding the four outer recess picks as well changes the installed prediction to 34.3 × 30.7 px. The [existing front camera](lens-fits.json) gives 34.0 × 30.2 px. Using the smallest proposed cube, enlarging the exterior proportionally and allowing a 10% larger passage still gives only 25.6 × 23.0 px. The 10% allowance tests sensitivity and carries no measured confidence.

## Independent angles and limits

Each candidate uses one geometry across all three [views](shots.json). The solver refits camera position, yaw, pitch, roll and vertical field of view for each image. It uses a centred perspective lens, lower weights at uncertain edges and a robust loss. The entries below are unweighted median and root mean square landmark distances in native pixels. Compare within each row.

| Reference | Landmarks | Installed or proportional | Flush |
|---|---:|---:|---:|
| GR02 front, 1170 × 585 | 16 | 4.5 / 5.5 | 3.2 / 4.3 |
| GR07 rear, 1400 × 691 | 15 | 2.4 / 3.6 | 4.9 / 5.9 |
| GR10 oblique, 2554 × 1246 | 15 | 7.2 / 13.6 | 17.3 / 33.0 |

The front admits both silhouettes. The rear and oblique views favour the installed roof, sloping return and ground profile. Earlier, the oblique test gave 76.7 px RMS with the older return. Refitting the camera alone did not resolve that disagreement. The [joint study](flank-fit.md) also checks the fin spacing. Its main comparison uses unrolled, playable views constrained by the trees and a different selection of points. Here all three diagnostic lenses may roll by up to 3° and move outside the clearing. Small errors here do not guarantee a clear line of sight through the forest.

One attempted independent calibration failed. In [S5](sources.json), Andrew Whitehurst recalls roughly three-foot temporary blue screens. The blue band on GR01 spans 11–13 pixels in nine samples, counting rows where blue exceeds both other channels by over 20 on a 0–255 scale. At the presumed facade plane, a three-foot strip projects to about 8 px today and 5.2 px in the enlarged study. Unknown placement, approximate height and overlap at the grass make this a weak ruler. The screen predates the final buttresses.

Run `python scripts/shell-check.py` from the project root with NumPy and SciPy. Add `--alternative` to measure eight yards between planes. The [script](../scripts/shell-check.py) includes all picks and reads the local dimension and lens ledgers. Optional `--plate` uses Pillow and the fingerprinted local GR01 file for the blue band check. It writes no images or scene changes.
