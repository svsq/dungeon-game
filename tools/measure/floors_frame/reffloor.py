#!/usr/bin/env python3
"""Luma of open floor in the looks' concept frames, from hand-picked floor patches free of props and actors (FLOOR_PATCHES, ref px),
of the back wall's face (WALL_FACE_PATCHES) and of the floor in the pools round the lanterns and fires (POOL_PATCHES); then the
concept's place as a whole (detail_gap.py's location mask: everything but the black void), as tools/measure/floors_frame/lookbright.mjs
measures the game's play frames: its median and dark share (luma under SHADOW), the floor's dark share, the pools' median over the
floor's, the white (luma from WHITE), hot (a channel from HOT, where the bloom starts) and clipped (a channel from CLIP) shares of the
whole frame, the floor's mean colour with its HSV saturation and hue, and the face's median over the floor's. The looks' `bright`
records (live/data_looks.js) hold these numbers.

    python3 tools/measure/floors_frame/reffloor.py
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
sys.path.insert(0, str(ROOT / 'tools/measure'))
import detail_gap  # noqa: E402

SHADOW = 20
WHITE = 250
HOT = 230
CLIP = 254
FLOOR_PATCHES = {
    'study/refs/ref_floor_glacier.png': [(540, 640, 640, 690), (940, 610, 1040, 660), (180, 330, 300, 380), (1000, 520, 1080, 580),
                                         (1180, 300, 1260, 340), (230, 800, 330, 850)],
    'study/refs/ref_floor_redbrick.png': [(440, 560, 620, 620), (980, 520, 1080, 560), (150, 600, 260, 650), (1200, 560, 1300, 590),
                                          (1150, 230, 1260, 270), (560, 820, 640, 860)],
}
POOL_PATCHES = {
    'study/refs/ref_floor_glacier.png': [(105, 245, 150, 280), (195, 765, 245, 805), (545, 475, 660, 520), (500, 465, 575, 500),
                                         (995, 160, 1090, 195)],
    'study/refs/ref_floor_redbrick.png': [(875, 595, 908, 630), (900, 548, 950, 572), (575, 845, 625, 880), (668, 845, 720, 880),
                                          (1340, 428, 1395, 455), (1312, 510, 1360, 560), (1370, 560, 1470, 578), (815, 158, 862, 192)],
}
WALL_FACE_PATCHES = {
    'study/refs/ref_floor_glacier.png': [(840, 355, 880, 385), (420, 395, 470, 420), (1170, 470, 1195, 500)],
    'study/refs/ref_floor_redbrick.png': [(650, 350, 700, 380), (810, 355, 880, 385), (1200, 370, 1260, 395)],
}


def rgb_of(name):
    return np.asarray(Image.open(ROOT / name).convert('RGB')).astype(np.float64)


def patches(name, boxes):
    img = rgb_of(name)
    return np.concatenate([img[y0:y1, x0:x1].reshape(-1, 3) for x0, y0, x1, y1 in boxes])


def luma(px):
    return px @ np.array([0.299, 0.587, 0.114])


def table(title, boxes_of):
    print(f'\n{title}\n')
    print('| Реф | p10 | p25 | p50 | p75 | p90 | тень <20 | средний RGB |')
    print('|:---|---:|---:|---:|---:|---:|---:|:---|')
    for name, boxes in boxes_of.items():
        px = patches(name, boxes)
        lum = luma(px)
        p = np.percentile(lum, (10, 25, 50, 75, 90))
        print(f'| {Path(name).stem} | ' + ' | '.join(f'{v:.0f}' for v in p) + f' | {(lum < SHADOW).mean():.2f} | {px.mean(0).round().astype(int).tolist()} |')


def sat_hue(mean):
    r, g, b = mean
    mx, mn = max(mean), min(mean)
    if mx == mn:
        return 0.0, 0.0
    d = mx - mn
    k = ((g - b) / d) % 6 if mx == r else (b - r) / d + 2 if mx == g else (r - g) / d + 4
    return d / mx, (k * 60 + 360) % 360


def whole(name):
    img = rgb_of(name)
    lum = luma(img.reshape(-1, 3)).reshape(img.shape[:2])
    place = lum[detail_gap.location_mask(lum)]
    floor = luma(patches(name, FLOOR_PATCHES[name]))
    face = luma(patches(name, WALL_FACE_PATCHES[name]))
    pool = luma(patches(name, POOL_PATCHES[name]))
    sat, hue = sat_hue(patches(name, FLOOR_PATCHES[name]).mean(0))
    return (f'| {Path(name).stem} | {np.median(lum):.0f} | {np.median(place):.0f} | {(place < SHADOW).mean():.2f} | {np.median(floor):.0f} | '
            f'{(floor < SHADOW).mean():.2f} | {np.median(face):.0f} | {np.median(face) / np.median(floor):.2f} | {np.median(pool) / np.median(floor):.2f} | '
            f'{sat:.2f} | {hue:.0f} | {(lum >= WHITE).mean():.4f} | {(img.max(-1) >= HOT).mean():.4f} | {(img.max(-1) >= CLIP).mean():.4f} |')


def main():
    table('Открытый пол', FLOOR_PATCHES)
    table('Лицевая сторона стены', WALL_FACE_PATCHES)
    table('Пол в пятнах фонарей и огней', POOL_PATCHES)
    print('\nКадр и место целиком (место: всё, кроме чёрной пустоты)\n')
    print('| Реф | кадр p50 | место p50 | место тень | пол p50 | пол тень | лицо p50 | лицо/пол | огонь/пол | S пола | тон пола | белое | горячее | клип |')
    print('|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|')
    for name in FLOOR_PATCHES:
        print(whole(name))


if __name__ == '__main__':
    main()
