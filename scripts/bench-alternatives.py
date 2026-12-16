"""Independent interpretation of the BENCH photograph.

Run with Python, numpy and scipy from the project root after npm run plans.
Only 2D picks and the current model inventory are needed.
"""
from pathlib import Path
import json
from math import cos, sin, tan, radians
import numpy as np
from scipy.optimize import least_squares


world = json.loads(Path('research/world.json').read_text())
cube, lab = (world['dimensions'][k] for k in ('cube','lab'))
seat = lab['bench']
L,W,H = seat['length'],seat['width'],seat['top']
THIRD, Y, WALL = cube['third'], cube['centreY'], cube['radius']-cube['wall']
SMALL = THIRD/9
S = SMALL/2
PITCH = 3*SMALL
FILLET = cube['reveal']
NOMINAL = cube['wall']
SEAT = next(v for v in world['solids'] if v['id']=='BENCH-BASE')
# Model units. Positive u goes right along the observed wall, d inward
# toward the observer, +Y up. Alpha turns the long bench toward +u.
# cU,cY,cD,yaw,pitch,roll,vFov, u,n,alpha,L,w,top,pad,plinth, t,cx,cy,bead
initial = np.array([3.2,1.35,11.5,-15.,-2.4,.0,14.1,
                    2.1,4.6,-.6,L,W,H,.137,.132,
                    NOMINAL,800.,450.,FILLET['bead']])
lower = np.array([-11.,.65,3.0,-66.,-26.,-3.,7.5,
                  -3.,.4,-165.,1.4,.54,.36,.070,.073,
                  .18,730.,405.,0.])
upper = np.array([18.,2.2,19.4,66.,22.,3.,82.,
                  5.5,12.,165.,5.4,1.10,.61,.225,.23,
                  .45,870.,495.,.05])
camera_only = tuple(range(7))
rigid = camera_only+(7,8,9)
flex = rigid+(10,11)
soft = flex+(12,13,14,15)
# Beam crossing points at the visible inner edges of the reveals.
# Coordinates on the 1600 x 900 source, not a resampled plate.
OPENING = {
    'smallLeft': [(625,118),(624,226)],
    'smallRight': [(812,125),(811,283)],
    'smallTop': [(671,90),(793,86)],
    'smallBottom': [(735,294),(798,295)],
    'largeLeft': [(1027,78),(1023,449)],
    'largeBottom': [(1109,513),(1424,523)],
}
DEPTH = {
    'smallLeft': [(656,135),(655,209)],
    'smallTop': [(676,101),(796,98)],
    'largeLeft': [(1044,152),(1040,412)],
}
FACE = [(1004,749),(1371,774),(1017,687),(1353,700)]
LINES = {
    'leftPad': [(1020,685),(1109,633)],
    'rightPad': [(1354,699),(1424,598)],
    'rightBase': [(1385,744),(1428,654)],
    'far': [(1346,561),(1424,562)],
}
# Secondary measurements. Heavier shadows surround both lower corners.
BASE = [(1004,811),(1370,833)]
RESERVED = {'leftPad':[(1071,653)],'rightPad':[(1400,630)],
            'rightBase':[(1409,694)],'far':[(1385,561)]}


def project(p, xyz):
    a,b,c = map(radians, p[3:6])
    right = (cos(a),0.,sin(a))
    up = (-sin(a)*sin(b),cos(b),cos(a)*sin(b))
    towards = (sin(a)*cos(b),sin(b),-cos(a)*cos(b))
    q = (np.asarray(xyz)-p[:3]) @ np.array([right,up,towards]).T
    f = 400/tan(.5*radians(p[6]))
    xy = (q[...,:2]/np.maximum(q[...,2:],.06)) @ np.array([[cos(c),sin(c)],[sin(c),-cos(c)]])
    return p[16:18]+xy*f


def windows(p):
    bead = p[18]
    t = p[15]
    def edges(dl, dt):
        left,right = -S+bead,S-bead
        i,j = Y+S-bead,Y-S+bead
        large = 3*S+bead
        bottom = Y-3*S+bead
        return [
            [[left,i,dl],[left,j,dl]],
            [[right,i,dl],[right,j,dl]],
            [[left,i,dt],[right,i,dt]],
            [[left,j,dt],[right,j,dt]],
            [[large,Y+3*S-bead,dl],[large,bottom,dl]],
            [[large,bottom,dt],[PITCH+3*S-bead,bottom,dt]],
        ]
    jp,hp = FILLET["jambProjection"],FILLET["headProjection"]
    return np.array(edges(jp,hp)+[edges(-t-jp,-t-hp)[i] for i in (0,2,4)])


