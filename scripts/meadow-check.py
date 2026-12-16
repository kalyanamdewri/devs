"""Offline check of the meadow using the CPU transforms and measured points.

Run npm run plans, then .venv/bin/python scripts/meadow-check.py. No browser
or source images required. Source coordinates use the upper-left origin.
"""
from functools import cache
import json
from pathlib import Path
import runpy
import subprocess

import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.distance import cdist

base = Path(__file__).resolve().parents[1]
world = json.loads((base / 'research' / 'world.json').read_text())
front = world['dimensions']['bunker']['face']
trail = world['dimensions']['path']
posts = trail['posts']
cameras = {v['id']: v for v in world['cameras']}
all_frame = [2500, 1250]
photo = [600, 400]
prior = np.array([
    [-7.1, 4.05], [5.93, 4.71], [-1.94, 6.5], [-4.94, 8.34], [1.67, 8.72],
    [9.1, 9.93], [-9.76, 10.12], [4.60, 10.63], [-2.54, 11.88],
    [7.36, 13.26], [-5.94, 13.94], [1.71, 14.39], [-9.13, 16.56],
    [4.12, 16.91], [-3.67, 17.61], [7.52, 18.84], [-1.61, 19.97],
    [-6.62, 21.22], [2.57, 21.83]
])

# GR02H. Group from entrance toward camera. Rows hold tip centre, last
# visible Y, and apparent profile width in pixels. Zero means unusable
# for that measurement. Indices 17 and 25 split two long vertical tracks.
bands = [
    [(1093, 740, 787, 5), (1388, 744, 790, 6)],
    [(965, 763, 810, 6), (1154, 761, 804, 5), (1306, 763, 809, 4), (1501, 768, 0, 7)],
    [(924, 799, 0, 7), (1068, 786, 0, 5), (1184, 787, 832, 5), (1263, 788, 827, 5),
     (1377, 788, 837, 5)],
    [(1034, 817, 861, 6), (1074, 818, 0, 5), (1137, 813, 858, 7), (1289, 816, 0, 7),
     (1349, 815, 862, 7), (1409, 818, 864, 6), (1502, 827, 0, 0)],
    [(1023, 837, 882, 5), (1105, 838, 885, 5), (1159, 835, 883, 7),
     (1251, 838, 887, 7), (1380, 849, 896, 7)],
    [(911, 872, 919, 4), (1087, 871, 920, 9), (1290, 864, 0, 0), (1478, 876, 933, 6)]
]
samples = np.asarray(sum(bands, []))
tips = samples[:, :2]
split = {17, 25}

# Preserve the measured 54 m checkpoint without loading old source code.
# Substituting start=54 in the current generator also changes the clearing,
# fringe and ground. That comparison belongs to scripts/clearing-fit.mjs.
trim_baseline = {
    'source': '54 m after trim · research/meadow-check.md',
    'startFromLipM': 54, 'startWorldZ': 83.5,
    'clearTips': 23, 'clearLower': 19, 'clearFacade': 41,
    'clearShaftSamples': {'meadow': 2412, 'bunker': 1745},
    'pairedRmsPx': 38.50, 'clearTipRmsPx': 32.85
}

