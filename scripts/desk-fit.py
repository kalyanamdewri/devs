"""Installed office study. Fixed pixel picks on DESK22 normalized to 775x517.
All projections use the existing room axes in metres. Do not force the
maquette to have the same spacing as the installation. Run after npm run plans.
"""
from pathlib import Path
import json,argparse
import numpy as np
from scipy.optimize import least_squares

root=Path(__file__).resolve().parents[1]
model=json.loads((root/"research/world.json").read_text())['dimensions']
width,height=775,517
C=model['lab']['cell']
Q=model['cube']['radius']
W=model['lab']['wall']
# x positions of frame joints along the viewer-facing rail. A second
# set at floor level is withheld. The two rows do not necessarily have
# identical equipment spacing. Only the near row can be resolved in full.
lips=[(528,345),(390,307),(315,290),(270,279),(242,272)]
feet=[(519,503),(386,418),(313,374),(270,349),(242,331)]
screens=[(484,217,568,214),(358,222,405,219),(324,225,356,224),(267,227,291,226)]
def basis(p):
 yaw,pitch=np.deg2rad(p[3:5])
 c,s=np.cos(yaw),np.sin(yaw)
 f=np.array([-s*np.cos(pitch),np.sin(pitch),-c*np.cos(pitch)])
 r=np.array([c,0,-s])
 return np.array([r,np.cross(r,f),f])

def calc(p):
 x,edge,pitch,offset=p[6:]
 fit,check=[],[]
 for i,(u,v) in enumerate(lips):
  j=i
  fit.append((x-.475,.756,edge-pitch*j,u,v,'rail '+str(i)))
  check.append((x-.433,.008,edge-.052-pitch*j,*feet[i],'leg '+str(i)))
 for j,(u1,v1,u2,v2) in enumerate(screens):
  zi=edge-(j+.5)*pitch
  xi=x+offset*(1 if j%2==0 else -1)
  fit.extend([(xi,1.479,zi-.43,u1,v1,'monitor '+str(j)+' left'),(xi,1.479,zi+.43,u2,v2,'monitor '+str(j)+' right')])
 fit.extend([(x+.475,.756,edge,650,327,'return'),(x+.433,.008,edge-.052,637,468,'outer leg'),
  (-3.375,3.46,C,538,89,'post top'),(-3.375,0,C,534,305,'post bottom'),
  (-7.875,2.845,-Q,134,190,'large top'),(-5.625,.595,-Q,205,260,'large bottom'),
  (-9.375,2.095,-Q,83,214,'west top'),(-4.125,2.095,-Q,248,214,'east top'),
  (-W,0,-W,57,278,'back corner'),(-W,3.35,-W,57,170,'rear lid')])
 check.extend([(-5.625,2.845,-Q,205,191,'large north-east'),(-7.875,.595,-Q,134,260,'large south-west'),
  (x+offset,.967,edge-.5*pitch+.43,565,294,'first near lower bezel'),
  (x+offset,.967,edge-.5*pitch-.43,484,280,'first far lower bezel')])
 def project(items):
  xyz=np.array([a[:3] for a in items])
  expected=np.array([a[3:5] for a in items])
  cam=(xyz-p[:3])@basis(p).T
  f=height*.5/np.tan(np.deg2rad(p[5]*.5))
  xy=np.array([width*.5,height*.5])+cam[:,:2]*np.array([f,-f])/np.maximum(.1,cam[:,2:])
  return xy-expected,expected,xy
 return project(fit),project(check),fit,check

def solve(name,geometry,vary=()):
 seed=np.array([-8.79,1.29,9.18,-28,-2,50.77]+geometry)
 lo,hi=np.array([-9.72,.94,7.9,-45,-14,25,-6.85,6.65,1.1,.0]),np.array([-7.5,1.92,9.75,-4,14,74,-6.16,7.92,1.58,.22])
 indices=list(range(6))+list(vary)
 def unpack(q):
  v=seed.copy();v[indices]=q;return v
 def err(q):
  return calc(unpack(q))[0][0].ravel()
 result=least_squares(err,seed[indices],bounds=(lo[indices],hi[indices]),loss='soft_l1',f_scale=6)
 p=unpack(result.x)
 a,b,fit,check=calc(p)
 def audit(data,things):
  diff,expected,predicted=data
  m=np.linalg.norm(diff,axis=1)
  return dict(median=round(float(np.median(m)),2),rms=round(float(np.sqrt(np.mean(m*m))),2),maximum=round(float(max(m)),2),
   points=[dict(id=item[-1],model=list(item[:3]),pick=list(item[3:5]),projected=predicted[i].round(2).tolist()) for i,item in enumerate(things)])
 record=dict(name=name,centreX=p[6],edgeZ=p[7],pitch=p[8],offset=p[9],position=p[:3].round(4).tolist(),
  lookAt=(p[:3]+basis(p)[2]*8).round(4).tolist(),fov=round(p[5],4),fit=audit(a,fit),checks=audit(b,check))
 print(name,'XYZ',record['position'],'at',record['lookAt'],'FOV',record['fov'],'form',np.round(p[6:],3),'median / RMS fit, checks',*[record[g][k] for g in ['fit','checks'] for k in ['median','rms']])
 return record
if __name__=='__main__':
 parser=argparse.ArgumentParser()
 parser.add_argument('--save',action='store_true')
 parser.add_argument('--geometry',type=float,nargs=4,metavar=('X','END','PITCH','OFFSET'))
 args=parser.parse_args()
 d=model['lab']['desks']
 fixed=args.geometry or [d['x'],d['edge'],d['pitch'],d['offset']]
 # The prior three-bay geometry lacks the fourth monitor and rail joint.
 # Score only four-bay hypotheses so no absent element is assigned twice.
 results=[solve('free',fixed,range(6,10)),solve('matched support',fixed,(6,7,8)),
  solve('model centres mirrored',[-6.66,7.535,1.287,.12]),solve('walk',fixed)]
 if args.save:
  out=dict(source='DESK22',size=[width,height],definition='Centre-based camera with no roll. From left to right the four variable dimensions are the row x-coordinate, nearest desk edge z-coordinate, station pitch and casing offset. Soft L1 fit. Further projected points are descriptive checks in the same image.',fits=results)
  (root/'research/desk-fit.json').write_text(json.dumps(out,indent=2)+'\n')
