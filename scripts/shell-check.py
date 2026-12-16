"""Conditional scale check for the exterior. Run with NumPy and SciPy.
Uses manual picks. No images or network needed. Optional --plate checks
the local, reference-only GR01 file with Pillow. Use --alternative for
the original face-to-face reading of eight yards. No files are written.
"""
import argparse
import json
from pathlib import Path

import numpy as np
from scipy.optimize import least_squares

RESEARCH = Path(__file__).resolve().parents[1] / "research"
dimensions = json.loads((RESEARCH / "world.json").read_text())["dimensions"]
outer, entry = dimensions["bunker"], dimensions["entry"]
W, F, D = outer["shell"], outer["face"], entry["door"]
B = F - outer["depth"]
H, R = outer["height"], outer["ridge"]
toe, crown = B - outer["taper"], B - outer["crown"]
yToe = (F-toe)*outer['grade']
finZ, roof = B+outer['finInset'], B+outer['roofLength']
finY = (F-finZ)*outer['grade']
C, T = outer['crownHalf'], outer['footHalf']
cos = 1 / np.hypot(1, (crown-toe)/(R-yToe))
yard = .9144
centre = dimensions["cube"]["centreY"]
core = dimensions["cube"]["radius"]
concrete = dimensions["shielding"]["concrete"]
portal = np.array([entry["width"], entry["height"]])


def slope(y):
    """Front of the tapered rear return. Datum is the exposed toe on the grade."""
    return 0., y, toe + (y-yToe) * (crown-toe) / (R-yToe)


# Coordinates follow src/world/exterior.ts. Pixel origin top left in the
# ledger copy. Cases use one common object transform across all three views.
# (resolution, seed [camera xyz, yaw, pitch, roll, vertical FOV in degrees],
#  [(object xyz, pixel xy, reliability multiplier), ...]).
# GR02 cheek bases, top front edge, roof front/back, spine tip/root,
# then both sides of portico head and foot. No inner frame picks in this fit.
views = {
    'GR02': ((1170, 585), [0, 35, 151, 0, -13, 0, 29], [
        (-23.46, 0, F, 375, 357, .55), (23.46, 0, F, 803, 359, .55),
        (-W, 20.82, F, 398, 184, 1), (W, 20.82, F, 772, 178, 1),
        (-W, H + .135, roof, 428, 154, 1), (W, H + .135, roof, 770, 149, 1),
        (-W, H + .135, B, 491, 132, 1), (W, H + .135, B, 753, 127, 1),
        (-C, R, crown + outer["bridge"], 570, 111, .8), (C, R, crown + outer["bridge"], 637, 110, .8),
        (-C, R, crown, 595, 100, .45), (C, R, crown, 655, 99, .7),
        (-5.6, 5.26, F, 536, 306, 1), (5.6, 5.26, F, 635, 306, 1),
        (-5.6, 0, F, 536, 357, .6), (5.6, 0, F, 635, 357, .6),
    ]),
    # Rear roof, then far roof, fin toes, top and foot of central return,
    # circular recess, ends of slot and inner pair of fins.
    'GR07': ((1400, 691), [0, 36, -95, 180, -14, 0, 38], [
        (W, H + .135, B, 539, 372, 1), (-W, H + .135, B, 907, 371, 1),
        (W, H + .135, roof, 553, 306, 1), (-W, H + .135, roof, 854, 305, 1),
        (23.36, finY, finZ, 511, 520, .55), (-23.36, finY, finZ, 931, 524, .55),
        (C, R, crown, 675, 352, 1), (-C, R, crown, 776, 351, 1),
        (T, yToe, toe, 664, 574, .7), (-T, yToe, toe, 797, 575, .7),
        (*slope(outer["ventY"]), 732, 514, .8), (*slope(outer["slotTop"]+outer["slotRadius"]*cos), 729, 375, .8), (*slope(outer["slotBottom"]-outer["slotRadius"]*cos), 729, 452, .7),
        (12.20, outer["finHeight"], B, 610, 396, .5), (-12.2, outer["finHeight"], B, 830, 397, .5),
    ]),
    # Same roof and return, spine tip and underside, circular recess,
    # near shoulder and foot, front corner and front cheek toe.
    'GR10': ((2554, 1246), [-61, 25, -60, -135, -12, 0, 47], [
        (W, H + .135, B, 387, 575, 1), (-W, H + .135, B, 1234, 620, 1),
        (W, H + .135, roof, 1025, 528, .75), (-W, H + .135, roof, 1757, 554, 1),
        (C, R, crown, 503, 493, 1), (-C, R, crown, 711, 500, 1),
        (T, yToe, toe, 262, 1140, .6), (-T, yToe, toe, 535, 1190, .8),
        (-C, R, crown + outer["bridge"], 1248, 468, 1), (-C, R - 1.16, B-outer["reveal"], 811, 528, .8),
        (*slope(outer["ventY"]), 416, 989, .65),
        (-W, outer["finHeight"], finZ, 1252, 707, .7), (-23.36, finY, finZ, 1350, 1168, .7),
        (-W, 20.82, F, 1901, 564, .75), (-23.46, 0, F, 1957, 984, .7),
    ]),
}