# Ray-test the planted meshes. Execute only local source, with Node,
# no GL or asset fetches.
cpu = """
import * as T from 'three'
import {plan} from './src/world/plan.ts'
import {buildGrove} from './src/world/grove.ts'
import {meadowClearance, shaftCoverage} from './scripts/grove-audit.mjs'
const p = plan.path.posts
const site = buildGrove({start:plan.path.spawn,halfWidth:plan.bunker.width/2,depth:plan.bunker.depth})
const mesh = site.root.getObjectByName('GROVE/MEADOW/PILLARS')
const land = site.root.getObjectByName('GROVE/FLOOR')
const ray = new T.Raycaster(new T.Vector3(),new T.Vector3(0,-1,0))
mesh.geometry.computeBoundingBox()
const box = mesh.geometry.boundingBox, transform = new T.Matrix4()
const rows = [], burial = []
for(let i=0;i<mesh.count;i++){
  mesh.getMatrixAt(i,transform)
  const [x,y,z] = transform.elements.slice(12,15)
  rows.push([x,y+box.max.y-p.height,z,Math.atan2(transform.elements[8],transform.elements[0])])
  for(const a of [-1,1])for(const b of [-1,1]){
    const corner = new T.Vector3(a*box.max.x,box.min.y,b*box.max.z).applyMatrix4(transform)
    ray.ray.origin.set(corner.x,6,corner.z)
    burial.push(ray.intersectObject(land,false)[0].point.y-corner.y)
  }
}
const size = box.getSize(new T.Vector3()).toArray()
site.root.position.z = plan.bunker.face
site.root.updateMatrixWorld(true)
const mask = process.argv.includes('--mask') ? meadowClearance(site.root) : null
const shafts = mask ? shaftCoverage(site.root) : null
// Distinguish one shaft hiding another from foliage in the lower mask.
const lowerOverlaps = []
for (const id of mask?.blocked.lower ?? []) {
  const [x,y,z] = rows[id-1]
  const eye = new T.Vector3(...mask.eye)
  const goal = new T.Vector3(x,y+.25,z).applyMatrix4(site.root.matrixWorld)
  ray.set(eye,goal.clone().sub(eye).normalize())
  ray.far = eye.distanceTo(goal)-.5
  const hit = ray.intersectObject(mesh,false)[0]
  if (hit) lowerOverlaps.push({target:id,nearerPost:hit.instanceId+1})
}
const centre = Math.min(...site.obstacles.map(o=>Math.abs(o.x)-o.r))
console.log(JSON.stringify({plan:p,start:plan.path.spawn,front:plan.bunker.face,
  rows,size,burial,mask,shafts,lowerOverlaps,centre,obstacles:site.obstacles.length}))
site.dispose()
"""


@cache
def optics():
    # The shell sweep also loads the measured bands above, independently
    # of these projection methods.
    return runpy.run_path(str(base / 'scripts' / 'flank-fit.py'))


def planted(mask=False):
    cmd = ['node', '--import', 'tsx', '--input-type=module', '-']
    if mask:
        cmd.append('--mask')
    process = subprocess.run(cmd, cwd=base, input=cpu, capture_output=True, check=True, text=True)
    data = json.loads(process.stdout)
    assert (posts, trail['spawn'], front) == (data['plan'], data['start'], data['front']), (
        'Regenerate research/world.json with npm run plans')
    assert np.allclose(data['size'], [posts['width'], posts['height']+posts['burial'], posts['width']])
    rows = np.asarray(data['rows'])
    assert np.allclose(rows[:, [0, 2]], posts['XZ']) and len(rows) == len(tips)
    corners = data['burial']
    assert min(corners) > 0, 'One or more post feet are clear of the ground'
    checks = {'obstacles': data['obstacles'], 'cornerRays': len(corners),
              'burialRangeM': [round(v, 4) for v in [min(corners), max(corners)]],
              'allObstacleAxisClearanceM': round(data['centre'], 4),
              'postAxisClearanceM': round(min(abs(rows[:, 0])) - posts['collision'], 4)}
    if mask:
        checks['uncutFoliage'] = data['mask']
        checks['lowerOverlaps'] = data['lowerOverlaps']
        assert data['mask']['eye'] == cameras['meadow']['pos']
        shafts = checks['shaftCoverage'] = data['shafts']
        assert shafts['total'] == len(rows) * shafts['perPost']
        for key in ('meadow', 'bunker'):
            view = shafts[key]
            assert view['eye'] == cameras[key]['pos']
            assert len(view['clearByPost']) == len(rows)
            assert sum(view['clearByPost']) == view['clear']
    rows[:, 2] += front
    return rows, checks


def clearance_comparison(checks, paired_rms, clear_rms):
    """Compare the same cameras and masks over two versions of the terrain."""
    mask = checks['uncutFoliage']
    shafts = checks['shaftCoverage']
    assert mask['postCount'] == 27 and mask['facadeCount'] == 42
    assert shafts['levels'] == 21 and shafts['above'] == .15
    assert shafts['offsets'] == [-.128, -.064, 0, .064, .128]
    assert mask['eye'] == [9.2519, 31, 118] and shafts['bunker']['eye'] == [.24, 34.93, 151.77]
    return {'tipAndLowerTargets': mask['postCount'], 'facadeTargets': mask['facadeCount'],
            'shaftTargetsPerCamera': shafts['total'], 'trimBaseline': trim_baseline,
            'installed': {
                'startFromLipM': trail['spawn'], 'startWorldZ': front + trail['spawn'],
                'clearTips': mask['postCount'] - len(mask['blocked']['tips']),
                'clearLower': mask['postCount'] - len(mask['blocked']['lower']),
                'clearFacade': mask['facadeCount'] - len(mask['blocked']['facade']),
                'clearShaftSamples': {k: shafts[k]['clear'] for k in ('meadow', 'bunker')},
                'pairedRmsPx': paired_rms, 'clearTipRmsPx': clear_rms}}


