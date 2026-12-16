# What the subtitles tell us about the building

**The dialogue gives a vacuum distance and leaves its endpoints open.** The pictures still have to establish the floor plan. The dialogue puts additional machinery above and below the central unit and draws attention to the tunnel acoustics. The two openings follow the set photos. The cabin sound is original.

The reading covers all 4,713 lines of the indexed English compilation. Line numbers count headings, blanks and sound cues from 1. Episodes start at 1, 647, 1229, 1827, 2480, 3003, 3724 and 4312. The file has no timecodes, camera directions or shot boundaries. Source IDs below refer to the [visual ledger](shots.json). Room names and coordinates are [project identifiers](../src/world/layout.ts).

## A section through the crossing

E1 272–283 gives the outside-to-inside order as lead shielding, concrete, gold mesh, vacuum, labs, then the core. Two lengths are stated. Only the concrete measurement explicitly concerns thickness. The lead and mesh gauges are unknown. The gold surface pattern still depends on C07. A verbal description of mesh cannot determine its visible relief.

| Quantity | [Model in metres](../src/world/plan.ts) | What fixes it |
|---|---|---|
| Inner cube | 20.25 across | C08 suggests a 6.75 central bay using the nominal 12 ft cabin in DIM-POD. This remains a perspective estimate. |
| Clear span below the centre | 8 yd × 0.9144 = 7.3152 | E1 gives the distance. The study uses the opposing cap faces as endpoints. |
| Face gap and chamber | 7.3152 + 0.8215 + 0.2280 = 8.3647. Half-span 10.125 + 8.3647 = 18.4897 | The existing caps project 0.8215 and 0.2280 into the gap. Concentric walls and equal face spacing on all sides remain assumptions. |
| Crossing | Gate planes at Z 18.3697 and 10.245. Cabin centre moves from 16.5409 to 12.0738. | Two 0.12 returns leave 8.1247 between gates. Subtract the 3.6576 cabin for 4.4671 of travel. The subtitles give no speed. |
| Concrete | 13 yd × 0.9144 = 11.8872 | E1. Shown as a nominal section constraint. The exterior still follows the photographed elevation. |

A vertical ray at X = Z = 0 between the [modeled field fittings](../src/world/chamber.ts) meets `FIELD-0-0-CAP` at Y −15.9482 and `NODE--100-cap` at −8.6330. That leaves 7.3152 clear. V2 had an 8.275 face gap. The alternative of putting eight yards between the bare planes would give a half-span of 17.4402 and leave only 6.2657 between these caps. The [C07 crossing fit](clearance-fit.json) and [C02 diagonal check](diagonal.md) favour a larger face gap. The extra decimal places reproduce the model arithmetic. They say nothing about photographic precision.

A uniform concrete envelope around the active chamber would reach ±30.3769 on X and Z before either metal layer. It needs 60.7538 across against the nominal 46.8 including fins, and a top at Y 32.0969 against the broad roof at 22.30 and narrow [ridge](flank-fit.md) at 26.10. The main rear wall is at Z −24.5. Only the narrower [rear return](../src/world/exterior.ts) projects farther. A proportionally larger facade can match the same camera views. Keeping the passage tied to the lab makes that enlarged version a worse fit at the entrance. See the [shell comparison](shell-check.md).

## Walk from the grove to the screen

| Area | What the text establishes | What remains a design choice |
|---|---|---|
| `GROVE`, `BUNKER` | E1 235–239, 445–448 indicate a view from an office toward someone walking from the hub. E3 1775–1797 gives reason to distrust recorded movement. | GR01–02 constrain the clearing. The timings in E1 459–475 cannot establish path length. The office ledge in E3 1616, 1654–1655 and E4 2034–2036 gives no floor count for the lab. |
| `ACCESS-READER`, `THRESHOLD` | E7 4283–4288 describes exceptional permission for an employee. The acoustic remark at 4049 and recollection at 4228–4233 identify a tunnel on the way in. | Locating that resonance between `DOOR-ENTRY` and `GATE-0` is plausible. The 7.4303 m passage length follows the two modeled endpoints. The exchange at 4291–4308 gives no turn angle or evidence of another corridor. |
| `POD`, `CUBE`, `LAB` | E1 289–295 and E4 1832–1859 support suspension, glass, backup power and little sense of outdoor time. E8 4521–4536 separately identifies capsule support. | C07–09 constrain the horizontal crossing and dock orientation. Neither the exceptional events in E8 nor the outside tremor give a normal transit sound or a location for backup equipment. |
| `WELL`, `INSTRUMENT` | E1 292–299 places more machinery above and below the central unit. E4 2197–2202 supports walking from a work position to the core. | ART13–15 support a glass sleeve inside a larger glazed enclosure. The 2.12 m sleeve width, side doors `DOOR-CORE-W` and `DOOR-CORE-E` and their offsets are fitted. No occupied extra storey, stair or lift follows from those lines. |
| `DESKS`, `BENCH` | E1 301–324, 345–352 support night work, interchangeable stations, shared code and self-cleanup. E4 2186–2199 gives a headphone-based task. | The internal access rule describes permission. Sliding glass can close between visits. DESK22 and BENCH constrain the furniture. The chair by a window in E2 977–985 belongs to another setting. |
| `WASHROOM`, `PANTRY` | A flush in E1 331–338 supports a functioning `WC-KEY`. SET-ROOMS confirms a washroom and refrigerated snacks. | The shared rear aisle, bay order, `BASIN` and three cooler positions are estimates. Domestic dialogue in E6 3154–3179 and E7 3777–3791 cannot specify the lab appliances. |
| `SCANNER` | SET-ROOMS identifies an inlaid table. E5 2793–2827 discusses sugar, a shell, a skull and a mouse, with uncertainty over gaps and reconstruction errors. | Associating those tests with this table is plausible. The dialogue supplies neither specimen scale nor a unit for the large number at 2802. E1 45–134 precedes recruitment and E5 2749–2786 is an academic setting. |
| `PROJECTOR`, `SCREEN` | E8 4417–4424 and 4543–4549 establish seated viewing and a visualization chamber distinct from the image. E6 3450–3472 and E7 4224–4254 deal with places accessed in the image. | DIM-SCR and PROJ07 support a 2:1 screen and two visible viewers. Total capacity and the northeast corner remain uncertain. The two doors are aligned at X 5.10 and separated by 6.75 m of east gallery in this model. The text gives no such alignment or distance. E8 4330–4334 gives no distance. The simulation at 4644–4654 adds no physical rooms. |

## Where the visible machine ends

E1 296–299 leaves the qubit count unstated. E2 1012–1025 poses a hypothetical capacity argument. Neither determines floor area. The question about telephone reception at E1 430–435 also leaves the utility layout open.

The [installed column](instrument-v2.md) runs from Y −0.49 to 4.01. The cube backers leave just 190 mm below and 110 mm above. The [well fittings](../src/world/well.ts) replace solid end caps with pierced `WELL-FOUNDATION` and `WELL-CROWN` plates, short stems, collars and four recessed banks at each end. Their geometry is inferred. They add no discs, connectors or lights to Artem's inventory.

[Node sightline checks](../tests/well-returns.test.ts) reach each bank from beside the glass. The upper plate hides the axial connection in ordinary views. Inspect from the side before inferring anything from the frontal lens. Better evidence would be a steep view into either reveal, a reverse view from the screen through its open door, and a continuous turn from the desk aisle toward the washroom.

See the [screen reading](screen-reading.md) and [sound reading](sensory-reading.md) for the original interactive interpretations.
