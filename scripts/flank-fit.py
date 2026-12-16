"""Offline multi-view check of the exterior with NumPy and SciPy.

Use npm run plans to export current dimensions before running. Manual
coordinates in the ledger copies, pixels from upper left. No images are
loaded, downloaded or included. The measurements fit relative geometry.
"""
import json
import runpy
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

research = Path(__file__).resolve().parents[1] / 'research'
world = json.loads((research / 'world.json').read_text())
installed = world['dimensions']['bunker']
previous = dict(installed, roofLength=50.3, finInset=.70, finHeight=19.45,
                finCount=8, flutes=8, grade=0., ridge=25.18, taper=12.18,
                bridge=35.82, crown=6.1, crownHalf=4.52, footHalf=6.73, reveal=0.,
                ventY=6.66, ventRadius=4.1, slotBottom=14.5, slotTop=20.84, slotRadius=1.08)

# The continuous wall spans 40.08 m in both candidates. Keep the front
# reveal, front cheek toes, doorway and rear datum fixed. GR10 starts at
# the far rear corner, GR02 at the left foreground corner and GR07 at
# the left rear corner. The first four picks of GR10 are the roof itself.
views = {
    'GR10': ((2554, 1246), -76., [-74, 32, -109, -146, -5, 23], [
        ('rearL', 387, 575, 1.), ('rearR', 1234, 620, 1.),
        ('roofL', 1025, 528, .75), ('roofR', 1757, 554, 1.),
        ('crownL', 503, 493, 1.), ('crownR', 711, 500, 1.),
        ('footL', 262, 1140, .6), ('footR', 535, 1190, .8),
        ('tipR', 1248, 468, 1.), ('spring', 811, 528, .8),
        ('cheekR', 1901, 564, .75), ('toeR', 1957, 984, .7),
    ]),
    'GR07': ((1400, 691), -96., [7, 44, -153, 179, -11, 29], [
        ('rearL', 539, 372, 1.), ('rearR', 907, 371, 1.),
        ('roofL', 553, 306, 1.), ('roofR', 854, 305, 1.),
        ('finToeL', 511, 520, .55), ('finToeR', 931, 524, .55),
        ('crownL', 675, 352, 1.), ('crownR', 776, 351, 1.),
        ('footL', 664, 574, .7), ('footR', 797, 575, .7),
        ('finL', 610, 396, .5), ('finR', 830, 397, .5),
    ]),
    'GR02': ((1170, 585), None, [12, 35, 151, 6, -11, 29], [
        ('toeL', 375, 357, .55), ('toeR', 803, 359, .55),
        ('cheekL', 398, 184, 1.), ('cheekR', 772, 178, 1.),
        ('roofL', 428, 154, 1.), ('roofR', 770, 149, 1.),
        ('rearL', 491, 132, 1.), ('rearR', 753, 127, 1.),
        ('tipL', 570, 111, .8), ('tipR', 637, 110, .8),
        ('crownL', 595, 100, .45), ('crownR', 655, 99, .7),
        ('headL', 536, 306, 1.), ('headR', 635, 306, 1.),
        ('baseL', 536, 357, .6), ('baseR', 635, 357, .6),
    ]),
}
# Correspondences not used by the pose objective. Their appearance
# informed the design, so they cannot be treated as new photographs.
fin_heads = [(1259, 705), (1359, 689), (1451, 673), (1534, 659),
             (1610, 646), (1681, 634), (1746, 622)]
fin_feet = [(1349, 1169), (1378, 1130), (1469, 1107), (1551, 1087),
            (1624, 1066), (1695, 1048), (1825, 1043)]
flutes = [(1779, 576), (1804, 575), (1826, 572), (1849, 570), (1873, 568), (1896, 565)]
bores = {
    'GR10': [[355, 870, 528, 1111], [483, 565, 593, 797]],
    'GR07': [[694, 476, 769, 553], [718, 375, 741, 453]],
}
# Exact inspector settings. Source study coordinates retain full height.
old = {
    'GR10': ([-61, 25, -60], [5, 13, 1], 37.7),
    'GR07': ([0, 36, -95], [0, 19, -24], 47.6),
    'GR02': ([.24, 34.93, 151.77], [.217, 33.185, 143.965], 28.88),
}
active = {}
for record in world['cameras']:
    if record['id'] in ('rear', 'flank', 'bunker'):
        ref = record['refs'][0]
        assert record['aspect'] == 2 and record['pos'][2] == (views[ref][1] or record['pos'][2])
        active[ref] = record['pos'], record['at'], record['fov']


