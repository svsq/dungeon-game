#!/usr/bin/env python3
"""The looks' concept frames against the game's frames as pictures, read the same way at the picture's own pixels (no cell grid laid
over a concept: a grid turns its slanted walls into the most ragged staircase there is, and the walls' direction is what is measured).

    python3 tools/measure/floors_geometry/silhouette.py [--shots frames/geometry_r1/shots] [--out frames/geometry_r1]

Reads the two concept frames and the HUD-less frames of shots.js (`*_wide.png` for the map's silhouette, `*_ref.png` for the colour
and the light). Every length is in cells: a picture's px per cell is the game's TILE scaled by its hero's height
over the game's (SIZES.hero), so the red brick concept is 22.9 px a cell and the glacier's 31.2 (their heroes stand 60 and 82 px).

Silhouette (the map is what is not the void around it):
  fill, solidity     the map's share of its bounding box and of its convex hull
  pockets            void enclosed by the map (PIECE_MIN cells and more): how many, and their share of the hull
  outline            the outline's length by the direction of its normal at two scales: FINE (the wall as it is drawn, block by block) and
                     COARSE (the way a room's side runs). The share within AXIS_DEG of a row or a column is reported, and at COARSE
                     its split by side (the map's outer edge, a pocket's inner one) and way (level, upright, slanted).
  axis runs          the straight row and column stretches of the outline, in cells: the share of the outline in stretches of a cell and more
  rooms              the blobs left by opening the map with a disk across each of ROOM_DISKS cells (walls included): how many pieces the
                     map falls into, the pieces' width and height in cells, and how many game screens the widest takes. A map whose
                     halls open into each other by wide mouths stays one piece where a concept's rooms part.
Picture (inside the map, HUD-less):
  hue shares         red, orange, khaki, cold: the map's pixels by hue (grey and near-black left out)
  luma               p10, p50, p90, p99 and the pooled-light ratio p99 / p50
  band, interior     the map within BAND_CELLS of the void (mostly wall) and INTERIOR_CELLS and more from it (mostly floor): each one's
                     median hue, saturation and luma, and the hue's spread (p10 to p90) on the floor
Writes silhouette.json, per picture its mask over it (mask_<name>.png) to check the reading by eye and its outline drawn by the
way it runs at the coarse scale (axes_<name>.png: along a row or a column, or on a slant), and per look the concept beside
the first game floor at one size of cell (samescale_<look>.png).
"""
import glob
import json
import os
import sys

import numpy as np
from PIL import Image
from scipy import ndimage as ndi
from scipy.spatial import ConvexHull

ROOT = os.environ.get('ROOT') or os.path.abspath(os.path.join(os.path.dirname(__file__), '../../..'))
TILE, HERO_VIEW, VIEW = 32, 84, (1920, 1080)
REFS = {'redbrick': ('study/refs/ref_floor_redbrick.png', 60), 'glacier': ('study/refs/ref_floor_glacier.png', 82)}
WIDE_ZOOM, REF_ZOOM = 0.5, {'redbrick': 0.75, 'glacier': 1}
# the common grid every mask is brought to before it is measured
WORK = 16
VOID_LUMA = {'ref': 9, 'game': 14}
SPECK_CELLS, PIECE_MIN = 4, 2
FINE, COARSE, AXIS_DEG = 0.3, 1.5, 15
ROOM_DISKS = (6, 8, 10)
ROOM_MIN_CELLS = 30
BAND_CELLS, INTERIOR_CELLS = 1.2, 2.5
GREY_SAT, DARK_VAL = 0.18, 0.12
# the outline sheet (axes_<name>.png): the line's width in working px and its colours
AXES_LINE, AXES_FLOOR, AXES_VOID, AXES_ALONG, AXES_SLANTED = 5, (70, 70, 70), (10, 10, 20), (255, 60, 40), (60, 230, 90)
HUES = {'red': (345, 18), 'orange': (18, 32), 'khaki': (32, 70), 'cold': (150, 280)}


def luma_of(rgb):
    return 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]


def disk(radius):
    r = int(np.ceil(radius))
    yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
    return (xx * xx + yy * yy) <= radius * radius


def map_mask(rgb, px_per_cell, kind):
    """The map against the void, at the picture's own pixels: dark crumbs inside it closed, specks in the void dropped."""
    mask = luma_of(rgb) > VOID_LUMA[kind]
    mask = ndi.binary_closing(mask, structure=disk(0.2 * px_per_cell), border_value=0)
    lab, n = ndi.label(~mask)
    sizes = np.bincount(lab.ravel())
    small = np.isin(lab, [i for i in range(1, n + 1) if sizes[i] < PIECE_MIN * px_per_cell ** 2])
    mask |= small
    lab, n = ndi.label(mask)
    sizes = np.bincount(lab.ravel())
    return np.isin(lab, [i for i in range(1, n + 1) if sizes[i] >= SPECK_CELLS * px_per_cell ** 2])


