"""C08. A second, conditional lens estimate from the outline around the core.
Requires NumPy and SciPy. Optional --source checks the original file locally with
Pillow. Writes no images. Run from the repository root after npm run plans.
"""
import argparse
from hashlib import sha256
import json
from pathlib import Path

import numpy as np
from scipy.optimize import brentq, minimize_scalar

P=Path('research')
def read(name):
    return json.loads((P/(name+'.json')).read_text())

world=read('world')
q=world['dimensions']
anchors=world['anchors']
R=q['cube']['radius']
c=next(s for s in world['cameras'] if s['id']=='registration')
source=next(s for s in read('shots') if s['id']=='C08')
through=read('through-window')
W,H=source['size']
assert (W,H)==(2500,1250)
front=np.array(c['at'])-np.array(c['pos'])
front/=np.linalg.norm(front)
right=np.cross(front,[0,1,0])
right/=np.linalg.norm(right)
basis=np.stack([right,np.cross(right,front),front])
x,y,z=c['pos']
scale=H/(2*np.tan(np.deg2rad(c['fov']/2))*(z-R))
L=q['lab']
height=L['ceiling']
sleeve=L['well']
core=L['cell']
pod=q['pod']
end=anchors['berth'][0]-pod['side']/2
seal=end+pod['sealInset'][1]
landmarks=[
    ('Outer dark boundary',502,770,'vertical'),
    ('Inner bright strips',529,745,'vertical'),
    ('Uprights beside the column',1173,1316,'horizontal')]
spans=np.array([e-s for _,s,e,_ in landmarks])

def rays(depth):
    return np.array([x,y,depth]),scale*(depth-R)

def project(p,depth):
    o,f=rays(depth)
    a=(np.array(p)-o)@basis.T
    return [W/2,H/2]+a[:,:2]*[f,-f]/a[:,2:]

def measure(depth,h=height,r=sleeve,d=core):
    a=project([[0,h,d],[0,0,d],[0,h,r],[0,0,r],[-r,h/2,r],[r,h/2,r]],depth)
    return np.array([a[1,1]-a[0,1],a[3,1]-a[2,1],a[5,0]-a[4,0]])

def fit(h=height,r=sleeve,d=core,marks=spans):
    return minimize_scalar(lambda eye:np.sum((measure(eye,h,r,d)-marks)**2),
                           bounds=(R+2,R+10),method='bounded').x

def constrain(i,dim=spans):
    return brentq(lambda eye:measure(eye)[i]-dim[i],R+2,R+10)

# Explicitly include all four reveal planes. A reveal can widen behind
# the opening, but the outer corners still fix the uncut silhouette.
def boundaries(depth,opening='installed'):
    cube=q['cube']
    lip=cube['reveal']['jambProjection']
    a=cube['third']
    b=a/6
    frontBack=(R+lip,R-cube['wall']-lip)
    tr=cube['reveal']['bead']
    result=[]
    for sign in (-1,1):
        bounds=[]
        for index,surface in enumerate(frontBack):
            if index and opening=='limit':
                continue
            if opening=='limit':
                surface=R
            width=b-(0 if opening!='installed' else tr)
            if index and opening=='splay':
                width+=.20
            if opening=='splay' and not index:
                surface=R
            for axis in [0,2]:
                def intercept(u):
                    q=[[sign*u,v,surface] if axis==0 else [sign*surface,v,u] for v in (0,height)]
                    top,bottom=project(q,depth)
                    return top[0]+(bottom[0]-top[0])*(H/2-top[1])/(bottom[1]-top[1])
                bounds.append(sorted(intercept(u) for u in [a-width,a+width]))
        result.append([max(t[0] for t in bounds),min(t[1] for t in bounds)])
    return np.array(result)

def window(depth,opening='installed'):
    edges=boundaries(depth,opening)
    observed=np.array(through['measuredPx'])*(W/through['resolution'][0])
    return dict(limits=edges.round(2).tolist(),widths=np.diff(edges,axis=1).ravel().round(2).tolist(),
                rms=float(np.round(np.mean((observed-edges)**2)**.5,3)))

def frustum(depth):
    if depth<=seal: return None
    o,f=rays(depth)
    v=np.array([[u,v,f]for u in (-W/2,W/2)for v in (-H/2,H/2)])@basis
    hit=o+(seal-o[2])/v[:,2:]*v
    return [hit[:,0].min(),hit[:,0].max()]

