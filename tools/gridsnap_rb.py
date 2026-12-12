#!/usr/bin/env python3
"""Red brick decals and wall details snapped to the 2 px world grid at their display size.
Each file is reduced to cells of one world pixel (long side = cap long side / 4) and the alpha is made hard.
Solid art takes the mean colour of the opaque pixels of a cell. Thin lines (cracks, webs) keep a cell from a low coverage,
take the darkest (cracks) or lightest (webs) pixel of the cell, and are checked for connectivity: a grid shifted by half a cell is tried when the snap tears a line.
The source is always the unsnapped original: the file in art/gen when it is not snapped yet (it is copied to art/old first),
otherwise the newest unsnapped copy in art/old, so a second run gives the same bytes. Without --only only PENDING_NAMES are processed.
  python3 tools/gridsnap_rb.py [--only a,b]
"""
import argparse
import shutil
import time
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

GEN_DIR = Path('art/gen')
OLD_DIR = Path('art/old')
CELL_PX = 8
CAP_PX_PER_CELL = 4
OPAQUE_ALPHA = 128
MIN_CELLS = 8
SHIFT_SLACK_CELLS = 2
EIGHT_CONNECTED = np.ones((3, 3), int)
GRID_SHIFTS = ((0.0, 0.0), (0.5, 0.0), (0.0, 0.5), (0.5, 0.5))

TARGET_CAP = {
    'dc_blooddrops_rb_a': (60, 40), 'dc_blooddrops_rb_b': (48, 32), 'dc_rubble_rb_b': (56, 36), 'dc_rubble_rb_c': (40, 28),
    'dc_coins_rb': (60, 40), 'dc_strawspill_rb_a': (50, 38), 'dc_strawspill_rb_b': (44, 32), 'dc_bones_rb_a': (48, 20),
    'dc_bones_rb_b': (34, 12), 'dc_pebbles_rb': (48, 32), 'dc_moss_rb': (32, 20), 'dc_embers_rb': (48, 32), 'dc_wax_rb': (24, 20),
    'dc_shavings_rb': (56, 32), 'dc_crumbs_rb': (40, 28), 'dc_glass_rb': (44, 28), 'dc_nails_rb': (32, 20),
    'dc_crack_rb_a': (140, 32), 'dc_crack_rb_b': (100, 40), 'dc_crack_rb_c': (68, 28), 'dc_crack_rb_d': (56, 48),
    'wd_crack_rb_a': (38, 20), 'wd_crack_rb_b': (28, 18), 'wd_web_rb_b': (28, 36),
    'wd_ring_rb_a': (30, 36), 'wd_ring_rb_b': (30, 36), 'wd_bracket_rb_a': (24, 30), 'wd_bracket_rb_b': (24, 30),
}
PENDING_NAMES = ('wd_crack_rb_b', 'wd_web_rb_b')


@dataclass(frozen=True)
class CellStyle:
    coverage: float
    pick: str
    lighten: float
    alpha: int


PICK_MEAN, PICK_DARKEST, PICK_LIGHTEST = 'mean', 'darkest', 'lightest'
SPARSE_FALLBACK_COVERAGE = 0.04
SOLID = CellStyle(coverage=0.3, pick=PICK_MEAN, lighten=1.0, alpha=255)
CRACK = CellStyle(coverage=SPARSE_FALLBACK_COVERAGE, pick=PICK_DARKEST, lighten=1.15, alpha=255)
WEB = CellStyle(coverage=SPARSE_FALLBACK_COVERAGE, pick=PICK_LIGHTEST, lighten=1.0, alpha=200)
LINE_STYLES = {'dc_crack': CRACK, 'wd_crack': CRACK, 'wd_web': WEB}


def style_for(name):
    return next((style for prefix, style in LINE_STYLES.items() if name.startswith(prefix)), SOLID)


def cell_edges(length, cells, shift):
    return np.clip(np.round((np.arange(-1, cells + 1) + shift) * length / cells), 0, length).astype(int)


def cell_color(block, opaque, style):
    pixels = block[opaque][:, :3]
    brightness = pixels.astype(int).sum(1)
    if style.pick == PICK_DARKEST:
        color = pixels[brightness.argmin()].astype(float)
    elif style.pick == PICK_LIGHTEST:
        color = pixels[brightness.argmax()].astype(float)
    else:
        color = pixels.mean(0)
    return np.minimum(color * style.lighten, 255)


