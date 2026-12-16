"""Projection-room sightline study. No stills, video or web access required.

From the project root:
  .venv/bin/python -B scripts/theatre-fit.py > research/theatre-fit.json

PROJ07 native 1880 x 962. Restrict evaluation to y=4..943 (2:1)
inside the visible content. PROJ00 uses its native 1250 x 834 crop.
"""
from pathlib import Path
import json

import numpy as np
from scipy.optimize import least_squares


# Each list contains native (u,v) coordinates in px from the top left.
# Edge crossings measured on short strips with local brightness contrast.
# No screen image content or foreground figures used in either camera fit.
P07 = {
    "top": [(168,59),(248,55),(320,51),(396,48),(440,46),(520,42),
            (600,38),(680,35),(760,33),(840,32),(920,31),(1000,31),
            (1080,31),(1160,32),(1240,33),(1320,34),(1400,36),
            (1480,37),(1560,40),(1640,43),(1720,46),(1780,50)],
    "bottom": [(168,879),(192,881),(248,883),(320,885),(680,895),
               (760,895),(840,897),(920,899),(1000,899),(1080,898),
               (1160,897),(1560,883),(1640,879),(1720,876),(1780,873)],
    "left": [(160,95),(158,140),(156,185),(154,230),(152,275),
             (150,320),(150,365),(150,410),(149,455),(148,500),
             (148,545),(147,590),(146,635),(146,680),(146,725),
             (146,770),(146,815)],
    "right": [(1794,95),(1796,140),(1796,185),(1796,230),(1796,275),
              (1796,320),(1796,365),(1796,410),(1796,455),(1796,500),
              (1794,545),(1794,590),(1793,635),(1792,680),(1792,725),
              (1790,770),(1790,815)]
}
P00 = {
    "top": [(760,7),(795,14),(830,21),(865,29),(900,36),(935,44),
            (970,51),(1005,59),(1040,66),(1075,74),(1110,81),
            (1145,87),(1180,95)],
    "bottom": [(130,829),(170,822),(210,815),(250,808),(290,802),
               (330,795),(370,788),(410,781),(650,739),(690,732),
               (730,725),(770,717),(810,711),(850,703),(890,696),
               (930,688),(970,681),(1010,673),(1050,666),(1090,658),
               (1130,651)],
    "right": [(1206,124),(1208,169),(1207,214),(1208,259),(1209,304),
              (1210,349),(1211,394),(1210,439),(1213,484),(1213,529),
              (1214,574),(1215,619)]
}
FRONT, ANGLE = ("PROJ07", P07, 1880, 940, 4), ("PROJ00", P00, 1250, 834, 0)

WORLD = json.loads(Path("research/world.json").read_text())
P = WORLD["anchors"]["projector"]
W, H = (WORLD["dimensions"]["screen"][k] for k in ("width", "height"))
BOW = WORLD["dimensions"]["screen"]["edgeReturn"]
X, Y, Z = P["x"], P["y"], P["z"]+.21
C = WORLD["dimensions"]["lab"]["cell"]
SEATS = [v for v in WORLD["seats"] if v["kind"]=="projection"]
# Original comparison retained to make camera and geometry changes auditable.
BASE = np.array([6.56, 1.11, -3.59, 6.56, 1.414, 31.])


def edges(marks, bow):
    t = np.linspace(-1, 1, 145)
    def points(name):
        x = np.full_like(t, -1. if name=="left" else 1.) if name in ("left","right") else t
        y = np.full_like(t, 1. if name=="top" else -1.) if name in ("top","bottom") else t
        return np.array([X+x*W*.5, Y+y*H*.5, Z+bow*x*x]).T
    return np.array([points(k) for k in marks])


def project(points, eye, plate=FRONT, k=0.):
    # Same as Three.js lookAt, zero roll, square pixels, vertical field.
    _, _, w, h, crop = plate
    d = np.array([eye[3],eye[4],P["z"]])-eye[:3]
    d /= np.linalg.norm(d)
    right = np.array([-d[2],0,d[0]])
    right /= np.linalg.norm(right)
    q = (points-eye[:3]) @ np.array([right,np.cross(d,right),d]).T
    px = q[...,:2]/np.maximum(q[...,2:],.03)*(.5*h/np.tan(np.radians(.5*eye[5])))
    if k:
        px *= 1+k*np.sum((px/(w*.5))**2,axis=-1,keepdims=True)
    return px+np.array([w*.5,h*.5+crop])