def bench(p):
    u,n,a,l,w,h,pad,plinth = p[7:15]
    c,s = cos(radians(a)),sin(radians(a))
    def point(x,y,k):
        return [u+x*c+k*s,y,n+x*s-k*c]
    r=w/2
    lip = h-pad
    end = [point(t*r,lip,0.) for t in (-1,1)]
    turned = [point(t*(r-.03),h-.004,.02) for t in (-1,1)]
    base = [point(t*r,lip-plinth,0.) for t in (-1,1)]
    lines = [[point(t*(r-.03),h-.004,.02),point(t*(r-.03),h-.004,l-.02)] for t in (-1,1)]
    lines += [[point(r,lip,0.),point(r,lip,l)],[lines[0][1],lines[1][1]]]
    footprint = [point(t*r,0.,k) for k in (0.,l) for t in (-1,1)]
    return np.array(end+turned+base),np.array(lines),np.array(footprint)[:,[0,2]]


def nearest(edges, picks):
    d = edges[:,1]-edges[:,0]
    e = picks-edges[:,0,None]
    den = np.maximum((d*d).sum(axis=1),1.e-8)
    v = np.clip((e*d[:,None,:]).sum(axis=2)/den[:,None],0.,1.)
    return e-v[...,None]*d[:,None,:]


boundary = np.array([*OPENING.values(),*DEPTH.values()])
bench_lines = np.array(list(LINES.values()))
held = np.array(list(RESERVED.values()))


def measure(p):
    ends,lines,pts = bench(p)
    seat_edges = project(p,lines)
    windows_d = nearest(project(p,windows(p)),boundary)
    seat_d = nearest(seat_edges,bench_lines)
    corners = project(p,ends)
    return dict(opening=windows_d[:6].reshape(-1,2),depth=windows_d[6:].reshape(-1,2),
                face=corners[:4]-FACE,edges=seat_d.reshape(-1,2),check=nearest(seat_edges,held).reshape(-1,2),
                lower=corners[4:]-BASE), pts


def objective(p, depth=1., regulation=1., alternative=None):
    g, footprint = measure(p)
    out = [g['opening'].ravel()/4.,g['depth'].ravel()*depth/4.,
           g['face'].ravel()/5.,g['edges'].ravel()/4.,g['lower'].ravel()/10.]
    near = footprint[:,1]
    # All endpoints are inside the room and in front of the observer.
    out.append(np.minimum([near.min()-.055, p[2]-near.max()-.4, p[8]-np.mean(near[2:])-.05],0.)*120.)
    # The bench's far edge is partly masked behind the near dark jamb.
    # Preserve the observed hand of both the receding and transverse seam.
    ends,lines,_ = bench(p)
    xyz=project(p,lines)
    out.append(np.minimum([xyz[0,1,0]-xyz[0,0,0],xyz[1,1,0]-xyz[1,0,0],
                           xyz[3,1,0]-xyz[3,0,0]],0.)/3.)
    out.append(regulation*(p[[5,11,12,13,14,15,16,17,18]]-initial[[5,11,12,13,14,15,16,17,18]])/
               [1.2,.10,.05,.04,.04,.12,60.,42.,.022])
    if alternative is not None:
        out.append(np.ravel(alternative(p,footprint)))
    return np.concatenate(out)


def solve(free=soft, seed=None, fixed=None, depth=1., regulation=1., alternative=None):
    q = initial.copy() if seed is None else np.asarray(seed).copy()
    fixed = fixed or {}
    for i,x in fixed.items():
        q[i] = x
    select = [i for i in free if i not in fixed]
    def full(v):
        r=q.copy()
        r[select]=v
        return r
    lo,hi=lower[select],upper[select]
    x=np.clip(q[select],lo+.0001,hi-.0001)
    sol = least_squares(lambda v: objective(full(v),depth,regulation,alternative),
                        x, bounds=(lo,hi), max_nfev=280, x_scale='jac')
    return full(sol.x)


def summary(p):
    g,f=measure(p)
    return dict(p=p,cost=np.linalg.norm(objective(p)),rms={k:np.sqrt(np.mean((v*v).sum(axis=1))) for k,v in g.items()},
                footprint=f,front=project(p,bench(p)[0]),far=project(p,bench(p)[1][-1]))

WALLS = {'E': (1.,0.), 'S':(0.,1.), 'W':(-1.,0.), 'N':(0.,-1.)}
BAYS = [(name,s) for name in WALLS for s in [-1,1]]
CORNERS = {('E',1):'SE',('E',-1):'NE',('S',1):'SW',('S',-1):'SE',
           ('W',1):'NW',('W',-1):'SW',('N',1):'NE',('N',-1):'NW'}
SC = 'SCANNER'
BC = 'BENCH-BASE'
trial_scan = (6.96,8.76,2.65,1.48)
past = {BC:(-6.56,9.25,3.86,.85), SC:(6.79,6.35,2.65,1.48)}
def solid(item):
    return (item['x'],item['z'],item['w'],item['d'])


STOCK = {s['id']:s for s in world['solids'] if abs(s['x'])<=lab['wall'] and abs(s['z'])<=lab['wall']
         and s['id'] not in {BC,'LAB-FLOOR','LAB-CEILING'} and s['y']-s['h']*.5<.48}
STOCK[SC] = {**STOCK[SC],**dict(zip(('x','z','w','d'),past[SC]))}
# Earlier SCAN-W opening centred at Z 5.55.
for label,start,end in [('A',lab['cell'],4.775),('B',6.325,lab['wall'])]:
    key='SCAN-W-'+label
    STOCK[key]={**STOCK[key],'z':(start+end)*.5,'d':end-start}


