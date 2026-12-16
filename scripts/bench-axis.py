"""Run after npm run plans. No source imagery or actor dimensions needed.

In a local frame, u increases to the right along the tested wall, y points
up and d increases into the room. The origin in plan is the small window.
Aperture picks use the rough opening, excluding the nominal bead.
"""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

world = json.loads(Path('research/world.json').read_text())
cube = world['dimensions']['cube']
# Frozen earlier layout, so this rejected hypothesis remains reproducible.
# bench-alternatives.py measures the current eastward lens.
bench = dict(x=-6.56, z=9.25)
next(s for s in world['solids'] if s['id']=='SCANNER').update(x=6.79,z=6.35)
for name, side_sign in [('SOFA-L', -1), ('SOFA-R', 1)]:
    next(s for s in world['solids'] if s['id']==name).update(z=-5.52,
        x=world['anchors']['projector']['x']+1.04*side_sign)
wall = cube['radius'] - cube['wall']
H, side = cube['centreY'], cube['third']/9
spacing = 3*side
small = cube['third'] + spacing
# Rendered metal base in furniture.ts. The player collider is slightly larger.
seat_spec = world['dimensions']['lab']['bench']
L, W = seat_spec['length'], seat_spec['width']
OLD = (.307, .083)
NEW = (seat_spec['top']-seat_spec['cushion']+seat_spec['overlap']-seat_spec['plinth']/2,
       seat_spec['plinth'])
# Retain the camera first estimated with OLD so the thickness comparison
# uses the same perspective. Nominal seat height stays 460.5 mm.
shot = dict(pos=[3.025,1.3886,8.1659], at=[-4.9592,1.005,8.4898], fov=13.0601, aspect=2)
camera = {key:shot[key] for key in ('pos','at','fov','aspect')}
assert camera['aspect']==2
U, N = small - bench['z'], wall + bench['x'] + L/2
gallery_limit = world['dimensions']['lab']['cell'] - .35
# Original BENCH 1600 x 900 file coordinates. A centred 2:1 frame removes
# 50 rows above and below the central 800. Keep y in original coordinates.
s = side/2
windows = [
    [-s, H+s, 0., 615, 87], [s, H+s, 0., 811, 85],
    [s, H-s, 0., 810, 295], [3*s, H-3*s, 0., 1025, 509],
    [3*s, H, 0., 1027, 192],
]
# The upholstery has a rounded edge. Use the approximate start of its turn.
def seat(u, n, profile=NEW):
    top = profile[0]+profile[1]/2
    return [
        [u-W/2, top, n, 1004, 748], [u+W/2, top, n, 1371, 774],
        [u-.39, .456, n, 1017, 687], [u+.39, .456, n, 1353, 700],
    ]

def axes(p):
    a, b = np.deg2rad(p[3:5])
    right = np.array([np.cos(a), 0., np.sin(a)])
    forward = np.array([np.sin(a)*np.cos(b), np.sin(b), -np.cos(a)*np.cos(b)])
    return np.array([right, np.cross(right, forward), forward])

def project(p, pts):
    coords = (np.asarray(pts)[:, :3] - p[:3]) @ axes(p).T
    f = 400/np.tan(np.deg2rad(p[5]/2))
    return [800, 450] + coords[:, :2]*[f, -f]/coords[:, 2:]

def score(p, n, fit_u, profile=NEW):
    u = p[6] if fit_u else U
    pts = np.array(windows + seat(u, n, profile))
    xy = project(p, pts)
    errors = xy - pts[:, 3:]
    # The width and four individual heights retain the scale of the seat.
    # Withhold both absolute horizontal seat coordinates from the diagnostic
    # camera. Test the slope with a normal to the observed receding seam.
    a, b = project(p, [[u+.398, .45, n], [u+.398, .45, n-L]])
    direction = (b-a)/np.linalg.norm(b-a)
    slope = direction[0]*(-103) - direction[1]*73
    residual = [*errors[:5].ravel(), *errors[5:, 1], errors[6, 0]-errors[5, 0],
                slope, b[1]-562]
    if fit_u:
        residual += list(errors[5:, 0])
    return np.array(residual), xy, errors

def solve(n, fit_u, profile=NEW):
    initial = [.98, 1.44, 12.755, -2.97, -3.05, 13.36]
    lo = [-.79, .9, max(6, n+.3), -32, -24, 8]
    hi = [18., 1.8, wall+gallery_limit, 40, 16, 72]
    if fit_u:
        # This branch is optical only. Relax the eye boundary in addition
        # to fitting an unknown lateral bench offset. No game state changes.
        initial[0], initial[3] = 3., -10.
        initial.append(spacing)
        hi[2] = 19.
        lo.append(-1.)
        hi.append(4.)
    result = least_squares(lambda p: score(p, n, fit_u, profile)[0], initial, bounds=(lo, hi))
    assert result.success
    p = result.x
    return describe(p, n, fit_u, profile)