def landmarks(view, b):
    w, face, rear = b['shell'], b['face'], b['face']-b['depth']
    h, r, tip = b['height']+.135, b['ridge'], rear-b['crown']
    marks = {'spring': (-b['crownHalf'], r-1.16, rear-b['reveal'])}
    for key, side in [('L', 1), ('R', -1)]:
        s = -side if view == 'GR02' else side
        marks.update({
            'rear'+key: (s*w, h, rear), 'roof'+key: (s*w, h, rear+b['roofLength']),
            'crown'+key: (s*b['crownHalf'], r, tip),
            'tip'+key: (s*b['crownHalf'], r, tip+b['bridge']),
            'foot'+key: (s*b['footHalf'], b['grade']*(b['depth']+b['taper']), rear-b['taper']),
            'cheek'+key: (s*w, 20.82, face),
            'toe'+key: (s*23.46, 0., face),
            'head'+key: (s*b['portico']/2, 5.26, face),
            'base'+key: (s*b['portico']/2, 0., face),
            'finToe'+key: (s*23.36, b['grade']*(b['depth']-b['finInset']), rear+b['finInset']),
            'fin'+key: (s*12.2, b['finHeight'] if b['finCount']==7 else 19.3, rear)
        })
    return np.array([marks[row[0]] for row in views[view][3]])


def basis(c):
    yaw, pitch = np.deg2rad(c[3:5])
    a, b = np.cos(yaw), np.sin(yaw)
    right = np.array([a, 0, -b])
    forward = np.array([-b*np.cos(pitch), np.sin(pitch), -a*np.cos(pitch)])
    return np.array([right, np.cross(right, forward), forward])


def project(view, c, xyz):
    size = np.array(views[view][0])
    relative = (np.asarray(xyz) - c[:3]) @ basis(c).T
    focal = size[1]/2/np.tan(np.deg2rad(c[5])/2)
    return size/2 + focal*np.array([1, -1])*relative[:, :2]/np.maximum(.1, relative[:, 2:])


def camera(frame):
    eye, at, fov = frame
    direction = np.array(at, dtype=float) - eye
    direction /= np.linalg.norm(direction)
    yaw = np.arctan2(-direction[0], -direction[2])
    pitch = np.arcsin(direction[1])
    return np.array([*eye, np.rad2deg(yaw), np.rad2deg(pitch), fov])


def pose(c):
    return {'position': list(c[:3].round(4)),
            'lookAt': list((c[:3]+basis(c)[2]*8).round(4)),
            'verticalFov': round(float(c[-1]), 4)}


def values(view, c, b):
    observed = np.array([row[1:3] for row in views[view][3]])
    return project(view, c, landmarks(view, b)) - observed


def residual(view, c, b):
    weights = np.array([row[3] for row in views[view][3]])[:, None]
    return (values(view, c, b)*weights).ravel()*1246/views[view][0][1]


def limits(view):
    yaw = views[view][2][3]
    return ([-540, 20, -540, yaw-30, -40, 7], [540, 160, 540, yaw+30, -.1, 75])


def refit(view, b, clear, z_override=None):
    z = views[view][1] if clear else z_override
    c, bounds = np.array(views[view][2], dtype=float), limits(view)
    if z is not None:
        bounds = [np.delete(r, 2) for r in bounds]
        c = np.delete(c, 2)
    def pack(a):
        return np.insert(a, 2, z) if z is not None else a
    result = least_squares(lambda a: residual(view, pack(a), b), c,
                           bounds=bounds, loss='soft_l1', f_scale=15)
    if not result.success:
        raise RuntimeError(result.message)
    return pack(result.x)


