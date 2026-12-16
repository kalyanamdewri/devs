# Two crossings at the same dock

**Keep the short glass car for ordinary travel.** [C02 in the stills ledger](shots.json) is a published FX / DNEG composite from S3, `devs108_064_8200_comp.jpg`. It shows a second arrangement. The [diagonal comparison](diagonal.md) can test the stationary architecture even though the crossing differs.

## What changes

In C02 a continuous walkway reaches from the wall opening to the cube. Two sets of diagonals meet at hubs near (528, 629) and (886, 628) in the 2500 × 1250 image. The rods end at fittings on the top and bottom rails. The translucent side bows between them and blurs the figure behind it. These details support a full span. Reflections alone would struggle to explain the matching joints.

C07 and VP02 show wall relief through the gaps at both ends of a short car. POD-B/C place it near the outer portal and POD-A/D near the inner one. Its clear side, sloped outer cheek, upright inner end and thin deck recur. DIM-POD gives a nominal 12 ft practical envelope. CON3 is a design render with handrails. VP03 shows a stage support **below** the car. Neither explains the two Xs across the side of C02.

An exceptional crossing is plausible. The [E8 reading](sensory-reading.md) separates a preview warning at lines 4456–4459 from a later alarm. Lines 4521–4536 discuss [capsule support](room-reading.md). The text does not identify the braced span, its purpose, how it deploys or which lines accompany the still. Calling it a rescue bridge would be speculation.

## What carries across

- **Glass.** POD-B and POD-D show a displaced repeat of the divided header. C09 preserves the gold relief through overlapping panes and shows short green reflections on the deck. The dark figure in the side window in C07 could be a reflection. Its identity is uncertain.
- **Overhead.** C07 shows two bright faces pointing inward from opposite ends. VP02 resolves the divided header at the outer end and POD-A the inner one. C08 shows dark recesses with small coloured lights above and below the fixed gate. A broad luminous ceiling has little support.
- **Below.** A short white streak sits below the inner sill in C02, C07, VP02 and POD-A/C. In C07 it runs near x 1528–1625, row 844. In POD-A it remains under the dock around x 1700–1863, row 849, despite a different car position. A glint or a recessed light could account for it. The underside of the car stays dark.

The [moving car](../output/playwright/views/diagonal.jpg) now catches a faint repeat of the divided header on the side glass. The [optics](../src/visual/cabin-optics.ts) use the positions of the eye and the ends of the car. A short streak stays with the dock. The deck receives a localized glint. These are approximations to reflected light. In [side view](../output/playwright/views/suspension.jpg), both ends still clear the jambs.

## Compare from one camera

In the walk, press **G**, select **The two belts** and toggle **Braced crossing · C02**. The [second state](../output/playwright/views/span.jpg) uses the same world, angle and lens. Its bowed translucent cover and two sets of rods exchange places with the car in the inspector only. Try **E** over a fitting to identify it. Leaving the inspector restores the car and visitor at the same instant. There is no apparent deployment sequence in the supplied evidence, so the study is static.

The [measurement](span-fit.json) holds the chamber and the C02 lens fixed. It compares screen distances to six pin centres on three stations. The two hubs informed the first trial. They offer a separate check on shape, though they are not independent observations. Smaller errors indicate a closer projection onto this particular 2,500 × 1,250 image.

| Trial | Pin error, RMS px | Hub error, RMS px |
|---|---:|---:|
| Equal panels | 23.71 | 4.06 |
| Installed at three fitted stations | 3.61 | 9.34 |

The second trial favours the visible end fittings at both docks. It makes the centres a little worse. The model uses Z 10.65, 14.27 and 17.68 m, pin heights 0.285 and 3.065 m and a half-width of 1.70 m. Moving the visible side anywhere from 1.45 to 1.79 m off axis and adjusting those other positions gives substantially the same fit. Neither the other side nor the true width follows from this one image. The cover material and rail profiles are inferred.

Run `npm run research` followed by `.venv/bin/python scripts/span-fit.py | cmp - research/span-fit.json` with NumPy and SciPy installed. The [room guide](../reports/reading.html#view-span) separates the pins and hubs. The [automated checks](../tests/span.test.ts) exercise the geometry separately from the image measurements.
