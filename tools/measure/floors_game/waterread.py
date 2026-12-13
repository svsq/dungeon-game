# python3 tools/measure/floors_game/waterread.py shot.png x0,y0,x1,y1 x0,y0,x1,y1 ...
# Mean value (HSV V, 0-255) and saturation of boxes of a frame: deep water against the floor beside it, does the water read as water.
import sys
from PIL import Image
im = Image.open(sys.argv[1]).convert('RGB')
for box in sys.argv[2:]:
    x0, y0, x1, y1 = map(int, box.split(','))
    px = list(im.crop((x0, y0, x1, y1)).convert('HSV').getdata())
    rgb = list(im.crop((x0, y0, x1, y1)).getdata())
    n = len(px)
    print(box, 'V %.0f S %.0f RGB %s' % (sum(p[2] for p in px) / n, sum(p[1] for p in px) / n, tuple(round(sum(c[i] for c in rgb) / n) for i in range(3))))
