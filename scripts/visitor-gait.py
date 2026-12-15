#!/usr/bin/env python3
"""Reduce selected open motion-capture CSVs to small, periodic game motion curves.

This is optional source tooling. The player imports the generated tracks.
Run from the project root with Python 3, NumPy, and requests.
"""
from __future__ import annotations
import argparse
import csv
from hashlib import sha256
import io
from pathlib import Path
from zipfile import ZipFile
import requests
import numpy as np

DOI = '10.6084/m9.figshare.25592865.v1'
META = 'https://api.figshare.com/v2/articles/25592865/versions/1'
URL = 'https://ndownloader.figshare.com/files/45621447'
SIZE = 30_376_071_035
CACHE = Path('output/playwright/scratch/vis2-motion')


class RemoteZip(io.RawIOBase):
    """Read just the central directory and requested entries of the large source.

    Refuse a non-range response and limit reads, including when following CDN
    redirects. Never execute, unpack a tree, or use a path supplied by the zip.
    """
    def __init__(self, offline=False):
        self.pos = 0
        self.blocks: list[tuple[int, bytes]] = []
        self.session = None if offline else requests.Session()
        if self.session is not None:
            CACHE.mkdir(exist_ok=True, parents=True)
            meta = self.session.get(META, timeout=20)
            meta.raise_for_status()
            j = meta.json()
            if j['license']['name'] != 'CC0' or j['doi'] != DOI:
                raise ValueError('Dataset version or licence has changed')
            file = j['files'][0]
            if (file['size'] != SIZE or file['download_url'] != URL or
                    file['computed_md5'] != '59da4a9b89386709cf949409b98f00bc'):
                raise ValueError('Dataset file metadata has changed')
        self.block(SIZE - 2**21, SIZE)

    def seekable(self): return True
    def tell(self): return self.pos
    def seek(self, off, whence=0):
        self.pos = [0, self.pos, SIZE][whence] + off
        return self.pos

    def block(self, start: int, end: int):
        if not (0 <= start < end <= SIZE and end-start <= 12*2**20):
            raise ValueError('Unexpected source range')
        loc = CACHE / f'{start}-{end}.bin'
        if loc.exists():
            if loc.stat().st_size != end - start:
                raise ValueError(f'Truncated cache range {loc}')
            data = loc.read_bytes()
        elif self.session is None:
            raise FileNotFoundError(f'Missing --offline range {loc}')
        else:
            headers = {'Range': f'bytes={start}-{end-1}', 'Accept-Encoding': 'identity'}
            with self.session.get(URL, headers=headers, stream=True, timeout=40) as r:
                r.raise_for_status()
                if r.status_code != 206 or r.headers['Content-Range'] != f'bytes {start}-{end-1}/{SIZE}':
                    raise OSError('Byte-range access unavailable')
                data = r.raw.read(end-start)
                if len(data) != end-start:
                    raise OSError('Short byte range')
                loc.write_bytes(data)
        self.blocks.append((start, data))

    def read(self, n=-1):
        a = self.pos
        b = SIZE if n < 0 else min(SIZE, a + n)
        if b <= a: return b''
        for start, data in reversed(self.blocks):
            if start <= a and b <= start+len(data):
                self.pos = b
                return data[a-start:b-start]
        self.block(a, min(SIZE, max(b, a+2**15)))
        return self.read(n)