def snap_cells(box, cells_wh, style, coverage, shift):
    height, width = box.shape[:2]
    cell_w, cell_h = cells_wh
    rows = cell_edges(height, cell_h, shift[1])
    columns = cell_edges(width, cell_w, shift[0])
    out = np.zeros((len(rows) - 1, len(columns) - 1, 4), np.uint8)
    for j in range(out.shape[0]):
        for i in range(out.shape[1]):
            block = box[rows[j]:rows[j + 1], columns[i]:columns[i + 1]]
            if block.size == 0:
                continue
            opaque = block[..., 3] > OPAQUE_ALPHA
            if opaque.mean() < coverage:
                continue
            out[j, i] = (*cell_color(block, opaque, style).astype(np.uint8), style.alpha)
    filled = np.nonzero(out[..., 3])
    if not len(filled[0]):
        return out[:0, :0]
    return out[filled[0].min():filled[0].max() + 1, filled[1].min():filled[1].max() + 1]


def component_count(mask):
    return ndimage.label(mask, EIGHT_CONNECTED)[1]


def cell_budget(box, cap):
    height, width = box.shape[:2]
    cell_w, cell_h = max(1, cap[0] // CAP_PX_PER_CELL), max(1, cap[1] // CAP_PX_PER_CELL)
    if width / height > cell_w / cell_h:
        cell_h = max(1, round(cell_w * height / width))
    else:
        cell_w = max(1, round(cell_h * width / height))
    return cell_w, cell_h


def snap(rgba, cap, style):
    ys, xs = np.nonzero(rgba[..., 3] > OPAQUE_ALPHA)
    box = rgba[ys.min():ys.max() + 1, xs.min():xs.max() + 1]
    cells_wh = cell_budget(box, cap)
    source_components = component_count(box[..., 3] > OPAQUE_ALPHA)
    is_line = style is not SOLID
    shifts = GRID_SHIFTS if is_line else GRID_SHIFTS[:1]
    best = None
    for coverage in dict.fromkeys((style.coverage, SPARSE_FALLBACK_COVERAGE)):
        for shift in shifts:
            grid = snap_cells(box, cells_wh, style, coverage, shift)
            cells = int((grid[..., 3] > 0).sum()) if grid.size else 0
            if cells < MIN_CELLS:
                continue
            tears = max(0, component_count(grid[..., 3] > 0) - source_components) if is_line else 0
            if best is None or (tears, -cells) < best[0]:
                best = ((tears, -cells), grid)
            if tears == 0:
                return grid
        if best is not None:
            break
    if best is None:
        raise ValueError('nothing left after the snap')
    return best[1]


def is_snapped(image, name):
    width, height = image.size
    cap_w, cap_h = TARGET_CAP[name]
    max_width = (cap_w // CAP_PX_PER_CELL + SHIFT_SLACK_CELLS) * CELL_PX
    max_height = (cap_h // CAP_PX_PER_CELL + SHIFT_SLACK_CELLS) * CELL_PX
    return width % CELL_PX == 0 and height % CELL_PX == 0 and width <= max_width and height <= max_height


def unsnapped_source(name, stamp):
    target = GEN_DIR / f'{name}.png'
    if not is_snapped(Image.open(target), name):
        shutil.copy(target, OLD_DIR / f'{name}-{stamp}.png')
        return target
    for candidate in sorted(OLD_DIR.glob(f'{name}-*.png'), reverse=True):
        if not is_snapped(Image.open(candidate), name):
            return candidate
    raise FileNotFoundError(f'no unsnapped original of {name} in {OLD_DIR}')


def main():
    parser = argparse.ArgumentParser(description=__doc__.split('\n')[0])
    parser.add_argument('--only', help='comma separated names; default: ' + ','.join(PENDING_NAMES))
    names = parser.parse_args().only
    names = names.split(',') if names else list(PENDING_NAMES)
    stamp = time.strftime('%Y%m%d-%H%M%S')
    for name in names:
        source = unsnapped_source(name, stamp)
        grid = snap(np.asarray(Image.open(source).convert('RGBA')), TARGET_CAP[name], style_for(name))
        scaled = Image.fromarray(grid).resize((grid.shape[1] * CELL_PX, grid.shape[0] * CELL_PX), Image.NEAREST)
        scaled.save(GEN_DIR / f'{name}.png')
        print('%s %dx%d cells from %s' % (name, grid.shape[1], grid.shape[0], source.name))


if __name__ == '__main__':
    main()
