#!/usr/bin/env python3
"""Measurements of the dungeon concept candidates: comparison sheet, clear floor share, largest clear
square per hall, fit of the fighting area, floor shadow and colour, evidence crops. Coordinates are
annotated by hand.

    python3 tools/measure/refs_dungeon.py [--author-sheet]
"""
import subprocess
import sys
from itertools import combinations
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
CROPS = ROOT / 'frames/refs_dungeon_r2'
AUTHOR_SHEET = ROOT / 'study/floors18/dungeon_candidates.png'
SHEET_TOOL = Path.home() / '.claude/skills/ref2game/scripts/sheet.py'
FONT = '/System/Library/Fonts/Helvetica.ttc'
FRAME_SIZE = (1536, 1024)
CANDIDATES = {number: ROOT / f'art/gen/ref_dungeon_v{number}.png' for number in range(7, 13)}
COMPARED_REFS = {
    'ref.png': (ROOT / 'ref.png', (0, 0, 1536, 755)),
    'current dungeon': (ROOT / 'study/refs/ref_dungeon.png', None),
    'water cave': (ROOT / 'study/refs/ref_cave_water_camera_v2.png', None),
    'magma cave': (ROOT / 'study/refs/ref_cave_lava.png', None),
}
SHEET_CELL = (768, 512)
SHEET_COLUMNS = 2
LABEL_FONT_SIZE = 64
LABEL_BAND = 76
VOID_LIGHTNESS = 6
SHADOW_LIGHTNESS = 20
GRID_STEP = 5
EVIDENCE_SCALE = 3
FIGHTING_AREA = (430, 290)
FIGHTING_HALL = 'main'

HERO_TOP_AND_SOLES = {7: (463, 524), 8: (460, 532), 9: (483, 549), 10: (455, 529), 11: (468, 544), 12: (448, 518)}
HERO_LEFT = {7: 700, 8: 720, 9: 695, 10: 720, 11: 700, 12: 690}

# crop box, top and bottom of the front face of a far wall
FAR_WALL_FACE = {
    7: ((630, 335, 710, 415), 361, 397), 8: ((580, 355, 660, 435), 380, 409), 9: ((660, 355, 740, 435), 392, 411),
    10: ((466, 385, 546, 465), 413, 452), 11: ((660, 365, 740, 445), 402, 431), 12: ((325, 80, 405, 160), 99, 129),
}

TALL_PROPS = {
    7: {'training dummy': (575, 379, 638, 451)},
    8: {'cage': (62, 681, 170, 759)},
    9: {'stove': (330, 109, 400, 203)},
    10: {'wine press': (1148, 143, 1255, 248)},
    11: {'weapon rack': (262, 648, 408, 725)},
    12: {'cell post': (250, 758, 300, 840)},
}

# places where the walls leave no way through, or only a slit
BLOCKED_PLACES = {
    8: {'punishment room wall': (200, 380, 560, 640), 'escape tunnel wall': (1040, 440, 1340, 740)},
    9: {'interrogation room wall': (300, 500, 620, 960), 'interrogation room top': (0, 330, 520, 640),
        'slit to the cells': (960, 600, 1130, 740)},
}

