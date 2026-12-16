"""Inspect display values at corresponding regions of production views.
Run with the optional, locally held reference files. Saves numbers only.
"""
from pathlib import Path
from hashlib import sha256
import argparse
import json
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
# Regions in native photo coordinates. x0,y0 inclusive. x1,y1 excluded.
# They include spatial error. Never sample the two images at separate points.
PATCHES = {
    'span': ('C02', (2500, 1250), {
        'Outer upper panel': (294,494,418,554),
        'Outer below hub': (491,663,618,735),
        'Outer top return': (521,502,647,548),
        'Inner lower panel': (793,657,883,707),
        'Inner pier': (931,555,982,687),
        'Inner rail': (801,731,915,751)
    }),
    'registration': ('C08', (2500, 1250), {
        'East sill': (2187,714,2312,742),
        'West sill': (188,714,313,742),
        'East glazing': (2187,540,2312,640),
        'West glazing': (188,540,313,640)
    }),
    'gallery': ('ART14', (1600, 1067), {
        'Low east return': (1430,573,1589,637),
        'Upper return': (1150,227,1490,463),
        'West upright': (165,180,250,321)
    }),
    'capsule': ('C09', (2048, 1024), {
        'Middle of left wall': (5,270,194,762),
        'Upper left': (30,13,190,181),
        'Lower left': (16,870,180,1015),
        'Near upright': (305,230,436,660),
        'Gold beside upright': (559,161,624,418),
        'Louvres': (854,141,1193,213),
        'Distant opening': (1058,317,1189,700),
        'Car floor': (1090,892,1212,1019)
    }),
    'threshold': ('DOCK15', (2000, 1334), {
        'Foreground deck': (605,1100,1340,1280),
        'Near jamb': (401,363,481,772),
        'Wall below control': (232,375,346,721),
        'Central lamp panel': (897,111,975,215),
        'Outer cheek': (640,340,696,684),
        'Roof': (843,33,963,69)
    }),
    'meadow': ('GR02H', (2500, 1250), {
        'West face': (909,443,978,692),
        'Centre above portal': (1122,485,1369,606),
        'Inner shade': (1194,676,1221,726),
        'Roof': (1026,344,1306,369),
        'Unlit front field': (1380,910,1594,1055),
        'West field': (546,939,888,1117),
        'Beyond the roof': (1077,148,1380,209)
    }),
    'posts': ('GR06', (3000, 2000), {
        'Near left face': (271,97,413,1132),
        'Left base': (263,1324,417,1744),
        'Sliver beyond': (535,110,598,877),
        'Right upper face': (2146,108,2333,535),
        'Right lower face': (2101,919,2316,1547),
        'Near grass': (724,1676,1103,1939),
        'Green beyond': (806,42,1393,328)
    }),
    'workstations': ('DESK22', (2500, 1668), {
        'Table corner': (1880,1083,2006,1262),
        'Front monitor': (1602,735,1766,893),
        'Chair back': (1329,963,1471,1150),
        'Floor in aisle': (310,983,657,1316),
        'Aisle ceiling': (360,192,715,383),
        'Far opening': (449,631,621,759),
        'Far spandrel': (266,573,413,659)
    })
}

def digest(p):
    return sha256(p.read_bytes()).hexdigest()

def pixels(path, size):
    with Image.open(path) as im:
        assert abs((im.width/im.height)/(size[0]/size[1])-1) < .005, path
        return np.asarray(im.convert('RGB').resize(size,Image.Resampling.LANCZOS))

def values(im,box):
    x0,y0,x1,y1 = box
    assert 0 <= x0 < x1 <= im.shape[1] and 0 <= y0 < y1 <= im.shape[0]
    region = im[y0:y1,x0:x1]
    luma = region @ [.2126,.7152,.0722]
    return {'rgbMedian':np.median(region,axis=(0,1)).tolist(),
            'luma':np.percentile(luma,[10,50,90]).round(1).tolist()}

def audit(args):
    refs = {s['id']:s for s in json.loads((ROOT/'research/shots.json').read_text())}
    frames = ROOT/'output/playwright/views'
    manifest = json.loads((frames/'manifest.json').read_text())
    result = {
        'build':manifest['signature'],
        'method':('Identical half-open rectangles, native reference canvas. Lanczos resampling of the complete browser frame. '
                  'Channel medians and 10th, 50th, 90th percentiles of Rec.709 weighted display RGB, 0 to 255. '
                  'These are crop statistics. Exposure, framing, occupants, reflections and geometry all affect the result. '
                  'No radiometric calibration or overall accuracy score.'),
        'views':{}
    }
    for name in args.views or PATCHES.keys():
        ref,size,rectangles = PATCHES[name]
        record = manifest['views'].get(name,{})
        assert (args.prefix and not record) or ref in record['refs']
        src = ROOT/'research'/refs[ref]['local']
        path = Path(args.prefix+name+'.png') if args.prefix else frames/record['image']
        assert digest(src)==refs[ref]['sha256']
        assert args.prefix or digest(path)==record['sha256']
        source = pixels(src,size)
        render = pixels(path,size)
        rows = []
        for title,box in rectangles.items():
            a,b = values(source,box),values(render,box)
            rows.append(dict(region=title,box=box,reference=a,render=b))
            print(f"{name:13} {title:23} {a['luma'][1]:5.1f} | {b['luma'][1]:5.1f}   {a['rgbMedian']} | {b['rgbMedian']}")
        result['views'][name] = dict(ref=ref,size=size,sourceHash=digest(src),frameHash=digest(path),regions=rows)
    if args.save:
        assert not args.prefix and not args.views, 'Save only a complete production run'
        (ROOT/'research/surface-patches.json').write_text(json.dumps(result,indent=2)+'\n')

if __name__=='__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('views',nargs='*')
    parser.add_argument('--prefix',help='Inspect alternate lossless render files, without saving')
    parser.add_argument('--save',action='store_true')
    audit(parser.parse_args())
