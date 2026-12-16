"""Fit the six sloping cases, retaining the common workstations and gallery lenses.
From the project root: .venv/bin/python -B scripts/case-fit.py > research/case-fit.json
Only landmark values, existing geometry and the calibrated miniature are needed.
"""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares
from maquette import model, plane, project as model_project


WORLD=json.loads(Path('research/world.json').read_text())
LAB=WORLD['dimensions']['lab']
FIXTURE=LAB['equipment']
C,Q,W=LAB['cell'],LAB['well'],LAB['wall']
GAP=FIXTURE['gap']
OLD=np.array([7.34,-2.744,.587,1.])
ACTIVE=np.array([FIXTURE[k]for k in ('x','first','pitch','housingScale')])
NATIVE=np.array([2500,1668])
REVERSE=np.array([1600,1067])


def lens(name):
    row=next(k for k in WORLD['cameras']if k['id']==name)
    eye=np.array(row['pos'])
    d=np.array(row['at'])-eye
    return np.r_[eye,np.degrees(np.arctan2(-d[0],-d[2])),
                 np.degrees(np.arctan2(d[1],np.hypot(d[0],d[2]))),row['fov']]


DESK=lens('workstations')
ART=lens('gallery')


def project(pts,cam=DESK,size=NATIVE):
    yaw,pitch,fov=np.radians(cam[3:])
    forward=[-np.sin(yaw)*np.cos(pitch),np.sin(pitch),-np.cos(yaw)*np.cos(pitch)]
    right=[np.cos(yaw),0,-np.sin(yaw)]
    xyz=(np.asarray(pts)-cam[:3])@np.array([right,np.cross(forward,right),forward]).T
    return size/2+xyz[...,:2]/xyz[...,2:]*(size[1]/(2*np.tan(fov*.5)))


def fixture(v):
    x,z,p=v[:3]
    # The active front is X-negative. Return the six shell hulls in the
    # same order as src/world/stands.ts, excluding the small bevels.
    h=FIXTURE['height']
    y=FIXTURE['deck']
    base=y+.024
    template=np.array([[x+dx,k,s*.155] for dx,k in
                 [(-.248,base),(.248,base),(.248,h),(-.018,h),(-.248,base+.034)]
                 for s in (-1,1)])
    zz=z+np.arange(6)*p+GAP*(np.arange(6)>=3)
    hull=template[None,:,:]+zz[:,None,None]*np.array([0.,0.,1.])
    if len(v)>3:
        hull[:,:,0]=x+(hull[:,:,0]-x)*v[3]
        hull[:,:,2]=zz[:,None]+(hull[:,:,2]-zz[:,None])*v[3]
    frame_z=zz[[1,4],None]+(p-.047/3)*(np.arange(4)-1.5)
    half=.5*(FIXTURE['width']-FIXTURE['rail'])
    # feet[bank, row_joint, side, xyz]
    feet=frame_z[:,:,None,None]*np.array([0.,0.,1.])+np.array([[x-half,0,0],[x+half,0,0]])
    return hull,feet


def span(points):
    return np.stack((points.min(axis=-2),points.max(axis=-2)),axis=-2)


# Approximate x spans of the six visible housing profiles in DESK22.
# These are the same annotations as bench-reverse.py.
EDGES=np.array([[2105,2158],[2161,2211],[2216,2266],[2275,2338],[2342,2392],[2396,2448]])
CENTERS=EDGES.mean(axis=1)
TOP=np.array([744,745,745,744,744,744])
# Rough native positions of bottom rails or feet. As the near and far
# uprights project over one another, use a free floor segment, not IDs.
FEET=np.array([[2109,892],[2165,889],[2221,891],[2276,896],[2296,900],[2348,902],[2400,903],[2444,895]])


def desk(v,cam=DESK):
    hull,feet=fixture(v)
    edges=span(project(hull,cam))
    base=project(feet,cam)
    return dict(edges=edges,centers=edges[:,:,0].mean(axis=1),
                width=edges[:,1,0]-edges[:,0,0],feet=base)


def floor_delta(v,foot=FEET,cam=DESK):
    f=desk(v,cam)['feet'].reshape(8,2,2)
    line=f[[0,-1]]
    slope=(line[1,:,1]-line[0,:,1])/(line[1,:,0]-line[0,:,0])
    return (line[0,:,1]+(foot[:,0,None]-line[0,:,0])*slope).mean(axis=1)-foot[:,1]


