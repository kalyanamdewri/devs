# Which way does the bench face?

**The strongest working placement is the southeast corner, long axis along X, under the east opening.** The end of the bench now falls 2.5 pixels left of the observed centre on a 1,600 pixel photograph. [The earlier position](bench-axis.md) missed by 735 pixels. This resolves a visible framing error. The chosen room, bench length and placement of the scanning table remain inferences.

[Source ledger](shots.json) · [Measurement data](bench-alternatives.json) · [Reproducible fit](../scripts/bench-alternatives.py) · [Maquette study](maquette.md) · [Dialogue evidence](room-reading.md)

## What fixes the direction

The Sony production photograph `BENCH` shows a small square opening to the left of a larger one. Both have visible left returns. The plinth shows a relatively short end, and the long illuminated edge runs up and right in the image. These three features constrain the direction much more than the base width alone. The crew, camera equipment and dark foreground crop limit what can be inferred about the rest of the room. A subtitle reference to a chair by a window in another setting supplies no location for this object.

The [camera study](../scripts/bench-alternatives.py) measures 12 positions on the inner opening edges, six on the deeper returns, four front corners, two lower corners in shadow and eight locations along seat edges. Four further locations along the same seams stay out of the fit. They test interpolation on one photograph. They provide no independent second view. The original is 1,600 × 900. The upper bar transitions around rows 47–49 and the lower around 850–852. The illustrated guide keeps rows 50–849, so subtract 50 from native y.

| Measure in native pixels | Source | Previous lens and seat | Installed lens and seat |
| --- | ---: | ---: | ---: |
| Near plinth centre x | 1,187.5 | 452.6 | 1,185.0 |
| Near plinth width | 367 | 378 | 369.5 |
| Five rough opening landmarks, RMS error | — | 7.22 | 5.19 |
| Four near corners, RMS error | — | 733.29 | 7.57 |

The guide shows 12 normal distances to the inner edges and four corner distances, together 8.93 px RMS. The four reserved seam samples give 5.13 px RMS. The projected large sill near x 1,424 is still 19 px high. At the right end the metal base projects about 12 px high. The projected face has too little slope. Both the new lens and the new placement used absolute bench coordinates during fitting, unlike the earlier withheld-centre check. These are image residuals on different fits, never a measure of overall accuracy.

In the local coordinates, **u** increases to the right along the wall from the small opening. **d** increases from the wall toward the eye. With fixed furniture dimensions, fitting the camera, axis and footprint gives u = 2.23 m at the near end and a 0.1° turn from perpendicular. The large opening is centred at u = 2.25. That solution presses the far end against the 55 mm minimum clearance used in the study. It offers too little room to walk around the far end. Keeping a level camera roll and placing the bench on the opening axis allows a larger gap.

| Installed item | World coordinates in metres |
| --- | --- |
| Bench centre and size | X 7.153, Z 6.750. Visible length 3.816, width 0.844, top Y 0.4605 |
| Observer in the approach gallery | Eye (−3.0081, 1.4148, 7.7398), aim (4.7822, 1.0370, 5.9600), vertical field 12.531°, aspect 2 |
| Partition and table | West glass door X 3.375, Z 5.70. Scanner X 5.55, Z 8.76 |

The observer is 0.568 m to the right of the bench’s right side in this view. Projecting the left jamb returns gives widths of 28.0 and 17.1 px, against about 31 and 17 px observed. The small upper return projects to 5.4 px against approximately 11. The narrow upright near x 1,408, rows 740–849, is unresolved. The right supports project near x 1,341 at rows 801–882 and x 1,420 at rows 660–719. The stroke alone cannot locate a leg or justify adding another one.

## Changing the room or the assumptions

An unconstrained image fit can move the eye outside the facility or place a desk between the camera and the seat. The study checks these separately. Swapping the apparent long and short sides gives 185 px of front-corner error. Trying the earlier seat in place from the westward, southward and eastward directions leaves about 101, 70 and 205 px of inner-opening error in the best sampled fit for each direction. Some trials reach camera bounds and would require a camera outside the room. These are numerical trials, without a claim of global optimality.

The unmirrored eight-bay test uses the installed bench size and lens rotated around the shell **before relocating the scanner**. The reflected print test produces the same eight footprints. The centre windows show a different opening pattern in `ART13` and `ART15`.

| Corner | Wall viewed | Conflict at this size |
| --- | --- | --- |
| Northwest | West or north | End desk and chair, or last two desks. The westward sightline also crosses service walls. The two low open frames in `DESK22` are separate objects. |
| Southwest | West or south | End workstation and chair, or the last two stations. The view south passes through other desktops. |
| Northeast | East or north | Both lounge seats and the lined projection walls. The labels and lining are current reconstruction choices. |
| Southeast | East or south | Both intersect the earlier scanner. The scanner location lacks a comparably strong visual anchor. |

The script also changes lens distance, seat size, yaw, wall thickness and the assumed principal point. These are selected counterexamples.

