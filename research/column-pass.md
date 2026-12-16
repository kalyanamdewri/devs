# Smoked fins and arched carriers

[Source ledger](shots.json) · [Component counts](instrument.json) · [Geometry](../src/world/instrument.ts) · [Optics](../src/world/instrument-optics.ts) · [Support test](../tests/column-pass.test.ts)

## Construction

In an earlier low view, a broad white reflection hid the right-hand blade edges. The copper frames below read as heavy flat bars. The closest useful evidence here comes from fabrication and installed photographs.

* **ART03 and ART08** show folded brackets carrying stepped translucent sheets with dark edges, black leads and small patterned contacts. Each modeled bracket now follows a curve through the seats, with a closed underside and a short projecting end. The closest level has visible cut edges and two short marks on each outer contact. The opposing angles of the inner sheets are an estimate. They allow thin blades to overlap in oblique views while keeping their centres seated.
* **ART06** shows narrow drilled carriers on a workshop jig. The strips converge into a tight bend. Each modeled strip now has a 10 × 9 mm section, down from 16 × 14 mm, with a chamfer underneath at close range. The wire ends sit in ferrules under the rails. **ART13 and ART14** show the installed flare above the hanging wires and bowed bundles in front of the vertical runs. The splayed returns now meet a short clamp outside the risers. The rail section, clamp, wire staggering, eight sectors and 17 arches per sector are fitted choices. The jig alone cannot establish their orientation on set.
* **ART01 and ART11** show individual highlights between dark sheets. The material now accounts for the longer light path at a grazing angle and limits the unoccluded probe reflection on the sheets. The rail response separates the thin cut edge from the broad underside. This uses the existing shared materials and single transparent pass. There are no new lights, textures, render passes or camera adjustments.

## Checks from several directions

| Browser view | Inspection and remaining difference |
|---|---|
| [Underplate](../output/playwright/views/underplate.jpg) and [crown](../output/playwright/views/crown.jpg) | The bright patch breaks up into small glints. ART11 places the comb lower in the frame and shows less light through its outer edges. The ceiling strips still show between some modeled blades. |
| [Instrument](../output/playwright/views/instrument.jpg) and [gallery](../output/playwright/views/gallery.jpg) | The tips and flared comb nearly align in width as in ART13/14. The central bank is denser and more copper coloured than the photographed one. The outer wire grid reads less distinctly against the bright background. |
| [Wiring](../output/playwright/views/wiring.jpg) and [foot](../output/playwright/views/foot.jpg) | ART05, ART12 and CORE14 support the stepped piston, spring and socket rows. ART15 shows the shaft passing through the floor. The lower spindle and foot stayed fixed. Exact connections below the grating remain unknown. |

An initial darker sheet obscured too much of the front bank. Rotating the carriers by half a sector separated their tips into two conspicuous levels in the frontal view. Keeping the original azimuth and staggering the wire ends gave a closer fit. Giving every slot the same inclination produced a visible left/right bias. The final arrangement balances the two sides.

The camera links lead to the production views. Development comparisons use the same room bake.

| Underplate region | Median before → after | Bright pixels before → after |
|---|---:|---:|
| Upper reflection (300,221)–(351,259) | 186 → 58 | 647 → 0 |
| Left skirt (45,306)–(115,346) | 132 → 59 | 227 → 80 |
| Right skirt (380,305)–(448,347) | 148 → 58 | 300 → 141 |
| Upper plates (175,42)–(331,172) | 92 → 91 | 1,602 → 1,602 |

## Repeatable checks

The support test traces the central line of every close and room sheet into the upward-facing steel of its bracket. All 360 close and 216 room sheets meet a support above mid-height. The distant envelope merges groups. The three related test files passed 12 checks including subtests. Low, High and Cinematic rendered the underside. Low still aliases the fine wire outlines. Overlapping transparent sheets remain sensitive to draw order.

The generator produced a 4.5 m × 1.516 m envelope at every distance. Eleven 15 mm plates, 40 illuminated inserts and the close model's 3,000 socket instances stay fixed. The near and room levels still use five draws each. The distant level uses four. The triangle totals are 304,716, 69,876 and 14,904 respectively. Combined buffer storage rose by 375,456 bytes over the [previous assembly](instrument-v2.md). These geometry counts exclude room passes and driver overhead.

With the development server on port 5178, run the following from the project directory.

```sh
npm run typecheck
node --import tsx --test tests/components.test.ts tests/instrument-assembly.test.ts tests/column-pass.test.ts
mkdir -p output/playwright/scratch/e3
PREFIX=e3/prop- W=513 H=700 node scripts/study.mjs underplate
PREFIX=e3/prop- W=950 H=630 node scripts/study.mjs instrument gallery wiring crown foot wings/1.81,2.025,-.127,0,2.45,0,36
for preset in Low Cinematic
do
  PREFIX="e3/prop-$preset-" W=513 H=700 node scripts/study.mjs "underplate//$preset"
done
```
