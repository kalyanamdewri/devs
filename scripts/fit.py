"""Optional offline lens study. Manually picked anchors in inspected stills only.
Run from repository root with Python, numpy and scipy. No source images loaded.
Constants refer to the common geometry. Solve only camera pose and lens.
"""
import json,numpy as np
from scipy.optimize import least_squares
from pathlib import Path
fits={}
def fit(name,evidence,size,seed,picks,low,high):
 w,h=size
 landmarks=np.array([a[:3] for a in picks])
 target=np.array([a[3:5] for a in picks])
 weights=np.array([a[5] if len(a)==6 else 1.0 for a in picks])[:,None]
 def basis(p):
  yaw,pitch=np.deg2rad(p[3:5]); c,s=np.cos(yaw),np.sin(yaw)
  f=np.array([-s*np.cos(pitch),np.sin(pitch),-c*np.cos(pitch)])
  r=np.array([c,0,-s])
  return np.array([r,np.cross(r,f),f])
 def project(p):
  coords=(landmarks-p[:3])@basis(p).T
  return [w/2,h/2]+coords[:,:2]*np.array([1,-1])*(h*.5/np.tan(np.deg2rad(p[5]/2)))/np.maximum(coords[:,2:],.1)
 def residual(p):
  return ((project(p)-target)*weights).flatten()
 sol=least_squares(residual,seed,bounds=(low,high),loss='soft_l1',f_scale=10)
 p=sol.x;rv=project(p)
 fits[name]=dict(shot=evidence,referenceSize=size,position=list(p[:3].round(3)),lookAt=list((p[:3]+basis(p)[2]*8).round(3)),verticalFOV=round(float(p[5]),2),medianResidualPx=round(float(np.median(np.linalg.norm(rv-target,axis=1))),2),note='Exploratory lens fit from approximate point correspondences. Final composition and clearance checked manually.',picks=picks,projection=rv.round(1).tolist())
 print(name,np.round(p,2),fits[name]['lookAt'],fits[name]['medianResidualPx'])
# Source C07. x right, y down in the published composite. The outer door cheek is asymmetric.
fit('traverse','C07',[1330,665],[15.9,1.88,14.26,90,.1,55],[
 (1.83,3.32,16.13,570,269),(1.83,-.18,15.86,592,419),(1.83,3.32,12.47,728,269),(1.83,-.18,12.47,728,419),
 (1.85,3.53,18.28,475,254), (1.85,0,18.28,475,428),
 (-1.85,3.53,18.28,531,273), (-1.85,0,18.28,531,399),
 (3.375,3.46,10.14,924,245,.4),(-10.125,4.72,10.125,753,246),(-10.125,-1.28,10.125,753,411),
 (-18.4,1.8,18.4,580,335,.35)], [11.5,.9,12.91,82,-6,38],[18.25,2.8,15.7,98,6,76])
# ART15. Southwest glass corner and nearest shaft seam are both west
# of the axis. Omit the displaced far seam, visible again in reflection.
fit('corner','ART15',[878,585],[3,1.6,8.7,34,1,41],[
 (-3.375,0,3.375,225,432),
 (-3.375,3.46,3.375,224,135),
 (-1.06,0,1.06,524,429),
 (-1.06,3.46,1.06,524,140),
 (0,0,0,638,441,.5),
 (0,3.46,0,638,126,.5),
 (-9.82,0,-3.375,327,355),
 (-9.82,3.46,-3.375,327,220),
 (-9.82,3.46,3.375,55,193)],
 [-1,.95,3.50,15,-8,23],[9.8,2.62,9.79,77,9,84])
