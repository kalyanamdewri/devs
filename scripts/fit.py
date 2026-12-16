"""Optional offline lens study. Manually picked anchors in inspected stills only.
Run from repository root with Python, numpy and scipy. No source images loaded.
Constants refer to the common geometry. Solve only camera pose and lens.
"""
import json,numpy as np
from scipy.optimize import least_squares
from pathlib import Path
fits={}
def fit(name,evidence,size,seed,picks,low,high,checks=None):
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
 offsets=np.linalg.norm(rv-target,axis=1)
 row=fits[name]
 row['maxResidualPx']=round(float(max(offsets)),2)
 if checks:
  landmarks=np.array([v[:3] for v in checks])
  pixels=np.array([v[3:] for v in checks])
  reproj=project(p)
  errors=np.linalg.norm(reproj-pixels,axis=1)
  row['heldOut']={'picks':checks,'projection':reproj.round(1).tolist(),
   'medianResidualPx':round(float(np.median(errors)),2),'maxResidualPx':round(float(max(errors)),2)}
 print(name,np.round(p,2),fits[name]['lookAt'],fits[name]['medianResidualPx'])
# C07 re-read at 1330 × 665. Use the installed relief and gate datums.
# The near and far rays are sensitive to cropping. Picks near the frame
# edge have low influence. The independent tests below are not in the loss.
world=json.loads(Path('research/world.json').read_text())
model=world['dimensions']
Q=model['cube']['radius']
h=model['cube']['centreY']
H=model['chamber']['radius']
pod=model['pod']
A=pod['side']/2
R=world['anchors']['outerDock']
mid=sum(world['anchors']['berth'])/2
flare=pod['cheekTop']-pod['cheekFoot']
def axis(r,gap,centre):
 return [
  (A,pod['head'],centre+A,570,269),(A,-.18,centre+A-flare,592,419),
  (A,pod['head'],centre-A,728,269),(A,-.18,centre-A,728,419),
  (1.85,3.53,gap,475,254), (1.85,0,gap,475,428),
  (-1.85,3.53,gap,531,273), (-1.85,0,gap,531,399),
  (3.375,3.46,Q+.015,865.5,249,.4),
  (-Q,h+3,Q,753,271,.65),(-Q,h-3,Q,753,403,.65),
  (-r,1.8,r,580,335,.35),(Q,h,Q,1186,332.5,.25)]
def axis_fit(name,r,gate,centre):
 points=axis(r,gate,centre)
 fit(name,'C07',[1330,665],[13.6,1.84,13.8,90,.1,60],points,
     [11.5,.9,11.95,82,-6,38],[r-.15,2.8,16.12,98,6,76],
     [(3.75,4.72,Q+model["cube"]["lampDepth"],872,194), (3.75,-1.28,Q+model["cube"]["lampDepth"],873,488),
      (7.875,2.845,Q,1008,257),(7.875,.595,Q,1008,420),
      (A,pod['head'],centre+A-pod['cheekTop'],610,269),
      (A,pod['head'],centre-A+pod['returnDepth'],711,269)])
axis_fit('priorAxis',18.4,18.28,(16.4512+12.0738)/2)
axis_fit('traverse',H,R,mid)
fits['traverse']['note']='Nominal midpoint. The 3.375 m return ends at x=865.5. The prior x=924 fell inside a window bay. The two far light-rail picks are now on the ends of the white dots. The near corner is weakly weighted. Six checks held out.'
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
fit('registration','C08',[1330,665],[0,1.73,13.4,0,0,97],[
 (-3.375,5.095,10.125,364,41),(3.375,5.095,10.125,961,41),(3.375,-1.655,10.125,961,631),(-3.375,-1.655,10.125,364,631),
 (1.81,3.47,10.245,824,176),(-1.81,3.47,10.245,502,176),(1.81,0,10.245,824,492),(-1.81,0,10.245,502,492)],
 [-.2,1.33,12.5,-2,-3,61],[.2,1.98,R-2*A-.13,2,3,115],
 [(-4.5,1.72,10.125,262,332.5),(4.5,1.72,10.125,1061,332.5),
  (-5.625,2.845,10.125,166,239),(5.625,2.845,10.125,1151,236)])
fits['registration']['note']='C08 from the clear gap, just in front of the docked car. Keep 130 mm of clearance in the lens fit. A camera inside the car adds an extraneous dark vertical split. Four aperture landmarks held out.'
# DESK22. Use the four-module fit from the separate desk study. It
# recomputes the installed scenario rather than reading possibly stale data.
import runpy
desk=runpy.run_path('scripts/desk-fit.py')
d=model['lab']['desks']
w=desk['solve']('workstations',[d['x'],d['edge'],d['pitch'],d['offset']])
def toRow(stats):
 return dict(picks=[v['model']+v['pick'] for v in stats['points']],
             projection=[v['projected'] for v in stats['points']],
             medianResidualPx=stats['median'],maxResidualPx=stats['maximum'])
fits['workstations']=dict(shot='DESK22',referenceSize=[desk['width'],desk['height']],
 position=w['position'],lookAt=w['lookAt'],verticalFOV=w['fov'],**toRow(w['fit']),
 heldOut=toRow(w['checks']),note='Four modules and five boundaries. See desk-fit.json and maquette.md. Additional points in this same photograph test correspondence, not absolute scale.')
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
