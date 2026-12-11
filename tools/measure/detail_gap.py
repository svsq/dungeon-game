#!/usr/bin/env python3
"""Detail density of the eight accepted dungeon concept frames against the two cave references.

    nice -n 20 python3 tools/measure/detail_gap.py [--json] [v19 v20 ...]

Without names the eight accepted frames and the two caves are measured. With names (v19, v27 ...) the redraws in
art/gen/ref_dungeon_<name>.png are measured against the two caves.

Every number is taken over the location mask: all pixels that are not the black void around the map. Densities are per 100
floor tiles of 27 px, the tile size of the concept frames.
"""
import json
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
FRAMES = {
    'v7': ROOT / 'art/gen/ref_dungeon_v7.png',
    'v8': ROOT / 'art/gen/ref_dungeon_v8.png',
    'v9': ROOT / 'art/gen/ref_dungeon_v9.png',
    'v10': ROOT / 'art/gen/ref_dungeon_v10.png',
    'v11': ROOT / 'art/gen/ref_dungeon_v11.png',
    'v12': ROOT / 'art/gen/ref_dungeon_v12.png',
    'v13': ROOT / 'art/gen/ref_dungeon_v13.png',
    'v17': ROOT / 'art/gen/ref_dungeon_v17.png',
    'cave water': ROOT / 'study/refs/ref_cave_water_camera_v2.png',
    'cave lava': ROOT / 'study/refs/ref_cave_lava.png',
}
CAVES = ('cave water', 'cave lava')
CANDIDATES = tuple(name for name in FRAMES if name not in CAVES)

TILE = 27
VOID_LUMA = 6
VOID_CLEAN_RADIUS = 3
MIN_VOID_REGION = 3000
EDGE_STEP = 24
EDGE_BAND = 30
BUSY_CELL_STD = 10
CELL_COVERAGE = 0.9
MARK_WINDOW = 21
MARK_CONTRAST = 14
MARK_MIN_AREA = 3
MARK_MAX_AREA = 250
COLOUR_MIN_PIXELS = 20
COLOUR_BITS = 5
LIGHT_BLUR = 12
LIGHT_WINDOW = 41
LIGHT_LIFT = 25
SHADOW_LUMA = 20
HUE_BINS = 12
HUE_MIN_SHARE = 0.003
ACCENT_SATURATION = 0.5
ACCENT_VALUE = 0.6
ACCENT_MAX_AREA = 600
ENTROPY_LEVELS = 16
COARSE_BLUR = 2
COARSE_STEP = 4
PATCH_MEDIAN = 5
PATCH_LEVEL_STEP = 40
PATCH_MIN_AREA = 25
PATCH_MAX_AREA = 1500

METRICS = [
    ('location_tiles', 'Площадь карты, плиток', '{:.0f}'),
    ('colours', 'Цветов (5 бит на канал, от 20 px)', '{:.0f}'),
    ('hue_bins', 'Тонов из 12 с долей от 0,3 процента', '{:.0f}'),
    ('edge_density', 'Доля пикселей на краях деталей', '{:.3f}'),
    ('edge_density_band', 'то же у стен (полоса 30 px от пустоты)', '{:.3f}'),
    ('edge_density_inner', 'то же вдали от стен', '{:.3f}'),
    ('coarse_edges', 'Доля пикселей на краях предметов (размытие 2 px)', '{:.3f}'),
    ('patches_per_100', 'Однотонных пятен 25-1500 px на 100 плиток', '{:.0f}'),
    ('busy_cells', 'Доля клеток 27 px с рисунком', '{:.2f}'),
    ('cell_entropy', 'Энтропия яркости клетки, бит', '{:.2f}'),
    ('marks_per_100', 'Мелких пятен и значков на 100 плиток', '{:.0f}'),
    ('accents_per_100', 'Цветных огоньков и пятен на 100 плиток', '{:.1f}'),
    ('light_pools', 'Пятен света', '{:.0f}'),
    ('shadow_share', 'Доля тени (яркость до 20)', '{:.2f}'),
    ('light_contrast', 'Контраст света (p99 к p50)', '{:.1f}'),
]


def luma_of(rgb):
    return rgb @ np.array([0.299, 0.587, 0.114])


def location_mask(luma):
    lit = luma > VOID_LUMA
    lit = ndimage.binary_closing(lit, iterations=VOID_CLEAN_RADIUS)
    holes = ndimage.binary_fill_holes(lit)
    labels, count = ndimage.label(~holes)
    sizes = ndimage.sum(np.ones_like(labels), labels, range(1, count + 1))
    keep = np.zeros_like(holes)
    for index, size in enumerate(sizes, 1):
        if size >= MIN_VOID_REGION:
            keep |= labels == index
    return ~keep


def edge_magnitude(luma):
    dy = np.abs(np.diff(luma, axis=0, prepend=luma[:1]))
    dx = np.abs(np.diff(luma, axis=1, prepend=luma[:, :1]))
    return dx + dy


def hsv_of(rgb):
    scaled = rgb / 255.0
    value = scaled.max(axis=-1)
    chroma = value - scaled.min(axis=-1)
    saturation = np.where(value > 0, chroma / np.maximum(value, 1e-9), 0)
    red, green, blue = scaled[..., 0], scaled[..., 1], scaled[..., 2]
    hue = np.zeros_like(value)
    safe = np.maximum(chroma, 1e-9)
    hue = np.where(value == red, ((green - blue) / safe) % 6, hue)
    hue = np.where(value == green, (blue - red) / safe + 2, hue)
    hue = np.where(value == blue, (red - green) / safe + 4, hue)
    return hue / 6.0, saturation, value