def to_work(mask, px_per_cell):
    h, w = mask.shape
    size = (round(w * WORK / px_per_cell), round(h * WORK / px_per_cell))
    return np.asarray(Image.fromarray((mask * 255).astype(np.uint8)).resize(size, Image.BILINEAR)) > 127


def outline_along_axes(mask, sigma_cells):
    """The outline's pixels and, for each, whether its normal lies along a row or a column at one smoothing scale."""
    soft = ndi.gaussian_filter(mask.astype(float), sigma_cells * WORK)
    gy, gx = np.gradient(soft)
    edge = mask & ~ndi.binary_erosion(mask)
    angle = np.degrees(np.arctan2(np.abs(gy[edge]), np.abs(gx[edge])))
    return edge, np.minimum(angle, 90 - angle) <= AXIS_DEG


def outline_directions(mask, sigma_cells):
    """Share of the outline whose normal lies along a row or a column, at one smoothing scale."""
    return float(outline_along_axes(mask, sigma_cells)[1].mean())


def outline_sides(mask, sigma_cells):
    """The outline's shares by where it runs and how, at one smoothing scale: the map's outer edge or a pocket's (inner), and
    level (along a row), upright (along a column) or slanted."""
    soft = ndi.gaussian_filter(mask.astype(float), sigma_cells * WORK)
    gy, gx = np.gradient(soft)
    edge = mask & ~ndi.binary_erosion(mask)
    angle = np.degrees(np.arctan2(np.abs(gy), np.abs(gx)))
    outer = edge & ~ndi.binary_erosion(ndi.binary_fill_holes(mask))
    ways = {'level': angle >= 90 - AXIS_DEG, 'upright': angle <= AXIS_DEG}
    ways['slanted'] = ~ways['level'] & ~ways['upright']
    return {f'{side}_{way}_share': float((where & along).sum() / edge.sum())
            for side, where in (('outer', outer), ('inner', edge & ~outer)) for way, along in ways.items()}


def save_axes(work_mask, path):
    """The outline at the working grid, drawn by the way it runs at the coarse scale: along a row or a column, or on a slant."""
    edge, along = outline_along_axes(work_mask, COARSE)
    marks = np.zeros(work_mask.shape, dtype=np.uint8)
    marks[edge] = np.where(along, 1, 2)
    marks = ndi.maximum_filter(marks, size=AXES_LINE)
    over = np.where(work_mask[..., None], np.array(AXES_FLOOR), np.array(AXES_VOID)).astype(np.uint8)
    over[marks == 1] = AXES_ALONG
    over[marks == 2] = AXES_SLANTED
    Image.fromarray(over).save(path)


def axis_runs(mask):
    """The outline's straight stretches along rows and columns, in cells."""
    pad = np.pad(mask, 1)
    runs = []
    for dy, dx in ((-1, 0), (1, 0), (0, -1), (0, 1)):
        edge = pad[1:-1, 1:-1] & ~pad[1 + dy:pad.shape[0] - 1 + dy, 1 + dx:pad.shape[1] - 1 + dx]
        lines = edge if dy else edge.T
        for line in lines:
            idx = np.flatnonzero(np.diff(np.concatenate(([0], line.astype(np.int8), [0]))))
            runs.extend((idx[1::2] - idx[::2]) / WORK)
    return np.array(runs)


def rooms_of(mask, across):
    """The pieces left by opening the map with a disk `across` cells wide: [width, height] of each in cells."""
    radius = across * WORK / 2
    core = ndi.distance_transform_edt(mask) > radius
    opened = ndi.distance_transform_edt(~core) <= radius
    lab, n = ndi.label(opened)
    rooms = []
    for i, sl in enumerate(ndi.find_objects(lab), 1):
        part = lab[sl] == i
        if part.sum() / WORK ** 2 >= ROOM_MIN_CELLS:
            rooms.append([part.shape[1] / WORK, part.shape[0] / WORK])
    return rooms