* **A 20° full-length diagonal in the southwest** clears the end desk by 0.10 m. Its small left return almost disappears. Its large return has the wrong sign at −14.5 px. The observed left side would be hidden.
* **A 2.30 m seat at 12° in the southwest** clears the desk by 62 mm. Its projected centre is only 3 px off. Corner rays alone miss the tabletop. Adding desk legs catches two corners. Sampling the surfaces finds the tabletop covering 290 of 776 cushion samples and a leg crossing 24 of 222 plinth samples.
* **Shortening and turning farther** can move the desk outside the visible crop. At 1.80 and 2.20 m the pinch points by the chair or desk are 0.434 and 0.271 m, below the 0.590 m walking diameter. A 1.40 m pad angled 15.8° clears the parked chair by 0.668 m. This is a genuine alternative with a different seating arrangement. It cannot retain the existing 1.74 m spacing, and the front face misses by 17.3 px RMS.
* **A southward view in the same southeast room** is optically equivalent if the seat moves to (6.75, 7.153) and the scanner rotates to (4.74, 6.96). The lens near (5.7602, 1.4148, −3.0081) also clears the sampled surfaces. The scanner then blocks a straight traverse on the centre of the west opening. The centreline for a direct right-angle turn must stay between Z 5.22 and 5.34. Simply rotating the updated arrangement would centre the table at (4.74, 5.55), blocking the west approach. The eastward option allows more space and follows the direction suggested by the model.

Rechecking with the [revised equipment stands](case-fit.md) changes several rejected trials. The mirrored southeast eye at (7.7398, 1.4148, −3.0081) gains 14 mm beyond the walking radius. Stand collision boxes still intercept rays to the bench and the earlier scanner still overlaps it. In the northeast, 2.10 and 2.30 m seats regain camera clearance but overlap the screen by 0.471 m. The 3.816 m trial in the same length sweep now also places the camera inside a stand’s walking clearance. Both viable southeast orientations retain all their measured sightlines. The historical bay comparisons hold the earlier scanner and door fixed while using the current stands.

Changing wall thickness alone from 0.18 to 0.45 m moves the inferred near end from u 2.62 to 1.97 m. With camera distance fixed at 6.10 m, a 2.37 × 0.74 m pad gives a plausible optical fit. Allowing all trim, furniture and camera variables to change gives a 3.23 m seat, 11 mm bead and 0.23 m wall. This tighter numerical fit changes features shared with the rest of the building. The photographed length cannot be recovered uniquely. Preserve the common shell and the serviceable passage.

## Independent check on the scale model

In `MODEL10`, a small light rectangle beside a figure in the southeast room has approximate corners (1504, 668), (1534, 678), (1524, 640) and (1552, 648). Inverting the [existing floor calibration](../scripts/maquette.py) at Y 0.4605 gives a visible patch bounded by X 6.51–7.60 and Z 6.67–7.29. Its long edge lies within 1.1° of X. Recentring the patch relative to the measured sill of the neighbouring large opening yields X 7.08, Z 6.80. The local correction is used only to compare positions.

The visible patch is about **1.00 × 0.60 m**. In 512 repeatable trials with ±3 px hand picks, surface heights 0.25–1.10 m, ±0.15 m sill uncertainty and a shared ±0.18 m datum shift, its central 90% range is 0.91–1.08 m long and 0.55–0.66 m wide. This conditions on the same model calibration and feature assignment. It excludes set changes, lens bias and any mistake in identifying the surface. A full-length bench would extend behind the near model wall and into an exposed area toward the east opening. Contrast across the measured edge falls from about 100 grey levels near the patch to 0–3 farther east. There is no reliable continuous edge proving that extension. The object could be a smaller table, seat or lit portion of a surface. The model supports an orientation and a neighbourhood with low confidence.

## Passage and view checks

The current right jamb projects within x 896–952 between the openings. At Z 5.25 it would project within x 649–709 across the small opening. The first east-room trial put the table at (6.96, 8.76), projecting the top beyond x 1,727. [A reverse check against C08 and ART14](bench-reverse.md) moves it to (5.55, 8.76), keeping the top beyond x 1,740 while clearing the illuminated opening seen from the capsule. Against closed door uprights, desk tops, legs and displays, scanner parts and selected opaque partition and furniture boxes, none of 1,731 rays to visible regions are blocked. Glass is treated as transparent. The checks omit reflections, thin edging, chair upholstery, people, lighting and off-camera dressing. They cannot establish whether the Sony camera actually looked through a pane.

The seat and scanner leave 0.845 m between their collision boxes and 0.717 m past the far end of the seat. Behind the scanner there is only 0.300 m. The route turning at X 4.65, Z 5.50 and stopping at Z 7.50 has at least 0.225 m extra clearance. The western gap between table and glass is 0.793 m. A walk along X 5.10 toward the table hits the seat. X 4.909 or 9.397 permits passage with 19 mm to spare beyond the 0.295 m player radius including inset. The main turn toward projection and both seat approaches clear. These are static segment tests with doors open. Runtime navigation and occupied-seat checks are separate.

## Reproduce

From the project root with NumPy and SciPy, after regenerating the plan, run

```sh
.venv/bin/python -B scripts/bench-alternatives.py > research/bench-alternatives.json
```

The script uses stored picks and the generated world inventory. The source photographs remain local. The JSON records model parameters, projected pairs, selected alternative fits and their limitations. A reverse view showing both a seat end and a distinguishable doorway or console would resolve more than another fit to this photograph.
