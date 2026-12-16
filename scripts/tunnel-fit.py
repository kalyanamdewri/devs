"""Photogrammetry of the entry. Run after npm run plans, with NumPy and SciPy.

All pixel picks below were made on the files in the study ledger. The tool
uses no imagery at runtime. Positive study Z points back to the exterior.
"""
import argparse
import json
from itertools import combinations
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

ROOT = Path(__file__).resolve().parents[1]
WORLD = json.loads((ROOT/'research/world.json').read_text())
D = WORLD['dimensions']
ENTRY = D['entry']
FACE = ENTRY['dialFace']
GATE = D['chamber']['radius']-.12
WIDTH = ENTRY['width']/2
AXIS = WIDTH-.132  # threshold.ts, backing plane
Y = FACE['y']
Z = GATE + ENTRY['dialOffset']
X = AXIS-.014  # filigree.ts, surface of the opal sockets
CAMS = {c['id']: c for c in WORLD['cameras']}
FRAMES = {'entry': (1024, 512), 'threshold': (2000, 1334), 'capsule': (2048, 1024)}
V = CAMS['entry']
T = CAMS['threshold']
C = CAMS['capsule']
assert V['pod'] + D['pod']['side']/2 < V['pos'][2] < GATE
assert V['night'] and V['aspect'] == 2 and T['aspect'] == 1.5
assert len(ENTRY['returns']) == 5

# VIS03 native 1024 x 516. The ring follows the side wall. k=0 lies
# furthest into the shot and k increases towards the floor. A few sockets
# are hidden by occlusion or cropping. Indices assume no unseen sockets
# BETWEEN adjacent visible ones along a continuous part of the arc.
RIGHT = np.array([
    [-7,931,11], [-6,922,12], [-5,913,54], [-4,904,70],
    [-3,900,117], [-2,893,146], [-1,894,193], [0,890,229],
    [1,894,267], [2,895,314], [3,903,343], [4,907,389],
    [5,917,406], [6,927,446], [7,936,443], [9,963,457],
    [10,979,472], [11,988,432], [12,1006,423], [13,1009,367],
    [14,1022,335], [15,1018,277], [17,1017,174], [18,1021,114],
    [19,1005,84], [20,1000,27], [21,982,21],
])
LEFT = np.array([
    [-7,84,8], [-6,94,9], [-5,103,51], [-4,111,68], [-3,116,112],
    [-2,124,143], [-11,32,23], [-12,12,28], [-13,9,82],
])
# Three of the bright return pairs, then the dark opening behind them.
# First pair terminates at the very top of the shot. Head y is unreliable.
V_HEAD = np.array([
    [[261,2],[743,2]], [[312,50],[706,50]],
    [[346,86],[673,86]], [[358,98],[663,98]],
])
V_BASE = np.array([[358,407], [663,407]])
# C09, full frame. Only the right edge is used for each head. The left
# side is partly hidden by the occupant. Return correspondence is inferred.
C_HEAD = np.array([[1185,357],[1165,381],[1150,397],[1136,411]])
# DOCK15, full-frame. Pale edge crossing each row above the bronze border.
ROWS = np.r_[3.,np.arange(34., 515., 32.)]
ARC = np.array([
    [138,140,142,142,141,139,137,133,127,120,112,103,91,76,60,41,21],
    [1851,1849,1849,1850,1852,1855,1859,1864,1871,1879,1889,1900,1914,1929,1947,1967,1990],
])
# Listing near then far at the head and at the foot. The right pair of
# lower corners are uncertain and help constrain the initial solve at
# half weight. The guide uses the unobstructed upper pair on that side.
PADS = np.array([
    [[278,204],[320,233],[273,330],[316,354]],
    [[1715,184],[1677,217],[1720,315],[1681,340]],
])
JAMB = np.array([[385,913],[1621,911]])
SEAM = np.array([[740,915],[1266,912]])
CAR = np.array([[581,13],[1423,4],[605,841],[1400,836]])


def rms(x):
    return float(np.sqrt(np.mean(np.sum(np.asarray(x)**2, axis=-1))))


