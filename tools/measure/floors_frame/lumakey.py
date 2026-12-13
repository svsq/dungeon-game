#!/usr/bin/env python3
"""Brightness of the walkable picture, game frames against a concept frame, with two void masks.

    nice -n 20 python3 tools/measure/floors_frame/lumakey.py --ref study/refs/ref_floor_glacier.png frames/looks_qa/glacier_*.png

lightkey.py counts every dark bluish pixel (luma under COOL_LUMA) as abyss. On a cold look the dark floor itself is bluish, so that
mask eats the shadowed floor and the shadow share comes out low. Here the strict mask keeps only flat near-black regions as void
(STRICT_LUMA, STRICT_SPREAD); both are reported so the bias shows.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import detail_gap  # noqa: E402
import lightkey  # noqa: E402

STRICT_LUMA = 10
STRICT_SPREAD = 1.5
PERCENTILES = (10, 25, 50, 75, 90)


def strict_void(rgb):
    luma = detail_gap.luma_of(rgb)
    w = lightkey.ABYSS_WINDOW
    mean = ndimage.uniform_filter(luma, w)
    spread = np.sqrt(np.maximum(ndimage.uniform_filter(luma * luma, w) - mean * mean, 0))
    flat = ndimage.binary_opening((luma < STRICT_LUMA) & (spread < STRICT_SPREAD), iterations=2)
    labels, count = ndimage.label(flat)
    sizes = ndimage.sum(np.ones_like(labels), labels, range(1, count + 1))
    return np.isin(labels, [i + 1 for i, s in enumerate(sizes) if s >= detail_gap.MIN_VOID_REGION])


def stats(rgb, inside):
    luma = detail_gap.luma_of(rgb)[inside]
    p = np.percentile(luma, PERCENTILES)
    return {'share': inside.mean(), **{f'p{q}': v for q, v in zip(PERCENTILES, p)},
            'shadow': (luma < detail_gap.SHADOW_LUMA).mean()}


def game(path):
    img = Image.open(path).convert('RGB')
    if img.size != (1920, 1080):
        img = img.resize((1920, round(1920 * img.size[1] / img.size[0])), Image.NEAREST).crop((0, 0, 1920, 1080))
    rgb = np.asarray(img.crop(lightkey.CROP)).astype(np.float64)
    return stats(rgb, ~lightkey.abyss_mask(rgb)), stats(rgb, ~strict_void(rgb))


def ref(path):
    rgb = np.asarray(Image.open(path).convert('RGB')).astype(np.float64)
    inside = detail_gap.location_mask(detail_gap.luma_of(rgb))
    s = stats(rgb, inside)
    return s, s


def line(name, s):
    return f'| {name} | {s["share"]:.2f} | ' + ' | '.join(f'{s[f"p{q}"]:.0f}' for q in PERCENTILES) + f' | {s["shadow"]:.2f} |'


def main():
    args = sys.argv[1:]
    refp = args[args.index('--ref') + 1] if '--ref' in args else None
    frames = [a for i, a in enumerate(args) if not a.startswith('--') and (i == 0 or args[i - 1] != '--ref')]
    head = '| Кадр | доля места | ' + ' | '.join(f'p{q}' for q in PERCENTILES) + ' | тень <20 |'
    rows = [(Path(refp).stem, ref(refp))] if refp else []
    rows += [(Path(f).stem, game(f)) for f in frames]
    for title, k in (('маска lightkey (холодное тёмное = пропасть)', 0), ('строгая маска (пропасть = ровное почти чёрное)', 1)):
        print(f'\n{title}\n\n{head}\n|:---|' + '---:|' * (len(PERCENTILES) + 2))
        for name, r in rows:
            print(line(name, r[k]))
        game_rows = [r[k] for n, r in rows[1 if refp else 0:]]
        if game_rows:
            print(line('среднее кадров', {key: float(np.mean([g[key] for g in game_rows])) for key in game_rows[0]}))


if __name__ == '__main__':
    main()
