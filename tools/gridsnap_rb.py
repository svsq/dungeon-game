#!/usr/bin/env python3
"""Red brick decals and wall details snapped to the 2 px world grid at their display size.
Each file is reduced to cells of one world pixel (long side = cap long side / 4), alpha hard, cell colour is the mean of its
opaque pixels; the original goes to art/old/ first. Cracks keep thin lines (lower cell coverage) and are lightened.
  python3 tools/gridsnap_rb.py [--only a,b]
"""
import shutil
import sys
import time

import numpy as np
from PIL import Image

CELL_PX = 8
CAP_PX_PER_CELL = 4
COVERAGE = 0.3
SPARSE_COVERAGE = 0.04
MIN_CELLS = 8
CRACK_COVERAGE = 0.12
CRACK_LIGHTEN = 1.15
TARGET_CAP = {
    'dc_blooddrops_rb_a': (60, 40), 'dc_blooddrops_rb_b': (48, 32), 'dc_rubble_rb_b': (56, 36), 'dc_rubble_rb_c': (40, 28),
    'dc_coins_rb': (60, 40), 'dc_strawspill_rb_a': (50, 38), 'dc_strawspill_rb_b': (44, 32), 'dc_bones_rb_a': (48, 20),
    'dc_bones_rb_b': (34, 12), 'dc_pebbles_rb': (48, 32), 'dc_moss_rb': (32, 20), 'dc_embers_rb': (48, 32), 'dc_wax_rb': (24, 20),
    'dc_shavings_rb': (56, 32), 'dc_crumbs_rb': (40, 28), 'dc_glass_rb': (44, 28), 'dc_nails_rb': (32, 20),
    'dc_crack_rb_a': (140, 32), 'dc_crack_rb_b': (100, 40), 'dc_crack_rb_c': (68, 28), 'dc_crack_rb_d': (56, 48),
    'wd_crack_rb_a': (38, 20), 'wd_crack_rb_b': (28, 18), 'wd_web_rb_b': (28, 36),
    'wd_ring_rb_a': (30, 36), 'wd_ring_rb_b': (30, 36), 'wd_bracket_rb_a': (24, 30), 'wd_bracket_rb_b': (24, 30),
}


def snap(rgba, cap, crack):
    ys, xs = np.nonzero(rgba[..., 3] > 128)
    box = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    cw, ch = max(1, cap[0] // CAP_PX_PER_CELL), max(1, cap[1] // CAP_PX_PER_CELL)
    h, w = box.shape[:2]
    if w / h > cw / ch: ch = max(1, round(cw * h / w))
    else: cw = max(1, round(ch * w / h))
    yi = np.linspace(0, h, ch + 1).astype(int); xi = np.linspace(0, w, cw + 1).astype(int)
    for need in (CRACK_COVERAGE if crack else COVERAGE, SPARSE_COVERAGE):
        out = np.zeros((ch, cw, 4), np.uint8)
        for j in range(ch):
            for i in range(cw):
                b = box[yi[j]:yi[j + 1], xi[i]:xi[i + 1]]
                m = b[..., 3] > 128
                if m.mean() < need: continue
                c = b[m][:, :3].mean(0)
                if crack: c = np.minimum(c * CRACK_LIGHTEN, 255)
                out[j, i] = (*c.astype(np.uint8), 255)
        if (out[..., 3] > 0).sum() >= MIN_CELLS: break
    return out


def main():
    names = sys.argv[sys.argv.index('--only') + 1].split(',') if '--only' in sys.argv else list(TARGET_CAP)
    stamp = time.strftime('%Y%m%d-%H%M%S')
    for n in names:
        src = f'art/gen/{n}.png'
        shutil.copy(src, f'art/old/{n}-{stamp}.png')
        g = snap(np.asarray(Image.open(src).convert('RGBA')), TARGET_CAP[n], n.startswith(('dc_crack', 'wd_crack', 'wd_web')))
        Image.fromarray(g).resize((g.shape[1] * CELL_PX, g.shape[0] * CELL_PX), Image.NEAREST).save(src)
        print('%s %dx%d cells' % (n, g.shape[1], g.shape[0]))


if __name__ == '__main__':
    main()