def camera(shot):
    pos = np.asarray(shot['pos'])
    v = np.asarray(shot['at'])-pos
    v /= np.linalg.norm(v)
    return np.array([*pos, np.rad2deg(np.arctan2(-v[0],-v[2])),
                     np.rad2deg(np.arcsin(v[1])), 0., shot['fov']])


def project(cam, pts, frame, aspect=None):
    """Right-handed pinhole camera. The app uses zero roll and vertical FOV."""
    w, h = frame
    yaw, pitch, roll, fov = np.radians(cam[3:])
    a, b = np.sin(yaw), np.cos(yaw)
    c, s = np.cos(pitch), np.sin(pitch)
    right = np.array([b, 0., -a])
    up = np.array([a*s, c, b*s])
    forward = np.array([-a*c, s, -b*c])
    rc, rs = np.cos(roll), np.sin(roll)
    basis = np.array([rc*right+rs*up, rc*up-rs*right, forward])
    q = (np.asarray(pts)-cam[:3]) @ basis.T
    fy = .5*h/np.tan(.5*fov)
    fx = fy if aspect is None else .5*w/aspect/np.tan(.5*fov)
    return [w/2,h/2] + q[...,:2]*[fx, -fy] / np.maximum(.001,q[...,2:])


def render(shot, pts):
    return project(camera(shot), pts, FRAMES[shot['id']], shot['aspect'])


def ring(indices, side, count, r0, r1, phase=0.):
    k = np.asarray(indices)
    angle = (k+phase)*(2*np.pi/count)
    rad = np.where(k%2==0, r0, r1)
    return np.c_[np.full(len(k), side*X), Y-rad*np.sin(angle), Z+rad*np.cos(angle)]


def active_ring(points, side):
    return render(V, ring(points[:,0],side,FACE['stations'],FACE['outerTrack'],FACE['innerTrack']))


def returns(shot, faces):
    signs = (1.,-1.)  # outward eye looking down positive Z
    return np.array([render(shot, [[s*w,h,z] for s in signs]) for z,w,h in faces])


def arc_at(cam, side, rows, offset=ENTRY['dialOffset'], y=Y,
           rad=ENTRY['dialRadius'], x=AXIS-.003, aspect=1.5, steps=1201):
    # The edge is a curve. Compare at fixed source rows, interpolating
    # the visible branch of the projected arc nearest the portal.
    t = np.linspace(-1.45,1.45,steps)
    q = np.c_[np.full(len(t), side*x), y-rad*np.sin(t), GATE+offset-rad*np.cos(t)]
    pixels = project(cam,q,FRAMES['threshold'],aspect)
    end = np.argmax(pixels[:,1])+1
    pixels = pixels[np.argmin(pixels[:end,1]):end]
    return np.c_[np.interp(rows,pixels[:,1],pixels[:,0]),rows]


def panel(side, offset=.40, y=1.72, width=.20):
    x = WIDTH-.051-.023
    return [[side*x, y+j*.86*width, GATE+offset+k*.5*width]
            for j in (1,-1) for k in (1,-1)]


def payload(shot, rows, held):
    pairs = np.array([np.r_[obs,calc] for _,obs,calc in rows])
    delta = pairs[:,2:]-pairs[:,:2]
    return {
        'frame': list(FRAMES[shot['id']]),
        **{k:shot[k] for k in ('pos','at','fov')},
        'points': pairs.round(3).tolist(),
        'checkCount': held,
        'labels':[label for label,_,_ in rows],
        'fitRms': round(rms(delta[:-held]),2),
        'checkRms': round(rms(delta[-held:]),2),
    }