def orient(wall, sign, mirror=1):
    n = np.array(WALLS[wall])
    r = np.array([-n[1],n[0]])
    origin = WALL*n+(THIRD*sign-PITCH*mirror)*r
    return origin,np.array([mirror*r,-n])


def location(p, wall='E', sign=1, mirror=1):
    o, rot = orient(wall,sign,mirror)
    half = np.array([p[11],p[10]])*.5
    a,b,t = map(radians,p[[3,4,9]])
    basis = np.array([[cos(t),sin(t)],[sin(t),-cos(t)]])@rot
    center = o+p[[7,8]]@rot+basis[1]*half[1]
    cX,cZ = o+p[[0,2]]@rot
    dx,dz = np.array([sin(a),-cos(a)])@rot*cos(b)
    eye = np.array([cX,p[1],cZ])
    return (center,basis,half),dict(pos=eye,at=eye+8*np.array([dx,sin(b),dz]),fov=p[6],roll=p[5])


def gap(shape, block):
    center,basis,half = shape
    b = np.array(block)
    delta = center-b[:2]
    return max((abs(delta)-abs(basis).T@half-b[2:]*.5).max(),
               (abs(basis@delta)-half-abs(basis)@(b[2:]*.5)).max())


def closest(shape,block):
    # For two disjoint rectangles, the shortest segment has one endpoint
    # at a vertex. Include both sets of vertices. Overlap uses SAT depth.
    g=gap(shape,block)
    if g<=0:return g
    c,b,h=shape
    x=np.array(block[:2])
    y=np.array(block[2:])*.5
    corners=np.array([[-1,-1],[1,-1],[-1,1],[1,1]])
    a=np.maximum(np.abs((corners*h)@b+c-x)-y,0.)
    d=np.maximum(np.abs((x+corners*y-c)@b.T)-h,0.)
    return min(np.linalg.norm(a,axis=1).min(),np.linalg.norm(d,axis=1).min())


def classify(p,wall,s,mirror=1):
    shape,camera = location(p,wall,s,mirror)
    center,basis,half = shape
    gaps = {k:gap(shape,solid(item)) for k,item in STOCK.items()}
    outside = np.max(np.abs(center)+abs(basis).T@half)-lab['wall']
    return dict(side=wall,corner=CORNERS[wall,s],mirror=mirror,center=center,
                outside=max(outside,0.),covered=CORNERS[wall,s]=='NE',
                overlaps={k:-v for k,v in gaps.items() if v<-.0001},
                nearest=min(gaps.values()),eye=camera['pos'])


def classify_all(p,mirror=1):
    return [classify(p,*key,mirror) for key in BAYS]


ACTIVE = next(c for c in world['cameras'] if c['id']=='seatline')
DOOR = next(d for d in world['doors'] if d['id']=='DOOR-SCAN-W')
SCAN = next(d for d in world['solids'] if d['id']==SC)
RADIUS = .283+.012
# The old camera and rough window points from bench-axis.py.
EARLY = dict(pos=[3.025,1.3886,8.1659],at=[-4.9592,1.005,8.4898],fov=13.0601)
ROUGH = np.array([[-S,Y+S,0.,615,87], [S,Y+S,0.,811,85],
                  [S,Y-S,0.,810,295], [3*S,Y-3*S,0.,1025,509], [3*S,Y,0.,1027,192]])
def pose(shot, where, wall='E', sign=1):
    o, rot = orient(wall,sign)
    p = initial.copy()
    eye = np.array(shot['pos'])
    d = np.array(shot['at'])-eye
    p[0],p[2] = (eye[[0,2]]-o)@rot.T
    p[1] = eye[1]
    u,n = d[[0,2]]@rot.T
    p[3:5] = np.degrees([np.arctan2(u,-n),np.arctan2(d[1],np.hypot(u,n))])
    p[6] = shot['fov']
    p[7:9] = (np.array(where[:2])-o)@rot.T+[0.,L/2]
    p[9] = 0.
    return p


def rms(delta):
    return np.sqrt((delta**2).sum(axis=-1).mean())


def diagnostics(p):
    a=summary(p)
    rough=project(p,ROUGH[:,:3])
    center=a['front'][:2,0].mean()
    return dict(roughPx=rough,roughRms=rms(rough-ROUGH[:,3:]),
                baseCenterX=center,centerDeltaPx=center-np.mean(FACE[:2],axis=0)[0],
                baseWidthPx=np.diff(a['front'][:2,0])[0],**a)