def rms(e):
    return np.sqrt(np.mean(e**2))


def center(v):
    return v[1]+2.5*v[2]+.5*GAP


def constrained(seed=ACTIVE,fix=None,xd=0.,floor=0.,width=0.,cam=DESK,observed=CENTERS):
    q=seed.copy()
    fix=fix or {}
    for i,a in fix.items():q[i]=a
    select=[k for k in range(len(q))if k not in fix]
    def decode(r):
        p=q.copy()
        p[select]=r
        return p
    def loss(r):
        v=decode(r); s=desk(v,cam)
        terms=[(s['centers']-observed-xd)/5.,
               (s['width']-np.diff(EDGES).ravel())*width/6.,
               floor*floor_delta(v,cam=cam)/9.]
        return np.concatenate(terms)
    lo=np.array([4.1,-3.2,.36,.6])[select]
    hi=np.array([9.38,.2,.82,1.12])[select]
    sol=least_squares(loss,q[select],bounds=(lo,hi))
    assert sol.success
    return decode(sol.x)


def virtual(v,cam=ART):
    hull,feet=fixture(v)
    out={}
    for z in (-C,-Q,Q,C):
        target=hull.copy();target[...,2]=2*z-target[...,2]
        pt=target.mean(axis=1)
        along=(z-cam[2])/(pt[:,2]-cam[2])
        hit=(pt-cam[:3])*along[:,None]+cam[:3]
        valid=((abs(hit[:,0])<abs(z))&(along>0)&(along<1)
               &(hit[:,1]>0)&(hit[:,1]<LAB['ceiling']))
        pixels=span(project(target,cam,REVERSE))
        out[z]=dict(edges=pixels,centers=pixels[:,:,0].mean(axis=1),hit=hit,valid=valid)
    return out


def profile(v,t):
    from scipy.spatial import ConvexHull
    vertices,_=fixture(v)
    faces=project(vertices)
    line=[]
    for pts in faces:
        h=ConvexHull(pts)
        p=pts[h.vertices]
        q=np.roll(p,1,axis=0)
        y=t*pts[:,1].max()+(1-t)*pts[:,1].min()
        mask=(q[:,1]-y)*(p[:,1]-y)<=0
        left,right=p[mask],q[mask]
        line.append(np.sort(left[:,0]+(y-left[:,1])*(right[:,0]-left[:,0])/(right[:,1]-left[:,1]))[[0,-1]])
    a=np.array(line)
    return a,np.diff(a).ravel(),a[1:,0]-a[:-1,1]


# Measured dark spans around y=751. Mean RGB<105
# on y=750..752 inclusive, x endpoints inclusive. Post covers span 1.
UPPER=np.array([[2105,2156],[2172,2212],[2221,2261],[2296,2340],[2355,2394],[2404,2444]])
LOWER=np.array([[1996,2261],[2283,2445]])
UPPER_WIDTH=np.diff(UPPER).ravel()[1:]+1
# ART14, independent rough x brackets. Assigning particular case IDs
# here would turn uncertain reflections into spurious correspondences.
ART_BRACKETS=dict(leftOuter=[[0,54],[57,117],[120,171]],leftInner=[[397,435],[444,491]],
                  rightInnerPeak=1093,rightOuter=[[1421,1450],[1461,1512],[1530,1584]])
PANES={-C:'leftOuter',-Q:'leftInner',Q:'rightInner',C:'rightOuter'}


def closest_radial(a,b):
    # Minimum radius from Y axis to line segment endpoint or foot.
    a=np.asarray(a)[...,[0,2]]
    d=np.asarray(b)[...,[0,2]]-a
    t=np.clip(-np.sum(a*d,axis=-1)/np.sum(d*d,axis=-1),0,1)
    return np.linalg.norm(a+d*t[...,None],axis=-1)


