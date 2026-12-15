import {berth,startZ} from '../world/plan'
export type Vec=[number,number,number]
export type CameraFit={id:string,title:string,pos:Vec,at:Vec,fov:number,refs:string[],fit:string,aspect:number,pod?:number,open?:0|1,scene?:'exterior'|'interior',visitor?:boolean,night?:boolean}
const shot=(id:string,title:string,pos:Vec,at:Vec,fov:number,refs:string[],fit:string,aspect=2,opts:Partial<CameraFit>={}):CameraFit=>({id,title,pos,at,fov,refs,fit,aspect,...opts})
const mid=(berth[0]+berth[1])/2
export const cameras:CameraFit[]=[
 shot('suspension','Isolation chamber',[16.65,3.2,17.75],[.08,1.26,10.62],56,['C07','POD-D'],'Three-quarter view to test thickness of corner returns, both frames and side glass.',16/9,{pod:mid}),
 shot('traverse','Transit axis',[13.76,1.98,13.93],[5.764,1.899,14.006],64.15,['C07'],'Match the midspan cabin height to about 22% of image. Align opposite chamber corners and office light rails.',2,{pod:mid}),
 shot('passenger','Mid-crossing',[12.7,1.60,14.12],[.31,1.67,14.04],61,['C07','VP02','POD-D'],'Use the original visitor as an independent check of headroom and the raked outer jamb. Occupant placement is a study.',2,{pod:mid,visitor:true}),
 shot('registration','Inner portal',[.02,1.75,14.53],[.027,1.757,6.53],81.35,['C08'],'Compare central third to frame width and maintain vertical centre through the machine.',2,{pod:berth[0]}),
 shot('departure','Outer berth',[11.6,1.98,11.44],[0,1.82,14.96],51,['VP02','POD-B'],'Frame the amber lip on the left, cabin just after departure and clear separation.',2,{pod:15.18}),
 shot('landing','Arrival threshold',[9.29,-.52,15.95],[0,.38,11.53],58,['POD-D','POD-A'],'Skew toward the dark cube, leave the bottom rail visible.',2,{pod:12.37}),
 shot('capsule','Through the cabin',[0,1.49,9.48],[0,1.54,19.4],39.25,['C09'],'Look outward through the glass. Sightline terminates at the entrance.',2,{pod:14.84}),
 shot('below','Levitation array',[16.55,-13.08,16.55],[0,-12.37,0],57,['FXU07','C02'],'Equidistant from two faces. Compare central field cap and diminishing rectangular edge lights.',2,{pod:mid}),
 shot('office','The core',[2.85,1.57,8.7],[-1.65,1.68,2],41,['ART15','DESK22'],'Southwest glass corner at about 25% width, axis near 75%. Compare desk vanishing lines to ART15.',1.5),
 shot('corner','Corner alignment',[2.430,1.644,6.681],[-2.693,1.627,.537],55.25,['ART15','DESK22'],'Southwest corner, near case seam and rear workstations. Fit from nine picks. The position along the landing is estimated.',1.5),
 shot('gallery','East gallery',[-3.033,1.619,-.053],[4.952,1.158,.116],52.49,['ART14','DESK22'],'Reverse across the well. Use the concentric glass corners and floor lines to fit the lens. Check the sloped housings independently.',1.5),
 shot('instrument','The column',[2.89,1.55,0],[0,1.55,0],53.16,['ART13'],'24 mm equivalent at 3:2. Fit widest copper comb and the well seams.',1.5),
 shot('wiring','The lower stack',[-.84,1.49,-1.40],[0,1.43,0],50,['CORE14','ART12'],'Use the lower hub and copper loops to compare the radial layers.',1.5),
 shot('underplate','Underside of the comb',[-1.078,1.05,1.907],[2.096,5.956,-3.56],44.88,['ART11','ART03','ART01'],'Check foreshortening, curved hangers and edge bands from below. Portrait crop matches the ART11 orientation.',2051/2800),
 shot('reverse','Reverse sightline',[-.88,1.52,-2.39],[.03,1.44,6],49,['FX38','CORE14'],'Keep the machine at left and entry lit through the inner collar.',2),
 shot('workstations','Workstations',[-8.79,1.29,9.18],[-5.038,1.007,2.123],50.77,['DESK22'],'Look along the paired runs. Compare rear stanchions, ceiling grid and square cutouts.',1.5),
 shot('terminal','Workstation detail',[-5.2,1.11,5.75],[-6.51,1.225,4.68],29,['DESK10','FXU10'],'Face and embedded keyboard at desk height.',2),
 shot('bench','West window',[-7.51,1.24,2.60],[-9.12,.91,-.18],52,['ART13','DESK22','BENCH'],'Original comparison angle along the central window. Verify the clear floor between desk banks. The long bench has moved to the corner.'),
 shot('alcove','Window seat',[-9.24,1.39,7.42],[-7.3,1.07,9.61],51,['BENCH','DESK22'],'Low padded bench by square side apertures. The south end is an inference. Compare the legs, sill clearance and view across the glass.',16/9),
 shot('scanner','Scanning table',[4.14,1.72,4.15],[6.74,.89,6.20],56,['SET-ROOMS','MODEL10'],'The set visit confirms an inlaid table. East bay placement is an interpretation of the model. Radial graphic and sample are invented.'),
 shot('pantry','Refreshment bay',[.42,1.59,-6.79],[1.65,1.24,-9.20],59,['SET-ROOMS','MODEL10'],'The set visit identifies refrigerated snacks. This fit tests the inferred rear recess and clearance for a standing user.'),
 shot('wash','Washroom',[-2.66,1.53,-6.79],[-1.14,1.16,-8.93],62,['SET-ROOMS','MODEL10'],'Test the inferred bay next to refreshments. Fixture style and orientation are conjectural.'),
 shot('projection','Projection room',[6.56,1.11,-3.59],[6.56,1.414,-9.45],31,['PROJ07','PROJ00'],'Two seat backs under the wide screen. Compare relative height, surround and grain, with original content.',2),
 shot('seated','From the left seat',[5.55,1.22,-5.665],[6.5,1.58,-9.45],47,['PROJ00','VIS01'],'Perspective off centre at eye height. Check perspective and illuminated floor.',2),
 shot('threshold','Control gallery',[0,1.64,22.39],[0,1.56,10],60,['FX33','DOCK15'],'The two circular panels should frame the departing transport.',2,{pod:12.8}),
 shot('entry','Threshold reverse',[0,1.48,17.11],[0,1.6,26],50,['VIS03','C09'],'Nested head and portal edges. No figure in architectural capture.',2,{pod:berth[1]}),
 shot('bunker','Meadow elevation',[.24,34.93,151.77],[.217,33.185,143.965],28.88,['GR02','FX30'],'Use the edge of the clearing as foreground. Facade target 36% width.',2,{scene:'exterior'}),
 shot('meadow','Approach over the clearing',[.24,28.62,96],[.20,8.52,29.5],49.07,['GR02','FX30'],'Shorter flight over the approach. Keep the concrete about one third of frame width and expose the markers beyond the young stand.',2,{scene:'exterior'}),
 shot('rear','Rear elevation',[0,36,-95],[0,19,-24],47.6,['GR07','GR10'],'Centre the two apertures. The projected width at the rear wall is about one third of the frame.',2,{scene:'exterior'}),
 shot('flank','Roof and side ribs',[-61,25,-60],[5,13,1],37.7,['GR10','GR07'],'Look along the seven side bays to check the rake and the separation of the raised spine. The far end is inferred.',2,{scene:'exterior'}),
 shot('access','Entrance controls',[.49,1.44,29.08],[.65,1.43,26],55,['FX27','VIS03','GR01'],'Eye-level detail of the free-standing reader. Pillar position and text are inferred. Other images only constrain the reveal.'),
 shot('forest','Redwood walk',[0,1.58,startZ],[.26,2.15,72.1],58,['GR08','GR09'],'Eye-level composition testing bark, sequence of rings and path depth.',16/9,{scene:'exterior'}),
 shot('rings','Looking back into the grove',[.117,1.49,79.47],[-.27,1.97,93.6],41,['GR08','GR09'],'Follow the return sightline through the lit understory. Fit the ring diameters, ground strip and canopy gaps.',2,{scene:'exterior'}),
 shot('nocturne','Grove after dark',[.56,1.57,76.4],[.32,2.53,92.1],35,['GR11','GR12'],'Fit the staggered discs and short illuminated strips of bark under each lamp. Lens and pool widths are approximate.',16/9,{scene:'exterior',night:true}),
 shot('understory','Night understory',[-3.8,1.97,67.6],[8.30,2.22,78.8],40,['GR12','GR09'],'Low raking check from the near bank. Estimate contrast between needle tips, pooled light and the unlit canopy.',2,{scene:'exterior',night:true}),
 shot('posts','Meadow detail',[-6.9,1.54,37.2],[2.6,1.31,49.61],18.5,['GR06','FX05'],'Transverse view along a pair of posts. Compare the reflected horizon, straw and relative pillar width.',1.5,{scene:'exterior'}),
 shot('clearing','The clearing',[-2.2,1.42,53.5],[1.5,2.47,36.25],47,['GR06','FX05'],'Look through approach pillars along the worn track.',2,{scene:'exterior'}),
 shot('visitor','Approach study',[1.16,1.47,startZ+2.83],[0,1.03,startZ-.08],49,['VIS01','GR08'],'Check silhouette and clothing in context. Original visitor without performer likeness.',16/9,{scene:'exterior',visitor:true}),
]
export function placeCamera(camera:import('three').PerspectiveCamera,shot:CameraFit,aspect:number){
 if(camera.view?.enabled)camera.clearViewOffset()
 camera.position.set(...shot.pos)
 camera.aspect=aspect;camera.fov=shot.fov;camera.near=.035
 camera.lookAt(...shot.at);camera.updateProjectionMatrix();camera.updateMatrixWorld()
}
