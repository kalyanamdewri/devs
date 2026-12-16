# Reading a sugar cube

At the scanning table, start a sweep and let the bar cross the sample. **Measured** shows 13 cuts. The dark openings in the mint surface are actual cavities in the mesh. Drag the slider or use the arrow keys to move between planes. Select **Inward** or **Outward** and enable **Check model** to compare the hatched estimate with the white outline of an independent cut through the model.

## What the evidence allows

The [set visit](shots.json) records an inlaid table under `SET-ROOMS`. In the dialogue, episode 5 lines 2793–2809 distinguish several samples. Sugar is described as cleanly reconstructed. The uncertainty over physical gaps concerns a separate shell. Lines 2810–2826 give the order of the inward and outward experiments and raise a memory concern. The number in line 2802 has no stated unit.

The enlarged sugar cube borrows the shell's diagnostic question. This is an original geometric experiment. Its placement, dimensions, pore pattern, interface, interpretation of inward and outward, and storage limit are design choices. The captions do not show where the test took place or what the operator saw. No molecular data, living specimen, sensor reading or episode media enters this model. See the [eight-episode reading](screen-reading.md).

## What is measured

The [sample generator](../src/systems/specimen.ts) produces a single welded skin with eased edges, chipped facets and 164 closed air pockets. Every internal surface faces into a cavity. The [table assembly](../src/world/specimen.ts) uses the same triangle indices and 32-bit positions as the cutter. Surface shading, loose crystals and the mount are excluded from the volume. The nominal side length is 192 mm at the enlarged inspection scale.

The [sweep](../src/systems/sweep.ts) intersects triangles from −84 through +84 mm in 14 mm steps. It joins shared endpoints into closed loops, retaining holes. The interface reveals each section when the beam reaches its plane. It preserves the accumulated stack while the user inspects a single plane.

## Where inference breaks down

| View | Input | Check |
|---|---|---|
| Measured | Direct intersections at 13 stops | The central cut has 21 cavities. |
| Inward | Halfway between two adjacent cuts, blend their signed distance fields. | At +7 mm, 500 of 16,384 cells disagree with the model. Small pores can vanish between samples. |
| Outward | Extend the last two cuts on either side by up to four 7 mm steps. Limit growth to four cells per 14 mm. | At +112 mm, all 11,480 filled cells are spurious. The physical model ends by +96 mm. |

For estimates, a 128 × 128 grid covers 224 mm per side. Each cell samples its centre. The distance field uses an eight-neighbour approximation. Checking computes an independent section at the chosen position after inference. The eight outward masks share 128 KiB at one byte per cell. Geometry, intermediate fields and other resources are separate costs.

The `SCAN-SAMPLE` batch uses five draws and 18,348 triangles per full submission. The [scanner tests](../tests/sweep.test.ts) check topology, contact, measured contours, timing, visibility of uncertainty and the buffer boundary. Run `node --import tsx --test tests/sweep.test.ts tests/components.test.ts` from the project root.