def reverse(v):
    hull,_=fixture(v)
    target=hull.mean(axis=1)
    data={}
    for z,row in virtual(v).items():
        mask=row['valid']
        hit=row['hit'][mask]
        near=np.minimum(closest_radial(ART[:3],hit),closest_radial(hit,target[mask]))
        data[PANES[z]]=dict(ids=np.flatnonzero(mask)+1,centerX=row['centers'][mask],
                            nearAxis=near,mirrorHit=hit)
    return dict(directBox=span(project(hull.reshape(-1,3),ART,REVERSE)),
                directRadius=closest_radial(ART[:3],target),panes=data)


def model10(v):
    ref=model()
    h=plane(ref['floorH'],ref['up'],FIXTURE['height'])
    hull,_=fixture(v)
    # Entire plan footprint placed at the top plane, for searching only.
    xy=model_project(h,hull.reshape(-1,3)[:,[0,2]])
    return span(xy)


def clearance(v):
    solids={r['id']:r for r in WORLD['solids']}
    x,first,pitch,_=v
    half=FIXTURE['width']/2+FIXTURE['footRadius']-FIXTURE['rail']/2
    depth=3*pitch+2*FIXTURE['footRadius']-.047
    north=first+pitch-depth/2
    south=first+4*pitch+GAP+depth/2
    if np.array_equal(v,ACTIVE):
        for j in range(2):
            part=solids['STANDS-'+str(j+1)]
            assert np.allclose([part[k] for k in ('x','z','w','d')],
                               [x,first+(1+3*j)*pitch+j*GAP,half*2,depth])
    a,b,c=[solids[k]for k in ('CINEMA-S-B','SCAN-N-B','CORE-E-B')]
    approach=next(d['x']for d in WORLD['doors'] if d['id']=='DOOR-CINEMA-S')
    return dict(boundsXZ=[[x-half,north],[x+half,south]],bankGap=3*pitch+GAP-depth,
                north=north-a['z']-a['d']/2,south=b['z']-b['d']/2-south,
                east=W-x-half,west=x-half-c['x']-c['w']/2,
                approachX=approach,afterRadiusAtApproach=x-half-approach-.295)


def summary(v,cam=DESK):
    d=desk(v,cam)
    e=d['centers']-CENTERS
    w=d['width']-np.diff(EDGES).ravel()
    return dict(layout=v,midpointZ=center(v),centerError=e,centerRMS=rms(e),
                floorRMS=rms(floor_delta(v,cam=cam)),widthRMS=rms(w),
                topRMS=rms(d['edges'][:,0,1]-TOP))


def detail(v):
    summary_row=summary(v)
    edges=desk(v)['edges']
    upper=profile(v,.3)
    lower=profile(v,.9)
    return dict(**summary_row,deskEdges=edges,topDelta=edges[:,0,1]-TOP,feet=desk(v)['feet'],
                profiles=dict(upperWidths=upper[1],upperGaps=upper[2],lowerGaps=lower[2],
                              upperLastFiveRMS=rms(upper[1][1:]-UPPER_WIDTH)),
                clearance=clearance(v),ART14=reverse(v),MODEL10Region=model10(v))


def jitter():
    row=json.loads(Path('research/lens-fits.json').read_text())['workstations']
    picks=np.array(row['picks'])
    size=np.array(row['referenceSize'])
    rng=np.random.default_rng(22514)
    bounds=([-9.72,.94,7.9,-45,-14,25],[-7.5,1.92,9.75,-4,14,74])
    def one(delta,cases):
        def residual(cam):
            return (project(picks[:,:3],cam,size)-picks[:,3:]-delta).ravel()
        sol=least_squares(residual,DESK,bounds=bounds,loss='soft_l1',f_scale=6)
        assert sol.success
        cam=sol.x
        q=constrained(fix={0:ACTIVE[0],3:ACTIVE[3]},cam=cam,observed=CENTERS+cases)
        return np.r_[cam,q[1:3],center(q),summary(OLD,cam)['centerRMS'],summary(ACTIVE,cam)['centerRMS']]
    trials=np.array([one(rng.uniform(-3,3,(len(picks),2)),rng.uniform(-3,3,6))for _ in range(96)])
    return dict(seed=22514,repeats=len(trials),jitter=3,labels=['eyeX','eyeY','eyeZ','yaw','pitch','verticalFov',
                'fittedFirst','fittedPitch','fittedMidpoint','oldRMS','activeRMS'],
                original=one(0,0),p05MedianP95=np.percentile(trials,[5,50,95],axis=0),
                activeBetter=int(np.sum(trials[:,10]<trials[:,9])))


