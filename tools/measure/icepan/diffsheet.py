# python3 tools/measure/icepan/diffsheet.py DIR NAME CAMX CAMY OUT — icepan.mjs --walk frames of DIR, three consecutive pairs, the art
# pixels that changed in world place marked red over the later frame
import sys
from PIL import Image, ImageChops
d, name, cx, cy, out = sys.argv[1], sys.argv[2], int(sys.argv[3]), int(sys.argv[4]), sys.argv[5]
box = (1030, 1080, 1330, 1260)
ims = [Image.open(f'{d}/{name}_x_{i}.png').convert('RGB').crop((box[0] - cx - 2 * i, box[1] - cy, box[2] - cx - 2 * i, box[3] - cy)) for i in range(6)]
rows = []
for i in (1, 2, 5):
    m = ImageChops.difference(ims[i], ims[i - 1]).convert('L').point(lambda v: 255 if v > 20 else 0)
    f = ims[i].copy(); f.paste(Image.new('RGB', f.size, (255, 0, 0)), mask=m); rows.append(f)
w, h = rows[0].size; o = Image.new('RGB', (w, h * 3 + 8))
for j, f in enumerate(rows): o.paste(f, (0, j * (h + 4)))
o.resize((o.width * 3, o.height * 3), Image.NEAREST).save(out)
