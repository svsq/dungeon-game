#!/usr/bin/env python3
"""The looks' floor slabs and grain, concept against the game's rendered frames at the concept's hero scale. refwalls.py reads the
game off the bare floor sheet: its seams run clean, while the concept's grain, cracks and stains cut every run short, so the sheet's
slabs read larger than they look in play. Here both sides go through the same frame: the game's play-zoom hall frames
(tools/measure/floors_geometry/shots.js, zoom 1, view px) are scaled to the concept's px by the hero's height, and their floor patches
read as the concept's are. Slab sizes are reported in view px; `tex` is the mean step of Lab L between neighbouring px, `Lsd` its spread,
`L`, `C` the median lightness and chroma of the patches.

    python3 tools/measure/floors_frame/slabfair.py [shots dir] [--sheet out.png]
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'fidelity'))
from refwalls import FLOOR_PATCHES, HERO_REF, HERO_VIEW, REFS, ROOT, q, slab_runs  # noqa: E402
from labc import LCH, lab  # noqa: E402

# floor-only patches of the play-zoom hall frames, view px (no prop, wall, monster or light pool's core over them)
GAME_PATCHES = {
    'redbrick': ('redbrick_s7349273_f1_play_hall.png', [(480, 440, 620, 520), (1000, 520, 1250, 600), (840, 600, 1000, 700), (1250, 430, 1400, 500), (580, 560, 650, 640)]),
    'glacier': ('glacier_s8064031_f1_play_hall.png', [(1000, 560, 1200, 640), (300, 560, 460, 620), (1290, 520, 1380, 600), (600, 600, 800, 660), (380, 400, 560, 460)]),
}


def floor_reads(a):
    rows, cols = slab_runs(a)
    L = lab(a)[0]
    tex = float(np.mean(np.abs(np.diff(L, axis=0))) + np.mean(np.abs(np.diff(L, axis=1))))
    return rows, cols, tex, float(L.std())


def tone(patches):
    px = np.concatenate([p.reshape(-1, 3) for p in patches])
    L, C, _ = LCH(px)
    return float(np.median(L)), float(np.median(C))


def read(patches):
    rows, cols, tex, lsd = [], [], [], []
    for a in patches:
        r, c, t, s = floor_reads(a)
        rows += r
        cols += c
        tex.append(t)
        lsd.append(s)
    return rows, cols, float(np.mean(tex)), float(np.mean(lsd))


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    shots = Path(args[0]) if args else ROOT / 'frames/d2446/before/shots'
    sheet_out = sys.argv[sys.argv.index('--sheet') + 1] if '--sheet' in sys.argv else None
    tiles = []
    print('| look | side | slab width, view px | slab height, view px | h / w | tex | L spread | L | C |')
    print('|:--|:--|--:|--:|--:|--:|--:|--:|--:|')
    for look, ref in REFS.items():
        k = HERO_VIEW / HERO_REF[look]
        concept = np.asarray(Image.open(ROOT / ref).convert('RGB')).astype(float)
        cp = [concept[y0:y1, x0:x1] for x0, y0, x1, y1 in FLOOR_PATCHES[look]]
        name, boxes = GAME_PATCHES[look]
        frame = Image.open(shots / name).convert('RGB')
        gp = []
        for box in boxes:
            crop = frame.crop(box)
            gp.append(np.asarray(crop.resize((round(crop.width / k), round(crop.height / k)), Image.LANCZOS)).astype(float))
        for side, patches in (('concept', cp), ('game', gp)):
            rows, cols, tex, lsd = read(patches)
            L, C = tone(patches)
            print(f'| {look} | {side} | {q(rows, 50) * k:.0f} | {q(cols, 50) * k:.0f} | {q(cols, 50) / q(rows, 50):.2f} | {tex:.1f} | {lsd:.1f} | {L:.1f} | {C:.1f} |')
            tiles += [Image.fromarray(p.astype(np.uint8)) for p in patches]
    if sheet_out:
        w = sum(t.width for t in tiles) + 4 * len(tiles)
        out = Image.new('RGB', (w, max(t.height for t in tiles)))
        x = 0
        for t in tiles:
            out.paste(t, (x, 0))
            x += t.width + 4
        out.save(sheet_out)


if __name__ == '__main__':
    main()
