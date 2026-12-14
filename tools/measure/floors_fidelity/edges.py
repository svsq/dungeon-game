"""Where a look's straight floor edge lies: the share of the edge in straight runs (shape.py's), split by what the run borders.

python3 tools/measure/floors_fidelity/edges.py [maps.json]

An edge run belongs to a room when it lies within NEAR cells of the room's box: the shop, a chamber left square (no form), a hall
(form cut), or the ways and rock between boxes. Prints per look the share of all edge cells each part holds and its own straight share,
so a straight edge read off the whole floor is traced to its source.
"""
import json, os, sys
from collections import defaultdict
import numpy as np

sys.path.insert(0, os.path.dirname(__file__))
import shape  # noqa: E402

NEAR = 1
LOOKS = ('redbrick', 'glacier')


def part_of(m):
    grid = np.full((m['H'], m['W']), 'ways', dtype=object)
    order = sorted(m['rooms'], key=lambda r: 0 if r['form'] is not None else 1)
    for r in order:
        tag = 'shop' if r['type'] == 'shop' else 'secret' if r['type'] == 'secret' else 'square chamber' if r['form'] is None else 'chamber' if r.get('chamber') else 'hall'
        grid[max(0, r['y'] - NEAR):r['y'] + r['h'] + NEAR, max(0, r['x'] - NEAR):r['x'] + r['w'] + NEAR] = tag
    return grid


def runs_with_cells(open_mask):
    H, W = open_mask.shape
    pad = np.pad(open_mask, 1)
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        edge = pad[1:-1, 1:-1] & ~pad[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx]
        lines = edge if dy else edge.T
        for i, line in enumerate(lines):
            run = []
            for j, v in enumerate(list(line) + [False]):
                if v:
                    run.append((i, j) if dy else (j, i))
                elif run:
                    yield run
                    run = []


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(shape.ROOT, 'frames/critic_floors_fidelity_r2/maps.json')
    maps = json.load(open(path))
    for kind in LOOKS:
        total, straight = defaultdict(int), defaultdict(int)
        for m in (m for m in maps if m['kind'] == kind):
            grid = np.array([int(c) for c in m['cells']]).reshape(m['H'], m['W'])
            parts = part_of(m)
            for run in runs_with_cells((grid != 0) & (grid != 4)):
                for y, x in run:
                    total[parts[y, x]] += 1
                    if len(run) >= shape.STRAIGHT_RUN_MIN:
                        straight[parts[y, x]] += 1
        all_edges, all_straight = sum(total.values()), sum(straight.values())
        print(f'{kind}: straight share {all_straight / all_edges:.3f}')
        for part in sorted(total, key=lambda p: -total[p]):
            print(f'  {part:15s} edge {total[part] / all_edges:.2f}  own straight {straight[part] / total[part]:.2f}  of all straight {straight[part] / max(1, all_straight):.2f}')
        rest = sum(v for p, v in straight.items() if p not in ('shop', 'square chamber', 'secret'))
        rest_edges = sum(v for p, v in total.items() if p not in ('shop', 'square chamber', 'secret'))
        print(f'  without shop, square chambers, secrets: straight share {rest / max(1, rest_edges):.3f}')


if __name__ == '__main__':
    main()