def inspector(key):
    item = cameras[key]
    return optics()['camera']((item['pos'], item['at'], item['fov']))


def focal(c, frame):
    return frame[1]/2 / np.tan(np.deg2rad(c[5]/2))


def project(c, xyz, frame=all_frame):
    rel = (xyz - c[:3]) @ optics()['basis'](c).T
    return np.array(frame)/2 + focal(c, frame) * rel[..., :2]*[1, -1]/np.maximum(.01, rel[..., 2:])


def inverse(c, pix, y):
    uv = (pix - np.array(all_frame)/2)*[1, -1]/focal(c, all_frame)
    rays = np.c_[uv, np.ones(len(uv))] @ optics()['basis'](c)
    hit = c[:3] + rays*((y-c[1])/rays[:, 1])[:, None]
    return hit[:, ::2]-[0, front]


def envelope(points):
    return np.array([points.min(axis=0), points.max(axis=0)]).round(2).tolist()


def distances(delta):
    return {'medianPx': round(float(np.median(delta)), 2),
            'rmsPx': round(float(np.sqrt(np.mean(delta**2))), 2)}


def check_lens(eye, rows):
    pose = optics()['pose'](eye)
    old = project(eye, np.c_[prior[:, 0], np.full(len(prior), 2.94), prior[:, 1]+front])
    new = project(eye, rows[:, :3]+[0, posts['height'], 0])
    pose['inverseAtHeightXZ'] = envelope(inverse(eye, tips, posts['height']))
    for key, screen in [('previousFlat', old), ('installed', new)]:
        cost = cdist(tips, screen)
        pose[key] = {'tipBoundsPx': envelope(screen),
                     'observedToNearest': distances(cost.min(axis=1)),
                     'nearestToObserved': distances(cost.min(axis=0))}
    pose['installed']['paired'] = distances(np.linalg.norm(tips-new, axis=1))
    pose['installed']['tipsPx'] = new.round(2).tolist()
    return pose


def faces(rows, c, frame):
    a = rows[:, 3, None]
    u, v = np.array([[-1, -1, 1, 1], [-1, 1, -1, 1]])*posts['width']*.5
    offsets = np.stack([np.cos(a)*u+np.sin(a)*v, np.zeros((len(rows), 4)),
                        np.cos(a)*v-np.sin(a)*u], axis=-1)
    mid = rows[:, None, :3]+[0, posts['height']/2, 0]+offsets
    projected = project(c, mid, frame)[:, :, 0]
    return (projected.min(1)+projected.max(1))/2, np.ptp(projected, axis=1)


def scale_checks(eye, rows):
    # Infer the exposed part of each post from the apparent last visible
    # pixel assuming a flat bottom plane. Solve independently of its XZ.
    clean = samples[samples[:, 2] > 0]
    feet = inverse(eye, clean[:, [0, 2]], 0)
    xyz = np.c_[feet[:, 0], np.zeros(len(feet)), feet[:, 1]+front]
    def residual(length):
        return project(eye, xyz+np.c_[length*0, length, length*0])[:, 1]-clean[:, 1]
    visible = least_squares(residual, np.full(len(feet), 2.)).x
    profile = samples[:, 3] > 0
    widths = faces(rows, eye, all_frame)[1][profile]
    def quantiles(a):
        return np.percentile(a, [10, 50, 90]).round(2).tolist()
    return {'feetUsed': len(clean), 'widthsUsed': int(sum(profile)),
            'visibleSpanPxP10P50P90': quantiles(clean[:, 2]-clean[:, 1]),
            'inferredVisibleMP10P50P90': quantiles(visible),
            'apparentWidthPxP10P50P90': quantiles(samples[profile, 3]),
            'projectedWidthPxP10P50P90': quantiles(widths),
            'inverseXZEnvelopeByHeight': {str(h): envelope(inverse(eye, tips, h))
                                         for h in [2.2, 2.5, 2.8, 2.94]}}