# per candidate: walkable polygons of every hall and passage, and rectangles of static objects standing on them
FLOOR_ANNOTATION = {
7: dict(
 halls={
  'armoury': [(40,215),(75,150),(240,115),(370,125),(455,215),(450,300),(370,345),(320,415),(140,365),(40,290)],
  'wine': [(740,175),(900,95),(1000,60),(1120,50),(1240,110),(1300,140),(1305,230),(1260,300),(1100,320),(950,290),(810,260),(760,230)],
  'main': [(400,475),(560,385),(650,370),(960,385),(1070,490),(1070,590),(1030,640),(1050,700),(850,740),(730,715),(520,675),(430,620),(355,580),(355,520)],
  'dining': [(40,670),(120,600),(330,610),(420,680),(540,720),(540,800),(580,890),(470,940),(300,955),(120,875),(30,730)],
  'lockup': [(1175,525),(1270,480),(1440,500),(1500,550),(1465,660),(1480,830),(1380,880),(1200,880),(1090,830),(1085,720),(1150,665),(1150,600)]},
 passages=[[(330,390),(385,390),(400,480),(355,490)], [(815,260),(875,260),(875,380),(815,380)],
  [(1070,545),(1180,545),(1180,585),(1070,585)], [(485,660),(560,660),(560,725),(485,725)]],
 props=[(62,138,140,240),(55,265,135,365),(165,105,200,162),(222,100,325,165),(338,105,420,180),(370,250,450,335),(150,347,185,402),(183,365,238,418),
  (830,40,1095,192),(1122,40,1205,130),(1198,105,1238,158),(1228,135,1300,232),(772,182,802,238),(898,180,928,210),
  (492,395,562,482),(575,378,638,452),(692,362,722,418),(815,368,912,438),(380,537,412,592),
  (120,602,348,700),(72,720,200,840),(185,838,228,880),(308,825,556,915),
  (1148,665,1470,780),(1355,462,1500,590),(1125,795,1158,852)]),
8: dict(
 halls={
  'wine': [(45,170),(150,110),(360,95),(450,135),(470,235),(440,330),(350,375),(130,375),(40,300),(30,230)],
  'dining': [(790,150),(900,70),(990,45),(1250,45),(1340,150),(1495,220),(1495,370),(1350,400),(1060,330),(830,290),(800,250)],
  'main': [(390,490),(540,400),(820,385),(990,400),(1100,455),(1300,470),(1300,510),(1100,680),(1050,740),(720,760),(580,730),(500,700),(470,640),(480,560),(390,520)],
  'punishment': [(45,630),(100,560),(340,550),(470,630),(540,740),(540,800),(450,880),(130,880),(40,760),(30,680)],
  'escape': [(1060,760),(1130,700),(1420,680),(1500,730),(1470,890),(1300,940),(1050,940),(975,860)]},
 passages=[[(470,190),(700,225),(900,245),(900,290),(700,270),(480,235)], [(305,385),(385,385),(470,480),(400,500)],
  [(1250,390),(1340,390),(1290,480),(1200,500)], [(480,830),(560,830),(750,885),(980,885),(1000,945),(750,945),(500,870)]],
 props=[(140,100,325,200),(60,180,135,258),(350,115,395,168),(70,260,115,312),(122,300,200,360),(372,185,450,252),
  (900,75,1082,155),(1098,95,1242,182),(1225,50,1270,108),(805,180,870,245),(1305,168,1442,270),(1420,278,1495,388),
  (652,380,682,425),(820,358,985,435),(988,420,1088,515),(1105,460,1245,548),
  (103,570,150,622),(185,560,305,640),(333,602,410,642),(68,630,162,755),(430,660,490,735),(170,780,232,858),(272,768,405,850),(435,762,490,838),
  (1168,690,1200,742),(1080,758,1215,835),(1230,685,1500,830),(1022,842,1158,928)]),
9: dict(
 halls={
  'dining': [(35,160),(100,110),(330,85),(400,105),(470,215),(360,330),(360,390),(230,415),(130,415),(40,350),(30,250)],
  'wine': [(750,150),(900,60),(990,40),(1180,70),(1300,150),(1320,230),(1180,300),(980,330),(780,290),(700,200)],
  'main': [(440,450),(640,400),(960,410),(1020,520),(1000,580),(1010,720),(990,830),(930,880),(740,920),(590,850),(500,840),(470,700),(380,540),(380,500)],
  'interrogation': [(40,640),(150,545),(300,540),(440,630),(460,720),(455,810),(300,875),(190,880),(60,800),(35,720)],
  'cells': [(1030,720),(1100,700),(1500,690),(1500,780),(1400,840),(1240,840),(1080,790)]},
 passages=[[(340,330),(440,300),(450,440),(500,450),(440,520),(370,500),(350,420)], [(950,330),(1060,325),(1000,420),(950,420)],
  [(1345,205),(1440,215),(1500,270),(1500,420),(1440,500),(1260,540),(1110,660),(1085,700),(1080,640),(1180,530),(1330,470),(1420,410),(1420,300),(1345,250)]],
 props=[(92,155,312,265),(197,125,235,160),(335,108,395,195),(380,180,425,205),(45,265,85,315),
  (865,55,1080,180),(783,130,818,180),(755,155,785,185),(1118,75,1275,195),(1185,195,1300,300),
  (525,458,655,545),(612,410,668,458),(743,395,878,458),(955,413,995,462),(478,765,515,815),
  (148,563,322,672),(343,610,415,698),(58,640,160,742),(410,722,452,765),(158,775,295,875),(108,800,145,852),
  (1098,530,1500,695),(1348,678,1378,715),(1450,680,1485,732)]),
10: dict(
 halls={
  'dining': [(35,200),(110,100),(330,60),(390,60),(455,230),(460,380),(380,420),(180,400),(50,340),(25,260)],
  'wine': [(790,200),(890,70),(1050,35),(1200,30),(1320,140),(1330,290),(1150,330),(1000,330),(860,290),(790,260)],
  'main': [(440,480),(600,405),(900,395),(1100,450),(1110,550),(1110,665),(950,740),(700,750),(560,700),(450,660),(375,590),(370,540)],
  'poisoner': [(35,640),(180,540),(300,530),(370,570),(370,620),(450,680),(550,760),(560,860),(460,900),(300,900),(130,810),(30,700)],
  'well': [(1200,560),(1260,470),(1400,440),(1490,500),(1480,640),(1490,780),(1300,780),(1160,720),(1190,650)]},
 passages=[[(380,380),(450,380),(520,450),(440,480)], [(790,260),(850,270),(845,400),(790,400)], [(1110,590),(1200,590),(1190,650),(1110,650)],
  [(950,740),(1010,720),(1100,880),(1000,940),(850,970),(700,960),(450,900),(560,860),(700,910),(850,920),(1050,850),(980,780)]],
 props=[(92,100,395,240),(340,228,412,280),(88,298,120,345),
  (848,48,1028,188),(1045,40,1190,142),(1130,145,1250,265),
  (645,397,675,445),(890,355,975,450),(1005,418,1085,525),
  (100,550,360,665),(60,645,125,720),(95,725,175,820),(168,775,235,855),(343,745,432,832),
  (1270,530,1375,668),(1228,600,1262,642),(1365,660,1400,700),(1410,625,1482,680),(1430,675,1465,718),(1340,450,1500,530)]),
11: dict(
 halls={
  'dining': [(35,190),(120,110),(360,75),(450,140),(480,260),(430,360),(230,370),(100,320),(25,230)],
  'ice store': [(770,180),(900,70),(1100,40),(1320,100),(1480,170),(1490,260),(1460,330),(1200,310),(1060,330),(920,260),(800,230)],
  'main': [(400,470),(520,410),(1000,420),(1080,430),(1100,470),(1110,560),(1150,720),(1090,800),(900,850),(760,870),(600,820),(600,740),(500,700),(410,580)],
  'cellar': [(1190,570),(1230,440),(1300,420),(1480,480),(1500,700),(1400,745),(1300,750),(1200,700),(1190,640),(1140,610),(1140,570)],
  'guard': [(75,710),(230,670),(260,620),(330,610),(480,700),(560,730),(580,830),(660,860),(650,900),(520,945),(300,940),(170,880),(70,790)]},
 passages=[[(300,360),(380,360),(390,450),(470,450),(420,490),(330,470)], [(470,250),(700,255),(920,260),(920,300),(780,300),(470,300)],
  [(1015,310),(1060,310),(1065,430),(1015,430)]],
 props=[(45,170,160,315),(145,120,192,170),(220,115,330,195),(345,155,465,320),
  (760,130,840,215),(840,55,1010,190),(1045,70,1235,185),(1212,140,1275,210),(1250,213,1370,295),(1385,245,1465,325),
  (485,385,665,475),(1045,415,1095,462),(418,575,468,625),(915,720,1095,825),
  (1235,432,1460,515),(1440,500,1498,565),(1200,605,1250,690),(1245,655,1305,710),(1340,590,1485,720),
  (92,690,222,770),(265,650,405,725),(92,790,222,875),(232,880,305,942),(400,750,610,935)]),
12: dict(
 halls={
  'dining': [(35,180),(150,95),(380,100),(390,150),(390,290),(330,330),(320,380),(120,380),(40,330),(25,250)],
  'wine': [(740,180),(860,90),(940,40),(1100,30),(1240,90),(1300,200),(1330,280),(1100,320),(940,240),(740,240)],
  'main': [(400,520),(590,420),(590,330),(720,330),(1000,320),(1090,420),(1130,620),(1000,690),(850,720),(660,700),(480,660),(380,580)],
  'strongroom': [(1150,520),(1240,440),(1440,420),(1500,450),(1480,660),(1440,730),(1330,770),(1230,740),(1180,620),(1140,590)],
  'cells': [(160,770),(250,750),(560,800),(820,830),(960,860),(975,900),(800,970),(500,920),(200,880),(150,840)]},
 passages=[[(390,150),(470,190),(640,190),(700,250),(700,330),(630,330),(610,250),(390,240)], [(790,230),(860,230),(860,330),(790,330)],
  [(1300,220),(1420,240),(1460,430),(1380,430),(1380,300),(1300,280)],
  [(300,330),(380,330),(380,420),(250,560),(190,600),(160,760),(150,830),(70,780),(80,620),(280,480),(300,420)]],
 props=[(60,115,308,268),(278,82,305,132),(42,285,142,365),(145,342,180,390),
  (850,85,876,135),(895,105,945,165),(915,50,1100,155),(1090,45,1235,180),(1145,208,1235,288),(1263,185,1300,228),
  (400,320,588,520),(665,325,708,375),(710,310,908,425),(908,325,952,375),(980,395,1055,468),(1075,372,1102,422),(1027,610,1085,665),(398,562,438,608),(682,668,725,718),
  (1238,445,1265,495),(1300,448,1465,560),(1440,425,1500,500),(1445,525,1500,605),(1198,518,1288,595),(1258,605,1425,712),(1200,672,1240,720),
  (212,727,240,778),(255,755,950,945)]),
}