def describe(p, n, fit_u, profile):
    _, xy, errors = score(p, n, fit_u, profile)
    u = p[6] if fit_u else U
    bottom = profile[0]-profile[1]/2
    base = project(p, [[u-W/2,bottom,n], [u+W/2,bottom,n]])
    row = dict(
        localEye=p[:3].round(5).tolist(), yawPitchFov=p[3:6].round(5).tolist(),
        baseHeight=profile[1], bottomEdgeY=base[:,1].round(2).tolist(),
        projectedRisePx=round(float(np.mean(base[:,1]-xy[5:7,1])),2),
        u=round(u, 4), nearDistance=round(n, 4),
        wallDistance=round(p[2], 4), projected=xy.round(2).tolist(),
        apertureRmsPx=round(np.mean(np.sum(errors[:5]**2, axis=1))**.5, 2),
        projectedBaseWidthPx=round(xy[6, 0]-xy[5, 0], 2),
        projectedBaseCenterPx=round(np.mean(xy[5:7, 0]), 2),
        baseCenterErrorPx=round(np.mean(errors[5:7, 0]), 2))
    if not fit_u:
        eye = np.array([p[2]-wall, p[1], small-p[0]])
        right, up, distance = axes(p)[2]
        row.update(pos=eye.round(4).tolist(),
                   at=(eye+8*np.array([distance, up, -right])).round(4).tolist(),
                   fov=round(p[5], 4), aspect=2)
    return row

def fixed_camera(profile):
    x,y,z = camera['pos']
    dx,dy,dz = np.subtract(camera['at'], camera['pos'])
    angles = np.rad2deg([np.arctan2(-dz,-dx), np.arctan2(dy,np.hypot(dx,dz))])
    p = np.array([small-z, y, wall+x, *angles, camera['fov']])
    return {**describe(p, N, False, profile), **camera}

def obstacles(u, n):
    # Test the seated footprint against installed static blocks. The player
    # capsule, access space, doors, gaze and other occluders are not tested.
    tests = []
    ignore = {'BENCH-BASE', 'LAB-CEILING', 'LAB-FLOOR'}
    for wall_id, vector in [('west', (-1, 0)), ('east', (1, 0)),
                            ('north', (0, -1)), ('south', (0, 1))]:
        fwd = np.array(vector)
        right = np.array([-fwd[1], fwd[0]])
        footprint = np.abs(fwd)*L + np.abs(right)*W
        for bay in [-cube['third'], cube['third']]:
            center = fwd*(wall-n+L/2)+right*(bay+u-spacing)
            conflicts = []
            for obj in world['solids']:
                if obj['id'] in ignore or obj['y']-obj['h']/2 >= .46:
                    continue
                if np.all(2*np.abs(center-[obj['x'],obj['z']]) < footprint+[obj['w'],obj['d']]):
                    conflicts.append(obj['id'])
            tests.append(dict(wall=wall_id,centerXZ=center.round(4).tolist(),conflicts=conflicts))
    return tests

if __name__ == '__main__':
    results = dict(
        source='BENCH', originalPixels=[1600, 900], frame=[0, 50, 1600, 800],
        method='Centred pinhole. Picks in original file coordinates. Opening corners, left jamb midpoint, near metal top corners and two approximate cushion shoulders.',
        picks=[row[3:] for row in windows + seat(U, N)],
        seamVector=[73, -103], farCushionY=562,
        measuredNearBaseCenterPx=1187.5, measuredNearBaseWidthPx=367.,
        bottomEdgeY=[816, 839], originalSolve=solve(N, False, OLD),
        seatline=fixed_camera(NEW), priorSection=fixed_camera(OLD),
        lateralFit=solve(N, True),
        depths=[solve(n, True) for n in [L+.10, 4.5, 6.]])
    results['placementTests'] = obstacles(results['lateralFit']['u'], N)
    results['nearWallTests'] = obstacles(results['depths'][0]['u'], L+.10)
    assert len(results['placementTests'])==8
    assert len(results['nearWallTests'])==8
    assert results['seatline']['projected'][:5]==results['priorSection']['projected'][:5]
    assert all(row['nearDistance']<row['wallDistance'] for row in results['depths'])
    print('seatline centre error in px', results['seatline']['baseCenterErrorPx'])
    print('offsets', [float(row['u']) for row in [results['lateralFit'], *results['depths']]])
    print('collisions', [row['conflicts'] for row in results['placementTests']])
    print('near wall', [row['conflicts'] for row in results['nearWallTests']])
    Path('research/bench-axis.json').write_text(json.dumps(results, indent=2, allow_nan=False)+'\n')
