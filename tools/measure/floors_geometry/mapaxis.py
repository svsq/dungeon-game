#!/usr/bin/env python3
"""The looks' outlines and silhouettes read off the laid maps, without a render: a quick stand-in for silhouette.py's
axis_share_coarse, solidity, pockets and pieces while a form's or a plan's knobs are tuned (the frames stay the yardstick: this
reads whole cells, no slant and no cap).

    python3 tools/measure/floors_geometry/mapaxis.py [--seeds 1-20]

A floor's mask is its open cells with the wall band round them (BAND_CELLS all round, BACK_CELLS more over a back wall), brought to
silhouette.py's working grid and read by its outline_directions and axis_runs.
"""
import json
import os
import subprocess
import sys

import numpy as np
from scipy import ndimage as ndi

sys.path.insert(0, os.path.dirname(__file__))
from silhouette import COARSE, FINE, ROOT, WORK, axis_runs, outline_directions, silhouette  # noqa: E402

BAND_CELLS, BACK_CELLS = 1, 2
PIECES_DISK = 8
DUMP = """
const path = require('path'), ROOT = process.argv[1], [s0, s1] = process.argv[2].split('-').map(Number);
const { layLookFloor, SEQUENCE_FLOORS } = require(path.join(ROOT, 'tools/lib/lookfloors.cjs'));
const out = [];
for (let seed = s0; seed <= (s1 || s0); seed++) for (const f of SEQUENCE_FLOORS) { const m = layLookFloor(seed, f);
  const hid = new Set(m.rooms.filter((q) => q.type === 'secret').flatMap((r) => Array.from({ length: r.w * r.h }, (_, i) => (r.y + Math.floor(i / r.w)) * m.W + r.x + i % r.w)));
  out.push({ look: m.look, W: m.W, H: m.H, open: Array.from(m.cells, (v, k) => (v !== 0 && v !== 4 && !hid.has(k) ? 1 : 0)) }); }
console.log(JSON.stringify(out));
"""


def mask_of(floor):
    open_cells = np.array(floor['open'], dtype=bool).reshape(floor['H'], floor['W'])
    band = ndi.binary_dilation(open_cells, structure=np.ones((2 * BAND_CELLS + 1, 2 * BAND_CELLS + 1), dtype=bool))
    for rows in range(1, BAND_CELLS + BACK_CELLS):
        band[:-rows] |= open_cells[rows:]
    return np.kron(np.pad(band, 2), np.ones((WORK, WORK), dtype=bool))


def main():
    args = sys.argv[1:]
    seeds = args[args.index('--seeds') + 1] if '--seeds' in args else '1-20'
    floors = json.loads(subprocess.run(['node', '-e', DUMP, ROOT, seeds], capture_output=True, text=True, check=True).stdout)
    for look in sorted({f['look'] for f in floors}):
        rows, shapes = [], []
        for floor in (f for f in floors if f['look'] == look):
            mask = mask_of(floor)
            runs = axis_runs(mask)
            rows.append((outline_directions(mask, COARSE), outline_directions(mask, FINE), runs[runs >= 2].sum() / runs.sum()))
            shape = silhouette(mask)
            shapes.append((shape['solidity'], shape['pockets'], shape[f'pieces_at_{PIECES_DISK}'], shape['fill']))
        coarse, fine, long_runs = np.median(np.array(rows), axis=0)
        solidity, pockets, pieces, fill = np.mean(np.array(shapes), axis=0)
        print(f'{look}: silhouette, mean of the floors: solidity {solidity:.2f}, fill of the box {fill:.2f}, pockets of dark {pockets:.2f}, pieces at a disk of {PIECES_DISK} cells {pieces:.2f}')
        print(f'{look}: {len(rows)} floors, outline along rows and columns at the coarse scale {coarse:.2f}, at the fine {fine:.2f}; in whole-cell runs of 2 cells and more {long_runs:.2f}')


if __name__ == '__main__':
    main()
