"""Overviews of laid floors at the refs' cell size, for the geometry critic's eye.

python3 tools/measure/floors_fidelity/overview.py [maps.json] [--out frames/critic_floors_fidelity]
Per kind (redbrick, glacier, old, cave, magma) the first SEEDS_SHOWN seeds' floors: floor sand, shallow water teal, deep water and
pits blue, lava orange, the wall band (rock within WALL_UP cells of floor) brick red, rock further off black; rooms framed white. Also a
crop of a ref-sized window (the ref's 66×44 cells at 23 px) round the spawn, drawn at 23 px a cell like the refs' masks.
"""
import json, os, sys
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as ndi

ROOT = os.environ.get('ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
CELL, WALL_UP, SEEDS_SHOWN, WINDOW = 8, 2, 3, (66, 44)
COL = {'floor': (150, 135, 110), 'water': (40, 140, 140), 'deep': (30, 60, 150), 'lava': (230, 110, 20), 'band': (140, 40, 30), 'rock': (8, 8, 10)}


def draw(m, cell):
    g = np.array([int(c) for c in m['cells']]).reshape(m['H'], m['W'])
    openm = (g != 0) & (g != 4)
    band = ~openm & ndi.binary_dilation(openm, iterations=WALL_UP)
    img = np.zeros((m['H'], m['W'], 3), np.uint8); img[:] = COL['rock']; img[band] = COL['band']
    img[g == 1] = COL['floor']; img[g == 5] = COL['floor']; img[g == 3] = COL['lava']; img[g == 6] = COL['deep']
    for k in m['water']:
        img[k // m['W'], k % m['W']] = COL['water']
    im = Image.fromarray(img).resize((m['W'] * cell, m['H'] * cell), Image.NEAREST)
    return im, g


def main():
    out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else os.path.join(ROOT, 'frames/critic_floors_fidelity')
    args = [a for a in sys.argv[1:] if not a.startswith('--') and a != out]
    maps = json.load(open(args[0] if args else os.path.join(out, 'maps.json')))
    shown = {}
    for m in maps:
        if shown.get(m['kind'], 0) >= SEEDS_SHOWN or (m['kind'] in ('old',) and m['floor'] > 2) or (m['kind'] in ('redbrick', 'glacier') and m['floor'] not in (1, 3)):
            continue
        shown[m['kind']] = shown.get(m['kind'], 0) + 1
        im, g = draw(m, CELL)
        d = ImageDraw.Draw(im)
        for r in m['rooms']:
            d.rectangle([r['x'] * CELL, r['y'] * CELL, (r['x'] + r['w']) * CELL - 1, (r['y'] + r['h']) * CELL - 1], outline=(230, 230, 230))
        im.save(os.path.join(out, f"map_{m['kind']}_f{m['floor']}_s{m['seed']}.png"))
        wim, _ = draw(m, 23)
        sx, sy = m['spawn']; ww, wh = WINDOW
        x0 = min(max(0, sx - ww // 2), max(0, m['W'] - ww)); y0 = min(max(0, sy - wh // 2), max(0, m['H'] - wh))
        wim.crop((x0 * 23, y0 * 23, (x0 + ww) * 23, (y0 + wh) * 23)).save(os.path.join(out, f"win_{m['kind']}_f{m['floor']}_s{m['seed']}.png"))
    print('overview:', shown)


if __name__ == '__main__':
    main()