def silhouette(mask):
    ys, xs = np.nonzero(mask)
    area = mask.sum() / WORK ** 2
    box = ((xs.max() - xs.min() + 1) / WORK, (ys.max() - ys.min() + 1) / WORK)
    step = max(1, len(xs) // 20000)
    hull = ConvexHull(np.c_[xs[::step], ys[::step]]).volume / WORK ** 2
    filled = ndi.binary_fill_holes(mask)
    lab, n = ndi.label(filled & ~mask)
    pockets = [s / WORK ** 2 for s in np.bincount(lab.ravel())[1:] if s / WORK ** 2 >= PIECE_MIN]
    runs = axis_runs(mask)
    out = {}
    for across in ROOM_DISKS:
        rooms = rooms_of(mask, across)
        out[f'pieces_at_{across}'] = len(rooms)
        out[f'piece_w_at_{across}'] = sorted(round(r[0], 1) for r in rooms)
        out[f'piece_h_at_{across}'] = sorted(round(r[1], 1) for r in rooms)
        out[f'widest_piece_screens_at_{across}'] = max((r[0] for r in rooms), default=0) * TILE / VIEW[0]
    return {**out,
        'area_cells': float(area), 'box_cells': [float(box[0]), float(box[1])], 'fill': float(area / (box[0] * box[1])), 'solidity': float(area / hull),
        'pockets': len(pockets), 'pocket_share_of_hull': float(sum(pockets) / hull),
        'axis_share_fine': outline_directions(mask, FINE), 'axis_share_coarse': outline_directions(mask, COARSE), **outline_sides(mask, COARSE),
        'axis_run_share_1cell': float(runs[runs >= 1].sum() / runs.sum()), 'axis_run_share_2cells': float(runs[runs >= 2].sum() / runs.sum()),
        'outline_cells_per_100_area': float(100 * runs.sum() / area),
    }


def hue_sat_val(rgb):
    c = rgb / 255.0
    hi, lo = c.max(-1), c.min(-1)
    span = np.where(hi - lo == 0, 1, hi - lo)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    hue = np.where(hi == r, (g - b) / span % 6, np.where(hi == g, (b - r) / span + 2, (r - g) / span + 4)) * 60
    return hue, np.where(hi == 0, 0, (hi - lo) / np.where(hi == 0, 1, hi)), hi


def picture(rgb, mask, px_per_cell):
    hue, sat, val = hue_sat_val(rgb)
    coloured = mask & (sat >= GREY_SAT) & (val >= DARK_VAL)
    in_hue = lambda lo, hi: ((hue >= lo) | (hue < hi)) if lo > hi else ((hue >= lo) & (hue < hi))
    out = {'hue_' + name: float((coloured & in_hue(*span)).sum() / max(1, mask.sum())) for name, span in HUES.items()}
    out['grey_or_dark'] = float((mask & ~coloured).sum() / max(1, mask.sum()))
    out['sat_mean'] = float(sat[mask].mean())
    luma = luma_of(rgb)
    p10, p50, p90, p99 = np.percentile(luma[mask], [10, 50, 90, 99])
    out.update({'luma_p10': float(p10), 'luma_p50': float(p50), 'luma_p90': float(p90), 'luma_p99': float(p99), 'pooled_light': float(p99 / p50)})
    depth = ndi.distance_transform_edt(mask) / px_per_cell
    # the hue is read round the circle from the cold side, so the reds on both sides of 0° stay together
    warm_hue = (hue + 180) % 360 - 180
    for name, zone in (('band', mask & (depth < BAND_CELLS)), ('interior', depth >= INTERIOR_CELLS)):
        tinted = zone & (sat >= GREY_SAT) & (val >= DARK_VAL)
        out[name + '_hue'] = float(np.median(warm_hue[tinted]))
        out[name + '_sat'] = float(np.median(sat[zone]))
        out[name + '_luma'] = float(np.median(luma[zone]))
        if name == 'interior':
            lo, hi = np.percentile(warm_hue[tinted], [10, 90])
            out['interior_hue_spread'] = float(hi - lo)
    return out


def save_mask(rgb, mask, path):
    over = rgb.astype(float)
    over[~mask] = over[~mask] * 0.3 + np.array([0, 60, 160]) * 0.7
    edge = mask & ~ndi.binary_erosion(mask, iterations=2)
    over[edge] = [0, 255, 0]
    Image.fromarray(over.astype(np.uint8)).save(path)


def same_scale(ref_rgb, ref_mask, ref_px, game_rgb, game_mask, game_px, path):
    """The concept and one game floor side by side at one size of cell (WORK px), each with its outline."""
    tiles = []
    for rgb, mask, px in ((ref_rgb, ref_mask, ref_px), (game_rgb, game_mask, game_px)):
        over = rgb.copy()
        over[mask & ~ndi.binary_erosion(mask, iterations=max(1, round(px / 8)))] = [0, 255, 0]
        ys, xs = np.nonzero(mask)
        im = Image.fromarray(over[ys.min():ys.max() + 1, xs.min():xs.max() + 1].astype(np.uint8))
        tiles.append(im.resize((round(im.width * WORK / px), round(im.height * WORK / px)), Image.LANCZOS))
    sheet = Image.new('RGB', (sum(t.width for t in tiles) + WORK, max(t.height for t in tiles)), (0, 30, 80))
    x = 0
    for t in tiles:
        sheet.paste(t, (x, 0)); x += t.width + WORK
    sheet.save(path)


def load(path):
    return np.asarray(Image.open(path).convert('RGB')).astype(float)


def median_of(rows):
    keys = [k for k, v in rows[0].items() if isinstance(v, (int, float))]
    out = {k: float(np.median([r[k] for r in rows])) for k in keys}
    for k in rows[0]:
        if isinstance(rows[0][k], list) and k.startswith('piece_'):
            out[k] = sorted(v for r in rows for v in r[k])
    return out


def main():
    args = sys.argv[1:]
    opt = lambda k, d: args[args.index('--' + k) + 1] if '--' + k in args else d
    shots, out = opt('shots', os.path.join(ROOT, 'frames/geometry_r1/shots')), opt('out', os.path.join(ROOT, 'frames/geometry_r1'))
    os.makedirs(out, exist_ok=True)
    result = {}
    for look, (ref_path, hero) in REFS.items():
        ref_px = TILE * hero / HERO_VIEW
        ref_rgb = load(os.path.join(ROOT, ref_path))
        ref_mask = map_mask(ref_rgb, ref_px, 'ref')
        save_mask(ref_rgb, ref_mask, os.path.join(out, f'mask_ref_{look}.png'))
        save_axes(to_work(ref_mask, ref_px), os.path.join(out, f'axes_ref_{look}.png'))
        ref = {'px_per_cell': ref_px, 'frame_cells': [ref_rgb.shape[1] / ref_px, ref_rgb.shape[0] / ref_px], **silhouette(to_work(ref_mask, ref_px)), **picture(ref_rgb, ref_mask, ref_px)}
        wide_px, game_px = TILE * WIDE_ZOOM, TILE * REF_ZOOM[look]
        sil, pic = [], []
        for path in sorted(glob.glob(os.path.join(shots, f'{look}_*_wide.png'))):
            rgb = load(path)
            mask = map_mask(rgb, wide_px, 'game')
            save_mask(rgb, mask, os.path.join(out, 'mask_' + os.path.basename(path)))
            save_axes(to_work(mask, wide_px), os.path.join(out, 'axes_' + os.path.basename(path)))
            sil.append({'frame': os.path.basename(path), **silhouette(to_work(mask, wide_px))})
            if len(sil) == 1:
                same_scale(ref_rgb, ref_mask, ref_px, rgb, mask, wide_px, os.path.join(out, f'samescale_{look}.png'))
        for path in sorted(glob.glob(os.path.join(shots, f'{look}_*_ref.png'))):
            rgb = load(path)
            pic.append({'frame': os.path.basename(path), **picture(rgb, map_mask(rgb, game_px, 'game'), game_px)})
        if not sil or not pic:
            raise SystemExit(f'no frames of {look} in {shots}: render them with shots.js first')
        game = {**median_of(sil), **median_of(pic)}
        result[look] = {'ref': ref, 'game_median': game, 'game_frames': {'silhouette': sil, 'picture': pic}}
        print(f'\n{look}: concept ({ref_px:.1f} px a cell, {ref["frame_cells"][0]:.0f}×{ref["frame_cells"][1]:.0f} cells in frame) against the game, median of {len(sil)} floors')
        print(f'{"measure":34s}{"concept":>12s}{"game":>12s}')
        for k in [k for k, v in ref.items() if isinstance(v, (int, float)) and k in game]:
            print(f'{k:34s}{ref[k]:12.2f}{game[k]:12.2f}')
        for across in ROOM_DISKS:
            for side in ('w', 'h'):
                k = f'piece_{side}_at_{across}'
                print(f'{k:34s} concept {ref[k]} | game median {np.median(game[k]):.1f}, max {max(game[k]):.1f} over {len(game[k])} pieces of {len(sil)} floors')
    with open(os.path.join(out, 'silhouette.json'), 'w') as f:
        json.dump(result, f, indent=1)


if __name__ == '__main__':
    main()
