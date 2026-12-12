#!/usr/bin/env python3
"""Colour ramps per material of the two floor looks, from boxes on the chosen concept frames.

    nice -n 20 python3 tools/measure/ref_ramps.py redbrick|glacier [--out study/floors18/<look>_palette.json]

Each material is a box in reference px (x0, y0, x1, y1) on a patch of that material free of props and actors.
The box is quantised to a few colours; the ramp is sorted dark to light. The frame-wide palette comes from study.py image.
"""
import colorsys
import json
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
RAMP_SIZE = 5
HUE_FILTERS = {
    'straw': (30, 55, 0.4),
    'blood': (340, 15, 0.5),
    'blood_wine': (340, 15, 0.5),
}

LOOKS = {
    'redbrick': {
        'frame': 'study/refs/ref_floor_redbrick.png',
        'materials': {
            'floor_flag_lit': (1130, 470, 1290, 560),
            'floor_flag_mid': (570, 430, 640, 560),
            'floor_flag_dark': (880, 232, 960, 262),
            'floor_brick_patch': (160, 320, 205, 350),
            'wall_cap': (650, 343, 790, 357),
            'wall_face': (645, 362, 770, 392),
            'wall_rim_south': (830, 282, 950, 305),
            'wood_bench': (625, 395, 690, 415),
            'straw': (410, 797, 480, 815),
            'blood': (940, 205, 1020, 225),
            'lantern_glow': (1380, 395, 1400, 420),
            'dais_stone': (352, 445, 430, 470),
        },
    },
    'glacier': {
        'frame': 'study/refs/ref_floor_glacier.png',
        'materials': {
            'floor_flag_mid': (830, 520, 1000, 570),
            'floor_flag_cracked': (210, 275, 330, 330),
            'floor_flag_dark': (250, 835, 320, 868),
            'wall_snow_cap': (700, 349, 780, 360),
            'wall_face': (100, 150, 140, 170),
            'ice_block': (790, 135, 860, 190),
            'trough_water': (130, 364, 152, 374),
            'snow_drift': (400, 240, 455, 275),
            'wood_barrel': (165, 650, 215, 690),
            'straw': (305, 392, 385, 404),
            'blood_wine': (120, 750, 180, 765),
            'brazier_fire': (610, 418, 636, 440),
            'lantern_glow': (88, 262, 108, 285),
        },
    },
}


def keep_hue(patch, hue_range):
    low, high, min_saturation = hue_range
    kept = Image.new('RGB', patch.size, (0, 0, 0))
    source, target = patch.load(), kept.load()
    for x in range(patch.width):
        for y in range(patch.height):
            hue, saturation, _ = colorsys.rgb_to_hsv(*(channel / 255 for channel in source[x, y]))
            degrees = hue * 360
            inside = low <= degrees <= high if low <= high else degrees >= low or degrees <= high
            if inside and saturation >= min_saturation:
                target[x, y] = source[x, y]
    return kept


def ramp(image, box, name=''):
    patch = image.crop(box).convert('RGB')
    if name in HUE_FILTERS:
        patch = keep_hue(patch, HUE_FILTERS[name])
    quantised = patch.quantize(colors=RAMP_SIZE, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE)
    palette = quantised.getpalette()
    colours = []
    for count, index in quantised.getcolors():
        red, green, blue = palette[index * 3:index * 3 + 3]
        if name in HUE_FILTERS and red + green + blue == 0:
            continue
        colours.append((0.2126 * red + 0.7152 * green + 0.0722 * blue, '#%02x%02x%02x' % (red, green, blue), count))
    colours.sort()
    total = sum(count for _, _, count in colours)
    return [{'hex': hex_code, 'share': round(count / total, 3)} for _, hex_code, count in colours]


def main():
    look = sys.argv[1]
    spec = LOOKS[look]
    image = Image.open(ROOT / spec['frame'])
    ramps = {name: {'box': list(box), 'ramp': ramp(image, box, name)} for name, box in spec['materials'].items()}
    out = json.dumps(ramps, indent=1, ensure_ascii=False)
    if '--out' in sys.argv:
        Path(sys.argv[sys.argv.index('--out') + 1]).write_text(out + '\n')
    else:
        print(out)


if __name__ == '__main__':
    main()
