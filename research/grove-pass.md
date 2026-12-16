# V3 woodland review

The visual evidence comes from the existing [grove ledger](grove-evidence.json). The six listed views inform the layout in [grove.ts](../src/world/grove.ts). The episode text supplies no measured lamp heights, bank grades or path coordinates. All dimensions below describe the build.

| Evidence | Visible feature | Decision and remaining difference |
| --- | --- | --- |
| GR08, GR09 | Dark reddish litter, irregular raised shoulders, rings at different apparent levels and lit leaves against deeper greens | Staggered the mounts, tightened the pool under low collars and varied the worn strip independently of the route. A low bough and overlapping young trees frame the clearing. The existing straight, level corridor still leaves the doorway visible from the start. |
| GR11, GR12 | Bright rims, warmer bark immediately below, climbing ground and a few patches of illuminated low growth | Grouped young broadleaf stems near the lights and opened spaces in the repeated conifers. The two banks have different rise profiles. The night lighting follows the same installed diffusers. The grade across the walk itself remains flatter than GR12. |
| GR06 | Light straw and prominent, uneven gold reflections | Raised the dry grass and probe response and varied the surface slope of the foil. The existing single probe still approximates the surroundings. More distant rings remain visible behind the posts in the transverse study. |
| GR02 | A broad clearing with the largest dark foreground canopy on the right | Lowered parts of the central and left crown envelope and added taller growth on the right bank. The foreground still covers more of the pasture than in the source view. Removing that entire band would conflict with the connected redwood route at the current distances. |

## Spatial checks

The origin for this terrain is the lip of the entrance at world Z 29.5 m. At local Z 50 m the ground rises to approximately 1.20 m on the left at X −12 m and 2.26 m on the right at X +12 m. All 1,440 floor samples across X −6 to +6 m stayed between −8.9 and −1.5 mm. The rendered clearance over the inner 2.4 m of the walk includes a lowest sampled branch vertex at 2.37 m with wind frozen. This check excludes soft ground plants.

The 24 rings measure about 2.21–3.41 m across and sit 2.74–3.50 m above the sampled soil. The nearest pair of rims has 0.75 m horizontal clearance. The plan contains 37 obstacles, 19 markers and 24 lamp centres. The path retains 1.426 m minimum horizontal clearance from the centerline to a solid obstacle.

| Grove inventory before frustum culling | Previous | This pass |
| --- | ---: | ---: |
| High triangles | 599,059 | 599,459 |
| Low triangles | 273,931 | 269,339 |
| High / Low visible meshes | 43 / 35 | 43 / 35 |

## Reproduction

Type checking and all ten focused tests passed. I ran the deterministic geometry audit twice in memory, including the floor, light spacing and elevated sightline assertions. The normal script also writes an ignored JSON report.

```sh
npm run typecheck
node --import tsx --test tests/grove-assets.test.ts tests/edge.test.ts tests/night.test.ts
node --import tsx scripts/grove-audit.mjs
```

For camera studies, run the development server on 127.0.0.1 port 5178 and use the following from the repository root.

```sh
mkdir -p output/playwright/scratch/e3
PREFIX=e3/bankland-d- W=980 H=490 node scripts/study.mjs forest rings visitor nocturne posts bunker understory meadow
```

Intermediate views along the route at world Z 78, 71, 64 and 57 m expose gaps hidden by the fixed views.
