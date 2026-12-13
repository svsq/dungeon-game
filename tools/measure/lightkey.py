#!/usr/bin/env python3
"""Light key of game frames against a concept frame: shadow share, light contrast (p99 to p50) and light pools.

    nice -n 20 python3 tools/measure/lightkey.py frames/rb3/after/*.png [--ref study/refs/ref_floor_redbrick.png]

Each game frame is cut to the play area between the HUD panels (CROP, view px of a 1920x1080 frame). The concept frame's void is
black; the game's abyss is the biome's dark stone in flat mottled tones (scene_core.js abyss), so a game frame's void is the dark
flat pixels (luma under ABYSS_LUMA, spread under ABYSS_SPREAD over ABYSS_WINDOW px) and the dark ones no warmer than blue (luma
under COOL_LUMA: the cool abyss of the biomes) that are flat as well (spread under COOL_SPREAD: on a cold look the shadowed floor is
dark and bluish too, and only its stones' seams tell it from the abyss), opened and kept in regions of MIN_VOID_REGION px and more.
The numbers over the rest are detail_gap.py's.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

sys.path.insert(0, str(Path(__file__).resolve().parent))
import detail_gap  # noqa: E402

CROP = (160, 90, 1500, 900)
ABYSS_LUMA = 18
COOL_LUMA = 24
ABYSS_WINDOW = 9
ABYSS_SPREAD = 2.5
COOL_SPREAD = 2.0
KEYS = ('shadow_share', 'light_contrast', 'light_pools')
CAVE_REFS = ('cave water', 'cave lava')


def measure_frame(rgb, inside):
    luma = detail_gap.luma_of(rgb)
    values = luma[inside]
    return {
        'shadow_share': float((values < detail_gap.SHADOW_LUMA).mean()),
        'light_contrast': float(np.percentile(values, 99) / max(np.percentile(values, 50), 1)),
        'light_pools': detail_gap.light_pool_count(luma, inside),
    }


def abyss_mask(rgb):
    luma = detail_gap.luma_of(rgb)
    mean = ndimage.uniform_filter(luma, ABYSS_WINDOW)
    spread = np.sqrt(np.maximum(ndimage.uniform_filter(luma * luma, ABYSS_WINDOW) - mean * mean, 0))
    cool = (luma < COOL_LUMA) & (rgb[..., 0] <= rgb[..., 2] + 1) & (spread < COOL_SPREAD)
    flat = ndimage.binary_opening(((luma < ABYSS_LUMA) & (spread < ABYSS_SPREAD)) | cool, iterations=2)
    labels, count = ndimage.label(flat)
    sizes = ndimage.sum(np.ones_like(labels), labels, range(1, count + 1))
    keep = np.isin(labels, [i + 1 for i, size in enumerate(sizes) if size >= detail_gap.MIN_VOID_REGION])
    return ndimage.binary_dilation(keep, iterations=2)


def measure_game(path):
    rgb = np.asarray(Image.open(path).convert('RGB').crop(CROP)).astype(np.float64)
    return measure_frame(rgb, ~abyss_mask(rgb) & (detail_gap.luma_of(rgb) > detail_gap.VOID_LUMA))


def measure_ref(path):
    rgb = np.asarray(Image.open(path).convert('RGB')).astype(np.float64)
    return measure_frame(rgb, detail_gap.location_mask(detail_gap.luma_of(rgb)))


def row(name, result):
    return f'| {name} | ' + ' | '.join(f'{result[k]:.2f}' for k in KEYS) + ' |'


def main():
    args = sys.argv[1:]
    ref = args[args.index('--ref') + 1] if '--ref' in args else None
    frames = [a for i, a in enumerate(args) if not a.startswith('--') and (i == 0 or args[i - 1] != '--ref')]
    print('| Кадр | Доля тени | p99/p50 | Пятен света |')
    print('|:---|---:|---:|---:|')
    if ref:
        print(row(Path(ref).stem, measure_ref(ref)))
    for name in CAVE_REFS:
        print(row(name, measure_ref(detail_gap.FRAMES[name])))
    results = [measure_game(f) for f in frames]
    for f, r in zip(frames, results):
        print(row(Path(f).stem, r))
    if results:
        print(row('среднее кадров', {k: float(np.mean([r[k] for r in results])) for k in KEYS}))


if __name__ == '__main__':
    main()
