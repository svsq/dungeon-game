# post-fix of the red brick floor sheet without regenerating it; rebuilds from art/old/ so it can be re-run
#   python3 tools/fix_floor_rb.py
# 1) the wrap seam in x and y is healed by the half-sheet shift (seamy.heal, a 12 px band); real joints keep their pixels
# 2) the tone of each slab is pulled TONE_PULL of the way to the mean, seams and grain stay
# 3) saturation drops by SAT_DROP
import os, shutil

import numpy as np
from PIL import Image
from scipy import ndimage as nd

from seamy import heal

NAME = 'floor_rb_tex'
SRC, OLD = f'art/gen/{NAME}.png', f'art/old/{NAME}.png'
SHEET = 'study/floors18/rb_fix3_floor.png'
TONE_PULL, SAT_DROP = 0.25, 0.10
SLAB_SIGMA = 12
SEAM_DARK, SEAM_SOFT = 30, 20
SEAM_BAND = 8
TILES, SHEET_SCALE, GAP = 3, 0.5, 40
LUMA = np.array([0.299, 0.587, 0.114])


def luma(a):
    return a @ LUMA


def seam_weight(a):
    return 1 - np.clip((luma(a) - SEAM_DARK) / SEAM_SOFT, 0, 1)


def heal_keeping_joints(a):
    joint = seam_weight(a)[..., None]
    return a * joint + heal(a) * (1 - joint)


def heal_both_axes(a):
    a = heal_keeping_joints(a)
    return np.transpose(heal_keeping_joints(np.transpose(a, (1, 0, 2))), (1, 0, 2))


def pull_slab_tone(a):
    lum = luma(a)
    weight = np.clip((lum - SEAM_DARK) / SEAM_SOFT, 0, 1)
    smooth = nd.gaussian_filter(lum * weight, SLAB_SIGMA, mode='wrap') / np.maximum(nd.gaussian_filter(weight, SLAB_SIGMA, mode='wrap'), 1e-3)
    mean = (smooth * weight).sum() / weight.sum()
    factor = (mean + (1 - TONE_PULL) * (smooth - mean)) / np.maximum(smooth, 1)
    return a * (1 + weight * (factor - 1))[..., None]


def drop_saturation(a):
    lum = luma(a)[..., None]
    return lum + (1 - SAT_DROP) * (a - lum)


def seam_stats(a):
    def edge_over_inner(x):
        return float(np.abs(x[0] - x[-1]).mean() / np.abs(x[1:-1] - x[2:]).mean())
    return edge_over_inner(a), edge_over_inner(np.transpose(a, (1, 0, 2)))


def tiled(a):
    return np.tile(a, (TILES, TILES, 1))


def before_after_sheet(before, after):
    pair = [Image.fromarray(tiled(x).clip(0, 255).astype(np.uint8)) for x in (before, after)]
    w, h = (int(v * SHEET_SCALE) for v in pair[0].size)
    sheet = Image.new('RGB', (2 * w + GAP, h), (0, 0, 0))
    for i, im in enumerate(pair):
        sheet.paste(im.resize((w, h), Image.BOX), (i * (w + GAP), 0))
    sheet.save(SHEET)


def seam_mask(a):
    return luma(a) < SEAM_DARK + SEAM_SOFT


def main():
    if not os.path.exists(OLD):
        shutil.copy(SRC, OLD)
    before = np.array(Image.open(OLD).convert('RGB')).astype(float)
    after = drop_saturation(pull_slab_tone(heal_both_axes(before)))
    after = after.clip(0, 255).round()
    Image.fromarray(after.astype(np.uint8)).save(SRC)
    before_after_sheet(before, after)
    inner = (slice(SEAM_BAND, -SEAM_BAND),) * 2
    a, b = seam_mask(before)[inner], seam_mask(after)[inner]
    print(f'size {before.shape[:2]} -> {after.shape[:2]}')
    print('wrap-edge diff over inner diff (x, y) before', *(f'{v:.2f}' for v in seam_stats(before)), 'after', *(f'{v:.2f}' for v in seam_stats(after)))
    print(f'seam pixels {a.mean():.3f} -> {b.mean():.3f}, same-place share {(a & b).sum() / max(a.sum(), 1):.3f}')
    lum_b, lum_a = luma(before), luma(after)
    print(f'mean luma {lum_b.mean():.1f} -> {lum_a.mean():.1f}, std {lum_b.std():.1f} -> {lum_a.std():.1f}')
    sat = lambda x: float((x.max(-1) - x.min(-1)).mean() / np.maximum(x.max(-1), 1).mean())
    print(f'saturation {sat(before):.3f} -> {sat(after):.3f}')


if __name__ == '__main__':
    main()
