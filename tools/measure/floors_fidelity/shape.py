"""Floor shape metrics for the geometry critic: the same numbers for the game's maps (dumpmaps.cjs) and for the approved refs.

python3 tools/measure/floors_fidelity/shape.py [maps.json] [--out frames/critic_floors_fidelity]

A ref is read as a cell grid: the map is what is not the black void around it, cut into cells of REF_CELL px (the hero's 84 view px
against his height on the ref, 61 px, gives a 32 view px cell as 23 ref px); its floor is the map less the wall band (WALL_UP cells
below the void for the tall back walls, WALL_SIDE cells beside and above it for the side and front rims). The game's floor is every
cell that is not rock (floor, water, lava, pits, doors). Every number is per floor area or a share, so maps of other sizes compare.
Writes shape.json and, per ref, the cell masks over the picture (ref_mask_<name>.png) to check the reading by eye.
"""
import json, os, sys
import numpy as np
from PIL import Image
from scipy import ndimage as ndi

ROOT = os.environ.get('ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
REF_CELL = 23
VOID_LUMA = 22
WALL_UP, WALL_SIDE = 2, 1
NARROW_MAX, HALL_MIN = 3, 9
STRAIGHT_RUN_MIN, RAGGED_RUN_MAX = 5, 2
CRUMB_MAX, BIG_ISLAND_MIN = 4, 30
# rock this thin (cells across) between floors is drawn as solid masonry with no dark between: the brick maze
THIN_ROCK_MAX = 4
# a corridor cell: in a stretch NARROW_MAX wide at most and more than NECK_REACH cells off any stretch WIDE_MIN wide (a short neck
# between two halls is not a corridor)
WIDE_MIN, NECK_REACH = 7, 2
SCREEN = (60, 34)
# a cave ref's dark rock and water read as void by brightness, so its map is the silhouette with every enclosed hole filled
# (its water is open floor, as the game's water cells are); a built ref keeps its real black pockets between the halls
SMALL_HOLE_MAX = 6
REFS = {
    'ref_floor_redbrick': ('study/refs/ref_floor_redbrick.png', False),
    'ref_floor_glacier': ('study/refs/ref_floor_glacier.png', False),
    'ref_cave_water_v2': ('study/refs/ref_cave_water_camera_v2.png', True),
    'ref_cave_water': ('study/refs/ref_cave_water.png', True),
    'ref_cave_lava': ('study/refs/ref_cave_lava.png', True),
}
KINDS = ['redbrick', 'glacier', 'old', 'cave', 'magma']


def local_width(open_mask):
    """Width in cells of the widest disk-fitting stretch each open cell lies in (2r-1 for a disk of radius r)."""
    dist = ndi.distance_transform_edt(open_mask)
    width = np.zeros(open_mask.shape, int)
    for r in range(1, int(dist.max()) + 1):
        centres = dist >= r
        if not centres.any():
            break
        yy, xx = np.mgrid[-(r - 1):r, -(r - 1):r]
        disk = (xx * xx + yy * yy) <= (r - 1) * (r - 1) + 0.5
        covered = ndi.binary_dilation(centres, structure=disk) & open_mask
        width[covered] = 2 * r - 1
    return width


def edge_runs(open_mask):
    """Lengths of straight runs of the floor's edge, per side direction, and the corner count."""
    H, W = open_mask.shape
    pad = np.pad(open_mask, 1)
    runs = []
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        edge = pad[1:-1, 1:-1] & ~pad[1 + dy:H + 1 + dy, 1 + dx:W + 1 + dx]
        lines = edge if dy else edge.T
        for line in lines:
            n = 0
            for v in line:
                if v:
                    n += 1
                elif n:
                    runs.append(n); n = 0
            if n:
                runs.append(n)
    return runs


def corners(open_mask):
    pad = np.pad(open_mask, 1).astype(int)
    q = pad[:-1, :-1] + pad[1:, :-1] + pad[:-1, 1:] + pad[1:, 1:]
    return int(((q == 1) | (q == 3)).sum())


def metrics(open_mask):
    open_mask = open_mask.astype(bool)
    area = int(open_mask.sum())
    width = local_width(open_mask)
    w = width[open_mask]
    runs = edge_runs(open_mask)
    edges = sum(runs)
    halls_lab, n_halls = ndi.label(width >= HALL_MIN)
    hall_sizes = np.bincount(halls_lab.ravel())[1:] if n_halls else np.array([0])
    rect = []
    for i, sl in enumerate(ndi.find_objects(halls_lab), 1):
        if sl is None:
            continue
        part = halls_lab[sl] == i
        if part.sum() >= 40:
            rect.append(part.sum() / part.size)
    rock = ~open_mask
    lab, n = ndi.label(rock)
    border = set(np.unique(np.concatenate([lab[0], lab[-1], lab[:, 0], lab[:, -1]])))
    sizes = np.bincount(lab.ravel())
    islands = [int(sizes[i]) for i in range(1, n + 1) if i not in border]
    pad = np.pad(open_mask, 1).astype(int)
    nb = pad[:-2, 1:-1] + pad[2:, 1:-1] + pad[1:-1, :-2] + pad[1:-1, 2:]
    nubs = int((rock & (nb >= 3)).sum()) + int((open_mask & (nb <= 1)).sum())
    rock_w = local_width(np.pad(rock, THIN_ROCK_MAX + 1, constant_values=True))[THIN_ROCK_MAX + 1:-(THIN_ROCK_MAX + 1), THIN_ROCK_MAX + 1:-(THIN_ROCK_MAX + 1)]
    band = rock & ndi.binary_dilation(open_mask, iterations=WALL_UP)
    far = ndi.distance_transform_edt(~(width >= WIDE_MIN)) > NECK_REACH
    corridor = open_mask & (width <= NARROW_MAX) & far
    c_lab, c_n = ndi.label(corridor)
    c_sizes = np.bincount(c_lab.ravel())[1:] if c_n else np.array([0])
    k = 1000 / max(1, area)
    return {
        'one_wide_share': float((w == 1).mean()),
        'corridor_share': float(corridor.sum() / max(1, area)),
        'corridor_mean_cells': float(c_sizes.mean()),
        'corridors_per_1000': c_n * k,
        'wall_band_per_floor': float(band.sum() / max(1, area)),
        'thin_rock_share_of_band': float((rock_w[band] <= THIN_ROCK_MAX).mean()) if band.any() else 0.0,
        'area': area,
        'narrow_share': float((w <= NARROW_MAX).mean()),
        'mid_share': float(((w > NARROW_MAX) & (w < HALL_MIN)).mean()),
        'hall_share': float((w >= HALL_MIN).mean()),
        'width_median': float(np.median(w)),
        'width_p90': float(np.percentile(w, 90)),
        'halls_per_1000': n_halls * k,
        'hall_mean_cells': float(hall_sizes.mean()) if n_halls else 0.0,
        'hall_rectangularity': float(np.mean(rect)) if rect else 0.0,
        'edges_per_100': 100 * edges / max(1, area),
        'straight_share': sum(r for r in runs if r >= STRAIGHT_RUN_MIN) / max(1, edges),
        'ragged_share': sum(r for r in runs if r <= RAGGED_RUN_MAX) / max(1, edges),
        'run_mean': edges / max(1, len(runs)),
        'corners_per_100_edges': 100 * corners(open_mask) / max(1, edges),
        'crumbs_per_1000': sum(1 for s in islands if s <= CRUMB_MAX) * k,
        'islands_mid_per_1000': sum(1 for s in islands if CRUMB_MAX < s < BIG_ISLAND_MIN) * k,
        'loops_big_per_1000': sum(1 for s in islands if s >= BIG_ISLAND_MIN) * k,
        'nubs_per_100_edges': 100 * nubs / max(1, edges),
    }


def screen_share(open_mask):
    """Mean share of floor in a SCREEN window centred on every 3rd floor cell, held inside the map."""
    H, W = open_mask.shape
    sw, sh = SCREEN
    ys, xs = np.nonzero(open_mask)
    vals = []
    for y, x in list(zip(ys, xs))[::3]:
        x0 = min(max(0, x - sw // 2), max(0, W - sw)); y0 = min(max(0, y - sh // 2), max(0, H - sh))
        vals.append(open_mask[y0:y0 + sh, x0:x0 + sw].mean())
    return float(np.mean(vals)) if vals else 0.0


def ref_masks(name, file, cave, out):
    im = Image.open(os.path.join(ROOT, file)).convert('RGB')
    a = np.asarray(im).astype(float)
    luma = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
    H, W = luma.shape[0] // REF_CELL, luma.shape[1] // REF_CELL
    cells = (luma[:H * REF_CELL, :W * REF_CELL] > VOID_LUMA).reshape(H, REF_CELL, W, REF_CELL).mean(axis=(1, 3)) >= 0.5
    if cave:
        cells = ndi.binary_fill_holes(ndi.binary_closing(cells, iterations=2))
    else:
        holes = ndi.binary_fill_holes(cells) & ~cells
        lab_h, n_h = ndi.label(holes)
        small = np.bincount(lab_h.ravel()) <= SMALL_HOLE_MAX
        small[0] = False
        cells = cells | small[lab_h]
    lab, n = ndi.label(cells)
    if n:
        big = np.argmax(np.bincount(lab.ravel())[1:]) + 1
        cells = lab == big
    void = ~cells
    near = np.zeros_like(cells)
    for dy in range(1, WALL_UP + 1):
        near[dy:] |= void[:-dy]
    for d in range(1, WALL_SIDE + 1):
        near[:, d:] |= void[:, :-d]; near[:, :-d] |= void[:, d:]; near[:-d] |= void[d:]
    floor = cells & ~near
    over = np.asarray(im).copy()
    for y in range(H):
        for x in range(W):
            c = (0, 200, 0) if floor[y, x] else (200, 0, 0) if cells[y, x] else None
            if c:
                blk = over[y * REF_CELL:(y + 1) * REF_CELL, x * REF_CELL:(x + 1) * REF_CELL]
                blk[:] = (blk * 0.6 + np.array(c) * 0.4).astype(np.uint8)
    Image.fromarray(over).save(os.path.join(out, f'ref_mask_{name}.png'))
    return cells, floor


def fmt(v):
    return f'{v:.2f}' if abs(v) < 10 else f'{v:.1f}'


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    out = sys.argv[sys.argv.index('--out') + 1] if '--out' in sys.argv else os.path.join(ROOT, 'frames/critic_floors_fidelity')
    if '--out' in sys.argv:
        args = [a for a in args if a != out]
    maps = json.load(open(args[0] if args else os.path.join(out, 'maps.json')))
    rows = {}
    for kind in KINDS:
        per = []
        for m in maps:
            if m['kind'] != kind:
                continue
            grid = np.array([int(c) for c in m['cells']]).reshape(m['H'], m['W'])
            open_mask = (grid != 0) & (grid != 4)
            r = metrics(open_mask); r['screen_floor_share'] = screen_share(open_mask)
            r['rooms_per_1000'] = len(m['rooms']) * 1000 / max(1, r['area'])
            in_box = np.zeros_like(open_mask)
            for q in m['rooms']:
                in_box[q['y']:q['y'] + q['h'], q['x']:q['x'] + q['w']] = True
            r['floor_outside_room_boxes'] = float((open_mask & ~in_box).sum() / max(1, open_mask.sum()))
            r['room_box_fill'] = float(np.mean([open_mask[q['y']:q['y'] + q['h'], q['x']:q['x'] + q['w']].mean() for q in m['rooms']]))
            pits = set(m['pits'])
            r['water_cells'] = len(m['water']) + sum(1 for k, c in enumerate(m['cells']) if c == '6' and k not in pits)
            r['crossings'] = sum(1 for c in m.get('crossings', []) if not c['rift'])
            per.append(r)
        if per:
            rows[kind] = {k: float(np.mean([p[k] for p in per])) for k in per[0]} | {'n': len(per)}
    for name, (file, cave) in REFS.items():
        cells, floor = ref_masks(name, file, cave, out)
        r = metrics(floor); r['screen_floor_share'] = float(floor.mean()); r['map_share_of_frame'] = float(cells.mean()); r['n'] = 1
        rm = metrics(cells)
        r['outline_straight_share'] = rm['straight_share']; r['outline_corners_per_100_edges'] = rm['corners_per_100_edges']; r['outline_ragged_share'] = rm['ragged_share']
        rows[name] = r
    json.dump(rows, open(os.path.join(out, 'shape.json'), 'w'), indent=1)
    keys = [k for k in rows['redbrick'] if k != 'n'] + ['outline_straight_share', 'outline_ragged_share', 'outline_corners_per_100_edges']
    cols = list(rows)
    print('metric'.ljust(30) + ''.join(c[:16].rjust(17) for c in cols))
    for k in keys:
        print(k.ljust(30) + ''.join((fmt(rows[c][k]) if k in rows[c] else '-').rjust(17) for c in cols))


if __name__ == '__main__':
    main()