def guide(p):
    # Normal distances to the visible edges of the two reveals.
    # Four separately picked locations along seat seams stay out of the solve.
    ends,lines,_=bench(p)
    ed=project(p,windows(p))[:6]
    obs=boundary[:6]
    model=obs-nearest(ed,obs)
    labels=[which+' '+str(i+1) for which in
        ('Small left','Small right','Small head','Small sill','Large left','Large sill') for i in range(2)]
    labels+=['Plinth left','Plinth right','Cushion left','Cushion right',
             'Left seam','Right seam','Base seam','Far seam']
    tail=held-nearest(project(p,lines),held)
    src=np.vstack((obs.reshape(-1,2),FACE,held.reshape(-1,2)))-[0,50]
    dst=np.vstack((model.reshape(-1,2),project(p,ends[:4]),tail.reshape(-1,2)))-[0,50]
    n=len(held)
    return dict(ref='BENCH',frame=[1600,800],cropTop=50,
                **{k:ACTIVE[k] for k in ('pos','at','fov')},
                labels=labels,points=np.c_[src,dst].round(2),checkCount=n,
                fitRms=round(float(rms((dst-src)[:-n])),2),checkRms=round(float(rms((dst-src)[-n:])),2),
                spans=[np.array([src[12:14].ravel(),dst[12:14].ravel()]).round(2)])


def visual_extents(p, base):
    x,z,w,d=base
    # Top face of the scanning table. A vertical range comes from the housing.
    xy=project(p,[[u-(THIRD-PITCH),.9685,WALL-v] for u in (z-d/2,z+d/2) for v in (x-w/2,x+w/2)])
    return [xy.min(axis=0),xy.max(axis=0)]


def posts(p, door):
    # The left and right stops, channels and jamb body at X = cell.
    # Bounding prism also covers the inset and the narrow rubber seals.
    half=DOOR['width']/2
    cx=DOOR['x']
    def xbounds(c,dx,dz):
        coords=[[z-(THIRD-PITCH),h,WALL-x] for z in (c-dz,c+dz)
                for x in (cx-dx,cx+dx) for h in (.55,2.35)]
        xs=project(p,coords)[:,0]
        return [xs.min(),xs.max()]
    far=door+half
    count=np.ceil((lab['wall']-far)/1.78)
    seam=far+(lab['wall']-far)/count
    return dict(doorZ=door, left=xbounds(door-half-.033,.065,.037),
                meeting=xbounds(door,.046,.007), right=xbounds(far+.033,.065,.037),
                nextGlassSeam=xbounds(seam,.006,.002))


def clearances():
    # Project open-door floor clearance along rectilinear segments, using
    # the slightly larger collision boxes rather than the visible surfaces.
    # A straight segment against a rectangle has an exact minimum here.
    constraints={b['id']:solid(b) for b in world['solids'] if b['id'].startswith('SCAN-')}
    constraints.update({SC:solid(SCAN),BC:solid(SEAT),
                        'E wall':(lab['wall']+.1,0,.2,20.),
                        'S wall':(0,lab['wall']+.1,20.,.2)})
    def path(points):
        res=[]
        for u,v in zip(points,points[1:]):
            mid=np.mean([u,v],axis=0)
            half=np.abs(np.subtract(v,u))/2
            assert min(half)<1e-9
            for key,b in constraints.items():
                d=np.maximum(abs(mid-b[:2])-half-np.array(b[2:])/2,0.)
                res.append((np.linalg.norm(d),key))
        dist,obstacle=min(res)
        return dict(points=points,closest=obstacle,distance=dist,spare=dist-RADIUS)
    x,z=SEAT['x'],SEAT['z']
    west=x-2.244
    east=x+2.244
    aisle=.5*(z+SEAT['d']/2+SCAN['z']-SCAN['d']/2)
    door=DOOR['z']
    slot=.5*(DOOR['x']+.115/2+SCAN['x']-SCAN['w']/2)
    tests={'testedTurn':[(2.75,5.5),(4.65,5.5),(4.65,7.5)],
           'tableOuterAisle':[(2.75,door),(slot,door),(slot,9.4)],
           'projector':[(2.75,door),(5.1,door),(5.1,2.90)],
           'tableViaWest':[(2.75,door),(west,door),(west,aisle),(SCAN['x'],aisle)],
           'tableViaEast':[(2.75,door),(east,door),(east,aisle),(SCAN['x'],aisle)],
           'oldScanLine':[(2.75,door),(5.1,door),(5.1,aisle)]}
    for s in (-1,1):
        side=x+.87*s
        tests['sitLeft' if s<0 else 'sitRight']=[(2.75,door),(side,door),(side,z-.21-.604)]
    return dict(radiusWithInset=RADIUS,fromOpenDoor={k:path(v) for k,v in tests.items()},
                westOfTable=SCAN['x']-SCAN['w']/2-DOOR['x']-.115/2,
                aisle=SCAN['z']-SCAN['d']/2-z-SEAT['d']/2,
                behindTable=lab['wall']-SCAN['z']-SCAN['d']/2,
                beyondBench=lab['wall']-x-SEAT['w']/2)


