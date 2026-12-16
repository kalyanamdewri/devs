# What can be left out of a reflected view?

[Frame checks](box-study.json) · [Production timings](timing.html) · [Earlier optical work](optical-cost.md)

The challenge is the entrance. An observer facing the lab can see both docks, the transparent leaves, workstations and the computer. The floor and a reflective pane can each request a second view in the same animation frame. Moving the player's camera or narrowing the glass would change the architecture. The fix works at submission time.

## Visibility rules

- The [fixed metal tracks and frames](../src/world/transport.ts) of the seven interior doors share batches by material. The outer entrance is independent. The fanlights retain their own sort positions. Each pair of leaves still moves in its original local coordinates. The same instance identifiers feed the light calculation and the jamb and sill tests.
- The renderer checks [padded world boxes](../src/visual/entry-volume.ts) against the [current camera](../src/visual/portals.ts) as each render starts. A bounding sphere around a long metal channel can extend into the image when every part of the channel lies outside it. The test allows an additional 80 mm for relief. It follows edited instance matrices, geometry changes and motion.
- The renderer uses the projected edges of the physical opening only from the primary approach or passage eye. A reflected camera gets its own view of the original objects. The masks are removed between nested passes and at the end of the frame. Visitor geometry, physics, collision, machine detail and moving contacts stay independent.

## Checking the pixels

With the development server running, `npm run test:visibility` makes [32 comparisons](box-study.json) at 1,280 × 720 in Chromium. These are developer views. A single WebGL session alternates the additional box tests off, on, off for each angle. The second unfiltered draw measures variation within the renderer. The default sphere tests and batched door hardware apply to all three. The timing run is independent of the pixel readback.

| Camera | Without additional box tests | With box tests | Largest RGB change out of 255 |
|---|---:|---:|---:|
| Passage at Z 25.19 | 893 | 827 | 3 |
| Passenger looking ahead | 808 | 703 | 0 |
| Passenger looking sideways | 439 | 321 | 0 |
| Approach to computer | 771 | 693 | 0 |
| Near the enclosure | 707 | 612 | 0 |
| Return to the dock | 809 | 724 | 3 |
| Workstations | 641 | 569 | 0 |
| From the aisle | 346 | 202 | 0 |
| Projection | 90 | 56 | 0 |

Across the 32 frames there were 21,818 submissions without the extra box test and 19,553 with it. Twenty comparisons had identical pixels. At worst 23 pixels changed, with a largest channel change of 6. Repeating the unfiltered case changed at most 18 pixels with a peak of 5. Each run allows 64 changed pixels, a peak of 8 and mean change below 0.00025. Other hardware may round differently.