def component_count(mask, min_area, max_area):
    labels, count = ndimage.label(mask)
    if not count:
        return 0
    sizes = ndimage.sum(mask, labels, range(1, count + 1))
    return int(np.sum((sizes >= min_area) & (sizes <= max_area)))


def cell_stats(luma, inside):
    rows, cols = luma.shape[0] // TILE, luma.shape[1] // TILE
    busy = entropy = total = 0
    for row in range(rows):
        for col in range(cols):
            window = (slice(row * TILE, (row + 1) * TILE), slice(col * TILE, (col + 1) * TILE))
            if inside[window].mean() < CELL_COVERAGE:
                continue
            block = luma[window]
            total += 1
            busy += block.std() > BUSY_CELL_STD
            histogram, _ = np.histogram(block, bins=ENTROPY_LEVELS, range=(0, 256))
            probability = histogram[histogram > 0] / block.size
            entropy += -np.sum(probability * np.log2(probability))
    return busy / total, entropy / total


def patch_count(rgb, inside):
    smooth = np.stack([ndimage.median_filter(rgb[..., channel], size=PATCH_MEDIAN) for channel in range(3)], -1)
    levels = (smooth // PATCH_LEVEL_STEP).astype(np.int64)
    codes = levels[..., 0] * 100 + levels[..., 1] * 10 + levels[..., 2]
    return sum(component_count((codes == code) & inside, PATCH_MIN_AREA, PATCH_MAX_AREA) for code in np.unique(codes[inside]))


def light_pool_count(luma, inside):
    blurred = ndimage.gaussian_filter(luma, LIGHT_BLUR)
    baseline = np.median(blurred[inside])
    peaks = (blurred == ndimage.maximum_filter(blurred, LIGHT_WINDOW)) & (blurred > baseline + LIGHT_LIFT) & inside
    return int(ndimage.label(peaks)[1])


def measure(path):
    rgb = np.asarray(Image.open(path).convert('RGB')).astype(np.float64)
    luma = luma_of(rgb)
    inside = location_mask(luma)
    area = inside.sum()
    tiles = area / TILE ** 2
    distance = ndimage.distance_transform_edt(inside)
    band = inside & (distance <= EDGE_BAND)
    inner = inside & (distance > EDGE_BAND)

    edges = edge_magnitude(luma) > EDGE_STEP
    quantised = (rgb[inside].astype(np.int64) >> (8 - COLOUR_BITS))
    codes = (quantised[:, 0] << (2 * COLOUR_BITS)) | (quantised[:, 1] << COLOUR_BITS) | quantised[:, 2]
    _, code_counts = np.unique(codes, return_counts=True)

    hue, saturation, value = hsv_of(rgb)
    coloured = inside & (saturation > 0.35) & (value > 0.25)
    hue_histogram, _ = np.histogram(hue[coloured], bins=HUE_BINS, range=(0, 1))
    accent = inside & (saturation > ACCENT_SATURATION) & (value > ACCENT_VALUE)

    median = ndimage.median_filter(luma, size=MARK_WINDOW)
    marks = inside & (np.abs(luma - median) > MARK_CONTRAST)
    busy, entropy = cell_stats(luma, inside)

    inside_luma = luma[inside]
    return {
        'location_tiles': tiles,
        'colours': int(np.sum(code_counts >= COLOUR_MIN_PIXELS)),
        'hue_bins': int(np.sum(hue_histogram / max(coloured.sum(), 1) >= HUE_MIN_SHARE)),
        'edge_density': edges[inside].mean(),
        'edge_density_band': edges[band].mean(),
        'edge_density_inner': edges[inner].mean(),
        'coarse_edges': (edge_magnitude(ndimage.gaussian_filter(luma, COARSE_BLUR))[inside] > COARSE_STEP).mean(),
        'patches_per_100': patch_count(rgb, inside) / tiles * 100,
        'busy_cells': busy,
        'cell_entropy': entropy,
        'marks_per_100': component_count(marks, MARK_MIN_AREA, MARK_MAX_AREA) / tiles * 100,
        'accents_per_100': component_count(accent, MARK_MIN_AREA, ACCENT_MAX_AREA) / tiles * 100,
        'light_pools': light_pool_count(luma, inside),
        'shadow_share': (inside_luma < SHADOW_LUMA).mean(),
        'light_contrast': np.percentile(inside_luma, 99) / max(np.percentile(inside_luma, 50), 1),
    }


def mean_of(results, names, key):
    return float(np.mean([results[name][key] for name in names]))


def markdown(results, mine_names):
    names = list(results)
    lines = ['| Метрика | ' + ' | '.join(names) + ' | среднее кадров | среднее 2 пещер | пещеры к кадрам |',
             '|:---|' + '---:|' * (len(names) + 3)]
    for key, title, pattern in METRICS:
        cells = [pattern.format(results[name][key]) for name in names]
        mine, theirs = mean_of(results, mine_names, key), mean_of(results, CAVES, key)
        ratio = theirs / mine if mine else float('inf')
        lines.append(f'| {title} | ' + ' | '.join(cells) + f' | {pattern.format(mine)} | {pattern.format(theirs)} | {ratio:.2f} |')
    return '\n'.join(lines)


def frames_to_measure(requested):
    if not requested:
        return dict(FRAMES), CANDIDATES
    mine = {name: ROOT / f'art/gen/ref_dungeon_{name}.png' for name in requested}
    caves = {name: FRAMES[name] for name in CAVES}
    return {**mine, **caves}, tuple(mine)


def main():
    requested = [argument for argument in sys.argv[1:] if not argument.startswith('--')]
    frames, mine_names = frames_to_measure(requested)
    results = {name: {key: float(value) for key, value in measure(path).items()} for name, path in frames.items()}
    print(json.dumps(results, indent=1) if '--json' in sys.argv else markdown(results, mine_names))


if __name__ == '__main__':
    main()