def project(size, pose, xyz):
    yaw, pitch, roll, fov = np.deg2rad(pose[3:])
    c, s = np.cos(yaw), np.sin(yaw)
    right = np.array([c, 0, -s])
    ahead = np.array([-s*np.cos(pitch), np.sin(pitch), -c*np.cos(pitch)])
    up = np.cross(right, ahead)
    c, s = np.cos(roll), np.sin(roll)
    basis = np.vstack([c*right + s*up, -s*right + c*up, ahead])
    uvw = (xyz - pose[:3]) @ basis.T
    focal = (size[1] / 2) / np.tan(fov / 2)
    return np.array(size)/2 + focal*np.array([1, -1])*uvw[:, :2]/np.maximum(.1, uvw[:, 2:])


def solve(view, scale, omit_portico=False):
    size, seed, rows = views[view]
    picks = np.array(rows[:-4] if omit_portico else rows)
    # Normalize distances by the common width multiplier for identical
    # lens bounds. Translating a candidate and its camera cancels exactly.
    xyz = picks[:, :3] * scale / scale[0]
    observed = picks[:, 3:5]

    def residual(pose):
        return ((project(size, pose, xyz) - observed) * picks[:, 5:]).ravel()

    bounds = ([-700, 12, -700, seed[3]-35, -55, -3, 7], [700, 240, 700, seed[3]+35, -.5, 3, 85])
    fit = least_squares(residual, seed, bounds=bounds, loss="soft_l1", f_scale=size[1]*.012)
    if not fit.success:
        raise RuntimeError(fit.message)
    distance = np.linalg.norm(project(size, fit.x, xyz) - observed, axis=1)
    return fit.x, np.array([np.median(distance), np.mean(distance**2)**.5])


def frame(pose, scale, size=portal):
    """Mean lengths of opposite edges of the threshold frame in GR02."""
    width, height = size
    xyz = np.array([[i*width/2, j*height, D*scale[2]] for i in (-1, 1) for j in (0, 1)])
    points = project(views["GR02"][0], pose, xyz / scale[0])
    return np.array([np.linalg.norm(points[:2] - points[2:], axis=1).mean(),
                     np.linalg.norm(points[::2] - points[1::2], axis=1).mean()])


def stored_pose():
    shot = json.loads((RESEARCH / "lens-fits.json").read_text())["bunker"]
    direction = np.array(shot["lookAt"]) - shot["position"]
    yaw = np.arctan2(-direction[0], -direction[2])
    pitch = np.arcsin(direction[1] / np.linalg.norm(direction))
    return np.array([*shot["position"], np.rad2deg(yaw), np.rad2deg(pitch), 0, shot["verticalFOV"]])


