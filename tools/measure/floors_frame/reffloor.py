#!/usr/bin/env python3
"""Luma of open floor in the looks' concept frames, from hand-picked floor patches free of props and actors (FLOOR_PATCHES, ref px).

    python3 tools/measure/floors_frame/reffloor.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parents[3]
SHADOW = 20
FLOOR_PATCHES = {
    'study/refs/ref_floor_glacier.png': [(540, 640, 640, 690), (940, 610, 1040, 660), (180, 330, 300, 380), (1000, 520, 1080, 580),
                                         (1180, 300, 1260, 340), (230, 800, 330, 850)],
    'study/refs/ref_floor_redbrick.png': [(440, 560, 620, 620), (980, 520, 1080, 560), (150, 600, 260, 650), (1200, 560, 1300, 590),
                                          (1150, 230, 1260, 270), (560, 820, 640, 860)],
}
WALL_FACE_PATCHES = {
    'study/refs/ref_floor_glacier.png': [(840, 355, 880, 385), (420, 395, 470, 420), (1170, 470, 1195, 500)],
    'study/refs/ref_floor_redbrick.png': [(650, 350, 700, 380), (810, 355, 880, 385), (1200, 370, 1260, 395)],
}


def table(title, patches):
    print(f'\n{title}\n')
    print('| Реф | p10 | p25 | p50 | p75 | p90 | тень <20 | средний RGB |')
    print('|:---|---:|---:|---:|---:|---:|---:|:---|')
    for name, boxes in patches.items():
        img = np.asarray(Image.open(ROOT / name).convert('RGB')).astype(np.float64)
        px = np.concatenate([img[y0:y1, x0:x1].reshape(-1, 3) for x0, y0, x1, y1 in boxes])
        luma = px @ np.array([0.299, 0.587, 0.114])
        p = np.percentile(luma, (10, 25, 50, 75, 90))
        print(f'| {Path(name).stem} | ' + ' | '.join(f'{v:.0f}' for v in p) + f' | {(luma < SHADOW).mean():.2f} | {px.mean(0).round().astype(int).tolist()} |')


def main():
    table('Открытый пол', FLOOR_PATCHES)
    table('Лицевая сторона стены', WALL_FACE_PATCHES)


if __name__ == '__main__':
    main()