def mask_of(rectangles):
    mask = np.zeros((FRAME_SIZE[1], FRAME_SIZE[0]), bool)
    for left, top, right, bottom in rectangles:
        mask[top:bottom, left:right] = True
    return mask


def mask_of_polygons(polygons):
    canvas = Image.new('1', FRAME_SIZE, 0)
    draw = ImageDraw.Draw(canvas)
    for polygon in polygons:
        draw.polygon(polygon, fill=1)
    return np.array(canvas, bool)


def largest_square_side(free):
    grid = free[::GRID_STEP, ::GRID_STEP]
    sides = np.zeros(grid.shape, int)
    for row, column in zip(*np.nonzero(grid)):
        neighbours = min(sides[row - 1, column], sides[row, column - 1], sides[row - 1, column - 1]) if row and column else 0
        sides[row, column] = neighbours + 1
    return int(sides.max()) * GRID_STEP


def largest_fighting_area_share(free):
    """Largest empty rectangle with the proportions of the required fighting area, as a share of its size."""
    totals = np.pad(free.astype(int).cumsum(0).cumsum(1), ((1, 0), (1, 0)))
    best = 0.0
    for percent in range(30, 151, 5):
        width, height = (side * percent // 100 for side in FIGHTING_AREA)
        covered = totals[height:, width:] - totals[:-height, width:] - totals[height:, :-width] + totals[:-height, :-width]
        if (covered == width * height).any():
            best = percent / 100
    return best


def measure_floor(number):
    annotation = FLOOR_ANNOTATION[number]
    props = mask_of(annotation['props'])
    halls = {name: mask_of_polygons([polygon]) for name, polygon in annotation['halls'].items()}
    floor = np.logical_or.reduce(list(halls.values()) + [mask_of_polygons(annotation['passages'])])
    clear = floor & ~props
    clear_share = clear.sum() / floor.sum()
    squares = {name: largest_square_side(hall & ~props) for name, hall in halls.items()}

    overlay = np.zeros((FRAME_SIZE[1], FRAME_SIZE[0], 4), np.uint8)
    overlay[clear] = (0, 255, 0, 60)
    overlay[floor & props] = (255, 0, 0, 110)
    frame = Image.open(CANDIDATES[number]).convert('RGBA')
    Image.alpha_composite(frame, Image.fromarray(overlay)).convert('RGB').save(CROPS / f'v{number}_floor_mask.png')

    pixels = np.asarray(frame.convert('RGB'))[clear]
    floor_lightness = lightness(frame)[clear]
    return {
        'clear floor': f'{clear_share:.0%}',
        'floor in deep shadow': f'{(floor_lightness < SHADOW_LIGHTNESS).mean():.0%}',
        'floor median lightness': f'{np.median(floor_lightness):.0f}',
        'fighting area fits at': f'{largest_fighting_area_share(halls[FIGHTING_HALL] & ~props):.0%}',
        'clear squares': squares,
    }, np.median(pixels, axis=0)


def linear_rgb(colour):
    channels = np.asarray(colour, float) / 255
    return np.where(channels <= 0.04045, channels / 12.92, ((channels + 0.055) / 1.055) ** 2.4)


def lightness(image):
    luminance = linear_rgb(image.convert('RGB')) @ np.array([0.2126, 0.7152, 0.0722])
    return np.where(luminance > 0.008856, 116 * np.cbrt(luminance) - 16, 903.3 * luminance)


def lab(colour):
    to_xyz = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    relative = to_xyz @ linear_rgb(colour) / np.array([0.9505, 1.0, 1.089])
    x, y, z = np.where(relative > 0.008856, np.cbrt(relative), 7.787 * relative + 16 / 116)
    return np.array([116 * y - 16, 500 * (x - y), 200 * (y - z)])


def measure_brightness(path, box=None):
    image = Image.open(path)
    values = lightness(image.crop(box) if box else image)
    lit = values[values > VOID_LIGHTNESS]
    return np.median(lit), (lit < SHADOW_LIGHTNESS).mean()


def save_evidence_crop(number, name, box, lines=()):
    crop = Image.open(CANDIDATES[number]).convert('RGB').crop(box)
    crop = crop.resize((crop.width * EVIDENCE_SCALE, crop.height * EVIDENCE_SCALE), Image.NEAREST)
    draw = ImageDraw.Draw(crop)
    for line in lines:
        y = (line - box[1]) * EVIDENCE_SCALE
        draw.line((0, y, crop.width, y), fill=(0, 255, 0), width=2)
    crop.save(CROPS / f'v{number}_{name.replace(" ", "_")}.png')


def save_author_sheet():
    width, height = SHEET_CELL
    band_and_cell = LABEL_BAND + height
    rows = -(-len(CANDIDATES) // SHEET_COLUMNS)
    sheet = Image.new('RGB', (width * SHEET_COLUMNS, band_and_cell * rows), (255, 255, 255))
    draw = ImageDraw.Draw(sheet)
    font = ImageFont.truetype(FONT, LABEL_FONT_SIZE)
    for index, (number, path) in enumerate(CANDIDATES.items()):
        left, top = (index % SHEET_COLUMNS) * width, (index // SHEET_COLUMNS) * band_and_cell
        draw.text((left + 20, top + 6), f'v{number}', font=font, fill=(0, 0, 0))
        sheet.paste(Image.open(path).convert('RGB').resize(SHEET_CELL, Image.LANCZOS), (left, top + LABEL_BAND))
        draw.line((left, top, left, top + band_and_cell), fill=(255, 255, 255), width=6)
    sheet.save(AUTHOR_SHEET, optimize=True)


def save_comparison_sheet():
    images = [path for path, _ in COMPARED_REFS.values()] + list(CANDIDATES.values())
    subprocess.run(['python3', SHEET_TOOL, CROPS / 'compare_sheet.png', *images,
                    '--cols', '4', '--w', '512', '--label', '--bg', 'black'], check=True)


def main():
    CROPS.mkdir(parents=True, exist_ok=True)
    if '--author-sheet' in sys.argv:
        save_author_sheet()
    save_comparison_sheet()
    for name, (path, box) in COMPARED_REFS.items():
        median, shadow_share = measure_brightness(path, box)
        print(f'{name}: median lightness {median:.0f}, shadow share {shadow_share:.0%}')
    floor_colours = {}
    for number, path in CANDIDATES.items():
        top, soles = HERO_TOP_AND_SOLES[number]
        left = HERO_LEFT[number]
        save_evidence_crop(number, 'hero', (left, top - 10, left + 90, soles + 10), (top, soles))
        face_box, face_top, face_bottom = FAR_WALL_FACE[number]
        save_evidence_crop(number, 'far wall', face_box, (face_top, face_bottom))
        heights = {}
        for name, (prop_left, prop_top, prop_right, prop_bottom) in TALL_PROPS[number].items():
            save_evidence_crop(number, name, (prop_left, prop_top - 15, prop_right, min(prop_bottom + 15, FRAME_SIZE[1])),
                               (prop_top, prop_bottom))
            heights[name] = prop_bottom - prop_top
        for name, box in BLOCKED_PLACES.get(number, {}).items():
            save_evidence_crop(number, name, box)
        median, shadow_share = measure_brightness(path)
        floor, floor_colours[number] = measure_floor(number)
        print(f'v{number}: hero {soles - top} px, far wall face {face_bottom - face_top} px, props {heights}, '
              f'median lightness {median:.0f}, shadow share {shadow_share:.0%}, {floor}, '
              f'floor rgb {floor_colours[number].astype(int).tolist()}')
    distances = {f'v{first}-v{second}': round(float(np.linalg.norm(lab(floor_colours[first]) - lab(floor_colours[second]))))
                 for first, second in combinations(floor_colours, 2)}
    print('floor colour distance (CIELAB):', dict(sorted(distances.items(), key=lambda item: item[1])))


if __name__ == '__main__':
    main()