def max_offset(depth):
    return max(abs(i) for i in frustum(depth))

def row(label,depth):
    a=frustum(depth)
    p=measure(depth)
    face=window(depth)
    return dict(name=label,z=round(float(depth),5),fov=round(float(np.rad2deg(2*np.arctan(H/(2*scale*(depth-R))))),5),
                inside=bool(depth>end),glassX=None if a is None else np.round(a,4).tolist(),
                windows=face,spans=p.round(2).tolist(),spanRms=float(np.round(np.mean((p-spans)**2)**.5,3)))

if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--source',action='store_true')
    args=parser.parse_args()
    if args.source:
        from PIL import Image
        from scipy.ndimage import gaussian_filter1d
        f=P/source['local']
        assert sha256(f.read_bytes()).hexdigest()==source['sha256']
        rgb=np.asarray(Image.open(f).convert('RGB'),float)
        assert rgb.shape==(H,W,3)
        luma=rgb@[.2126,.7152,.0722]
        def sample(a,b):
            p=gaussian_filter1d(np.mean(luma[:,a:b],1),1.)
            edge=[]
            for lo,hi,op in [(480,518,np.argmin),(520,539,np.argmax),(740,758,np.argmax),(765,784,np.argmin)]:
                edge.append(lo+int(op(np.diff(p[lo:hi]))))
            return edge
        strips=[sample(a,b) for a,b in [(1190,1210),(1280,1309)]]
        # These regions avoid the brightest part of the apparatus.
        assert np.all(np.abs(np.array(strips)-[502,527,742,770])<=(2,2,2,12)),strips
        h=gaussian_filter1d(np.median(luma[657:741],0),1.)
        picks=[a+int(np.argmin(h[a:b])) for a,b in [(1168,1184),(1306,1325)]]
        assert np.all(np.abs(np.array(picks)-[1173,1316])<=2),picks

    visibleLimit=brentq(lambda v:max_offset(v)-pod['glassSpan']/2,seal+.001,end+2)
    v=fit()
    scenarios=[row('Clear gap',z),row('Cabin glass',15.30),row('First join at frame edge',visibleLimit),
               row('Fit enclosure alone',v),row('Fit two window patches alone',through['free']['z'])]
    grid=[]
    for h in [3.2,height,3.7,3.9]:
        for r in [.96,sleeve,1.125,1.18]:
            for d in [3.2,core,3.55]:
                for e in [-6,0,6]:
                    grid.append([h,r,d,e,fit(h,r,d,spans+e)])
    values=np.array(grid)
    centre=values[(values[:,1]==sleeve)&(values[:,2]==core)&(values[:,3]==0)]
    assert np.allclose(np.array(scenarios[0]['windows']['limits'])*1330/W,through['active']['intervalsPx'],atol=.07)
    assert np.isclose(scenarios[-1]['windows']['rms']*1330/W,through['free']['rmsPx'],atol=.02)
    sensitivity=dict(inputs='Ceiling [3.2, 3.46, 3.7, 3.9], glass half-width [0.96, 1.06, 1.125, 1.18], core plane [3.2, 3.375, 3.55] metres. Each apparent dimension varied by the same [-6, 0, +6] pixels.',
                     trials=len(grid),minZ=round(float(values[:,4].min()),4),maxZ=round(float(values[:,4].max()),4),
                     beforeCar=int((values[:,4]<end).sum()),beforeJoin=int((values[:,4]<=visibleLimit).sum()),
                     ceilingOnly=centre[:,[0,4]].round(4).tolist())
    data=dict(id='C08',frame=[W,H],imageSha256=source['sha256'],lens=c['id'],basis='Keep the apparent pitch at the front plane fixed. Solve depth and field from the two nested heights and one width alone. Separate from the two transmitted side windows.',
              caveat='Conditional on three feature identities, ceiling height and two depths. Reflections, occlusion and postproduction can change the outlines. Variants measure sensitivity and have no probability weight.',
              marks=[dict(feature=label,axis=axis,start=start,end=stop,span=stop-start,individualZ=round(constrain(i),4))
                     for i,(label,start,stop,axis) in enumerate(landmarks)],
              pod=dict(noseZ=round(end,5),glassZ=round(seal,5),seamX=pod['glassSpan']/2),
              cases=scenarios,trimAtCurrent={k:window(z,k) for k in ['installed','splay','limit']},sensitivity=sensitivity)
    print(json.dumps(data,indent=2))