def report():
    x=ACTIVE[0]
    alt=np.array(json.loads(Path('research/maquette.json').read_text())['paired']['DESK22']['camera'])
    first=constrained(OLD,{0:x,2:OLD[2],3:OLD[3]})
    pitch=constrained(OLD,{0:x,3:OLD[3]})
    scaled=constrained(fix={0:x},width=1,floor=1)
    free=constrained(width=1,floor=1)
    fixed=np.r_[ACTIVE[:3],1.]
    only_x=constrained(OLD,{1:OLD[1],2:OLD[2],3:1.})
    alternate=constrained(fix={0:x},cam=alt,width=1,floor=1)
    off=project([[W,FIXTURE['height'],-C]])[0,0]-2140
    shifted=constrained(fix={0:x,3:ACTIVE[3]},xd=off)
    sweep=[]
    for sample in [7.05,7.34,7.75,8.36,8.80,9.25]:
        v=constrained(fix={0:sample},width=1,floor=1)
        left=virtual(v)[-Q]
        sweep.append(dict(**summary(v),east=clearance(v)['east'],leftInnerX=left['centers'][left['valid']]))
    assert summary(ACTIVE)['centerRMS']<summary(OLD)['centerRMS']
    return dict(axes='X,Y,Z metres. Native pixels from upper left. Degrees. IDs 1–6 from north to south.',
                layoutOrder=['x','firstZ','pitch','housingScale'],extraGap=GAP,
                lensOrder=['eyeX','eyeY','eyeZ','yaw','pitch','verticalFov'],
                DESK22=dict(size=NATIVE,cam=DESK,edges=EDGES,top=TOP,upperInclusive=UPPER,lowerInclusive=LOWER,feet=FEET),
                ART14=dict(size=REVERSE,cam=ART,approximate=ART_BRACKETS),MODEL10=dict(size=[2000,1334]),
                earlier=detail(OLD),active=detail(ACTIVE),
                fits=dict(onlyFirst=summary(first),onlyX=summary(only_x),onlyXClearance=clearance(only_x),
                          firstPitch=summary(pitch),activeFullSize=detail(fixed),
                          fixedX=summary(scaled),joint=summary(free),sweep=sweep),
                stability=dict(jitter=jitter(),alternateLens=alt,altDesk=summary(alternate,alt),
                               altFree=summary(constrained(cam=alt,width=1,floor=1),alt),
                               altActive=summary(ACTIVE,alt),altEarlier=summary(OLD,alt),
                               openingX=2140,nearEdgeError=off,correctedLayout=shifted,
                               correctedRMS=rms(desk(shifted)['centers']-CENTERS-off)))


def rounded(v):
    if isinstance(v,dict):return {k:rounded(a)for k,a in v.items()}
    if isinstance(v,np.ndarray):return rounded(v.tolist())
    if isinstance(v,(list,tuple)):return [rounded(x)for x in v]
    if isinstance(v,(float,np.floating)):return round(float(v),5)
    if isinstance(v,np.integer):return int(v)
    return v


def verify():
    from hashlib import sha256
    from PIL import Image
    from scipy.ndimage import find_objects, label

    refs=json.loads(Path('research/shots.json').read_text())
    for row in refs:
        if row['id'] not in ('ART14','DESK22','MODEL10'): continue
        path=Path('research')/row['local']
        assert sha256(path.read_bytes()).hexdigest()==row['sha256']
        if row['id']=='DESK22':
            with Image.open(path) as frame:
                assert tuple(NATIVE)==frame.size
                def measure(y):
                    scan=frame.crop((0,y-1,frame.width,y+2)).convert('RGB')
                    pixels=np.asarray(scan).mean(axis=(0,2))
                    groups=find_objects(label(pixels<105)[0])
                    return [[q.start,q.stop-1]for (q,)in groups if 2155<q.stop<2450]
                assert np.array_equal(measure(751),UPPER)
                assert np.array_equal(measure(763),LOWER)


if __name__=='__main__':
    import sys
    if '--images' in sys.argv: verify()
    print(json.dumps(rounded(report()),indent=2,allow_nan=False))