def miniature():
    # Locate the visible patch only. MODEL10 is a maquette photographed from
    # above. Reuse the measured plane and vertical from scripts/maquette.py.
    from maquette import model,plane,invert
    m=model()
    top=np.array([[1504,668],[1534,678],[1524,640],[1552,648]],dtype=float)
    sill=np.array([[1530,558],[1631,599]],dtype=float)
    def read(p,h):
        return invert(plane(m['floorH'],m['up'],h),p)
    def surface(P,s):
        center=P.mean(axis=0)
        long=P[2:].mean(axis=0)-P[:2].mean(axis=0)
        cross=P[1::2].mean(axis=0)-P[::2].mean(axis=0)
        relative=center-s.mean(axis=0)
        return np.r_[center,np.linalg.norm(long),np.linalg.norm(cross),np.degrees(np.arctan2(long[1],long[0])),
                     [WALL,THIRD]+relative,relative]
    def variant(y):
        P=read(top,y)
        sill3=read(sill,Y-PITCH/2)
        return dict(planeY=y,patch=P,boxXZ=[P.min(axis=0),P.max(axis=0)],sill=sill3,
                    measures=surface(P,sill3))
    # Correlated camera/datum shift. The resulting ranges condition on this
    # plane calibration, four hand picks and an aperture sill assignment.
    rng=np.random.default_rng(835042)
    probes=[]
    for _ in range(512):
        delta=rng.uniform(-.18,.18)
        P=read(top+rng.uniform(-3.,3.,top.shape),rng.uniform(.25,1.10)+delta)
        Q=read(sill+rng.uniform(-3.,3.,sill.shape),Y-PITCH/2+rng.uniform(-.15,.15)+delta)
        probes.append(surface(P,Q))
    # Where would a uniform full-width upholstered seat project? The near
    # end is largely screened by the model wall. The far end is exposed.
    x,z=solid(SEAT)[:2]
    corners=np.array([[x+a*L/2,z+b*W/2]for a in (-1,1)for b in (-1,1)])
    from maquette import project as reprojection
    outline=reprojection(plane(m['floorH'],m['up'],H),corners)
    rim=np.array([[1421,649],[1490,675]])
    projectedRim=rim[0,1]+(outline[:,0]-rim[0,0])*np.diff(rim[:,1])[0]/np.diff(rim[:,0])[0]
    # Sample pairs straddling the same long edge. A plane at .4605 m is
    # just one way of specifying repeatable sample locations on the photo.
    samples=np.array([[a,b]for a in (6.8,7.2,7.5,7.8,8.2,8.6,8.9)for b in (6.6,6.8)])
    sampleXY=reprojection(plane(m['floorH'],m['up'],H),samples).round().astype(int)
    # Means of the three decoded colour channels at the nearest native pixel.
    # These are annotations, not calibrated linear-light photometry.
    levels=[61,158,51,157,56,121,90,120,92,123,52,49,46,46]
    return dict(ref='MODEL10',frame=[2000,1334],top=top,sill=sill,
                columns=['X','Z','visibleLength','visibleWidth','degreesFromX','registeredX',
                         'registeredZ','XminusSill','ZminusSill'],
                heights=[variant(y) for y in (0.,.25,H,.8,1.10)],
                sensitivity=dict(seed=835042,samples=512,
                                 p05MedianP95=np.percentile(probes,[5,50,95],axis=0)),
                proposedOutline=outline,rimLine=rim,
                belowProjectedForegroundRim=outline[:,1]-projectedRim,
                samplePairs=np.c_[samples,sampleXY,levels])


def boxes(active=False,turned=False,trial=False):
    proxies=[]
    for key,b in STOCK.items():
        if key.startswith(('DESK-','STOOL-','CORE-','SCAN-','BAR-S')) or key==SC:continue
        proxies.append((key,[b[k] for k in ('x','y','z')],[b[k] for k in ('w','h','d')]))
    spec=lab['desks']
    for station in world['stations']:
        x,z=station['x'],station['z']
        label=station['id']
        sign=1 if station['yaw']<0 else -1
        m=x+sign*spec['offset']
        proxies += [(label+'/top',[x,.744,z],[spec['depth'],.059,spec['pitch']-.005]),
                    (label+'/display',[m,1.223,z],[.084,.512,.861])]
        for i in [-1,1]:
            for end in (-1,1):
                proxies.append((label+'/leg',[x+.433*end,.372,z+i*(spec['pitch']/2-.052)],
                                [.038,.708,.047]))
            proxies.append((label+'/support',[m-.005*sign,.879,z+i*.405],[.078,.254,.043]))
    x,z=solid(SCAN)[:2] if active else past[SC][:2]
    if trial:x,z=trial_scan[:2]
    if turned:
        x,z=2*THIRD-z,x
    def size(w,h,d):
        return [d,h,w] if turned else [w,h,d]
    proxies.extend([('SCANNER/top',[x,.908,z],size(2.65,.121,1.48)),
                    ('SCANNER/trim',[x,.805,z],size(2.49,.132,1.373)),
                    ('SCANNER/stand',[x,.433,z],size(1.937,.62,.924))])
    # Structural uprights and glass door blades, assumed closed.
    for d in world['doors']:
        if 'CORE' not in d['id'] and 'SCAN' not in d['id']:continue
        cx,cz=d['x'],d['z']
        zaxis=d['axis']=='z'
        if d['id']=='DOOR-SCAN-W' and not active:cz=5.55
        for sign in (-1,0,1):
            offset=sign*(d['width']*.5+.033)
            side=.068 if sign else .014
            depth=.068 if sign else .026
            w,t=(depth,side) if zaxis else (side,depth)
            shift=-.019 if sign else lab['glassTrack']
            x,z=(cx-shift,cz+offset) if zaxis else (cx+offset,cz+shift)
            proxies.append((d['id']+('/jamb' if sign else '/meet'),[x,1.3,z],[w,2.6,t]))
    return proxies