def guide(reveals):
    rows = []
    # Show dispersed points. A complete set of paired centres belongs in
    # the JSON and would obscure the small lamps at mobile display sizes.
    for name,obs,side,shown in [('Left',LEFT,1,[-12,-6,-3,-2]),
                                ('Right',RIGHT,-1,[-6,-3,0,2,5,9,12,17])]:
        for (k,u,v),q in zip(obs,active_ring(obs,side)):
            if k in shown:
                rows.append((f'{name} lamp {k}', [u,v-2], q))
    # These heads informed the new room profile. Reserve only the bottom
    # of the distant dark square, independent of the fit to the top.
    for i in (1,2):
        for j,side in enumerate(('left','right')):
            rows.append((f'Return {i+2} {side}',V_HEAD[i,j]-[0,2],reveals[i,j]))
    sill = ENTRY['returns'][-1]
    base = render(V, [[s*sill['half'],0,sill['z']] for s in (1,-1)])
    for j,side in enumerate(('left','right')):
        rows.append(('Dark opening lower '+side,V_BASE[j]-[0,2],base[j]))
    vis = payload(V,rows,2)

    rows, checks = [], []
    for i,side in enumerate((-1,1)):
        name = ('Left','Right')[i]
        arc = arc_at(camera(T), side, ROWS)
        for j in (2,8,14):
            rows.append((f'{name} rim at row {ROWS[j]:.0f}',[ARC[i,j],ROWS[j]],arc[j]))
        for j,q in enumerate(render(T,panel(side))):
            if i and j>=2:
                continue
            tag = ('near top','far top','near bottom','far bottom')[j]
            rows.append((f'{name} control {tag}', PADS[i,j],q))
        foot = render(T,[[side*(D['pod']['side']/2-.061),0,GATE]])[0]
        rows.append((name+' jamb at floor',JAMB[i],foot))
        # The glass split was explicitly excluded from the camera solve.
        root = render(T, [[side*D['pod']['aperture']/2,0,GATE]])[0]
        checks.append((name+' sliding edge at floor',SEAM[i],root))
    return {'entry':vis,'threshold':payload(T,rows+checks,2)}

def radial_study(n, split=True):
    """Use one exposure only. Fit the right ring independently of metric size.

    A projected radius r is the face-on scale f*R/d at the centre. On a
    side wall, the depth for angle a is d*(1 + r*cos(a)/f). Fit an axial
    vanishing point as a nuisance parameter. Radius estimates in metres
    below use the model's assumed lateral distance and a centred camera.
    """
    k = RIGHT[:,0]
    def predict(p):
        f,cx,cy,ux,uy,phase,outer = p[:7]
        inner = p[-1] if split else outer
        a = (k+phase)*(2*np.pi/n)
        r = np.where(k%2==0,outer,inner)
        z = 1 + r*np.cos(a)/f
        return np.c_[cx+(ux-cx)/z, cy+(uy-cy+r*np.sin(a))/z]

    def err(p):
        return (predict(p)-RIGHT[:,1:]).ravel()
    seed = [1450,508,235,951,229,0,245,227]
    lo = [500,498,120,935,220,-.45,200,180]
    hi = [2600,521,340,968,240,.45,300,280]
    npar = 8 if split else 7
    opt = least_squares(err, seed[:npar], bounds=(lo[:npar],hi[:npar]))
    assert opt.success
    f,cx,cy,ux,uy,phase,r0 = opt.x[:7]
    r1 = opt.x[-1]
    return {
        'count': n, 'tracks': 2 if split else 1,
        'rmsPx': round(rms(opt.fun.reshape(-1,2)),3),
        'projectedRadiiPx': [round(r,2) for r in [r0,r1]],
        'radiiGivenAxisM': [round(r*X/(ux-cx),4) for r in [r0,r1]],
        'vanishingPointPx': np.round([cx,cy],2).tolist(),
        'hubPx': np.round([ux,uy],2).tolist(),
        'scaleFocalPx': round(float(f),2), 'phaseInSteps':round(phase,4),
        'activeBounds': [int(i) for i in np.flatnonzero(opt.active_mask)],
    }


def vis_solve(outer,inner,phase=0.):
    """Zero-roll pinhole fit to both rings. Turn 516 native rows into 512."""
    def err(q):
        cam = np.r_[q[:5],0.,np.rad2deg(2*np.arctan(256/q[5]))]
        return np.concatenate([
            (project(cam,ring(m[:,0],side,32,outer,inner,phase),FRAMES['entry'])
             -m[:,1:]+[0,2]).ravel() for m,side in [(RIGHT,-1),(LEFT,1)]
        ])
    res = least_squares(err,[0.,1.55,14.,180.,0.,1624.],bounds=(
        [-.4,1.,11.,178.,-6.,1100.], [.4,2.,17.,182.,6.,2050.]))
    assert res.success
    return {
        'outer':outer,'inner':inner,'phase': phase,
        'rmsPx':round(rms(res.fun.reshape(-1,2)),3),
        'pos':res.x[:3].round(5).tolist(),
        'yawPitchDeg':res.x[3:5].round(5).tolist(),
        'fov':round(np.rad2deg(2*np.arctan(256/res.x[5])),5),
        'activeBounds':[int(i) for i in np.flatnonzero(res.active_mask)],
    }