def matches(plate, eye, bow, k):
    # Nearest point on each projected boundary. A sample reaching past an
    # endpoint keeps its distance from that corner. Reserve every third pick.
    marks = plate[1]
    lines = project(edges(marks,bow), eye, plate, k)
    result = {}
    for (key,uv), line in zip(marks.items(),lines):
        z = np.array(uv)[:,None,:]-line[None,:-1,:]
        delta = line[1:]-line[:-1]
        t = np.sum(z*delta, axis=-1)/np.sum(delta*delta,axis=-1)
        diff = z-np.clip(t,0.,1.)[:,:,None]*delta
        near = np.argmin(np.linalg.norm(diff,axis=-1),axis=-1)
        best = diff[np.arange(len(near)),near]
        result[key] = np.c_[uv,np.asarray(uv)-best]
    return result


def errors(plate, eye, bow, k):
    pairs = matches(plate,eye,bow,k)
    return {k:np.linalg.norm(v[:,:2]-v[:,2:],axis=-1) for k,v in pairs.items()}


def sets(data):
    out = [[],[]]
    for picks in data.values():
        i = np.arange(len(picks))%3
        out[0].append(picks[i!=1])
        out[1].append(picks[i==1])
    return tuple(np.concatenate(a) for a in out)


def rms(v):
    return np.sqrt(np.mean(v**2))


def pose(q):
    return dict(eye=q[:3], target=[q[3],q[4],P["z"]], fov=q[5])


def score(plate, q, bow=BOW, k=0):
    e = errors(plate,q,bow,k)
    a,b = sets(e)
    return dict(**pose(q),edgeReturn=bow,k=k,fitRms=rms(a),checkRms=rms(b),
                byEdge={key:rms(v) for key,v in e.items()},maxError=max(a.max(),b.max()))


def fit(plate=FRONT, bow=BOW, lens=False, seed=None, fixed=None):
    if seed is None:
        seed = [6.58,1.55,-3.59,6.67,1.55,27.] if plate==FRONT else [4.,1.58,-5.4,6.45,1.5,39.]
    lower,upper = [3.71,.8,-7.8,4.,.5,18.],[9.46,2.35,-3.54,9.,2.8,72.]
    if fixed is None:
        fixed = {} if plate==ANGLE else {2:-3.59}
    if bow is None:
        seed = list(seed)+[.026]
        lower.append(-.5)
        upper.append(.5)
    if lens:
        seed = list(seed)+[-.05]
        lower.append(-.18)
        upper.append(.18)
    free = [i for i in range(len(seed)) if i not in fixed]
    def get(v):
        q = np.array(seed, dtype=float)
        q[free] = v
        for i,val in fixed.items():
            q[i] = val
        return q[:6], q[6] if bow is None else bow, q[-1] if lens else 0.
    result = least_squares(lambda v:sets(errors(plate,*get(v)))[0],np.array(seed)[free],
                           bounds=(np.array(lower)[free],np.array(upper)[free]),max_nfev=350)
    return get(result.x)

# A nominal rear lens, a standing variant, and the diagnostic side angle.
REAR = np.array([6.68,1.35,-3.59,6.516,1.562,27.6202])
STANDING = np.array([6.68,1.58,-3.59,6.516,1.56385,27.6571])
WALKABLE = np.array([6.68,1.58,-3.76,6.51744,1.56389,28.4842])
OBLIQUE = np.array([4.,1.45137,-6.05238,6.06559,1.4136,39.16688])
PROPOSED = (1.18, -6.14)
PREVIOUS = (2.08, -5.52)


def camera(name):
    cam = next(c for c in WORLD["cameras"] if c["id"]==name)
    assert abs(cam["at"][2]-P["z"])<1e-9
    return np.array([*cam["pos"],*cam["at"][:2],cam["fov"]])


