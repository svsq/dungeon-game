"""How much a look's floors differ from seed to seed: the overlap of their floor masks and the spread of their shape numbers.

python3 tools/measure/floors_fidelity/variety.py [maps.json]

Overlap: for each pair of floors of one look and one floor number (same map size), the share of floor they hold in common over the floor
either holds (IoU), raw and at the best shift within SHIFT cells (a plan moved a few cells is the same plan). A plan drawn from a few
fixed slots reads high even when the halls' forms change. Spread: the coefficient of variation over the seeds of shape.py's numbers
that a player sees (hall share, mean hall, straight edge, halls and chambers on the floor) and the share of floors whose quadrants all
hold floor (halls packed into the whole box, against a plan that leaves a corner or a side empty as the refs do).
"""
import itertools, json, os, sys
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import shape  # noqa: E402

SHIFT = 3
QUADRANT_EMPTY_MAX = 0.12
LOOKS = ('redbrick', 'glacier', 'cave', 'old')
SPREAD = ('hall_share', 'hall_mean_cells', 'straight_share', 'halls_per_1000', 'screen_floor_share')


def open_mask(m):
    grid = np.array([int(c) for c in m['cells']]).reshape(m['H'], m['W'])
    return (grid != 0) & (grid != 4)


def iou(a, b):
    return (a & b).sum() / max(1, (a | b).sum())


def best_iou(a, b):
    best = 0.0
    for dy in range(-SHIFT, SHIFT + 1):
        for dx in range(-SHIFT, SHIFT + 1):
            best = max(best, iou(a, np.roll(np.roll(b, dy, 0), dx, 1)))
    return best


def quadrants_full(mask):
    ys, xs = np.nonzero(mask)
    y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
    box = mask[y0:y1, x0:x1]
    h, w = box.shape
    quads = [box[:h // 2, :w // 2], box[:h // 2, w // 2:], box[h // 2:, :w // 2], box[h // 2:, w // 2:]]
    return min(q.mean() for q in quads) > QUADRANT_EMPTY_MAX


def ref_quadrants():
    out = {}
    for name, (file, cave) in shape.REFS.items():
        cells, _ = shape.ref_masks(name, file, cave, os.environ.get('TMPDIR', '/tmp'))
        out[name] = quadrants_full(cells)
    return out


def main():
    maps = json.load(open(sys.argv[1] if len(sys.argv) > 1 else 'frames/critic_floors_fidelity_r3/s40/maps.json'))
    print('look      floors  IoU raw  IoU shifted  quadrants full  ' + '  '.join(f'cv {k}' for k in SPREAD))
    for look in LOOKS:
        mine = [m for m in maps if m['kind'] == look]
        if not mine:
            continue
        raw, shifted = [], []
        for f in sorted({m['floor'] for m in mine}):
            group = [open_mask(m) for m in mine if m['floor'] == f][:20]
            for a, b in itertools.combinations(group, 2):
                if a.shape == b.shape:
                    raw.append(iou(a, b)); shifted.append(best_iou(a, b))
        rows = [shape.metrics(open_mask(m)) | {'screen_floor_share': shape.screen_share(open_mask(m))} for m in mine]
        cv = [np.std([r[k] for r in rows]) / max(1e-9, np.mean([r[k] for r in rows])) for k in SPREAD]
        full = np.mean([quadrants_full(open_mask(m)) for m in mine])
        print(f'{look:9} {len(mine):6}  {np.mean(raw) if raw else 0:7.2f}  {np.mean(shifted) if shifted else 0:11.2f}  {full:14.2f}  ' + '  '.join(f'{v:{len(k) + 3}.2f}' for k, v in zip(SPREAD, cv)))
    print('refs, quadrants full:', ref_quadrants())


if __name__ == '__main__':
    main()