def blue_strip(pose, scale):
    # S5 mentions temporary flats roughly 3 ft high. Compare two lateral
    # stations on the nominal facade plane without treating them as rulers.
    xyz = np.array([[x*scale[0], y, F*scale[2]] for x in (-17, 17) for y in (0, yard)])
    uv = project(views["GR02"][0], pose, xyz / scale[0])
    return uv[::2, 1] - uv[1::2, 1]


def plate_sample():
    import hashlib
    from PIL import Image

    source = next(s for s in json.loads((RESEARCH / "shots.json").read_text()) if s["id"] == "GR01")
    path = RESEARCH / "local-reference/grove/GR01.jpg"
    if hashlib.sha256(path.read_bytes()).hexdigest() != source["sha256"]:
        raise ValueError("GR01 fingerprint differs from the inspected photograph")
    with Image.open(path) as photo:
        rgb = np.asarray(photo, dtype=float)
    for x in [410, 430, 460, 490, 510, 687, 710, 750, 780]:
        red, green, blue = rgb[331:368, x-2:x+3].mean(axis=1).T
        contrast = blue - np.maximum(red, green)
        print("GR01 x", x, "pixel rows over blue contrast 15 / 20 / 25",
              [int((contrast > threshold).sum()) for threshold in (15, 20, 25)])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--plate", action="store_true", help="Sample the archived GR01 locally")
    parser.add_argument("--alternative", action="store_true", help="Measure eight yards between planes")
    args = parser.parse_args()
    if args.alternative:
        radius = core + dimensions["shielding"]["vacuum"]
        print("Alternative face gap", round(radius-core, 4))
    else:
        radius = dimensions["chamber"]["radius"]
        print("Installed face gap", round(radius-core, 4))
    extent = radius + concrete
    options = {
        "existing exterior": np.ones(3),
        "similar": np.full(3, max(extent / W, (extent + centre) / H, extent / -B, extent / D)),
        "flush": np.array([extent / W, (extent + centre) / H, 2 * extent / (D - B)]),
    }
    print("Required width, top", np.round([2*extent, centre + extent], 4))
    print("Side, roof, rear deficits", np.round([extent - W, extent + centre - H, extent + B], 4))
    print("S10 alternative width, top", np.round([2*(radius + 4*yard), centre + radius + 4*yard], 4))
    results = {}
    for name, scale in options.items():
        print(name, "multipliers XYZ", scale.round(5))
        for view in views:
            pose, error = solve(view, scale)
            print(view, "median and RMS px", error.round(2), "vFOV", round(pose[6], 2))
            if view == "GR02":
                results[name] = pose
        front = results[name]
        free, _ = solve("GR02", scale, omit_portico=True)
        print("Fixed frame px", frame(front, scale).round(2),
              "excluding outer recess", frame(free, scale).round(2))
        print("Frame scaled with facade, m", (portal*scale[:2]).round(3),
              "px", frame(front, scale, portal*scale[:2]).round(2))
        if name != "flush":
            print("Existing lens, fixed frame px", frame(stored_pose(), scale).round(2))
        print("Approximate three-foot strip, px", blue_strip(front, scale).round(2))
        z = extent if name == "flush" else D * scale[2]
        print("Threshold length, m", round(z - (radius - .12), 4))
    # Exterior and camera scaled together should have exactly the same image.
    s = options["similar"]
    np.testing.assert_allclose(frame(results["existing exterior"], options["existing exterior"]),
                               frame(results["similar"], s, portal*s[:2]), atol=1e-4)
    for side in (18, 20.25, 22.5):
        half = side/2 + extent - core
        factors = np.full(3, half/W)
        print("Cube, outside minimum, top, scale", np.round([side, 2*half, half+centre, half/W], 4))
        for ratio in (1., 1.1):
            print("Frame x", ratio, "px", frame(results["similar"], factors, portal*ratio).round(2))
    if args.plate:
        plate_sample()


if __name__ == "__main__":
    main()