def car_points(z):
    pod = D['pod']
    a = pod['side']/2
    x = 1.818
    flare = pod['cheekTop']-pod['cheekFoot']
    return [[s*x,pod['head'],z+a] for s in (-1,1)] + [
        [s*x,0,z+a-flare] for s in (-1,1)]


def low_solve(jamb_width, free_panel=False):
    """Fit the low reversed camera. A control-size diagnostic allows roll.

    The eye selection used a preliminary 1.33 m face on x=1.837. Keep
    that reconstruction in this solver. Published checks below always use
    the final dial and the camera actually installed in world.json.
    """
    def err(p):
        x,y,z,yaw,pitch,roll,f,podz = p[:8]
        cam = [x,y,z,yaw,pitch,roll,np.degrees(2*np.arctan(667/f))]
        def screen(pts):
            return project(cam,pts,FRAMES['threshold'])
        offset,hy,pwidth = p[8:] if free_panel else (.40,1.72,.20)
        e = []
        for j,s in enumerate((-1,1)):
            u = arc_at(cam,s,ROWS,rad=1.33,x=1.837,aspect=None,steps=301)[:,0]
            e.extend(u-ARC[j])
            line = screen([[s*jamb_width,h,GATE] for h in [0,3.2]])
            e.extend(line[0]-JAMB[j])
            e.append(np.interp(3.,line[::-1,1],line[::-1,0])-[406,1592][j])
            q = screen(panel(s,offset,hy,pwidth))
            e.extend((q-PADS[j]).ravel()/(1+j))
        # No split seams in this function. The car corners are more
        # uncertain than the direct wall picks and carry 1/7 weight.
        if not free_panel:
            e.extend((screen(car_points(podz))-CAR).ravel()/7)
        return e

    roll = 4. if free_panel else 1.e-8
    seed = [0,.58,GATE+3.95,0,3,0,1280,14.75,.51,1.39,.23]
    lo = [-.4,.2,GATE+1.7,-4,-6,-roll,650,12.0738,.1,1.1,.13]
    hi = [.4,1.2,GATE+8.,4,14,roll,2600,16.5409,1.35,1.9,.42]
    if free_panel:
        # Car omitted. Remove its unused parameter.
        def expand(p):
            return np.insert(p,7,14.75)
        def cut(q):
            return np.delete(q,7)
    else:
        def expand(p):
            return p
        def cut(q):
            return q[:8]
    opt = least_squares(lambda p:err(expand(p)),cut(seed),
                        bounds=(cut(lo),cut(hi)),max_nfev=1500)
    assert opt.success
    p = expand(opt.x)
    return {
        'jambHalfWidthM':jamb_width,
        'pos':p[:3].round(5).tolist(), 'yawPitchRollDeg':p[3:6].round(4).tolist(),
        'fov':round(np.degrees(2*np.arctan(2000/3/p[6])),5),
        'podZ':None if free_panel else round(p[7],5),
        'offsetHeightWidthM':p[8:].round(4).tolist() if free_panel else [.40,1.72,.20],
    }


def best_ordered_fit(candidates, observed):
    """Optimistic check. Allow either profile to skip any surplus returns."""
    count = len(observed)
    pairs = combinations(range(len(candidates)), count)
    score, ids = min((rms(candidates[list(seq)]-observed),seq) for seq in pairs)
    return {'rmsPx':round(score,3), 'planesCountingFromOne':[i+1 for i in ids]}