def portrait(rows):
    # GR06, scaled to 600 x 400. Choose candidates from their projected
    # overlaps only. These are model indices, with no identified prop IDs.
    ids = np.array([20, 25, 13])
    observed = np.array([[70, 50], [108, 46], [449, 72]])
    heights = np.array([377, 6, 332])
    def profile(c):
        centers, widths = faces(rows, c, photo)
        top = project(c, rows[:, :3]+[0, posts['height'], 0], photo)[:, 1]
        bottom = project(c, rows[:, :3]+[0, .12, 0], photo)[:, 1]
        return np.c_[centers, widths, top, bottom]
    def residual(c):
        a, b, d = selected = profile(c)[ids-1]
        return np.r_[((selected[:, :2]-observed)*[1.5, .6]).ravel(),
                     (np.array([a[3], b[2], b[3]])-heights)*[.55, .9, .62],
                     max(0, d[2]+5), max(0, a[2]+5), max(0, 409-d[3]), (c[1]-1.35)*8]
    def detail(c):
        profile_px = profile(c)
        forward = (rows[:, :3]-c[:3])@optics()['basis'](c)[2]
        mid, w = profile_px[:, :2].T
        in_view = (mid+w/2 > 0) & (mid-w/2 < photo[0]) & (forward > .1)
        return {**optics()['pose'](c), 'insideFrameIgnoringOcclusion': (1+np.flatnonzero(in_view)).tolist(),
                'selectedCenterWidthTopFootPx': profile_px[ids-1].round(2).tolist()}
    lens = least_squares(residual, [-5., 1.4, 33.5, 179., -.75, 7.],
                         bounds=([-8., .9, 30., 162., -8., 4.],
                                 [-2., 2.2, 41., 198., 8., 20.])).x
    return {'ref': 'GR06', 'frame': photo, 'postNumbers': ids.tolist(),
            'observedCenterWidthPx': observed.tolist(), 'observedFoot1Top2Foot2Px': heights.tolist(),
            'fittedTrial': detail(lens), 'installedCamera': detail(inspector('posts'))}


def main():
    rows, checks = planted(mask=True)
    long = optics()['refit']('GR02', optics()['installed'], False)
    inferred = inverse(long, tips, posts['height'])
    data = {
        'refs': ['GR02H', 'GR02', 'GR01', 'GR06', 'MODEL12'], 'frame': all_frame,
        'status': 'Manual image picks, inferred post count and dimensions. GR02H duplicates GR02.',
        'distinctTracks': len(tips)-len(split), 'extraSplits': len(split),
        'bandsFromDoor': list(map(len, bands)), 'tipEnvelopePx': envelope(tips),
        'gradeRelativeHeightM': posts['height'], 'squareWidthM': posts['width'],
        'cpu': checks, 'longLens': check_lens(long, rows),
        'bunker': check_lens(inspector('bunker'), rows),
        'meadow': check_lens(inspector('meadow'), rows),
        'scale': scale_checks(long, rows), 'posts': portrait(rows),
        'samples': [{'id': f'GROVE/PILLAR/{i+1:03}', 'tip': [int(x), int(y)],
                     'count': 'inferred split' if i in split else 'visible track',
                     'lastVisibleY': int(end) or None, 'profileWidthPx': int(w) or None,
                     'inferredFlatXZ': inferred[i].round(2).tolist(), 'installedXZ': posts['XZ'][i]}
                    for i, (x, y, end, w) in enumerate(samples)]
    }
    blocked = checks['uncutFoliage']['blocked']['tips']
    keep = [i for i in range(len(tips)) if i+1 not in blocked]
    predicted = project(inspector('meadow'), rows[:, :3]+[0, posts['height'], 0])
    delta = np.linalg.norm((predicted-tips)[keep], axis=1)
    data['meadow']['installed']['pairedClearOnly'] = {'points': len(keep), **distances(delta)}
    fit = data['meadow']['installed']
    data['clearing'] = clearance_comparison(checks, fit['paired']['rmsPx'], fit['pairedClearOnly']['rmsPx'])
    path = base / 'research' / 'meadow-check.json'
    path.write_text(json.dumps(data, indent=2, allow_nan=False)+'\n')
    for name in ['longLens', 'bunker', 'meadow']:
        view = data[name]
        print(name, view['previousFlat']['observedToNearest'], view['installed']['observedToNearest'])
    print(checks)
    print(data['posts'])
    print(data['scale'])


if __name__ == '__main__':
    main()
