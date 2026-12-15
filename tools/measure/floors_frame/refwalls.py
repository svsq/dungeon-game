#!/usr/bin/env python3
"""The looks' concept frames against the game, in the game's view px: the walls' ribbon per side of the floor, read by hand off the
rulers (frames/d2406/ruler_*.png, ±2 concept px: the caps and the blood on the floor share colours, so no colour mask parts wall from
floor), and the floor slabs' aspect from the seams (the stone between dark joints, run lengths along rows and columns) in the concept
and in the look's floor sheet as the game lays it. Absolute slab sizes read low (the grain cuts the runs); the aspect holds within the
method. The concept's px go to view px by the hero's height (the game's SIZES.hero over the concept hero's, HERO_REF).
Pairs with wallband.cjs (the game's drawn wall cells per side).

    python3 tools/measure/floors_frame/refwalls.py
"""
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[3]
HERO_VIEW = 84
HERO_REF = {'redbrick': 61, 'glacier': 82}
SEAM_DARK = 0.8
SEAM_BLUR = 7
SEAM_SMOOTH = 1.0
RUN_MIN = 3
FLOOR_PATCHES = {'redbrick': [(440, 560, 620, 620), (980, 520, 1080, 560), (150, 600, 260, 650), (1200, 560, 1300, 590), (1150, 230, 1260, 270), (560, 820, 640, 860)],
                 'glacier': [(540, 640, 640, 690), (940, 610, 1040, 660), (180, 330, 300, 380), (1000, 520, 1080, 580), (1180, 300, 1260, 340), (230, 800, 330, 850)]}
# the floor sheets as laid: view px per sheet px (data_looks.js tile.floor 512 view px over the 1024 px sheet)
SHEETS = {'redbrick': ('live/assets/floor_rb_tex.png', 0.5), 'glacier': ('live/assets/floor_gl_tex.png', 0.5)}
# the walls read by hand, concept px: [side, cap top, cap front, face] (the face: the brick under the cap down to the floor or the void)
WALL_RIBBON_HAND = {'redbrick': [('back', 10, 8, 41), ('side', 17, 0, 3), ('front', 10, 6, 8)],
                    'glacier': [('back', 15, 0, 36), ('side', 26, 0, 6)]}
REFS = {'redbrick': 'study/refs/ref_floor_redbrick.png', 'glacier': 'study/refs/ref_floor_glacier.png'}


def luma(a):
    return 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]


def slab_runs(a):
    lum = ndimage.gaussian_filter(luma(a), SEAM_SMOOTH)
    seam = lum < ndimage.uniform_filter(lum, SEAM_BLUR * 2 + 1) * SEAM_DARK

    def lengths(rows):
        out = []
        for row in rows:
            n = 0
            for s in row:
                if s:
                    if n >= RUN_MIN:
                        out.append(n)
                    n = 0
                else:
                    n += 1
        return out
    return lengths(seam), lengths(seam.T)


def q(v, p):
    return float(np.percentile(v, p)) if len(v) else float('nan')


def main():
    for look, ref in REFS.items():
        k = HERO_VIEW / HERO_REF[look]
        a = np.asarray(Image.open(ROOT / ref).convert('RGB')).astype(float)
        print(f'\n{look}: concept px → view px ×{k:.2f}')
        print('| wall side | cap top | cap front | face | whole, view px |')
        print('|:--|--:|--:|--:|--:|')
        for side, top, front, face in WALL_RIBBON_HAND[look]:
            print(f'| {side} | {top * k:.0f} | {front * k:.0f} | {face * k:.0f} | {(top + front + face) * k:.0f} |')
        rows, cols = [], []
        for box in FLOOR_PATCHES[look]:
            r, c = slab_runs(a[box[1]:box[3], box[0]:box[2]])
            rows += r
            cols += c
        sheet, view = SHEETS[look]
        b = np.asarray(Image.open(ROOT / sheet).convert('RGB')).astype(float)
        sr, sc = slab_runs(b)
        print('| floor | slab width (row runs), view px | slab height (column runs), view px | height / width |')
        print('|:--|--:|--:|--:|')
        print(f'| concept | {q(rows, 50) * k:.0f} | {q(cols, 50) * k:.0f} | {q(cols, 50) / q(rows, 50):.2f} |')
        print(f'| sheet {Path(sheet).name} | {q(sr, 50) * view:.0f} | {q(sc, 50) * view:.0f} | {q(sc, 50) / q(sr, 50):.2f} |')


if __name__ == '__main__':
    main()