def blockers(p,wall,s,mirror=1,active=False,dense=False,turned=False,trial=False):
    # Segment-AABB tests from the eye to separate samples on the window
    # edges and the seat. No claim of exhaustive occlusion or ray tracing.
    o,rot=orient(wall,s,mirror)
    _,camera=location(p,wall,s,mirror)
    pos=camera['pos']
    ends,lines,_=bench(p)
    targets=np.vstack((ends[:4],lines[0,1],lines[1,1],
        [[-S+.045,Y+S-.045,0.],[S-.045,Y+S-.045,0.],[S-.045,Y-S+.045,0.],
         [3*S+.045,Y,0.],[3*S+.045,Y-3*S+.045,0.],[PITCH,Y-3*S+.045,0.]]))
    if dense:
        # Sparse corner checks can miss a desk leg cutting across the seat.
        # Sample interiors of visible surfaces, avoiding the occupant,
        # the dolly and the dark crop on the right.
        def quad(a,b,c,d,n,m):
            i,j=np.mgrid[.025:.975:complex(n),.025:.975:complex(m)]
            i,j=i.reshape(-1,1),j.reshape(-1,1)
            return (1-j)*((1-i)*a+i*b)+j*((1-i)*c+i*d)
        def screen(t,rule):
            u,v=project(p,t).T
            return t[rule(u,v)]
        lower=quad(ends[0],ends[1],ends[4],ends[5],37,6)
        pad=quad(ends[0],ends[1],ends[2],ends[3],37,6)
        cushion=screen(quad(*lines[0],*lines[1],45,40),
                  lambda u,v:((u>=1353)|(v>=650))&(u<1426)&(v>558))
        long=screen(quad(*lines[1],*lines[2],45,8),
                  lambda u,v:(u>1340)&(u<1426)&(v>558))
        w=windows(p)
        a=screen(quad(*w[0],*w[1],12,16),lambda u,v:(v>95)&(v<250))
        b=screen(quad(*w[4],*(w[4]+[PITCH-2*p[18],0.,0.]),22,22),
               lambda u,v:((u<1150)|(u>1345))&(v>50)&(v<423)&(u<1426))
        sets=dict(plinth=lower,pad=pad,cushion=cushion,side=long,small=a,large=b)
        tags=np.hstack([np.repeat(name,len(rows)) for name,rows in sets.items()])
        targets=np.vstack(list(sets.values()))
    destinations=targets.copy()
    destinations[:,[0,2]]=o+targets[:,[0,2]]@rot
    rays=destinations-pos
    inv=1./np.where(abs(rays)>1e-12,rays,1.e-12)
    hits={}
    for name,center,size in boxes(active,turned,trial):
        lo=inv*(np.subtract(center,pos)-np.array(size)/2)
        hi=inv*(np.subtract(center,pos)+np.array(size)/2)
        near=np.minimum(lo,hi).max(axis=1)
        far=np.maximum(lo,hi).min(axis=1)
        hit=np.flatnonzero(np.maximum(near,.001)<np.minimum(far,.9999))
        if len(hit):hits[name]=sorted(set(hits.get(name,[]))|set(hit.tolist()))
    if dense:
        return dict(visibleSamples={k:len(v)for k,v in sets.items()},
                    blocked={k:{label:int((tags[ids]==label).sum())for label in sets if (tags[ids]==label).any()}
                             for k,ids in hits.items()})
    return hits


def corridor(p,wall,s,mirror=1,active=False):
    # Probe the two fronts at the current mounting offsets and, for shorter
    # variants, two supportable positions limited by their total length.
    interior=lab['wall']
    shape,camera=location(p,wall,s,mirror)
    center,basis,half=shape
    blocks={k:solid(b)for k,b in STOCK.items()}
    if active:
        blocks[SC]=solid(SCAN)
        blocks.update({b['id']:solid(b)for b in world['solids'] if b['id'].startswith('SCAN-')})
    def room(p):
        # Extra free radius to nearest rectangle or perimeter, ignoring doors.
        clearance={k:np.linalg.norm(np.maximum(abs(p-b[:2])-.5*np.array(b[2:]),0.)) for k,b in blocks.items()}
        clearance['wall']=interior-max(abs(p))
        key=min(clearance,key=clearance.get)
        return (key,clearance[key]-RADIUS)
    seats=[center+label*min(.87,p[10]*.25)*basis[1]-.814*basis[0] for label in (-1,1)]
    return dict(eye=room(camera['pos'][[0,2]]),front=[room(pt) for pt in seats])


