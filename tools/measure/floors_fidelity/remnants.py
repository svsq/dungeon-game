"""The open shape remnants of the looks' cave geometry, per look against the refs' masks.

python3 tools/measure/floors_fidelity/remnants.py [maps.json]

- bars: narrow ways (shape.py's corridor cells) that are straight bars: a piece whose box is at most BAR_THICK cells across, at least
  BAR_LONG long and filled to BAR_FILL, the ruled 2-wide passage to a door chamber or a neck. Per floor and their share of the way cells.
- pits: each pit's cells against its box (1.0: a plain rectangle) and the share of pits that are plain rectangles.
- steps: the share of the floor's edge in runs of exactly one cell between two turns, a stair-step outline, against the refs.
- aspect: long side over short side of the box of each hall piece (floor WIDE_MIN wide and more, PIECE_MIN cells and more): the refs'
  halls are long galleries, a floor of round blobs reads near 1.
- silhouette: the floor and its wall band over the box they span; a map packed into its rectangle reads high.
"""
import json, os, sys
import numpy as np
from scipy import ndimage as ndi

sys.path.insert(0, os.path.dirname(__file__))
import shape  # noqa: E402

BAR_THICK, BAR_LONG, BAR_FILL = 3, 4, 0.85
PIECE_MIN = 40
LOOKS = ('redbrick', 'glacier')


def corridor(open_mask):
    width = shape.local_width(open_mask)
    far = ndi.distance_transform_edt(~(width >= shape.WIDE_MIN)) > shape.NECK_REACH
    return open_mask & (width <= shape.NARROW_MAX) & far


def bars(open_mask):
    lab, n = ndi.label(corridor(open_mask))
    count, cells, total = 0, 0, int((lab > 0).sum())
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        part = lab[sl] == i
        h, w = part.shape
        if min(h, w) <= BAR_THICK and max(h, w) >= BAR_LONG and part.mean() >= BAR_FILL:
            count += 1; cells += int(part.sum())
    return count, cells / max(1, total)


def step_share(open_mask):
    runs = shape.edge_runs(open_mask)
    return sum(r for r in runs if r == 1) / max(1, sum(runs))


def aspects(open_mask):
    lab, _ = ndi.label(shape.local_width(open_mask) >= shape.WIDE_MIN)
    out = []
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        part = lab[sl] == i
        if part.sum() >= PIECE_MIN:
            out.append(max(part.shape) / min(part.shape))
    return out


def silhouette(cells):
    ys, xs = np.nonzero(cells)
    return float(cells[ys.min():ys.max() + 1, xs.min():xs.max() + 1].mean())


def pit_fills(m):
    if not m['pits']:
        return []
    g = np.zeros(m['H'] * m['W'], bool); g[m['pits']] = True
    lab, _ = ndi.label(g.reshape(m['H'], m['W']))
    return [float((lab[sl] == i).mean()) for i, sl in enumerate(ndi.find_objects(lab), 1) if sl is not None]


def main():
    maps = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'frames/critic_floors_fidelity_r3/s40/maps.json'))
    print('look        bars/floor  bar share of ways  one-cell edge runs  pits/floor  pit fill  plain-rectangle pits  hall aspect  silhouette')
    for look in LOOKS:
        mine = [m for m in maps if m['kind'] == look]
        rows = []
        fills, asp = [], []
        for m in mine:
            grid = np.array([int(c) for c in m['cells']]).reshape(m['H'], m['W'])
            om = (grid != 0) & (grid != 4)
            asp += aspects(om)
            rows.append((*bars(om), step_share(om), silhouette(ndi.binary_dilation(om, iterations=1))))
            fills += pit_fills(m)
        r = np.mean(rows, axis=0)
        print(f'{look:10} {r[0]:11.2f}  {r[1]:17.2f}  {r[2]:18.2f}  {len(fills) / len(mine):10.2f}  {np.mean(fills) if fills else 0:8.2f}  {np.mean([f >= 0.999 for f in fills]) if fills else 0:20.2f}  {np.median(asp):11.2f}  {r[3]:10.2f}')
    for name, (file, cave) in shape.REFS.items():
        if cave:
            continue
        cells, floor = shape.ref_masks(name, file, cave, os.environ.get('TMPDIR', '/tmp'))
        b = bars(floor)
        print(f'{name:22} bars {b[0]}  bar share {b[1]:.2f}  one-cell edge runs {step_share(floor):.2f}  hall aspect {np.median(aspects(floor)):.2f} {sorted(round(a, 1) for a in aspects(floor))}  silhouette {silhouette(cells):.2f}')


if __name__ == '__main__':
    main()