def stats(d):
    distances = np.linalg.norm(d, axis=1)
    return {'points': len(distances), 'medianPx': round(float(np.median(distances)), 2),
            'rmsPx': round(float(np.mean(distances**2)**.5), 2),
            'maximumPx': round(float(np.max(distances)), 2)}


def cuts(view, b, c):
    # Sample the rim curves in their own face coordinates and compare
    # projected bounds. The earlier apertures were XY circles under shear.
    bottom = b['grade']*(b['depth']+b['taper'])
    rake = (b['taper']-b['crown'])/(b['ridge']-bottom)
    sy = 1/np.hypot(1., rake) if b['finCount']==7 else 1.
    t = np.linspace(0, np.pi*2, 721)
    top = b['face']-b['depth']-b['crown']
    def ring(y, r):
        yy = y+r*sy*np.cos(t)
        return np.c_[r*np.sin(t), yy, top-(b['ridge']-yy)*rake]
    circles = [ring(b['ventY'], b['ventRadius']),
               np.vstack([ring(y, b['slotRadius']) for y in (b['slotBottom'], b['slotTop'])])]
    result = {}
    for shape, xyz, pick in zip(('bore', 'slot'), circles, bores[view]):
        q = project(view, c, xyz)
        box = np.r_[q.min(axis=0), q.max(axis=0)]
        result[shape] = {'pick': pick, 'projected': box.round(2).tolist(),
                         'edgeRmsPx': round(float(np.mean((box-pick)**2)**.5), 2)}
    return result


rear_toes = [(553.5, 533), (609, 523), (830, 523), (894, 532)]


def checks(view, b):
    rear, face = b['face']-b['depth'], b['face']
    if view == 'GR07':
        # Check the four toe centres where light and shadow meet the grass.
        # Their silhouettes appear soft in the 1400-pixel copy.
        xz = [(18.53, 4.61), (12.2, 2.96), (-12.2, 2.96), (-18.53, 4.61)]
        names = ['Left outer toe', 'Left inner toe', 'Right inner toe', 'Right outer toe']
        xyz = []
        for x, reach in xz:
            # The rising grade intersects the bevel before its buried tip.
            z = rear+.052-reach
            for _ in range(4):
                land = b['grade']*(face-z)
                start = b['grade']*b['depth']-.25
                z = rear+.052-reach+(land-start)*(reach-.19)/(b['finHeight']-start)
            xyz.append([x, land, z])
        return names, np.array(xyz), np.array(rear_toes)
    assert view == 'GR10' and b['finCount']==7
    pitch = (b['roofLength']-2*b['finInset'])/(b['finCount']-1)
    xyz = [[-b['shell']-.15, b['finHeight'], rear+b['finInset']+pitch*i] for i in range(1, 6)]
    return [f'Inner fin head {i}' for i in range(1, 6)], np.array(xyz), np.array(fin_heads[1:-1])


names = {
    'rearL': 'Left rear roof corner', 'rearR': 'Right rear roof corner',
    'roofL': 'Left forward roof corner', 'roofR': 'Right forward roof corner',
    'crownL': 'Left top of return', 'crownR': 'Right top of return',
    'footL': 'Left foot of return', 'footR': 'Right foot of return',
    'tipR': 'Cantilever tip', 'spring': 'Underside of cantilever',
    'cheekR': 'Front cheek top', 'toeR': 'Front cheek toe',
    'finToeL': 'Left flank at grade', 'finToeR': 'Right flank at grade',
    'finL': 'Left rear fin head', 'finR': 'Right rear fin head'
}


def guide(view):
    b = installed
    (w, h), _, _, picks = views[view]
    crop = np.array([(w-2*h)/2, 0.])
    pos, at, fov = active[view]
    c = camera(active[view])
    model = project(view, c, landmarks(view, b))
    observed = np.array([row[1:3] for row in picks])
    reserved, xyz, held = checks(view, b)
    labels = [names[p[0]] for p in picks]+reserved
    extra = project(view, c, xyz)
    points = np.vstack([np.c_[observed-crop, model-crop], np.c_[held-crop, extra-crop]])
    return {'ref': view, 'frame': [2*h,h], 'pos': pos, 'at': at, 'fov': fov,
            'points': points.round(3).tolist(), 'checkCount': len(reserved), 'labels': labels,
            'fitRms': stats(model-observed)['rmsPx'], 'checkRms': stats(extra-held)['rmsPx']}