def alternative_bays(p,mirror=1):
    return [{**classify(p,*key,mirror),**dict(lines=blockers(p,*key,mirror),access=corridor(p,*key,mirror))}
            for key in BAYS]


def metrics(p):
    data=summary(p)
    return dict(p=p,rms=data['rms'],cost=data['cost'],farGap=min(data['footprint'][:,1]))


def shorten(p,l):
    # A near-wall comparison, preserving the nominal width and thickness.
    q=solve(rigid,seed=p,fixed={10:l,8:l+.12,9:0.,5:0.})
    series={}
    for row in alternative_bays(q):
        series[row['side']+row['corner']]=dict(minSep=row['nearest'], overlaps=list(row['overlaps']),
                      eyeSpare=row['access']['eye'][1],sitSpare=min(i[1]for i in row['access']['front']),
                      sampleHits=list(row['lines']))
    return dict(length=l,**metrics(q),bays=series)


def reveals(p):
    w=project(p,windows(p))
    def cut(line,at,index):
        a,b=line
        return a[1-index]+(b[1-index]-a[1-index])*(at-a[index])/(b[index]-a[index])
    # (+) shows a left return to the right of the exposed inner jamb.
    # A negative value means that outer edge sits behind the aperture mask.
    return [cut(w[b],v,dim)-cut(w[a],v,dim)
            for a,b,v,dim in [(0,6,165,1),(4,8,243,1),(2,7,740,0)]]


def trial(p,wall,sign):
    a=classify(p,wall,sign)
    sh,cam=location(p,wall,sign)
    d=diagnostics(p)
    distance={key:closest(sh,solid(b))for key,b in STOCK.items()}
    key=min(distance,key=distance.get)
    return dict(**metrics(p),**a,view=cam,closest=[key,distance[key]],reveals=reveals(p),roughRms=d['roughRms'],
                baseCenterX=d['baseCenterX'],access=corridor(p,wall,sign),
                sparse=blockers(p,wall,sign),dense=blockers(p,wall,sign,dense=True))


def angle_test(theta):
    p=solve(rigid,fixed={9:theta})
    options=[]
    for row in alternative_bays(p):
        if (row['covered'] or row['overlaps'] or row['lines'] or row['outside']>0 or
                min(row['access']['eye'][1],*(v[1] for v in row['access']['front']))<0):
            continue
        options.append(row['side']+row['corner'])
    return dict(**metrics(p),reveals=reveals(p),sparseCandidates=options)


def lens_variants(live,prior):
    # We do not fit production dimensions. Compare the installed and
    # alternative hypotheses at the same measured pixels and weights.
    refit=solve(rigid,fixed={7:live[7],8:live[8],5:0.,9:0.})
    assert abs(live[6]-refit[6])<.005
    reverse=initial.copy()
    reverse[:3]=[4.75,1.4,19.39]
    reverse[6]=38.
    x,z=past[BC][:2]
    south={str(direction):metrics(solve(rigid,fixed={
                7:-x-(THIRD-PITCH)-L*direction/2,8:WALL-z,9:direction*90.}))
           for direction in [-1,1]}
    return dict(installedAxisRefit=metrics(refit),
                priorPositionWest=metrics(solve(rigid,fixed={7:prior[7],8:prior[8],9:0.})),
                priorPositionSouth=south,
                priorPositionEast=metrics(solve(rigid,seed=reverse,
                              fixed={7:z-(THIRD-PITCH),8:WALL-x+L/2,9:0.})),
                facingLongSide=metrics(solve(rigid,fixed={9:0.,10:W,11:L})),
                fixedSeat=metrics(solve(rigid)),
                level=metrics(solve(rigid,fixed={5:0.,9:0.})),
                ignoreReturns=metrics(solve(rigid,depth=0)),
                seatOnly=metrics(solve(flex)),
                changeBeadAndCamera=metrics(solve(soft+(16,17,18))),
                wallSweep=[metrics(solve(rigid,fixed={15:t})) for t in [.18,.24,NOMINAL,.40,.45]],
                distanceSweep=[metrics(solve(flex,fixed={2:d})) for d in [4.8,5.5,6.1,6.8,7.6,8.5,9.0]])


def support_projection(p):
    # Compare the observed upright to the right-hand near and far supports
    # without using it as a constraint. The outer right side is toward +u.
    def line(k):
        x=p[7]+.336
        return project(p,[[x,h,p[8]-k] for h in (p[12]-p[13]-p[14],.002)])
    return dict(stroke=[[1408,740],[1408,849]],near=line(L/2-1.62),far=line(L/2+1.62))


def other_room(live,trial=True):
    # Rotate everything by +90 degrees about the SE aperture centres. The
    # alternate camera is near the cinema. The same placement would need a
    # different route through the original west entrance to this bay.
    hand=2*THIRD
    shape,cam=location(live,'S',-1)
    sx,sz,w,d=trial_scan if trial else solid(SCAN)
    q=[hand-sz,sx,d,w]
    z0=DOOR['z']-DOOR['width']/2
    side=next(x for x in world['doors'] if x['id']=='DOOR-SCAN-N')
    z1=q[1]-q[3]/2
    return dict(center=shape[0],view=cam,scanner=q,
                beamCheck=blockers(live,'S',-1,active=True,dense=True,turned=True,trial=trial),
                northJamb=posts(live,hand-side['x'])['left'],
                westTurnMinZ=z0+RADIUS,westTurnMaxZ=z1-RADIUS,
                westTurnStraightAlongDoorCenter=DOOR['z']<=z1-RADIUS)