def report():
    # This is the historical control lens for the return-profile test.
    # Keep C above live for threshold-check.py and its revised lens.
    C = {**CAMS['capsule'], 'pos':[0,1.49,9.48], 'at':[0,1.54,19.4], 'fov':39.25, 'pod':14.84}
    installed = [(r['z'],r['half'],r['head']) for r in ENTRY['returns'][1:]]
    before = [(GATE+4.24+j*.92-.148,WIDTH-.108,D['entry']['height']-.097) for j in range(4)]
    vn = returns(V,installed)
    cn = returns(C,installed)[:,1,:]
    vo = returns(V,before)
    co = returns(C,before)[:,1,:]
    old_candidates = before + [(ENTRY['door'], ENTRY['aperture']/2, 3.05)]
    new_candidates = [(r['z'],r['half'],r['head']) for r in ENTRY['returns']]
    caps = render(C,[[-AXIS,Y+ENTRY['dialRadius'],Z],[-AXIS,Y-ENTRY['dialRadius'],Z]])
    body = render(T,car_points(T['pod']))
    active = []
    for points,side in ((RIGHT,-1),(LEFT,1)):
        calc = active_ring(points,side)
        active.extend(np.c_[np.full(len(points),side),points,calc+[0,2]].round(3).tolist())
    return {
        'guide':guide(vn),
        'entry':{
            'source':'VIS03', 'original':[1024,516], 'verticalCropEach':2,
            'socketColumns':['sideX','index','nativeX','nativeY','modelX','modelY'],
            'sockets':active,
            'allSocketRmsPx':round(rms(np.asarray(active)[:,2:4]-np.asarray(active)[:,4:]),3),
            'singleWallFit':[radial_study(n) for n in (30,32,34,36)]+[radial_study(32,False)],
            'twoWallFit':[vis_solve(1.313,1.313,.5),vis_solve(1.313,1.313,-.5),
                          vis_solve(.975,.975),vis_solve(FACE['outerTrack'],FACE['innerTrack'])],
            'eyeToCarM': round(V['pos'][2]-V['pod']-D['pod']['side']/2,5),
            'headPairsNative': V_HEAD.tolist(),
            'oldProfileNative':(vo+[0,2]).round(3).tolist(),
            'newProfileNative':(vn+[0,2]).round(3).tolist(),
            'oldMiddleHeadRmsPx':round(rms(vo[1:3]+[0,2]-V_HEAD[1:3]),3),
            'newMiddleHeadRmsPx':round(rms(vn[1:3]+[0,2]-V_HEAD[1:3]),3),
            'bestOrderOld':best_ordered_fit(returns(V,old_candidates)+[0,2],V_HEAD[1:3]),
            'bestOrderNew':best_ordered_fit(returns(V,new_candidates)+[0,2],V_HEAD[1:3]),
        },
        'threshold':{
            'source':'DOCK15', 'original':[2000,1334],
            'arcRows':ROWS.tolist(), 'arcObservedX':ARC.tolist(),
            'arcCalculatedX':[arc_at(camera(T),s,ROWS)[:,0].round(3).tolist() for s in (-1,1)],
            'panelCorners':PADS.tolist(), 'carCorners':CAR.tolist(),
            'carModel':body.round(3).tolist(), 'carRmsPx':round(rms(body-CAR),3),
            'panelFits':[low_solve(x,True) for x in (1.67,1.7678,1.85,1.95)],
            'initialCamera':low_solve(1.7678),
        },
        'throughCar':{
            'source':'C09','original':[2048,1024], 'rightHeads':C_HEAD.tolist(),
            'oldProfile':co.round(3).tolist(),'newProfile':cn.round(3).tolist(),
            'oldRmsPx':round(rms(co-C_HEAD),3), 'newRmsPx':round(rms(cn-C_HEAD),3),
            'bestOrderOld':best_ordered_fit(returns(C,old_candidates)[:,1,:],C_HEAD),
            'bestOrderNew':best_ordered_fit(returns(C,new_candidates)[:,1,:],C_HEAD),
            'rightFaceObserved':[[1207,376],[1207,640]],
            'rightFaceModel':caps.round(3).tolist(),
        },
    }


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--write',action='store_true',help='Refresh research/tunnel-fit.json')
    args = parser.parse_args()
    results = report()
    data = json.dumps(results,indent=2,allow_nan=False)+'\n'
    if args.write:
        (ROOT/'research/tunnel-fit.json').write_text(data)
    else:
        print(data,end='')
