#!/usr/bin/env python3
"""Glacier decals snapped to the 2 px world grid (engine: tools/decalsnap.py). The long side of each decal is read
from DECAL_LONG in live/sizes.js; the shorter side follows the picture's own proportion.
  python3 tools/gridsnap_gl.py [--only a,b]
"""
import re
from pathlib import Path

from decalsnap import CRACK, THREAD, run

SIZES_FILE = Path('live/sizes.js')
CAP_PX_PER_VIEW_PX = 2
PENDING_NAMES = (
    'dc_icecrack_gl_a', 'dc_icecrack_gl_b', 'dc_strawbed_gl_a', 'dc_strawbed_gl_b',
    'dc_strawspill_gl_a', 'dc_iceshard_gl_c', 'dc_iceshard_gl_d', 'dc_grit_gl',
)
LINE_STYLES = {'dc_icecrack': CRACK, 'dc_strawbed': THREAD, 'dc_strawspill': THREAD}


def decal_long_sides():
    table = re.search(r'const DECAL_LONG = \{(.*?)\n  \};', SIZES_FILE.read_text(), re.S).group(1)
    return {name: int(size) for name, size in re.findall(r'(\w+):\s*(\d+)', table)}


def target_caps():
    long_sides = decal_long_sides()
    return {name: (long_sides[name] * CAP_PX_PER_VIEW_PX,) * 2 for name in PENDING_NAMES}


if __name__ == '__main__':
    run(target_caps(), LINE_STYLES, PENDING_NAMES, __doc__.split('\n')[0])