def competing(live):
    def out_of_crop(p,_):
        # Test the strongest southwest compromise. Move both corners of
        # DESK-R3's near end beyond the visible area beside the upright.
        desk=STOCK['DESK-R3']
        edge=desk['z']+(lab['desks']['pitch']-.005)*.5
        xx=[desk['x']+sg*lab['desks']['depth']/2 for sg in [-1,1]]
        xx=project(p,[[THIRD+PITCH-edge,.744,WALL+x]for x in xx])[:,0]
        return np.minimum([*(xx-1445),100*(p[0]-1.18)],0.)/2
    return dict(
        active=dict(beamCheck=blockers(live,'E',1,active=True,dense=True),
                    access=corridor(live,'E',1,active=True),reveals=reveals(live),
                    supports=support_projection(live),
                    eyeRightOfSeat=live[0]-live[7]-live[11]/2),
        turningSouth=other_room(live),turningCurrentSouth=other_room(live,False),
        longDiagonal=trial(solve(rigid,fixed={9:20}), 'W',-1),
        sparseFalsePositive=trial(solve(rigid,fixed={10:2.30,8:2.48,9:12.}), 'W',-1),
        compact=[trial(solve(flex,fixed={10:length},alternative=out_of_crop),'W',-1)
                 for length in [1.4,1.8,2.2]],
        shortLens=trial(solve(flex,fixed={2:6.1}), 'W',-1))


def encode(item):
    if isinstance(item,np.ndarray):return encode(item.tolist())
    if isinstance(item,(tuple,list)):return [encode(v) for v in item]
    if isinstance(item,dict):return {k:encode(v) for k,v in item.items()}
    if isinstance(item,(np.bool_,bool)):return bool(item)
    if isinstance(item,(np.floating,float)):return round(float(item),6)
    if isinstance(item,np.integer):return int(item)
    return item


def report():
    live=pose(ACTIVE,solid(SEAT))
    earlier=pose(EARLY,past[BC],'W',-1)
    assert np.allclose(location(live)[1]['pos'],ACTIVE['pos'])
    assert np.allclose(location(live)[0][0],solid(SEAT)[:2])
    row=dict(guide=guide(live),
             references=['BENCH','MODEL10','DESK22','ART13','ART15'],
             parameters=['eyeU','eyeY','eyeD','yawDeg','pitchDeg','rollDeg','fovDeg',
                         'nearU','nearD','axisDeg','length','width','top','pad','plinth',
                         'wall','centerX','centerY','bead'],
             sourcePixels='native 1600x900 except guide. Crop y=50..849 for 2:1',
             picks=dict(edges=OPENING,reveals=DEPTH,front=FACE,long=LINES,
                        lower=BASE,checks=RESERVED,earlier=ROUGH),
             earlier=dict(location=past[BC],scanner=past[SC],**diagnostics(earlier)),
             active=dict(location=solid(SEAT),scanner=solid(SCAN),**diagnostics(live)),
             jambs=[posts(live,z) for z in [5.25,5.55,DOOR['z']]],
             boardProjection=dict(earlier=visual_extents(live,past[SC]),
                    north=visual_extents(live,[7.24,4.66,2.65,1.48]),
                    initialEast=visual_extents(live,trial_scan),active=visual_extents(live,solid(SCAN))),
             passages=clearances(),miniature=miniature(),
             lensTests=lens_variants(live,earlier),
             bayCode='Wall then corner. ESE faces +X from the southeast room.',
             targetOrder=['baseL','baseR','padL','padR','farL','farR','smallTL','smallTR','smallBR',
                          'largeL','largeBL','largeBottom'],
             baysBeforeChanges=alternative_bays(live),
             reversedPrint=alternative_bays(live,-1),
             lengthTests=[shorten(live,l)for l in [1.60,1.90,2.10,2.30,2.60,3.,3.50,L]],
             angleTests=[angle_test(a)for a in [-90,-45,-25,-15,-10,0,10,15,20,25,30,45,90]],
             comparisons=competing(live))
    # The registered camera stays tied to world.json. Revisit the study
    # before deriving new assumptions from any changed furniture layout.
    assert np.allclose(location(live)[1]['at'],ACTIVE['at'],atol=.001)
    assert not row['comparisons']['active']['beamCheck']['blocked']
    assert row['comparisons']['sparseFalsePositive']['sparse']=={'DESK-R3/leg':[1,3]}
    assert 'DESK-R3/top' in row['comparisons']['sparseFalsePositive']['dense']['blocked']
    assert row['comparisons']['longDiagonal']['reveals'][1]<0
    return row


if __name__=='__main__':
    print(json.dumps(encode(report()),indent=2,allow_nan=False))
