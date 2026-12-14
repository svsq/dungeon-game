# TASKS 128: the trap spikes drawn on the art grid (saved ×8). A generated spike shrunk to 5–7 art px wide came out a smooth
# cone with no outline; at this size every pixel is a decision, so they are placed by hand: a stepped pyramid, lit left face,
# dark right face, a light tip and a 1-px ink outline. The glacier's are ice teeth: the same pyramid in its teal ice ramp
# (style bible, glacier block), no blood
import numpy as np; from PIL import Image
BLOOD = (115, 20, 13)
STEEL = dict(ink=(20, 18, 26), tip=(238, 214, 138), lit=(176, 172, 168), mid=(112, 110, 120), dark=(58, 56, 72))
ICE = dict(ink=(11, 19, 33), tip=(193, 223, 233), lit=(148, 198, 215), mid=(71, 126, 148), dark=(45, 108, 146))

def spike(w, h, name, blood, pal):
    c = w // 2; a = np.zeros((h, w, 4), np.uint8)
    for y in range(h):
        hw = round(y * (c - 1) / (h - 2)) if y < h - 1 else c - 1
        for x in range(c - hw - 1, c + hw + 2):
            col = pal['ink'] if abs(x - c) > hw or y == h - 1 else pal['tip'] if y < 3 and x <= c else pal['lit'] if x < c else pal['mid'] if x == c else pal['dark']
            a[y, x] = (*col, 255)
    for (x, y) in blood: a[y, x, :3] = BLOOD
    # the tip pixel gets its own outline above it, so it doesn't fade into a lit floor
    top = np.zeros((1, w, 4), np.uint8); top[0, c] = (*pal['ink'], 255); a = np.vstack([top, a])
    Image.fromarray(a).resize((w * 8, (h + 1) * 8), Image.NEAREST).save(f'art/gen/{name}.png'); print(name, w, h + 1)

spike(7, 11, 'trap_spike', [(4, 4), (4, 5)], STEEL)
spike(5, 8, 'trap_spike_s', [(2, 4)], STEEL)
spike(7, 11, 'trap_spike_gl', [], ICE)
spike(5, 8, 'trap_spike_s_gl', [], ICE)
