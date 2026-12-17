# the opening of a door frame's painting: the transparent span between its jambs, from under its lintel at the far jamb down to the
# near jamb's foot, as fractions of the painting's width and height [x0, y0, x1, y1], the numbers data_looks.js doorArt keeps to fit the leaf in it
#   python3 tools/measure/door_opening.py live/assets/door_side_rb.png [...]
import sys
from PIL import Image

CLEAR = 32

def opening(path):
    im = Image.open(path).convert('RGBA'); W, H = im.size; a = im.getchannel('A').load(); cx = W // 2
    rows = []
    for y in range(H):
        if a[cx, y] >= CLEAR: continue
        xl = next((x for x in range(cx, -1, -1) if a[x, y] >= CLEAR), None); xr = next((x for x in range(cx, W) if a[x, y] >= CLEAR), None)
        if xl is not None and xr is not None: rows.append((y, xl + 1, xr))
    if not rows: return None
    mid = lambda v: sorted(v)[len(v) // 2]
    x0, x1 = mid([r[1] for r in rows]), mid([r[2] for r in rows])
    # an oblique frame's lintel slopes: the opening's top is under the lintel at its far (left) jamb, its foot the near (right) jamb's
    lid = next(y for y in range(H) if a[x0, y] >= CLEAR); y0 = next(y for y in range(lid, H) if a[x0, y] < CLEAR)
    y1 = max(y for y in range(H) if a[x1, y] >= CLEAR) + 1
    return [round(x0 / W, 3), round(y0 / H, 3), round(x1 / W, 3), round(y1 / H, 3)]

for p in sys.argv[1:]: print(p, opening(p))
