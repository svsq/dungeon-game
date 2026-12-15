#!/usr/bin/env python3
"""Side by side sheets for the looks' projection: the concept frame's crop | the game's crop of the same kind of part, both at the
game's view scale (the concept scaled by the hero's height, refwalls.py HERO_REF), then enlarged together so the pixels read.
Parts: the walls (back, side, front), the floor with its flat pieces (grates, hatches), the props and actors. The game's crops
come from fog-free QA frames (tools/floorcheck.mjs / qa.mjs states `<look>_plan_*`) and from live/assets at their display sizes.

    python3 tools/measure/floors_frame/projsheets.py [--frames frames/d2407/qa_after] [--out frames/d2406]
"""
import argparse
import re
from pathlib import Path

from PIL import Image, ImageDraw

from refwalls import HERO_REF, HERO_VIEW, REFS

ROOT = Path(__file__).resolve().parents[3]
ZOOM = 2
GAP = 12
LABEL_H = 16
# [part, look, concept box (concept px), game frame, game box (view px)]
PAIRS = [
    ('walls_back', 'redbrick', (600, 330, 900, 440), 'redbrick_plan_dininghall.png', (800, 300, 1210, 430)),
    ('walls_side', 'redbrick', (1380, 360, 1536, 600), 'redbrick_plan_dininghall.png', (1460, 260, 1760, 600)),
    ('walls_front', 'redbrick', (230, 630, 700, 780), 'redbrick_plan_dininghall.png', (1030, 640, 1330, 900)),
    ('floor_flat', 'redbrick', (230, 550, 450, 680), 'redbrick_plan_dininghall.png', (1180, 600, 1460, 800)),
    ('whole', 'glacier', (380, 330, 1100, 720), 'glacier_plan_kitchen.png', (560, 160, 1560, 720)),
    ('walls_side', 'glacier', (380, 470, 540, 640), 'glacier_plan_kitchen.png', (1360, 380, 1600, 720)),
]
PROPS = {'redbrick': ['barrel', 'crate', 'chest_iron', 'barrel_cradle_rb_b', 'bench_rb_a', 'long_table_rb_a', 'hearth_ring_rb', 'dais_rb', 'grate_big_rb', 'hatch_rb_a', 'arrows_crate_rb', 'lantern_rb_a', 'hero', 'en_skeleton', 'en_goblin', 'en_spider'],
         'glacier': ['barrel', 'crate', 'chest_iron', 'keg_gl_a', 'bench_gl_a', 'long_table_gl_a', 'campring_gl', 'brazier_gl', 'grate_gl_a', 'hatch_gl_a', 'arrows_crate_gl', 'stool_gl_a', 'hero', 'en_skeleton', 'en_goblin', 'en_spider']}
# the concept's props and actors, concept px: what the game's props sheet is held against
REF_PROPS = {'redbrick': [(1140, 390, 1350, 470), (610, 380, 850, 425), (1355, 470, 1485, 565), (340, 390, 560, 530), (240, 290, 290, 322), (325, 600, 405, 660),
                          (35, 175, 100, 240), (305, 390, 345, 445), (700, 420, 790, 520), (820, 435, 925, 515), (640, 535, 730, 605), (815, 530, 890, 605)],
             'glacier': [(1160, 600, 1290, 690), (40, 620, 330, 770), (1000, 70, 1110, 165), (575, 405, 640, 475), (740, 680, 790, 720), (320, 400, 390, 450),
                         (150, 390, 220, 450), (700, 450, 790, 550), (840, 430, 950, 520), (640, 545, 730, 630), (850, 555, 935, 635)]}


def labelled(im, text):
    out = Image.new('RGB', (im.size[0], im.size[1] + LABEL_H), (24, 24, 24))
    out.paste(im, (0, LABEL_H))
    ImageDraw.Draw(out).text((2, 2), text, fill=(255, 255, 0))
    return out


def row(images, bg=(24, 24, 24)):
    w = sum(i.size[0] for i in images) + GAP * (len(images) - 1)
    h = max(i.size[1] for i in images)
    out = Image.new('RGB', (w, h), bg)
    x = 0
    for i in images:
        out.paste(i, (x, 0), i if i.mode == 'RGBA' else None)
        x += i.size[0] + GAP
    return out


def scaled_ref(look, box):
    k = HERO_VIEW / HERO_REF[look]
    c = Image.open(ROOT / REFS[look]).convert('RGB').crop(box)
    return c.resize((round(c.size[0] * k), round(c.size[1] * k)), Image.LANCZOS)


def zoom(im):
    return im.resize((im.size[0] * ZOOM, im.size[1] * ZOOM), Image.NEAREST)


def display_height(name, sizes):
    m = re.search(r'\b' + re.escape(name) + r':\s*(\d+)', sizes)
    return int(m.group(1)) if m else None


def props_sheet(look, sizes):
    tiles = []
    for n in PROPS[look]:
        im = Image.open(ROOT / 'live/assets' / (n + '.png')).convert('RGBA')
        h = display_height(n, sizes) or im.size[1]
        tiles.append(labelled(zoom(im.resize((round(im.size[0] * h / im.size[1]), h), Image.LANCZOS)).convert('RGB'), n))
    refs = [labelled(zoom(scaled_ref(look, b)), 'concept') for b in REF_PROPS[look]]
    lines, cur, width = [], [], 1800
    for t in refs + [None] + tiles:
        if t is None or (cur and sum(i.size[0] + GAP for i in cur) + t.size[0] > width):
            lines.append(row(cur))
            cur = []
        if t is not None:
            cur.append(t)
    lines.append(row(cur))
    h = sum(i.size[1] + GAP for i in lines)
    out = Image.new('RGB', (max(i.size[0] for i in lines), h), (24, 24, 24))
    y = 0
    for i in lines:
        out.paste(i, (0, y))
        y += i.size[1] + GAP
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--frames', default='frames/d2407/qa_after')
    ap.add_argument('--out', default='frames/d2406')
    a = ap.parse_args()
    out = ROOT / a.out
    out.mkdir(parents=True, exist_ok=True)
    for part, look, rbox, frame, gbox in PAIRS:
        g = Image.open(ROOT / a.frames / frame).convert('RGB').crop(gbox)
        sheet = row([labelled(zoom(scaled_ref(look, rbox)), 'concept, view scale'), labelled(zoom(g), 'game ' + frame)])
        sheet.save(out / f'sbs_{look}_{part}.png')
        print(out / f'sbs_{look}_{part}.png', sheet.size)
    sizes = (ROOT / 'live/sizes.js').read_text()
    for look in PROPS:
        p = props_sheet(look, sizes)
        p.save(out / f'sbs_{look}_props.png')
        print(out / f'sbs_{look}_props.png', p.size)


if __name__ == '__main__':
    main()
