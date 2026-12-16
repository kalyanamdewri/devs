"""Independent C02 perspective check. Run after npm run plans.
Fixed picks from the inspected still. Uses NumPy and SciPy. No files are written.
"""
import json
from pathlib import Path

import numpy as np
from scipy.optimize import brentq, least_squares

dims = json.loads((Path(__file__).resolve().parents[1] / "research/world.json").read_text())["dimensions"]
q, y, bay = [dims["cube"][k] for k in ("radius", "centreY", "third")]
unit = bay / 9
active = dims["chamber"]["radius"] - q
nominal = dims["shielding"]["vacuum"]
half_width, height = dims["entry"]["width"]/2, dims["entry"]["height"]
scale = 1330/2500  # Same frame width for error reporting as clearance-fit.py.
# Lamp bounding-box centres on the original 2500 x 1250 still. Origin at
# top left. A connected-component check used mean RGB above 235/255.
# Complete rows on the near halves of the +Z and +X faces. Read from
# the middle third toward the shared corner. Last two rows are partial.
f_top = [(1144.5, 413.5), (1181.5, 404.5), (1222, 394.5), (1266, 383.5), (1314.5, 372), (1367.5, 359.5), (1426, 345), (1491.5, 329.5), (1564.5, 312)]
f_bottom = [(1147.5, 837.5), (1184.5, 846), (1225, 855.5), (1269, 865.5), (1318, 877), (1371, 889), (1429.5, 903), (1495, 918), (1567.5, 934.5)]
s_top = [(1786.5, 421), (1772.5, 412), (1757, 402), (1740, 390.5), (1720.5, 378.5), (1700, 364.5), (1676.5, 349.5), (1650, 333), (1620, 313)]
s_bottom = [(1789, 821.5), (1774.5, 831.5), (1759, 842), (1742.5, 853), (1723.5, 866), (1703, 880), (1679.5, 895.5), (1653, 913), (1623, 933)]
f_far_t = [(888.5, 475), (870.5, 479), (853.5, 483.5), (837, 487.5), (822.5, 490.5), (808, 494)]
f_far_b = [(890.5, 778.5), (872.5, 774.5), (855.5, 770.5), (839.5, 767), (824.5, 764)]

def lamps():
    rows = []
    for k, pairs in enumerate([f_top, f_bottom, s_top, s_bottom, f_far_t, f_far_b]):
        for j, pixel in enumerate(pairs):
            tangent = (j+5)*unit * (-1 if k >= 4 else 1)
            x, z = (q+dims["cube"]["lampDepth"], tangent) if k in (2, 3) else (tangent, q+dims["cube"]["lampDepth"])
            rows.append((x, y+(-1 if k % 2 else 1)*4*unit, z, *pixel))
    return np.array(rows)


def sample():
    all_lights = lamps()
    # Three widely separated sites from each full row and two from each
    # partial row. Reserve every other site for a within-image check.
    indices = [0, 4, 8, 9, 13, 17, 18, 22, 26, 27, 31, 35, 36, 41, 42, 46]
    corners = np.array([
        [-q,y+q,q,758,212], [-q,y-q,q,765,1042],
        [q,y+q,-q,1925,250], [q,y-q,-q,1929,1000],
    ])
    # Hold out four central-opening and four smaller window head corners.
    b = bay/2
    ia, ib = bay*(1-1/6), bay*(1+1/6)
    h = y + bay/6
    heads = np.array([
        [-b,y+b,q,900,455], [b,y+b,q,1125,399],
        [q,y+b,b,1795,420], [q,y+b,-b,1876,470],
        [ia,h,q,1250,542], [ib,h,q,1397,526],
        [q,h,ib,1690,525], [q,h,ia,1752,539],
    ])
    return np.vstack([all_lights[indices], corners]), np.delete(all_lights, indices, axis=0), heads


def walls(gap):
    r = q + gap
    # Outer seams, then near cut edge on the +Z wall. Use x only for
    # these verticals at the model centre height. Reserve the frame ends.
    return np.array([
        [-r,y,r,174,625], [r,y,-r,2171,625], [half_width,y,r,58,625],
        [half_width,height,r,56,373], [half_width,0,r,60,895],
    ])