# Riglet et al., Data_Run_Walk.zip. Per-member hashes refer to uncompressed
# source CSV bytes and are ordered walk, run. No other zip members are read.
CHECKSUMS = {
    'AJ026': (
        '0a843d9b52f4eb0ef69a250bb671f2ff2eddf853d9b33ec7988d42efb956edbf',
        '0d49792289640f1787be799beab87e5ab19b651f978c6d1009de87c105b4463a'),
    'BD004': (
        'dcb38b2e7ab36edfda87a6083ac5888b9f14191feee807fd0e777b3f7794af6b',
        'a72a6365d92a02607b0ecc4973713ef7555292a1180aaffec725f33835164de5'),
    'BL025': (
        '30c18765e7cea83d2d73eafb353cc63a0e7abcdf3cbb3b74a0aa5aeea998c05d',
        '237a155f896e78f178c4827ba0c7c87c5dd7ae0de10d2c430dbb30c0068fd8ba'),
    'CF027': (
        'a9ae1d4598aadd1a64e8bdb5f7aa7c46997c1d25fec5579b79f0196b4efdd35a',
        '2e3bcbf271010df6c78bdcd2d791d31701e7480fd5c409bd7f6f8259a3428c30'),
    'CL007': (
        '838f7954cf19348aef543eebee1cac7764b2858db00c0a42ff3d14bfb65a1595',
        '5c2e576c7c1933cd1899ae76c00da4193beda45c20a2043d818d56b46307e11c'),
    'DA013': (
        '8be95eac5e6e2c7b87f4c200eb547d0758933ac25807c9d4eb009b6fb908d5de',
        'fd35c971b56f50f589c9c364dfbaf24846141db6bf22dbe7829da2117cef6783'),
    'DC005': (
        '4175eec6074e4d1f1c9947da897348d77ba69fa56bf8c85d998767eda7851e57',
        'a2f8162d4afc95f7c377f8b97098514b710e265d70c221f2db4ca3696c22f8c8'),
    'GF022': (
        'e044b8497e8473a42e5ba19b1abfb32db73cf8f362fdc556dcb0ddc87269b5ec',
        '91ccd7864e7d1c6ffa65ba6c58fdbbcb91adbdfb7e868a05175e421a9721e79a'),
}
ACTIVITIES = ('Walk_Fast', 'Run_Comfortable')


def source(zip_file: ZipFile, remote: RemoteZip, subject: str, action: str):
    parent = action.split('_')[0]
    member = f'Data_Run_Walk/{subject}/Session1/Overground_{parent}/{action}/Post_Process/{action}1.csv'
    f = zip_file.getinfo(member)
    if f.compress_size > 2**20 or f.file_size > 4*2**20:
        raise ValueError('Unexpected source member size')
    remote.block(f.header_offset, f.header_offset + 1024 + f.compress_size)
    raw = zip_file.read(f)
    digest = CHECKSUMS[subject][ACTIVITIES.index(action)]
    if sha256(raw).hexdigest() != digest:
        raise ValueError(f'Member checksum changed for {member}')
    lines = list(csv.reader(raw.decode('utf8').splitlines()))
    i = next(i for i, row in enumerate(lines) if row and row[0] == 'Time')
    meta = {r[0]: [float(v) for v in r[1:] if v] for r in lines[:i] if r}
    cols = lines[i]
    rows = lines[i + 3:i + 3 + int(meta['FrameNumber'][0])]
    if (meta['PointFrequency'] != [100] or lines[i + 1][:4] != ['s', 'mm', 'mm', 'mm'] or
            lines[i + 2][:4] != ['', 'X', 'Y', 'Z']):
        raise ValueError(f'Unexpected coordinate format for {member}')
    samples = np.asarray([[float(x) if x else np.nan for x in row] for row in rows])

    def marker(name):
        start = cols.index(name)
        return samples[:, start:start + 3]
    return samples[:, 0], meta, marker


