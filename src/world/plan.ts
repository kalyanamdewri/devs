/** Metres. Origin is on the floor at the axis of the instrument, +Y up.
 * South (+Z) is the exterior side. See research/layout.md for uncertainty. */
const yard=.9144
// E1 272–283. Dimensions spoken in the story. No gauge is given for either metal.
// The practical cube is inferred independently from the portal and cabin.
const coreRadius=10.125
const gap=8*yard
// Two endpoints for the spoken distance are plausible. C07 favours the
// larger interval. Use the clear axial span between the two installed caps.
// Their dimensions predate the line reading. See research/room-reading.md.
const fieldCap={centre:.79,thickness:.063}
const cubeCap={centre:.20,thickness:.056}
const capExtent=(c:typeof fieldCap)=>c.centre+c.thickness*.5
export const faceGap=gap+capExtent(fieldCap)+capExtent(cubeCap)
export const nominalRadius=coreRadius+gap
const radius=coreRadius+faceGap
// The GR02H field below the posts needs open grass while GR08
// places the observer among lamp trees. Preserve 14 m for backtracking.
const trail=74
export const plan = {
  shielding:{lead:null,concrete:13*yard,mesh:null,vacuum:gap},
  bunker:{
    face:29.5, recess:3.7, width:46.8, depth:54, shoulder:22, portico:11.2, height:22.3, shell:20.04,
    // GR02, GR07 and GR10 constrain the silhouette from three directions.
    // The fluted canopy lies forward of the reflective cap. Its outer edge
    // is independent of the smaller recessed entry door. See flank-fit.md.
    roofLength:39, finHeight:19.45, finInset:1.30, finCount:7, flutes:6, grade:.085,
    ridge:26.10, taper:16.20, bridge:30.75, crown:7.20, crownHalf:4.80, footHalf:6.50, reveal:2.40,
    ventY:11.15, ventRadius:3.74, slotBottom:17.75, slotTop:22.75, slotRadius:1.15
  },
  entry:{door:25.8, width:3.9, height:3.58, aperture:2.0, readerX:1.32, readerZ:26.89, dialRadius:1.32, dialOffset:2.41,
    dialFace:{y:1.73,stations:32,hub:.19,opal:.48,innerTrack:.93,outerTrack:1.02},
    // Leading edges of stepped copper reveals. A compact interpretation
    // of VIS03 and C09, measured from the outside in world Z.
    returns:[{z:22.35,half:1.62,head:3.24},{z:23.45,half:1.41,head:3.06},
      {z:24.65,half:1.28,head:2.91},{z:25.46,half:1.15,head:2.77},{z:25.72,half:1,head:2.70}]},
  chamber:{radius, fieldCap, cubeCap, centreY:1.72, tile:radius/8, sheetsX:18,sheetsY:19,cellsX:10,cellsY:10},
  cube:{radius:coreRadius, centreY:1.72, wall:.32, third:6.75, lampDepth:.046, reveal:{bead:.036,jambProjection:.0335,headProjection:.0375}},
  // A narrow visible seam on the glass is separate from the free travel of the leaves.
  // C02 shows two X centres and a continuous skin. Independent
  // inspection state only, distinct from the short car and its rider.
  span:{halfWidth:1.70,anchorZ:[10.65,14.27,17.68],hubY:1.675,braceHalf:1.39,height:3.25,rise:.069},
  pod:{side:3.6576, aperture:1.94, glassSpan:1.50, height:3.35, sealInset:[.51,.102], sealDepth:.095, jambDepth:.31, speedTime:6.2,
    head:3.29,clear:2.79,cheekTop:.88,cheekFoot:.467,returnDepth:.422},
  lab:{ceiling:3.46, wall:9.80, grid:1.125, cell:3.375, glassTrack:.032, well:1.06, base:-.49, seatOffset:1.11,
    // Alternating casings and four frame modules in DESK22, with
    // MODEL10 and ART15 supporting the opposite run. See desk-fit.py.
    desks:{x:-6.70,edge:7.06,pitch:1.32,offset:.12,depth:.944,count:4},
    // C08 sees through the adjacent square. Keep the scanner outside
    // that cone on both trial lenses and a clear walk around the seat.
    scanDoorZ:5.70,scanner:{x:5.55,z:8.76},
    bench:{x:7.153,z:6.75,top:.4605,cushion:.142,plinth:.132,width:.844,length:3.816,overlap:.005},
    coreDoor:{z:-1.63,width:1.48},
    // The DESK22 case centres and their upper silhouettes are separate
    // constraints. Narrow the housings in plan, keeping deck height fixed.
    equipment:{x:7.34,first:-1.34,pitch:.520,gap:.079,housingScale:.85,width:.635,height:1.47,deck:1.209,bevel:.004,footRadius:.032,rail:.042},
    pad:{along:-.351,across:.301,height:.77685}},
  screen:{width:4.8768,height:2.4384,edgeReturn:.026,seatZ:-6.14,seatPitch:1.18},
  path:{spawn:trail, end:trail+14, width:5.6,
    // GR02H. Local coordinates with Z measured forward from the portico.
    // Six approximate rows, including two possible partial overlaps.
    posts:{width:.284,height:2.50,burial:.08,collision:.184,XZ:[
      [-7.5,4.75],[7.5,4.25],
      [-12.75,10.25],[-3.75,8.75],[3.75,8.5],[13,8.75],
      [-13.25,17.25],[-7.25,14.25],[-1.75,13.75],[2,13.5],[7.25,13],
      [-7.75,19.75],[-6,19.75],[-3.25,18.75],[3.75,18.5],[6.25,18],[9,18.25],[13.25,19.5],
      [-7.5,23.25],[-4,23],[-1.75,22.25],[2.25,22.25],[8,23.5],
      [-11.25,28.5],[-4,28],[4.25,26.25],[12.25,27.25]
    ]}}
} as const
// A consistency test only. Applying the spoken thickness uniformly to the
// fitted cube would change the photographed elevation and the rear return.
export const fullShell=plan.chamber.radius+plan.shielding.concrete
export const outerDock=plan.chamber.radius-.12
export const innerDock=plan.cube.radius+.12
export const cabinHalf=plan.pod.side/2
export const berth=[outerDock-cabinHalf, innerDock+cabinHalf] as const
export const startZ=plan.bunker.face+plan.path.spawn
