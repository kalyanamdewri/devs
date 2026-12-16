"""C08. A sub-window that tests depth, independent of the fitted front wall.
Run after npm run plans. NumPy and SciPy. No photograph file is required.
"""
import json
from pathlib import Path
import numpy as np
from scipy.optimize import minimize_scalar

w = json.loads(Path('research/world.json').read_text())
c = next(k for k in w['cameras'] if k['id'] == 'registration')
q = w['dimensions']['cube']
T, R, Y = q['third'], q['radius'], q['centreY']
B = q['reveal']
W, H = 1330, 665

# Ends of the two transmitted patches at mid-height. The right one
# has a dark occluding shape and is less certain. No use in fit.py.
measure = np.array([[36., 157.], [1162., 1279.]])
eye = np.array(c['pos'])
forward = np.array(c['at']) - eye
forward /= np.linalg.norm(forward)
right = np.cross(forward, [0, 1, 0])
right /= np.linalg.norm(right)
up = np.cross(right, forward)
basis = np.stack([right, up, forward])
f = H / (2*np.tan(np.deg2rad(c['fov'])/2))

def project(p, d):
    # Keep the projected pitch on the front face fixed as the eye
    # moves back. Retain the fitted yaw and pitch and the small offset.
    focal = f * d / (eye[2] - R)
    xyz = (np.asarray(p) - [*eye[:2], R+d]) @ basis.T
    return [W/2, H/2] + xyz[:, :2] * [focal, -focal] / xyz[:, 2:]

def intercept(a, b):
    return a[0]+(b[0]-a[0])*(H/2-a[1])/(b[1]-a[1])

def transmitted(d, side, wall, clear=False):
    # At Y=centre, on each jamb plane the two projected vertical
    # edges bound an interval. Intersect all four intervals. This is
    # a geometric visibility envelope, independent of glass response.
    radius = T/6 - (0 if clear else B['bead'])
    lip = 0 if clear else B['jambProjection']
    ends = []
    for depth in [R+lip, R-wall-lip]:
        for axis in ['front', 'side']:
            def point(u,v):
                return [side*u,Y+v,depth] if axis=='front' else [side*depth,Y+v,u]
            limits = sorted(intercept(*project([point(u,-radius), point(u,radius)],d))
                            for u in [T-radius,T+radius])
            ends.append(limits)
    low, high = np.array(ends).T
    return [max(low), min(high)]

def pair(d, wall, clear=False):
    return np.array([transmitted(d,s,wall,clear) for s in (-1,1)])

near = w['anchors']['berth'][0] - w['dimensions']['pod']['side']/2
def row(d,wall,clear=False):
    observed = pair(d,wall,clear)
    result = dict(z=round(R+d,4),verticalFov=round(np.rad2deg(2*np.arctan(H*(eye[2]-R)/(2*f*d))),3),
                  wall=wall,trim=not clear,intervalsPx=observed.round(1).tolist(),
                  widthsPx=np.diff(observed,axis=1).ravel().round(1).tolist(),
                  edgeErrorsPx=(observed-measure).round(1).tolist(),
                  rmsPx=round(np.mean((observed-measure)**2)**.5,2),
                  beforeParkedCabin=bool(R+d<=near))
    return result

def best(wall, side=None, clear=False):
    keep = slice(None) if side is None else side
    def loss(d):
        return np.sum((pair(d,wall,clear)[keep]-measure[keep])**2)
    d = minimize_scalar(loss,bounds=(3.,8.),method='bounded').x
    return row(d,wall,clear)

t=q['wall']
result=dict(shot='C08',resolution=[W,H],lineY=H/2,
    method='Manual patch extents. Pinhole intersections with both jambs at each opening. Horizontal centreline only. Maintain apparent front pitch. No fitting of the active camera from the transmitted patches.',
    limitations='Interpretation of bright areas as views through two openings is a hypothesis. Compositing, unmodelled occluders, flare, crop and the underlying geometry could also change those boundaries.',
    measuredPx=measure.tolist(),nominalNoseZ=round(near,4),
    active=row(eye[2]-R,t),idealThinSheet=row(eye[2]-R,0.,True),
    free=best(t),freeWestOnly=best(t,0),freeEastOnly=best(t,1),
    alternativeWallDepths=[best(.18),best(.45),best(0.,clear=True)])
assert result['active']['beforeParkedCabin']
assert result['active']['rmsPx']>result['free']['rmsPx']
assert not result['free']['beforeParkedCabin']
for k in ['active','idealThinSheet','free','freeWestOnly','freeEastOnly']:
    e=result[k]
    print(k,e['z'],e['verticalFov'],e['intervalsPx'],e['rmsPx'])
Path('research/through-window.json').write_text(json.dumps(result,indent=2)+'\n')
