"""Compare two local directories of frames after a renderer change.

Run with the old directory followed by the new. Pipe the JSON output to a
study file. No reference photographs or retouching are needed.
"""
import hashlib
import io
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image


def load(directory):
    root = Path(directory)
    meta = json.loads((root / "manifest.json").read_text())
    return root, meta


def pixels(root, shot):
    file = root / (shot["id"] + ".jpg")
    assert file.name == shot["image"]
    data = file.read_bytes()
    assert hashlib.sha256(data).hexdigest() == shot["sha256"]
    with Image.open(io.BytesIO(data)) as image:
        assert image.size == (shot["width"], shot["height"])
        return np.array(image.convert("RGB"), dtype=np.int16)


def compare(left, right):
    a, b = load(left), load(right)
    first, second = a[1], b[1]
    for key in ("browser", "renderer", "pixelRatio"):
        assert first[key] == second[key], key
    assert first["views"].keys() == second["views"].keys()
    result = {
        "method": "Two frozen browser builds. Absolute channel differences after JPEG decoding. Pixel thresholds count the largest channel at each pixel. Includes any compositor, light field and compression changes.",
        "previous": first["signature"], "signature": second["signature"],
        "renderer": second["renderer"], "browser": second["browser"], "views": {},
    }
    for name, after in second["views"].items():
        before = first["views"][name]
        for key in ("id", "pos", "at", "fov", "aspect", "pod", "open", "redStudy", "spanStudy",
                    "visitor", "stance", "width", "height", "buffer", "time", "quality", "night",
                    "exposure", "simulation", "frame"):
            assert before.get(key) == after.get(key), (name, key)
        diff = np.abs(pixels(a[0], before) - pixels(b[0], after))
        peak = diff.max(axis=2)
        result["views"][name] = {
            "previous": before["sha256"], "current": after["sha256"],
            "draws": [before["calls"], after["calls"]],
            "triangles": [before["triangles"], after["triangles"]],
            "mean": round(float(diff.mean()), 7), "peak": int(peak.max()),
            "changed": int((peak > 0).sum()), "above5": int((peak > 5).sum()),
            "above18": int((peak > 18).sum()),
        }
    return result


if __name__ == "__main__":
    print(json.dumps(compare(*sys.argv[1:]), indent=2))
