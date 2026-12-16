# Geometry and survey
One metre per unit, Y up. The computer axis intersects the finished floor at (0,0,0). Walk north along −Z from the grove. Coordinates and technical labels are local to this study. See [plan.ts](../src/world/plan.ts). No site survey or full construction blueprint is available.

## Anchors
- [Artem](https://www.artem.com/projects/devs-quantum-computer) specifies 4.5 m overall. [Mark Digby](https://www.motionpictures.org/2020/05/devs-production-designer-embellishes-big-tech-aesthetic-in-alex-garlands-gorgeous-beguiling-series/) gives about five feet in diameter and a 12-foot glass cube. The two stage trolley elevations in that interview conflict and do not size the chamber.
- ART13 and ART15 constrain a roughly 2.0–2.3 m glass well. The combined visible and concealed height fits a base 0.49 m below floor, within a 0.34–0.64 m estimate. The cross-tiled well and larger room are separate. The practical optical axis remains continuous across the two docks.
- [Andrew Whitehurst](https://beforesandafters.com/2020/05/20/behind-the-vfx-of-devs/) describes an eight-by-sixteen-foot projection surface. This fixes its 2:1 aspect ratio, independent of the monitor or browser shape.
- In the frontal DNEG composite C08 the square collar spans approximately 210 of 390 pixels across the central opening. Roughly matching the collar to the 3.66 m prop and allowing for perspective suggests about 6–7.5 m for the middle third. We use 6.75 m and a 20.25 m cube. The C07 perspective suggests roughly 7–10 m between flat faces. E1 lines 272–283 supply an eight-yard interval without naming the endpoints. [Comparison of seven fits](clearance-fit.json) and the [section study](room-reading.md) favor preserving a 7.3152 m clear span between the fixed fittings directly below the axis, giving 8.3647 m between flat faces. This interpretation is an inference.
- Across GR02, the projected facade spans roughly 2.4 times its visible height, with a recess spanning about one quarter its width. Wall taper and elevated perspective complicate a metric reading. Working exterior width 46.8 m (43–52), clearance 22.3 m (20–24), lip Z 29.5. The below-grade chamber extends to −16.7697 m. GR07/10 show a folded, reflective roof.
- MODEL10 identifies three-by-three planning, side rows of computers, a central square with a gridded perimeter, a faceted corner room, a curved service core and a separate enclosed corner. Rotate the photographed maquette so its right side, nearest the loose lift model, is +Z. The projection space, support rooms and scanner assignments need cross-checks. Do not treat a removable studio roof or its clear supports as final geometry.

## Drawings
All three drawings come from [plans.ts](../scripts/plans.ts). Run `npm run plans` to regenerate them and the [machine-readable room, door, contact and camera inventory](world.json). The large plan covers the occupied floor. Its inset shows the approach and the red section line. The section abstracts the rear cutouts, disc stack and service volumes. The connections drawing describes gameplay access.

![Occupied floor and approach](plan.svg)
![Vertical cut along the carrier axis](section.svg)
![Room connections](adjacency.svg)

## Implemented working dimensions

| ID | Geometry in this study, m | Range or evidence | Confidence |
|---|---|---|---|
| GROVE | Spawn Z 103.5, walkable half width 5.6, rear stop 117.5 | GR08 and GR09 constrain the path. [Six forest placements](clearing-fit.json) tested from 54 to 78 m. Adopt 74 m to open the views in GR02H and the bunker study | Low |
| BUNKER | Lip Z 29.5, width 46.8, broad roof Y 22.30, ridge 26.10, rear wall Z −24.5 | GR02 and [two obliques](flank-fit.md). Seven fins and six intervals are supported. The 8.5% rear grade is inferred. Width includes fins. Continuous side walls span 40.08. Spine and rear return extend past the stated roof and back | Medium |
| DOOR-ENTRY | Recess 3.70, outer opening 11.20 × 5.26, narrowest lining 2.0 × 2.70 | GR01/02, FX27 and VIS03. Recess 3–5. Passage 1.8–2.3 | Medium |
| THRESHOLD | Entrance tunnel width 3.90, height 3.58, length 7.4303 | C09, FX33, VIS03 and T7-TUNNEL. Length 5–10. [Alternating lamps](tunnel-fit.md) and five stepped returns are fitted | Medium |
| CHAMBER | 36.9794 on each axis, centre Y 1.72 | T1-GAP, C02, C07 and FXU07. 33–42 span. Lower and upper planes inferred | Low to medium |
| CUBE | 20.25, three 6.75 bays per side, 0.32 shell depth | C07, C08 and MODEL10. 18–22.5 overall, 0.18–0.45 return | Medium |
| POD, GATE-0, GATE-1 | 3.6576 plan. 1.94 opening, 1.50 between glass lines. Roof glass Y 3.273, trim 3.29. Clear cabin opening 2.79, dock gate 3.02. Deck between gates Z 18.3697 and 10.245. Cabin centre Z 16.5409 to 12.0738 | DIM-POD, C07–09 and POD-A/B. [Outer dock detail](threshold-check.md). Treat 12 ft as nominal for the whole assembly. 3.45–3.8 envelope | Medium |
| SPAN | In G only. Two braced bays on each side, half-width 1.70 and common hub Y 1.675. Three attachment lines at Z 10.65, 14.27, 17.68 | [C02](crossing-variants.md). Half widths 1.45–1.79 tested. The long outline is visible. The far side, material and purpose are inferred | Medium outline, low width |
| LAB | 19.60 clear across, 3.46 ceiling, 1.125 tile | DESK22, ART15. Ceiling 3.2–3.9. Tile count estimated | Medium |
| DESKS | Two banks of four at X −6.70. Seat axes at ∣Z∣ 2.44, 3.76, 5.08 and 6.40. Frame pitch 1.32. Cross aisle 3.56 | DESK22, MODEL10 and ART15. The independent [perspective check](maquette.md) gives 1.24–1.32 for the reference pitch under the tested desk heights. [Alternative fits](desk-fit.json) include a longer 1.55 hypothesis | Medium near, lower far |
| STANDS | Two runs at X 7.34. First case Z −1.340, pitch 0.520, second run after 0.079 extra. [Two views](case-fit.md) support a centred arrangement. Tops Y 1.47 | DESK22, ART14. Likely X 6–8.6, pitch 0.50–0.72, top 1.3–1.6. Low frames at Z −9.214 | Medium for the six profiles, low for positions |
| BENCH | Southeast, centre X 7.153, Z 6.75. Length 3.816 on X. Seat Y 0.4605 | [BENCH](bench-alternatives.md). Length 2.6–4.1. A shorter seat or different orientation can also fit | Low |
| WELL, INSTRUMENT | Outer glass 6.75 square, inner well 2.12 square, column Y −0.49 to 4.01 | ART13/15, CORE14, ART-FAB. Inner glass 2.0–2.3 | High overall prop height, lower for clearances |
| PROJECTOR | 6.425 square structural bay with textile returns. Active rectangle 4.8768 × 2.4384 on Z −9.24. Reference eye datum Y 1.22, Z −6.285. Chair pitch 1.18 | DIM-SCR and PROJ00/07. Set screen 16 by 8 ft. [Seated datum](theatre-fit.md) 2.955. Changing only the rear camera distance and fitting the axes gives 2.46–2.96 | High ratio, low door location |
| SCANNER, PANTRY, WASHROOM | Inlaid table 2.65 × 1.48 at X 5.55 and Z 8.76. Rear bays 3.375 × 3.33 each | SET-ROOMS and MODEL10. Table length 2–3.3. Room assignments estimated | Low |

The range column records plausible design alternatives to the chosen dimensions. It has no statistical meaning. No performer height is used to scale the building. Projection and cabin values are unit conversions. The extra decimal places keep joins coincident in the generated meshes.

## Spatial decisions
- Across the axis, the reader is at +X and Z 26.89. After access, walk between two ornaments toward GATE-0. The cabin glides along −Z toward GATE-1. Its floor extends to each landing. No character-sized bridge spans the void.
- Enter the main open aisle facing the computer. Turn west for DESKS, east for SCANNER. Glass partitions enclose the core at X and Z ±3.375. Both side doors open near the rear of the well at Z −1.63. [Three views](maquette.md) support the shared end. The exact offset, width and automatic motion remain estimates. The central glass case stops further walking.
- The rightward path from SCANNER to PROJECTOR remains clear on X 5.10. Equipment is visible behind the core in both directions of the desk comparison. Two bare frames sit below the smaller openings at the north end. The bench shares the southeast bay with the scan table. The earlier southwest interpretation misses the near end by 735 px in BENCH. The [opposite view](bench-reverse.md) also constrains the table, which has to clear the light through two windows in C08. The red enclosure return is on the desk side of the southwest glass pier.
- The closed, faceted corner of MODEL10 suggests the screen enclosure. Its door was placed along the south wall of the northeast bay, displaced from the screen axis. Two short diagonals conceal the front corners. The two most ambiguous connections are the washroom and coolers along the rear aisle.
- The shell uses real 2.25 and 0.75 openings around a 6.75 centre. Smaller inlays belong to the tile material. C08 supports offset upper controls, a pair of lower radial forms and a split sliding leaf. The pattern on the three unseen sides, top and bottom follows these visible intervals.
- Hidden plinths and voids are sealed. Use the inspector to see below or above the working floor. Access through those regions would be conjectural.


## Conflicting dimensions

The [section](room-reading.md) treats the spoken 13 yards of concrete as a design constraint. A concentric enclosure of that thickness needs 60.7538 m across, even before the metal layers. The [shell study](shell-check.md) compares that result with the portal and walls. The walk keeps the same continuous approach at the occupied level. M opens the plan, with the two interpretations available under Section.

## Working clearances

[Plan constants](../src/world/plan.ts) place a workstation seat axis 1.11 m from the desk centre. The input tray and pad centres sit 351 mm toward the operator, with the pad 301 mm to the right. The slotted light returns share the [1.125 m grid](../src/world/well.ts) at the inner well. See [the optical study](optics-v2.md#the-two-returns-around-the-shaft) and [seating notes](furniture-v2.md#using-a-station) for what was inferred.