def cycles(time, meta, get):
    """Measure one sagittal/vertical frame per trial, then mirror left strides."""
    pelvis = (get('RHJC') + get('LHJC')) * .5
    shoulders = (get('RSJC') + get('LSJC')) * .5
    up = np.array([0., 0., 1.])
    front = np.polyfit(time, pelvis, 1)[0]
    front[2] = 0
    front /= np.linalg.norm(front)
    right = np.cross(front, up)

    def yaw(v): return np.arctan2(v @ front, v @ right)
    def roll(v): return np.arctan2(v @ up, v @ right)
    def tilt(v): return np.arctan2(v @ front, -(v @ up))
    def width(v): return np.arctan2(v @ right, np.hypot(v @ front, v @ up))
    def delta(name): return get('R' + name) - get('L' + name)
    def mid(name): return (get('R' + name) + get('L' + name)) * .5
    if not np.mean(delta('HJC') @ right) > 0:
        raise ValueError('Unexpected walking direction')
    for side, sign in [('Right', 1), ('Left', -1)]:
        def marker(key): return get(side[0] + key)
        thigh = marker('KJC') - marker('HJC')
        tibia = marker('AJC') - marker('KJC')
        arm = marker('EJC') - marker('SJC')
        forearm = (marker('WRA') + marker('WRB')) * .5 - marker('EJC')
        foot = marker('TOE') - marker('HEE')
        eyes = mid('FHD') - mid('BHD')
        # Convert distances to metres on the visitor skeleton. Angles are
        # defined directly by the point trajectories, independent of the CSV's
        # exported joint angle conventions and laboratory Y direction.
        scale = .839 / (np.linalg.norm(thigh, axis=1) + np.linalg.norm(tibia, axis=1)).mean()
        values = dict(
            elevate=(pelvis @ up) * scale,
            lateral=(pelvis @ right) * scale * sign,
            yaw=yaw(delta('HJC')) * sign,
            roll=roll(delta('HJC')) * sign,
            lean=tilt(pelvis - shoulders),
            twist=yaw(delta('SJC')) * sign,
            rock=roll(delta('SJC')) * sign,
            glance=yaw(delta('FHD')) * sign,
            nod=np.arctan2(eyes @ up, eyes @ front),
            arm=tilt(arm),
            elbow=tilt(forearm) - tilt(arm),
            open=width(arm) * sign,
            knee=tilt(thigh) - tilt(tibia),
            drive=((marker('AJC') - pelvis) @ front) * scale,
            pitch=np.arctan2(foot @ up, foot @ front),
        )
        strikes = meta[side + '_Foot_Strike']
        for a, b in zip(strikes, strikes[1:]):
            off = [t for t in meta[side + '_Foot_Off'] if a < t < b]
            if len(off) != 1 or a < time[0] or b > time[-1]:
                raise ValueError('Unexpected contact markers')
            duration = b - a
            contact = (off[0] - a) / duration
            stride = np.diff(np.interp([a, b], time, pelvis @ front))[0] * scale
            phase = np.linspace(0, 1, 33)
            tracks = {}
            for name, v in values.items():
                w = np.interp(a + phase * duration, time, v)
                # Remove drift and slowly varying placement before averaging.
                # The last sample is the duplicate boundary of the next cycle.
                w -= (w[-1] - w[0]) * (phase - .5)
                w = w[:-1]
                if name in ('elevate', 'lateral', 'yaw', 'roll', 'twist', 'rock', 'glance', 'nod'):
                    w -= w.mean()
                if name == 'pitch':
                    w -= w[4:9].mean()
                if not np.isfinite(w).all():
                    raise ValueError(f'Missing samples in {name}')
                tracks[name] = w
            yield tracks, [duration, stride, contact]


def aggregate(results, label):
    duration, stride, contact = np.mean([s for _, s in results], axis=0)
    print(label, 'cycles', len(results), 'seconds', round(duration, 4),
          'stride (m)', round(stride, 4), 'stance fraction', round(contact, 4))
    lines = [f'export const {label} = {{',
             f'  duration: {duration:.5f}, stride: {stride:.5f}, contact: {contact:.5f},']
    for key in results[0][0]:
        curve = np.mean([r[key] for r, _ in results], axis=0)
        spectrum = np.fft.rfft(curve)
        # Preserve more detail along the contact transition.
        spectrum[8 if key in ('knee', 'pitch', 'drive') else 6:] = 0
        filtered = np.fft.irfft(spectrum)
        samples = ', '.join(str(round(v, 5)) for v in filtered.tolist())
        lines.append(f'  {key}: [{samples}],')
    lines.extend(['} as const', ''])
    return lines


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--offline', action='store_true', help='Only use previously cached ranges')
    args = parser.parse_args()
    remote = RemoteZip(args.offline)
    lines = [
        '// Generated by scripts/visitor-gait.py from Riglet et al. (2024), CC0.',
        f'// https://doi.org/{DOI} — see research/visitor-motion.md.',
        '// Seconds, metres and radians. Index 0 is ipsilateral foot strike.',
        '',
    ]
    with ZipFile(remote) as zip_file:
        for action, label in zip(ACTIVITIES, ('walk', 'run')):
            results = []
            for subject in CHECKSUMS:
                results.extend(cycles(*source(zip_file, remote, subject, action)))
            if len(results) != {'walk': 24, 'run': 31}[label]:
                raise ValueError(f'Unexpected cycle count for {label}')
            lines.extend(aggregate(results, label))
    output = Path('src/player/visitor-gait.ts')
    text = '\n'.join(lines)
    if not output.exists() or output.read_text(encoding='utf8') != text:
        output.write_text(text, encoding='utf8')


if __name__ == '__main__':
    main()
