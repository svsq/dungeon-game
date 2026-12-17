# post-fix of the glacier's ice-crack decals without regenerating them; rebuilds from art/old/ so it can be re-run
#   python3 tools/fix_icecrack_gl.py
# The concept's cracks are thin dark lines in the slab with rime caught on their upper lip; painted pale blue-white they read as
# glowing lightning over the floor. Every crack pixel goes to the dark crack colour, and the art pixel over a crack pixel, where it is
# clear, takes a fleck of rime in about every FROST_EVERY-th place along the crack.
import os, re, shutil

import numpy as np
from PIL import Image

NAMES = [f'dc_icecrack_gl_{k}' for k in 'abcd']
CRACK = (20, 28, 41)
FROST = (132, 149, 173)
FROST_EVERY = 3
ALPHA_CUT = 128
VIEW_PER_ART = 2
SIZES = 'live/sizes.js'


def decal_long(name):
    return int(re.search(rf'{name}: (\d+)', open(SIZES).read()).group(1))


def fix(name):
    src, old = f'art/gen/{name}.png', f'art/old/{name}.png'
    if not os.path.exists(old):
        shutil.copy(src, old)
    a = np.asarray(Image.open(old).convert('RGBA')).copy()
    crack = a[..., 3] >= ALPHA_CUT
    ys, xs = np.nonzero(crack)
    art = max(1, round((xs.max() - xs.min() + 1) / (decal_long(name) / VIEW_PER_ART)))
    out = np.zeros_like(a)
    out[crack] = (*CRACK, 255)
    lip = np.zeros_like(crack)
    lip[:-art] = crack[art:] & ~crack[:-art]
    cells = (np.arange(a.shape[1])[None, :] // art + np.arange(a.shape[0])[:, None] // art) % FROST_EVERY == 0
    out[lip & cells] = (*FROST, 255)
    Image.fromarray(out).save(src)
    print(f'{name}: art px {art} source px, {int(crack.sum())} crack px, {int((lip & cells).sum())} rime px')


if __name__ == '__main__':
    for n in NAMES:
        fix(n)