def pairing(plate, q):
    name, _, w, h, crop = plate
    def pack(visible):
        by_set = [[],[]]
        for key, rows in matches(plate,q,BOW,0.).items():
            for i,(u,v,x,y) in enumerate(rows):
                # An upper bound to avoid markers hidden by the two backs
                # at the low rear lens. No foreground masks enter the solve.
                if visible and plate==FRONT and (key=="bottom" or max(v,y)>835):
                    continue
                by_set[int(i%3==1)].append((key,[u,v-crop,x,y-crop]))
        labels, xy = zip(*(by_set[0]+by_set[1]))
        p = np.array(xy)
        assert np.all(p>=0.) and np.all(p<=np.array([w,h,w,h]))
        d = np.linalg.norm(p[:,:2]-p[:,2:],axis=-1)
        n = len(by_set[0])
        return dict(points=p,labels=labels,checkCount=len(by_set[1]),fitRms=rms(d[:n]),checkRms=rms(d[n:]))
    info = dict(ref=name,frame=[w,h],cropTop=crop,pos=q[:3],at=[q[3],q[4],P["z"]],fov=q[5],**pack(False))
    if plate==FRONT:
        info["visible"] = pack(True)
    return info


def seating(q, pitch, centre_z):
    # Seated eye proxies only. Projected widths check the scale of a
    # synthetic silhouette. No body dimensions were used to fit the screen.
    z = centre_z-.145
    def post(side,dx=0,dy=0,dz=0):
        return np.array([X+side*pitch/2+dx,1.22+dy,z+dz])
    def pair(width):
        return [project(post(side,width/2),q)[0]-project(post(side,-width/2),q)[0] for side in [-1,1]]
    xy = project(np.array([post(-1),post(1)]),q)
    target = np.array([513.,1345.])
    return dict(seatPitch=pitch,seatZ=centre_z,eyeZ=z,fromScreen=z-Z,
                sightlineX=xy[:,0],separationPx=xy[1,0]-xy[0,0],errorX=xy[:,0]-target,
                width170mmPx=pair(.17),width210mmPx=pair(.21),
                chairBackY=project(np.array([post(i,dy=-.251,dz=.473) for i in [-1,1]]),q)[:,1]-4,
                centreHemY=project(np.array([X,Y-H/2,Z]),q)[1]-4)


def sightline(pitch, centre_z):
    x = X-pitch/2
    z = centre_z-.145
    dx, d = x-X, z-Z
    yaw = np.mean(np.arctan2([dx-W/2,dx+W/2],d))
    # The user's first-person view gets 129 mm of eye lead from body-view.ts.
    eye = z-.129
    left,right = np.arctan2(np.array([dx-W/2,dx+W/2]),eye-Z-BOW)
    coords = np.array([[X+t*.5*W,Y+s*.5*H,Z+BOW] for s in [-1,1] for t in [-1,1]])
    def bounds(elevation):
        reach = eye-P["z"]
        q = np.array([x,1.22,eye,x-reach*np.tan(yaw),1.22+reach*np.tan(elevation)/np.cos(yaw),90.])
        slopes = (project(coords,q)-np.array([940,474]))/470.
        h,v = np.max(abs(slopes),axis=0)
        return dict(pitchRad=elevation,maxTanXY=[h,v],minVerticalFov=np.rad2deg(2*np.arctan(v)),
                    tallPhoneMinFov=np.rad2deg(2*np.arctan(h*882/344)))
    return dict(leftEye=[x,1.22,eye],horizontalCoverageDeg=np.rad2deg(right-left),
                yawRad=yaw,legacyAim=bounds(.079),proposedAim=bounds(.12))


def fit_checks(plate):
    solutions = {}
    for label,bow,lens in (("installed",BOW,False),("flat",0.,False),("free",None,False),
                           ("lensOnly",0.,True),("installedWithLens",BOW,True),("bothFree",None,True)):
        solutions[label] = score(plate,*fit(plate,bow,lens))
    return solutions


