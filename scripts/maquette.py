"""Three-view floor study. Run from the project root. No image files required.

.venv/bin/python -B scripts/maquette.py > research/maquette.json
All picks in native pixels, upper-left origin. Coordinates in project metres.
"""
import json

import numpy as np
from scipy.optimize import least_squares


def project(h, xy):
    t = np.c_[xy, np.ones(len(xy))] @ h.T
    return t[:, :2] / t[:, 2:]


def invert(h, uv):
    return project(np.linalg.inv(h), uv)


def plane(h, y_vector, height):
    out = h.copy()
    out[:, 2] += y_vector * height
    return out


# MODEL10, 2000 x 1334. Square rim and two exposed skirting seams.
RIM = np.array([[245, 599], [946, 116], [1803, 401], [1268, 1246]])
NORTH = np.array([[525, 702], [545, 686], [565, 671], [590, 652]])
EAST = np.array([[1450, 549], [1500, 569], [1560, 593], [1638, 625]])
MONITORS = np.array([[570, 761], [616, 790], [666, 820], [719, 849]])
W = 9.8


def model(rng=None):
    def varied(a, bound):
        return a if rng is None else a + np.asarray(bound) * rng.uniform(-1, 1, np.shape(a))

    obj = W * np.array([[-1, -1], [1, -1], [1, 1], [-1, 1]])
    img = varied(RIM, [[5, 5], [5, 5], [5, 5], [12, 12]])
    a = [[x, z, 1, 0, 0, 0, -x*u, -z*u] for (x, z), (u, v) in zip(obj, img)]
    b = [[0, 0, 0, x, z, 1, -x*v, -z*v] for (x, z), (u, v) in zip(obj, img)]
    rows = np.stack([a, b], axis=1).reshape(-1, 8)
    h = np.r_[np.linalg.solve(rows, img.ravel()), 1].reshape(3, 3)
    centre = varied([1000, 667], 50)
    # Orthogonal horizontal vanishing points and a square-pixel pinhole.
    vx, vz = (h[:2, :2] / h[2:3, :2]).T - centre
    focal = np.sqrt(-vx @ vz)
    k = np.array([[focal, 0, centre[0]], [0, focal, centre[1]], [0, 0, 1]])
    basis = np.linalg.solve(k, h[:, :2])
    scale = np.linalg.norm(basis, axis=0)
    up = -k @ np.cross(*(basis / scale).T) * scale.mean()

    def depth(marks, index, datum):
        # Along each camera ray, X and Z vary linearly with height.
        a = invert(h, marks)[:, index]
        b = invert(plane(h, up, -1), marks)[:, index]
        return (datum - a) / (b - a)

    drops = np.r_[depth(varied(NORTH, 4), 1, -W), depth(varied(EAST, 4), 0, W)]
    floor = plane(h, up, -drops.mean())

    def read(uv, height=0, px=5):
        return invert(plane(floor, up, height), varied(uv, px))

    screens = read(MONITORS, varied(1.223, .22), 3)
    core = read([[820, 778], [1114, 946], [1287, 718]])
    glass = read([[972, 756], [1074, 809], [1144, 736], [1040, 689]])
    door = read([[842, 799], [885, 818], [1049, 600], [1091, 618]])
    summary = dict(focalPx=focal, scaleRatio=scale.max()/scale.min(), rimDrop=drops.mean(),
                   coreSpanX=core[2, 0]-core[1, 0], coreSpanZ=core[1, 1]-core[0, 1],
                   wellSpanX=glass[2:, 0].mean()-glass[:2, 0].mean(),
                   wellSpanZ=glass[1:3, 1].mean()-glass[[0, 3], 1].mean(),
                   westFrameZ=door[:2, 1].mean(), eastFrameZ=door[2:, 1].mean(),
                   monitorX=screens[:, 0].mean(), pitch=np.diff(screens[:, 1]).mean(),
                   outerZ=screens[0, 1], innerZ=screens[-1, 1])
    if rng is not None:
        return summary
    return dict(summary=summary, rimH=h, floorH=floor, up=up, seamDrops=drops,
                core=core, well=glass, frames=door, screens=screens,
                passageFrame=read([[767, 750], [814, 777]]),
                rearTop=read([[563, 538], [703, 611], [916, 426], [789, 371]], 3.46),
                eastTop=read([[1301, 599], [1421, 649], [1490, 675]], 3.46),
                clippedTop=read([[831, 329], [920, 270], [1036, 272], [1091, 331]], 3.46))


