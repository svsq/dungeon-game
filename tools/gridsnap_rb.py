#!/usr/bin/env python3
"""Red brick decals and wall details snapped to the 2 px world grid (engine: tools/decalsnap.py).
  python3 tools/gridsnap_rb.py [--only a,b]
"""
from decalsnap import CRACK, WEB, run

TARGET_CAP = {
    'dc_blooddrops_rb_a': (60, 40), 'dc_blooddrops_rb_b': (48, 32), 'dc_rubble_rb_b': (56, 36), 'dc_rubble_rb_c': (40, 28),
    'dc_coins_rb': (60, 40), 'dc_strawspill_rb_a': (50, 38), 'dc_strawspill_rb_b': (44, 32), 'dc_bones_rb_a': (48, 20),
    'dc_bones_rb_b': (34, 12), 'dc_pebbles_rb': (48, 32), 'dc_moss_rb': (32, 20), 'dc_embers_rb': (48, 32), 'dc_wax_rb': (24, 20),
    'dc_shavings_rb': (56, 32), 'dc_crumbs_rb': (40, 28), 'dc_glass_rb': (44, 28), 'dc_nails_rb': (32, 20),
    'dc_crack_rb_a': (140, 32), 'dc_crack_rb_b': (100, 40), 'dc_crack_rb_c': (68, 28), 'dc_crack_rb_d': (56, 48),
    'wd_crack_rb_a': (38, 20), 'wd_crack_rb_b': (28, 18),
    'wd_ring_rb_a': (30, 36), 'wd_ring_rb_b': (30, 36), 'wd_bracket_rb_a': (24, 30), 'wd_bracket_rb_b': (24, 30),
}
PENDING_NAMES = ('wd_crack_rb_b',)
LINE_STYLES = {'dc_crack': CRACK, 'wd_crack': CRACK, 'wd_web': WEB}

if __name__ == '__main__':
    run(TARGET_CAP, LINE_STYLES, PENDING_NAMES, __doc__.split('\n')[0])
