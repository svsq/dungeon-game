"""How a floor's halls hang together, the same numbers for the game's maps (dumpmaps.cjs) and the refs' masks (shape.py's reading).

python3 tools/measure/floors_fidelity/plan.py [maps.json] [--out frames/critic_floors_fidelity_r2]

For each width k in MERGE_WIDTHS: the floor's stretches k cells wide and more (shape.local_width), how many separate pieces they make
and the share of the floor the biggest holds. Halls opened to each other by mouths k wide or wider are one piece at k: a ref whose halls
merge wide reads 1–2 pieces at 5, a floor of halls on narrow necks reads one piece a hall. Also, per look, the spread of halls and
chambers per floor (the map's rooms) and of the halls' forms. Writes plan.json.
"""
import json, os, sys
from collections import Counter
import numpy as np
from scipy import ndimage as ndi
from scipy.spatial import ConvexHull

sys.path.insert(0, os.path.dirname(__file__))
import shape  # noqa: E402

MERGE_WIDTHS = (3, 5, 7, 9)
PIECE_MIN = 20
# a hall's solidity (its cells over its convex hull's): a smooth oval reads near 1, a hall with bays and rock tongues lower
SOLID_WIDTH, SOLID_MIN = 7, 40
LOOKS = ('redbrick', 'glacier')


def merge_profile(open_mask):
    width = shape.local_width(open_mask)
    area = max(1, int(open_mask.sum()))
    out = {}
    for k in MERGE_WIDTHS:
        lab, n = ndi.label(width >= k)
        sizes = np.bincount(lab.ravel())[1:] if n else np.array([0])
        out[f'pieces_w{k}'] = int((sizes >= PIECE_MIN).sum())
        out[f'biggest_w{k}'] = float(sizes.max() / area)
    out['hall_solidity'] = solidity(open_mask, width)
    return out


def solidity(open_mask, width):
    # a hall is the floor its wide middle reaches: the stretch SOLID_WIDTH wide grown back by its own radius
    core, _ = ndi.label(width >= SOLID_WIDTH)
    halls, _ = ndi.label(ndi.binary_dilation(core > 0, iterations=SOLID_WIDTH // 2) & open_mask)
    vals = []
    for i, sl in enumerate(ndi.find_objects(halls), 1):
        part = halls[sl] == i
        if part.sum() < SOLID_MIN:
            continue
        ys, xs = np.nonzero(part)
        pts = np.concatenate([np.stack([xs + dx, ys + dy], 1) for dx in (0, 1) for dy in (0, 1)])
        vals.append(part.sum() / ConvexHull(pts).volume)
    return float(np.mean(vals)) if vals else 0.0


def main():
    out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else os.path.join(shape.ROOT, 'frames/critic_floors_fidelity_r2')
    args = [a for a in sys.argv[1:] if not a.startswith('--') and a != out]
    maps = json.load(open(args[0] if args else os.path.join(out, 'maps.json')))
    rows, spread = {}, {}
    for kind in shape.KINDS:
        per = []
        for m in (m for m in maps if m['kind'] == kind):
            grid = np.array([int(c) for c in m['cells']]).reshape(m['H'], m['W'])
            per.append(merge_profile((grid != 0) & (grid != 4)))
            if kind in LOOKS:
                s = spread.setdefault(kind, {'halls': Counter(), 'chambers': Counter(), 'forms': Counter(), 'size': Counter()})
                rooms = [r for r in m['rooms'] if r['type'] != 'secret']
                chambers = [r for r in rooms if r.get('chamber')]
                s['halls'][len(rooms) - len(chambers)] += 1; s['chambers'][len(chambers)] += 1; s['size'][f"{m['W']}x{m['H']}"] += 1
                for r in rooms:
                    s['forms'][str(r['form'])] += 1
        if per:
            rows[kind] = {k: float(np.mean([p[k] for p in per])) for k in per[0]}
    for name, (file, cave) in shape.REFS.items():
        _, floor = shape.ref_masks(name, file, cave, out)
        rows[name] = merge_profile(floor)
    json.dump({'merge': rows, 'spread': {k: {a: dict(sorted(c.items())) for a, c in v.items()} for k, v in spread.items()}}, open(os.path.join(out, 'plan.json'), 'w'), indent=1)
    cols = list(rows)
    print('metric'.ljust(14) + ''.join(c[:16].rjust(17) for c in cols))
    for k in rows[cols[0]]:
        print(k.ljust(14) + ''.join(shape.fmt(rows[c][k]).rjust(17) for c in cols))
    for kind, s in spread.items():
        print(kind, {a: dict(sorted(c.items())) for a, c in s.items()})


if __name__ == '__main__':
    main()
