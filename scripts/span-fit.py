"""Estimate C02 attachment coordinates in the fixed chamber. No image data.
Regenerate research/world.json first. Requires NumPy and SciPy.
"""
import json
from pathlib import Path
import numpy as np
from scipy.optimize import least_squares

root = Path(__file__).resolve().parents[1]
w = json.loads((root / 'research/world.json').read_text())
c = next(item for item in w['cameras'] if item['id']=='span')
q = w['dimensions']['span']
a = w['anchors']
frame = [2500,1250]
eye = np.array(c['pos'])
axis = np.array(c['at'])-eye
axis /= np.linalg.norm(axis)
right = np.cross(axis,[0,1,0])
right /= np.linalg.norm(right)
basis = np.array([right,np.cross(right,axis),axis])
f = 625/np.tan(np.deg2rad(c['fov']/2))
# Manual centres. The pin can be several pixels from the centre of its
# block. Each end of the crossing has two anchors. The middle shares two.
joints = np.array([[272,463],[272,795],[735,500],[736,754],[1012,531],[1009,720],
                   [528,629],[886,628]],float)
names = ['Outer upper pin','Outer lower pin','Centre upper pin','Centre lower pin',
         'Inner upper pin','Inner lower pin','Outer hub','Inner hub']

def coords(q,x):
    near,middle,far,y,h=q
    return np.array([[x,b,z] for z in [near,middle,far] for b in [y+h,y-h]]+
                    [[x,y,(near+middle)/2],[x,y,(middle+far)/2]])

def project(values,x):
    p=(coords(values,x)-eye)@basis.T
    return p[:,:2]*[f,-f]/p[:,2:]+[1250,625]

def rms(delta):
    return round(float(np.sqrt(np.mean(np.sum(delta**2,axis=1)))),3)

def check(values,x):
    p=project(values,x)
    return dict(halfWidth=x,anchorZ=np.round(values[0:3][::-1],5).tolist(),
                hubY=round(values[3],5),halfHeight=round(values[4],5),
                fitRms=rms((p-joints)[:6]),hubRms=rms((p-joints)[6:]),
                points=np.c_[joints,p].round(3).tolist())

d=(a['outerDock']+a['innerDock'])/2
first=[d+3.58,d,d-3.58,1.665,1.365]
hypotheses=[]
for x in [1.45,1.55,1.64,1.70,1.79]:
    result=least_squares(lambda v: (project(v,x)-joints)[:6].ravel(),first)
    hypotheses.append(check(result.x,x))
selected=check([*q['anchorZ'][::-1],q['hubY'],q['braceHalf']],q['halfWidth'])
guide=dict(ref='C02',frame=frame,pos=c['pos'],at=c['at'],fov=c['fov'],labels=names,
           points=selected['points'],fitRms=selected['fitRms'],checkCount=2,checkRms=selected['hubRms'])
study=dict(method='At fixed lens and side plane, fit three attachment stations and common upper and lower heights to six pin centres. Compare two additional hub positions. The hubs informed the first symmetric trial and are not independent holdouts.',
           limitations='Single edited image. Pin and lug centre are ambiguous. Projective equivalence prevents inference of the true width. End returns and the unseen side are estimates.',
           equalPanels=check(first,1.64),trials=hypotheses,installed=selected,guide=guide)
assert selected['fitRms']<4 and selected['hubRms']<11
assert min(q['anchorZ'])>a['innerDock'] and max(q['anchorZ'])<a['outerDock']
print(json.dumps(study,indent=2))