# ART14. Reverse direction looking east. Give the verticals at estimated
# eye height lower weight, and reserve the stands for independent review.
fit('gallery','ART14',[1100,733],[-2.89,1.45,0,-90,-1,53],[
 (-1.06,1.55,-1.06,146,346,.65),
 (-1.06,1.55,1.06,951,346,.65),
 (1.06,1.55,-1.06,347,346,.45),
 (1.06,1.55,1.06,738,346,.45),
 (3.375,0,3.375,932,502),
 (3.375,0,-3.375,147,502),
 (3.375,3.46,3.375,932,122),
 (3.375,3.46,-3.375,147,122),
 (9.80,0,3.375,735,416),
 (9.80,0,-3.375,322,416),
 (9.80,3.46,3.375,735,197,.65),
 (9.80,3.46,-3.375,322,197,.65),
 (0,1.55,0,546,346,.6)],
 [-3.35,1.0,-.6,-100,-8,30],[-1.65,1.9,.6,-80,8,69])
fit('bunker','GR02',[790,395],[0,32,129,0,-12,41],[
 (-23.4,0,29.5,254,242),(23.4,0,29.5,541,242),(-20,20.7,29.5,269,121),(20,20.7,29.5,521,121),
 (-5.6,5.24,29.5,362,209),(5.6,5.24,29.5,429,209),(0,0,25.8,395,236),(0,22.3,-20,396,86,.55)],
 [-5,13,65,-5,-33,12],[5,82,169,5,-2,72])
fit('registration','C08',[1330,665],[0,1.73,14.50,0,0,82],[
 (-3.375,5.095,10.125,364,41),(3.375,5.095,10.125,961,41),(3.375,-1.655,10.125,961,631),(-3.375,-1.655,10.125,364,631),
 (1.81,3.47,10.245,824,176),(-1.81,3.47,10.245,502,176),(1.81,0,10.245,824,492),(-1.81,0,10.245,502,492)],
 [-.2,1.33,13.4,-2,-3,61],[.2,1.98,14.53,2,3,93])
# DESK22. Shared table ends, monitor top bars and north apertures.
fit('workstations','DESK22',[776,517],[-9.14,1.38,9.35,-25,0,51],[
 (-6.985,.756,7.21,523,341),(-6.035,.756,7.21,649,327),
 (-6.943,0,7.17,520,506),(-6.077,0,7.17,637,468),
 (-6.985,.756,2.31,245,276),(-6.985,.03,2.31,245,351),
 (-6.5,1.46,6.80,566,213),(-6.5,.997,6.8,566,294),(-6.5,1.46,6,485,219),(-6.5,.997,6,485,281),
 (-6.5,1.46,5.16,403,217),(-6.5,1.46,4.36,355,224),
 (-7.875,2.845,-10,134,190),(-5.625,.595,-10,205,260),
 (-6.75,.59,-10,170,260),(-9.375,2.1,-10,83,214),(-4.125,2.1,-10,248,214),
 (-3.375,3.46,3.375,538,89,.55),(-3.375,0,3.375,534,305,.55),
 (-9.8,0,-9.8,57,278,.6),(-9.8,3.35,-9.8,57,170,.6)],
 [-9.77,.94,7.6,-39,-14,25],[-7.45,1.92,9.79,-5,14,74])
# Front apex of the rings and opposing tangencies. Tilt and recording focal length are free. Local +z is the camera side in this radial landmark solve.
fit('underplate','ART11',[510,696],[0,1.95,1.54,0,30,63],[
 (0,3.685,.526,251,51,.62),(0,3.37,.527,248,104,.78),
 (0,3.015,.462,249,197,.98),(0,2.64,.435,244,279),
 (.435,2.64,0,391,351),(-.435,2.64,0,102,351),
 (.462,3.015,0,385,286),(-.462,3.015,0,111,286),
 (0,2.3,.403,250,393,.81),
 (.73,2.3,0,488,569,.38),(-.73,2.3,0,16,569,.38)],
 [-.15,.9,1.32,-3,6,28],[.15,2.5,3.14,3,69,88])
fits['underplate']['note']='Radial silhouette study. The solved camera and aim rotate together about the upright axis by minus 30 degrees for an unobstructed view. Perimeter rings have uncertain correspondences.'
Path('research/lens-fits.json').write_text(json.dumps(fits,indent=2)+'\n')
