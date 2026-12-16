# The bench and the two openings

> Earlier west-facing trial. The 735 px discrepancy below led to the [current east-facing trial](bench-alternatives.md) and [checks from the other side](bench-reverse.md). The current browser view has a different camera and seat position.

**The westward view fits the window pattern. The bench sits too far left.** In the 1,600 px wide reference the near end of the base is centred at x 1,188. In the browser it is near x 453. The seat’s thickness and its location have different levels of support.

## What the sources establish

[Sony Cine’s photograph](https://sony-cinematography.com/articles/alex-garland-s-devs-shot-on-sony-venice-by-rob-hardy-bsc/) shows the end and long seam of a low red cushion, the darker plinth and a slim supporting leg. A small square opening appears left of a much larger one. The camera crew, partial crop and obscured far end make this a limited view of the set. The photograph contains no label tying the seat to an individual bay.

The [ledger](shots.json) records this photograph as `BENCH`. I checked it against the following views.

| View | Consequence |
| --- | --- |
| DESK22 | The north end of the desk aisle has two low, open frames beneath the smaller openings. The padded seat in BENCH has a different section. |
| ART13, ART15 | The central west glazing extends down toward the floor behind the desk banks. A long bench there would obstruct the opening. |
| MODEL10 | The roofless model helps locate the desk banks. It gives no secure position for a long upholstered bench. |
| MODEL11, MODEL12 | The outer shell study helps identify the pattern of openings. The separate landscape model supplies no evidence about this seat. |

The dialogue gives no reliable location for this particular pad. The episode 2 exchange about a chair by a window at lines 977–985 belongs to a different setting. See the [room reading](room-reading.md).

## Fitting the view

Use the `seatline` camera for this test. `alcove` looks across the long face from the other end. The coordinates below use the original 1,600 × 900 file. The browser study uses the central 1,600 × 800 crop. Add 50 to browser y coordinates before comparing.

The small opening measures about 196 × 209 px. Its right jamb and the left jamb of the next opening are roughly 215 px apart. The drop from the small sill to the large sill is about 214 px. That is consistent with nominal 0.75 and 2.25 m openings on the same horizontal centreline at a 2.25 m pitch. The top of the larger opening is cropped. Its full width is hidden on the right.

The [pinhole study](../scripts/bench-axis.py) uses five approximate rough-opening points, four seat-edge heights, the near width of the metal base, the slope of the long cushion edge and an approximate far-edge height. It leaves the seat’s absolute x position out of the fit. The eye must stay at least 0.35 m west of the scanner partition. The fit reaches that bound. It assumes a centred lens, no roll and a bench perpendicular to the wall. No person sets the scale.

| Feature on the 1,600 px canvas | BENCH | Browser geometry projected at the installed camera |
| --- | ---: | ---: |
| Small opening, left and right x | 615, 811 | 612, 817 |
| Small sill, right y | 295 | 294 |
| Large sill, left x and y | 1,025, 509 | 1,021, 499 |
| Near end width | 367 | 378 |
| **Near end centre x, withheld** | **1,188** | **453** |

The five fitted architectural points have a root mean square error of 7.22 px. That measures agreement with selected corners and a jamb midpoint. The 735 px miss on the seat is visible without numerical fitting. I checked the registered browser camera against the projected positions. Trim, the rounded cushion and the dark underside of the plinth make their edges less precise than these model coordinates.

The near plinth appears about 66.5 px deep vertically, similar to the visible pad above it. At the same lens the previous 83 mm plinth projected to 37 px. The revised 132 mm plinth projects to 59 px. The 142 mm cushion and shortened supports preserve the nominal top at 460.5 mm. Width and overlap remain estimates. The [numbers](bench-axis.json) retain both sections.

## Can a different angle fix the offset?

In the westward view, increasing screen x along the wall corresponds to decreasing world Z. The seat axis is 0.25 m left of the small opening’s centre. Its near left corner is farther left still. In BENCH the near end starts to the right of the small opening and the outer seam runs farther right into the distance. Moving the lens toward the south wall to push the near end right reverses the apparent slope of that seam. Looking east from the opposite end leaves only about 1.33 m between the end and the west wall. The seat dominates that view.

Allowing the bench to slide sideways and relaxing the camera bound puts the axis about 2.32 m to the right of the small opening, close to the larger opening’s centre. Changing the near-end distance from the wall to 3.916, 4.5 or 6 m gives offsets of 2.25–2.35 m. These are trial projections only.

At the installed 5.153 m near-end distance the westward trial moves the bench to Z 6.67 m, through the end workstation and chair. Repeating the placement against all eight large corner openings intersects existing furniture in seven cases. The one clear footprint faces the opaque east lining of the visualization chamber. Moving the far end to 0.10 m from the wall gives the same count. These tests use the current axis-aligned furniture bounds and one bench length. A shorter seat, different set dressing or a different room arrangement could give a different answer.

**Keep the southwest position provisional.** The strongest missing evidence is a reverse shot that includes the seat, the end of a workstation bank and a second wall or doorway in one frame.

## Reproduce

Run from the repository root with NumPy and SciPy. The calculation stores manual point coordinates only. With the development server already on port 5178, the last command captures the named view locally.

```sh
npm run plans
python3 scripts/bench-axis.py
mkdir -p output/playwright/scratch/e3
PREFIX=e3/seatangle-final- W=1600 H=800 node scripts/study.mjs seatline
```