def direction(p):
    yaw, pitch = np.deg2rad(p[3:5])
    return np.array([-np.sin(yaw)*np.cos(pitch), np.sin(pitch), -np.cos(yaw)*np.cos(pitch)])


def project(p, points):
    yaw, roll, fov = np.deg2rad(p[[3, 5, 6]])
    forward = direction(p)
    right = np.array([np.cos(yaw), 0, -np.sin(yaw)])
    up = np.cross(right, forward)
    c, s = np.cos(roll), np.sin(roll)
    basis = np.vstack([c*right+s*up, -s*right+c*up, forward])
    eye = (points[:, :3] - p[:3]) @ basis.T
    return [1250+p[7], 625] + eye[:, :2]*[1,-1] * (625/np.tan(fov/2)) / np.maximum(.05, eye[:, 2:])


def edge_errors(p, gap):
    points = walls(gap)[:3]
    return project(p, points)[:, 0] - points[:, 3]


cube, unused, heads = sample()


def solve(gap=None, *, cube_only=False, no_roll=False, shift=0., robust=False):
    # Encode x and z as fractions of the available interval for every
    # in-room fit. A fixed 120 mm setback keeps the near lens off the wall.
    # The cube-only diagnostic deliberately permits an impossible camera.
    def unpack(t):
        g = gap if gap is not None else t[-1]
        p = t[:8].copy()
        distance = 14. if cube_only else g - .12
        p[[0, 2]] = q + p[[0, 2]]*distance
        return p, g

    def residual(t):
        p, g = unpack(t)
        delta = (project(p, cube) - cube[:, 3:]).ravel()
        return delta if cube_only else np.r_[delta, edge_errors(p, g)]

    roll_bound = 1e-10 if no_roll else 3.
    dx = max(1e-10, shift)
    lo = [.02, .5, .02, 15, -15, -roll_bound, 25, -dx]
    hi = [1., 3., 1., 75, 15, roll_bound, 95, dx]
    seed = [.25 if cube_only else .4, y, .62 if cube_only else .97, 42, 0, 0, 65, 0]
    if gap is None:
        lo.append(4.)
        hi.append(13.)
        seed.append(9.)
    result = least_squares(residual, seed, bounds=(lo, hi),
                           loss="soft_l1" if robust else "linear", f_scale=12)
    if not result.success:
        raise RuntimeError(result.message)
    p, g = unpack(result.x)
    count = len(cube) + (0 if cube_only else 3)
    fit = scale * np.sqrt(np.sum(result.fun**2) / count)
    return p, g, fit


def rms(p, points):
    return scale * np.sqrt(np.mean(np.sum((project(p, points) - points[:, 3:])**2, axis=1)))


def report(title, *args, **kwargs):
    p, g, fit = solve(*args, **kwargs)
    errors = [fit, rms(p, unused), rms(p, heads), rms(p, walls(g)[3:])]
    print(title, "gap", round(g, 4), "wall clearance", round(q+g-max(p[0], p[2]), 4),
          "fit / lights / heads / frame RMS", np.round(errors, 2))
    print("  pose", p.round(4), "target", (p[:3] + 8*direction(p)).round(4),
          "edge offsets", (edge_errors(p, g)*scale).round(2))
    return p


if __name__ == "__main__":
    pose = report("Cube only at active gap", active, cube_only=True)
    gaps = [brentq(lambda g: edge_errors(pose, g)[k], 3., 13.) for k in range(3)]
    print("Cube-only inferred gaps from left seam, right seam, entrance edge", np.round(gaps, 3))
    print("Eye overrun at nominal, V2, active", np.round(pose[2]-q-np.array([nominal, 8.275, active]), 3))
    report("Alternative face gap", nominal)
    report("V2", 8.275)
    report("Active under-cap clearance", active)
    report("Free")
    report("Free, robust loss", robust=True)
    report("Free, horizontal principal-point shift allowed", shift=175.)
    report("Active with horizontal shift allowed", active, shift=175.)
    report("Active roll-free camera", active, no_roll=True)