# Native DESK22 and ART15. Architectural correspondences have reduced weight.
# [X,Y,Z,u,v]. Room scale and structural datums fixed before table fitting.
DESK_SIZE, ART_SIZE = (2500, 1668), (2400, 1601)
D = np.array([
    [-3.375, 3.46, 3.375, 1742, 280], [-3.375, 0, 3.375, 1736, 993],
    [-9.8, .08, -9.8, 212, 893], [-9.8, 3.23, -9.8, 212, 550],
    [-3.375, .08, -9.8, 867, 858], [-3.375, 3.23, -9.8, 867, 575],
    [-7.875, 2.845, -10, 430, 610], [-5.625, 2.845, -10, 658, 616],
    [-7.875, .595, -10, 430, 837], [-5.625, .595, -10, 658, 831]])
A = np.array([
    [-3.375, 0, 3.375, 614, 1170], [-3.375, 3.46, 3.375, 616, 379],
    [-1.06, 0, 1.06, 1433, 1167], [-1.06, 3.46, 1.06, 1434, 386],
    [-9.82, 0, -3.375, 891, 959], [-9.82, 3.46, -3.375, 891, 599],
    [-9.82, 3.46, 3.375, 154, 523]])


def view(camera, size):
    w, h = size
    yaw, pitch, fov = np.deg2rad(camera[3:])
    forward = np.array([-np.sin(yaw)*np.cos(pitch), np.sin(pitch), -np.cos(yaw)*np.cos(pitch)])
    right = np.array([np.cos(yaw), 0, -np.sin(yaw)])
    f = .5*h / np.tan(.5*fov)
    k = np.array([[f, 0, w/2], [0, f, h/2], [0, 0, 1]])
    r = k @ np.array([right, np.cross(forward, right), forward])
    return np.c_[r, -r @ camera[:3]]


def uv(mat, pts):
    q = np.c_[pts[:, :3], np.ones(len(pts))] @ mat.T
    return q[:, :2]/q[:, 2:]


def tables(params, height):
    x, pitch, south, north, width = params
    l, r = x-width/2, x+width/2
    # Five separate near-side frame boundaries. Upper edge and floor read separately.
    top = [(780, 877), (870, 899), (1023, 936), (1252, 995), (1696, 1108)]
    foot = [(785, 1070), (874, 1122), (1027, 1218), (1258, 1365), (1680, 1626)]
    d = [(l, height, south+i*pitch, *p) for i, p in enumerate(top)]
    d += [(l+.023, 0, south+i*pitch, *p) for i, p in enumerate(foot)]
    d += [(r, height, south+4*pitch, 2094, 1046), (r-.023, 0, south+4*pitch, 2058, 1512),
          (l, height, -north, 634, 842), (r, height, -north, 773, 837),
          (l, height, -north-4*pitch, 535, 810)]
    a = [(r, height, south+pitch, 449, 930), (r, height, south+2*pitch, 190, 945),
         (r, 0, south+pitch, 449, 1072), (r, 0, south+2*pitch, 190, 1099),
         (r, height, -north, 1056, 896), (l, height, -north, 979, 891),
         (r, 0, -north, 1056, 1002), (l, 0, -north, 979, 990)]
    return np.array(d), np.array(a)