def comparisons(view):
    records = {}
    for name, b, c in [
        ('previous', previous, camera(old[view])),
        ('previousRefit', previous, refit(view, previous, True)),
        ('previousFree', previous, refit(view, previous, False)),
        ('active', installed, camera(active[view])),
        ('activeRefit', installed, refit(view, installed, True)),
        ('activeFree', installed, refit(view, installed, False)),
    ]:
        records[name] = {**pose(c), **stats(values(view, c, b))}
        if view in bores:
            records[name]['openings'] = cuts(view, b, c)
    return records



def roof_rectification(offset):
    """Resolve a rectangular plane from edge directions at the common image centre."""
    (width, height), _, _, rows = views['GR10']
    corners = np.array([row[1:3] for row in rows[:4]])[[0,1,3,2]]+offset
    pts = np.ones((4, 3))
    pts[:, :2] = corners - [width/2, height/2]
    lines = np.cross(pts, np.roll(pts, -1, axis=0))
    vanishing = np.cross(lines[:2], lines[2:])
    if (np.abs(vanishing[:, 2]) < 1e-9).any():
        return None
    vanishing = vanishing[:, :2]/vanishing[:, 2:]
    squared = -vanishing[0].dot(vanishing[1])
    if squared <= 0:
        return None
    focal = np.sqrt(squared)
    normal = np.cross(*np.c_[vanishing, [focal, focal]])
    normal /= np.linalg.norm(normal)
    pts[:, 2] = focal
    depths = pts @ normal
    if np.min(depths)*np.max(depths) <= 0:
        return None
    points = pts/depths[:, None]
    ratio = np.linalg.norm(points[3]-points[0])/np.linalg.norm(points[1]-points[0])
    return [float(2*installed['shell']*ratio),
            float(2*np.rad2deg(np.arctan2(height/2, focal)))]


def sensitivity():
    # Perturb every hand pick in the corners independently. This tests
    # conditioning only. Uniform offsets do not model a known error law.
    depth, fov = roof_rectification(np.zeros((4,2)))
    rng = np.random.default_rng(102)
    result = {'depth': round(depth, 3), 'verticalFov': round(fov, 3)}
    for d in [1, 2, 4]:
        n = 1200
        trials = [roof_rectification(e) for e in rng.uniform(-d, d, (n, 4, 2))]
        valid = np.array([v for v in trials if v is not None])
        bounds = np.percentile(valid,[5,50,95],axis=0).round(3)
        result[str(d)+'px'] = {'total': n, 'valid': len(valid),
                              'depthP05P50P95': bounds[:, 0].tolist(),
                              'verticalFovP05P50P95': bounds[:, 1].tolist()}
    return result


def simultaneous(level=False, planted=False, keys=tuple(views)):
    """Share dimensions across all selected images. Keep the entrance fixed."""
    ranges = {'roofLength': (31., 50.3), 'taper': (8., 24.), 'crown': (3., 12.),
              'bridge': (24., 42.), 'ridge': (23., 30.), 'reveal': (0., 5.)}
    if not level:
        ranges['grade'] = (0., .14)
    fixed = dict(installed, grade=0.)
    lengths = [5 if planted and views[name][1] is not None else 6 for name in keys]
    seed, low, high = [], [], []
    for view, n in zip(keys, lengths):
        lo, hi = limits(view)
        for a, b in zip((seed,low,high),(views[view][2],lo,hi)):
            a.extend(np.delete(b, 2) if n==5 else b)
    for name, (lo, hi) in ranges.items():
        seed.append(installed[name])
        low.append(lo)
        high.append(hi)
    def unpack(x):
        batch = {}
        offset = 0
        for view, n in zip(keys, lengths):
            c = x[offset:offset+n]
            batch[view] = c if n==6 else np.insert(c, 2, views[view][1])
            offset += n
        return batch, dict(fixed, **dict(zip(ranges, x[offset:])))
    def errors(x):
        poses, b = unpack(x)
        diff = [residual(view, poses[view], b) for view in keys]
        return np.concatenate(diff)
    fit = least_squares(errors, seed, bounds=(low, high), loss='soft_l1',
                        f_scale=15, x_scale='jac', max_nfev=500)
    if not fit.success:
        raise RuntimeError(fit.message)
    poses, b = unpack(fit.x)
    table = {}
    for view in views:
        # Reserve an entire view in the leave-one-out diagnostic. Only
        # its camera is fitted after the other images set the geometry.
        c = poses[view] if view in keys else refit(view, b, planted)
        table[view] = {'used': view in keys, **pose(c), **stats(values(view, c, b))}
    fields = {k: round(float(b[k]), 5) for k in (*ranges, 'grade')}
    return {'dimensions': fields, 'views': table}