def rear_tests():
    # Sweeping the allowed distance checks depth ambiguity. A nearly
    # frontal rectangle alone does not set the lens position along Z.
    output = []
    for z in (-3.54,-3.59,-3.76,-4.0,-4.25,-4.5):
        q,_,_ = fit(FRONT, fixed={0:REAR[0],1:REAR[1],2:z})
        a = seating(q,*PROPOSED)
        p = least_squares(lambda b:seating(q,b[0],PROPOSED[1])["separationPx"]-832.,[1.15]).x[0]
        zz = least_squares(lambda b:seating(q,PROPOSED[0],b[0])["separationPx"]-832.,[-6.14]).x[0]
        output.append(dict(z=z,fov=q[5],checkRms=score(FRONT,q)["checkRms"],
                           projectedPitchPx=a["separationPx"],pitchAtProposedZ=p,seatZAtProposedPitch=zz))
    return output


def side_crop():
    # The left edge is absent in PROJ00. An otherwise accurate lens that
    # puts this edge inside the picture fails the crop check.
    out = []
    for x in (3.71,3.9,3.94,4.,4.3):
        q,b,k = fit(ANGLE, fixed={0:x})
        left = project(np.array([[X-W/2,Y+t*H/2,Z+b] for t in [1,-1]]),q,ANGLE)
        xx = np.interp([0,834],left[:,1],left[:,0])
        out.append(dict(**pose(q),checkRms=score(ANGLE,q)["checkRms"],leftX=xx))
    return out


def study():
    rear, side = camera("projection"), camera("oblique")
    active = (SEATS[1]["x"]-SEATS[0]["x"], P["seatZ"])
    assert abs(X-np.mean([s["x"] for s in SEATS]))<1e-8
    assert all(abs(s["z"]-(active[1]-.145))<1e-8 for s in SEATS)
    floor = WORLD["dimensions"]["lab"]
    facets = np.array(json.loads(Path("research/maquette.json").read_text())["MODEL10"]["clippedTop"])
    front_fits, side_fits = fit_checks(FRONT), fit_checks(ANGLE)
    return dict(
        method="Screen perimeter fits. Nearest edge distances in pixels. Every third sample from index 1 reserved on each edge. Zero roll.",
        model=dict(screenCentre=[X,Y,Z],width=W,height=H,bow=BOW,
                   nominalRoomSide=floor["wall"]-C,nominalCeiling=floor["ceiling"],
                   sill=Y-H*.5,lintel=Y+H*.5,overhead=floor["ceiling"]-Y-H*.5,
                   maquetteFacetLengths=np.linalg.norm(np.diff(facets,axis=0),axis=-1)),
        PROJ07=dict(guide=pairing(FRONT,rear),baseline=score(FRONT,BASE),fits=front_fits,
                    proposed=score(FRONT,REAR),standing=score(FRONT,STANDING),walkable=score(FRONT,WALKABLE),
                    cameraSweep=rear_tests()),
        PROJ00=dict(guide=pairing(ANGLE,side),fits=side_fits,oblique=score(ANGLE,OBLIQUE),cameraSweep=side_crop(),
                    otherBow=score(ANGLE,*fit(ANGLE,front_fits["free"]["edgeReturn"],False))),
        audience=dict(headCentresX=[513,1345],separationPx=832,referenceWidthPx=1647,
                      prior=seating(BASE,*PREVIOUS),priorUnderProposedLens=seating(REAR,*PREVIOUS),
                      closerOnly=seating(REAR,PROPOSED[0],PREVIOUS[1]),proposed=seating(REAR,*PROPOSED),
                      standing=seating(STANDING,*PROPOSED),active=seating(rear,*active)),
        firstPerson=dict(prior=sightline(*PREVIOUS),proposed=sightline(*PROPOSED),active=sightline(*active)))


def tidy(value):
    if isinstance(value,dict):
        return {k:tidy(v) for k,v in value.items()}
    if isinstance(value,(list,tuple)):
        return [tidy(v) for v in value]
    if isinstance(value,np.ndarray):
        return tidy(value.tolist())
    if isinstance(value,float):
        return round(float(value),7)
    return value


if __name__=="__main__":
    print(json.dumps(tidy(study()),indent=2,allow_nan=False))