def spacing():
    # Equal pitch gives a 4/3 cross-ratio on any four successive boundaries.
    d, _ = tables([0, 1, 0, 0, 1], .774)
    out = {}
    for key, x in [('top', d[:5, 3]), ('feet', d[5:10, 3])]:
        a, b, c, e = [x[i:i+2] for i in range(4)]
        cr = (c-a)*(e-b)/((c-b)*(e-a))
        line = least_squares(lambda p: p[0]+p[1]/(p[2]+np.arange(5))-x[::-1],
                             [250, 3200, 2.3])
        out[key] = dict(x=x, crossRatio=cr, xRmsPx=np.sqrt(np.mean(line.fun**2)))
    return out


def solve(height=.774, weight=.55, prior=1, fixed_pitch=None):
    def residual(p):
        desk, art = view(p[:6], DESK_SIZE), view(p[6:12], ART_SIZE)
        d, a = tables(p[12:], height)
        return np.r_[weight*(uv(desk, D)-D[:, 3:]).ravel(), weight*(uv(art, A)-A[:, 3:]).ravel(),
                     (uv(desk, d)-d[:, 3:]).ravel(), (uv(art, a)-a[:, 3:]).ravel(),
                     prior*120*(p[-1]-.944), prior*80*(p[12]+6.51),
                     0 if fixed_pitch is None else 10000*(p[13]-fixed_pitch)]

    seed = [-8.79, 1.29, 9.18, -28, -2.02, 50.77, 2.43, 1.644, 6.681, 39.83, -.122, 55.25,
            -6.51, fixed_pitch or 1.3, 1.64, 1.95, .944]
    sol = least_squares(residual, seed, loss='soft_l1', f_scale=16)
    p = sol.x
    x, pitch, south, north, width = p[12:]
    out = dict(x=x, pitch=pitch, southEdge=south, northEdge=-north, width=width,
               aisle=south+north, loss=sol.cost)
    if height != .774 or weight != .55 or prior != 1 or fixed_pitch:
        return out
    out['nominalCentresZ'] = np.array([south, -north])[:, None] + np.outer([1, -1], pitch*(np.arange(4)+.5))
    d, a = tables(p[12:], height)
    for label, cam, size, anchors, frames, xs in (
            ('DESK22', p[:6], DESK_SIZE, D, d, [1156, 1226]),
            ('ART15', p[6:12], ART_SIZE, A, a, [1290, 1383])):
        mat = view(cam, size)
        def distances(pts):
            return np.linalg.norm(uv(mat, pts) - pts[:, 3:], axis=1)
        def screens(offset):
            m = [(x-s*offset*(-1)**i, 1.223, s*(edge+pitch*(i+.5)))
                 for s, edge in [(1, south), (-1, north)] for i in range(4)]
            return uv(mat, np.array(m)).reshape(2, 4, 2)
        # At a plausible upper fitting height solve the X = -3.375 plane for Z.
        a0, b0, c0 = mat @ [-3.375, 2.55, 0, 1]
        a1, b1, c1 = mat[:, 2]
        z = np.array([(a0-c0*u)/(c1*u-a1) for u in xs])
        out[label] = dict(camera=cam, architectureErrorPx=distances(anchors),
                          tableErrorPx=distances(frames), glassZ=z, glassV=(b0+b1*z)/(c0+c1*z),
                          screens012=screens(.12), screens0065=screens(.065))
    return out


def tidy(value):
    if isinstance(value, dict):
        return {k: tidy(v) for k, v in value.items()}
    return np.round(value, 7).tolist()


if __name__ == '__main__':
    rng = np.random.default_rng(101522)
    trials = [model(rng) for _ in range(512)]
    stress = {k: np.percentile([row[k] for row in trials], [5, 50, 95]) for k in trials[0]}
    data = dict(MODEL10=model(), stressP05P50P95=stress, spacing=spacing(), paired=solve(),
                checks=dict(lowTable=solve(height=.74), highTable=solve(height=.81),
                            softArchitecture=solve(weight=.15), firmArchitecture=solve(weight=.85),
                            noPrior=solve(prior=0), doublePrior=solve(prior=2),
                            forcePitch164=solve(fixed_pitch=1.64)))
    print(json.dumps(tidy(data), indent=2, allow_nan=False))