def secondary_features():
    b = installed
    eye = camera(active['GR10'])
    rear = b['face']-b['depth']
    pitch = (b['roofLength']-2*b['finInset'])/(b['finCount']-1)
    head_xyz, foot_xyz = [], []
    for i in range(b['finCount']):
        z = rear + b['finInset'] + i*pitch
        depth = 3.35 if i in (0,b['finCount']-1) else .96
        grade = (b['face']-z)*b['grade']
        tip = b['shell']+depth-.03-.28*(depth-.19)/(b['finHeight']-grade+.28)
        head_xyz.append([-b['shell']-.15, b['finHeight'], z])
        foot_xyz.append([-tip, grade, z])
    step = (b['depth']-b['roofLength'])/b['flutes']
    blade_xyz = [[-b['shell'], 20.857+i*.112, b['face']-i*step-.455] for i in reversed(range(b['flutes']))]
    def check(arr, observed):
        px = project('GR10', eye, arr)
        return {**stats(px-observed), 'world': np.round(arr,3).tolist(),
                'picks': observed, 'projected': px.round(2).tolist()}
    return {'allHeads': check(head_xyz, fin_heads), 'allToes': check(foot_xyz, fin_feet),
            'canopy': check(blade_xyz, flutes)}


def meadow_study():
    # Reuse the observed GR02H picks and the actual CPU transforms. None
    # of the posts contribute to the initial 16-point camera sweep.
    study = runpy.run_path(str(research.parent / 'scripts' / 'meadow-check.py'))
    tips, frame = study['tips'], study['all_frame']
    rows, planting = study['planted'](mask=True)
    xyz = rows[:, :3] + [0., world['dimensions']['path']['posts']['height'], 0.]
    (w, h), _, _, picks = views['GR02']
    ratio = frame[0]/w
    assert ratio == frame[1]/h

    def solve(z, weight=0., held_y=None):
        start = refit('GR02', installed, False, z_override=z)
        if weight == 0.:
            return start
        # Mixed solve uses equal structural weights, with both sets of
        # residuals in 1170-wide coordinates before the robust penalty.
        held = [2] if held_y is None else [1, 2]
        def pack(x):
            return np.insert(x, 2, z) if held_y is None else np.r_[x[0], held_y, z, x[1:]]
        def error(x):
            c = pack(x)
            marker = project('GR02', c, xyz)-tips/ratio
            return np.r_[values('GR02', c, installed).ravel(), marker.ravel()*weight]
        fit = least_squares(error, np.delete(start, held), loss='soft_l1', f_scale=19.)
        if not fit.success:
            raise RuntimeError(fit.message)
        return pack(fit.x)

    def detail(c):
        marker = project('GR02', c, xyz)*ratio
        d = np.linalg.norm(marker[None, :, :]-tips[:, None, :], axis=2)
        def rms(v):
            return round(float(np.mean(v**2)**.5), 2)
        return {**pose(c), **stats(values('GR02', c, installed)),
                'tips': {**stats(marker-tips),
                         'observedToNearestRmsPx': rms(d.min(axis=1)),
                         'modelToNearestRmsPx': rms(d.min(axis=0))}}

    candidates = [detail(solve(z)) for z in (77, 84, 91, 98, 115, 128, 143, 162)]
    trials = [{'id': name, 'tipWeight': weight, 'fixedY': y, **detail(solve(z, weight, y))}
              for name, z, weight, y in [('106w', 106, .25, None), ('118', 118, 0., None),
                                         ('118w', 118, .25, None), ('118h', 118, .30, 31.)]]
    candidates.append(trials[-1])
    shot = next(row for row in world['cameras'] if row['id'] == 'meadow')
    eye = camera((shot['pos'], shot['at'], shot['fov']))
    model = project('GR02', eye, landmarks('GR02', installed))
    observed = np.array([row[1:3] for row in picks])
    pairs = np.c_[observed, model].round(3).tolist()
    labels = [direction + name for name in ['outer toe', 'cheek', 'near roof', 'far roof',
              'spine tip', 'crown', 'portico head', 'portico base'] for direction in ('Left ', 'Right ')]
    installed_tips = project('GR02', eye, xyz)*ratio
    blocked = planting['uncutFoliage']['blocked']
    clear = [i for i in range(len(tips)) if i+1 not in blocked['tips']]
    guide_lens = {'pos': shot['pos'], 'at': shot['at'], 'fov': shot['fov'], 'checkCount': 0}
    selected = detail(eye)
    clear_stats = stats((installed_tips-tips)[clear])
    return {'ref': 'GR02', 'selected': selected,
            'clearing': study['clearance_comparison'](planting, selected['tips']['rmsPx'], clear_stats['rmsPx']),
            'sightlines': {'camera': shot['id'], 'indexedFrom': 1,
                          'method': 'Whole foliage cards and other posts. Fit includes all tips.',
                          'blockedTips': blocked['tips'], 'blockedLower': blocked['lower'],
                          'lowerOverlaps': planting['lowerOverlaps'], 'clearTipsOnly': clear_stats},
            'fit': {'origin': 'upper left, full 2:1 frames', 'structureFrame': [w, h],
                    'tipsFrame': frame, 'structureCount': len(picks), 'tipCount': len(tips),
                    'mask': 'All structural points and tips included, even behind foliage.',
                    'note': 'GR02H is the larger copy of GR02. Tip positions informed the model.'},
            'guide': {'ref': 'GR02', 'frame': [w, h], **guide_lens, 'points': pairs, 'labels': labels,
                      'fitRms': stats(model-observed)['rmsPx']},
            'postsGuide': {'ref': 'GR02H', 'frame': frame, **guide_lens,
                           'points': np.c_[tips, installed_tips].round(3).tolist(),
                           'labels': [f'GROVE/PILLAR/{i+1:03}' for i in range(len(tips))],
                           'fitRms': stats(installed_tips-tips)['rmsPx']},
            'candidates': candidates, 'trials': trials}


def main():
    # Nominal section heights. The actual triangles include terrain noise.
    slope, depth = installed['grade'], installed['depth']
    grade = {'risePerMetre': slope, 'atRearWallM': round(slope*depth, 4),
             'atRearFootM': round(slope*(depth+installed['taper']), 4)}
    report = {'flank': guide('GR10'), 'rear': guide('GR07'), 'meadow': meadow_study(),
              'nominalGrade': grade,
              'cameras': {view: comparisons(view) for view in views},
              'roofOnly': sensitivity(), 'features': secondary_features(),
              'free': simultaneous(), 'level': simultaneous(level=True),
              'planted': simultaneous(planted=True),
              'leaveOneOut': {view: simultaneous(keys=tuple(v for v in views if v!=view)) for view in views}}
    for key in ('flank', 'rear'):
        row = report[key]
        print(key, 'RMS', row['fitRms'], 'held', row['checkRms'])
    for view in views:
        data = report['cameras'][view]
        print(view, {k: [r['medianPx'], r['rmsPx']] for k,r in data.items()})
    (research / 'flank-fit.json').write_text(json.dumps(report, indent=2)+'\n')


if __name__ == '__main__':
    main()
