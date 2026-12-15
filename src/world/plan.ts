/** Metres. Origin is on the floor at the axis of the instrument, +Y up.
 * South (+Z) is the exterior side. See research/layout.md for uncertainty. */
export const plan = {
  bunker:{face:29.5, recess:3.7, width:46.8, depth:54, shoulder:22, portico:11.2, height:22.3, shell:20.04, ridge:25.18, taper:12.18, bridge:35.82},
  entry:{door:25.8, width:3.9, height:3.58, aperture:2.0, readerX:1.32, readerZ:26.89, dialRadius:1.582, dialOffset:2.41},
  chamber:{radius:18.4, centreY:1.72, tile:2.3, sheetsX:18,sheetsY:19,cellsX:10,cellsY:10},
  cube:{radius:10.125, centreY:1.72, wall:.32, third:6.75},
  pod:{side:3.6576, aperture:1.94, height:3.35, sealInset:[.205,.102], sealDepth:.095, jambDepth:.31, speedTime:6.2,
    head:3.29,clear:2.79,cheekTop:.88,cheekFoot:.467,returnDepth:.422},
  lab:{ceiling:3.46, wall:9.80, grid:1.125, cell:3.375, glassTrack:.032, well:1.06, base:-.49, seatOffset:1.11,
    equipment:{x:7.34,first:-2.744,pitch:.587,gap:.079,width:.635,height:1.47,deck:1.209,bevel:.004,footRadius:.032,rail:.042},
    pad:{along:-.351,across:.301,height:.77685}},
  screen:{width:4.8768,height:2.4384,edgeReturn:.026},
  path:{spawn:54, end:68, width:5.6}
} as const
export const outerDock=plan.chamber.radius-.12
export const innerDock=plan.cube.radius+.12
export const cabinHalf=plan.pod.side/2
export const berth=[outerDock-cabinHalf, innerDock+cabinHalf] as const
export const startZ=plan.bunker.face+plan.path.spawn
