#!/usr/bin/env python3
"""Measurements of the dungeon concept candidates: author sheet, comparison sheet, clear floor share,
largest clear square per hall, brightness and evidence crops. Coordinates are annotated by hand.

    python3 tools/measure/refs_dungeon.py
"""
import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[2]
CROPS = ROOT / 'frames/refs_dungeon'
AUTHOR_SHEET = ROOT / 'study/floors18/dungeon_candidates.png'
SHEET_TOOL = Path.home() / '.claude/skills/ref2game/scripts/sheet.py'
FONT = '/System/Library/Fonts/Helvetica.ttc'
FRAME_SIZE = (1536, 1024)
CANDIDATES = {number: ROOT / f'art/gen/ref_dungeon_v{number}.png' for number in range(1, 7)}
COMPARED_REFS = {
    'ref.png': (ROOT / 'ref.png', (0, 0, 1536, 755)),
    'current dungeon': (ROOT / 'study/refs/ref_dungeon.png', None),
    'water cave': (ROOT / 'study/refs/ref_cave_water.png', None),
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

HERO_TOP_AND_SOLES = {1: (441, 524), 2: (392, 474), 3: (394, 476), 4: (421, 504), 5: (386, 464), 6: (427, 506)}
HERO_LEFT = {1: 680, 2: 700, 3: 697, 4: 722, 5: 722, 6: 748}

TALL_PROPS = {
    1: {'cupboard': (455, 35, 525, 143), 'candles on barrel': (535, 646, 595, 749)},
    2: {'lamp post': (538, 108, 612, 218), 'market stall': (1264, 334, 1395, 461)},
    3: {'mine frame': (130, 58, 350, 262), 'tent': (5, 212, 135, 384)},
    4: {'fireplace': (180, 42, 295, 173), 'dresser with portrait': (870, 708, 990, 838)},
    5: {'candelabrum': (555, 262, 610, 343), 'costume rack': (595, 818, 700, 928)},
    6: {'trellis': (810, 776, 925, 958), 'jar shelf': (1145, 652, 1265, 766)},
}

# per candidate: walkable rectangles of every hall, and rectangles of static objects standing on them
FLOOR_ANNOTATION = {
1:dict(
 halls={'kitchen':[(100,140,510,325)],'wine top':[(615,150,975,285)],'spider':[(1070,130,1475,300)],
 'pantry':[(50,415,370,580)],'central':[(440,350,1015,700),(620,320,900,350),(640,700,830,745)],
 'nursery':[(1040,370,1475,625)],'herbs':[(55,680,420,940),(200,940,380,965)],'cellar':[(520,775,900,960)],'smithy':[(1040,735,1475,955)]},
 props=[(95,150,145,320),(115,90,285,170),(180,215,305,315),(290,140,355,200),(395,120,445,210),(485,150,525,200),(455,75,505,140),
 (630,150,690,230),(670,110,860,175),(815,150,850,200),(690,190,775,235),(850,100,925,170),(905,210,950,260),
 (1055,150,1095,175),(1060,205,1135,250),(1135,70,1270,170),(1255,100,1385,185),(1390,225,1440,255),(1380,150,1430,200),(1160,240,1225,285),
 (70,415,230,505),(40,500,85,560),(75,530,145,595),(285,405,340,520),
 (1090,365,1175,400),(1145,415,1190,490),(1190,400,1280,520),(1280,420,1320,470),(1335,405,1395,475),(1400,420,1445,490),(1400,500,1475,610),(1230,530,1280,580),(1275,555,1315,600),
 (540,660,590,750),
 (125,690,260,760),(80,750,135,840),(45,810,95,875),(105,865,165,945),(150,800,180,840),(210,815,305,880),(315,710,390,785),(325,865,375,935),
 (520,820,590,950),(600,825,650,905),(665,770,830,865),(840,820,885,890),(825,900,905,950),
 (1035,870,1085,940),(1060,800,1125,870),(1100,730,1180,800),(1150,780,1235,850),(1230,720,1330,780),(1285,815,1345,885),(1395,800,1460,865),(1380,885,1450,940)]),
2:dict(
 halls={'bedroom':[(100,80,470,215)],'alchemy':[(630,70,945,250)],'spider':[(1075,50,1480,255)],
 'street+square':[(450,290,1130,690),(520,20,590,290),(40,215,450,300),(40,300,150,600),(150,580,520,690),(870,690,1010,950),(1000,230,1130,290),(960,290,1270,330)],
 'ruin':[(185,330,520,560)],'market':[(1165,350,1500,500)],'crystal':[(1290,590,1480,720)],'wine':[(50,700,385,920)],'armoury':[(520,750,880,880)],'bedroom 2':[(1165,765,1465,950)]},
 props=[(180,90,255,215),(270,40,325,110),(268,145,335,205),(380,80,465,135),(440,130,478,200),
 (50,170,140,260),(655,60,730,135),(770,95,865,185),(875,60,935,135),(630,190,670,240),(670,210,705,250),(915,150,950,190),
 (1070,155,1135,200),(1195,40,1255,100),(1345,40,1420,120),(1320,140,1440,200),(1315,215,1380,250),
 (185,300,305,460),(355,350,415,420),(470,380,505,450),(380,445,465,520),(450,495,495,530),(35,490,105,565),
 (1170,395,1210,445),(1265,335,1390,460),(1430,385,1500,455),
 (550,110,615,220),(55,290,110,390),(1030,215,1090,320),(585,590,665,690),(970,720,1030,820),
 (935,525,1025,615),(885,540,910,595),(970,465,995,515),(1055,550,1080,600),
 (395,690,495,770),(1050,860,1130,930),
 (1310,590,1385,670),(1420,660,1475,715),
 (165,705,250,780),(40,800,180,870),(80,855,125,905),(255,840,350,920),(315,740,385,820),(360,865,390,925),
 (535,770,615,870),(620,775,710,860),(765,780,845,820),(770,810,825,865),(835,745,875,860),(525,875,590,905),
 (1185,820,1240,900),(1215,920,1265,965),(1280,780,1365,880),(1375,785,1440,860),(1440,865,1495,920),(1285,880,1380,945)]),
3:dict(
 halls={'camp':[(60,230,390,480),(190,180,500,240),(330,160,640,250)],'storeroom':[(480,80,860,250)],
 'central':[(390,300,1045,640),(480,250,860,300)],'shrine':[(900,70,1210,260)],'chest':[(1230,210,1480,420)],'low store':[(40,520,345,720)],
 'corridors':[(1055,300,1110,520),(1055,475,1420,520),(1360,420,1410,520),(60,820,640,885),(635,690,690,885)],
 'crystal':[(620,660,980,900)],'spider':[(1000,560,1470,930)]},
 props=[(5,215,135,385),(130,60,360,250),(140,290,215,370),(120,380,200,445),(105,455,320,500),(345,250,405,385),(275,330,365,420),(210,440,300,475),(220,175,260,230),(395,200,440,235),(430,140,480,190),
 (575,105,620,165),(620,70,750,200),(630,185,680,235),(750,55,790,125),
 (915,65,975,175),(930,200,1000,245),(1180,110,1225,195),(1165,215,1225,260),(1030,135,1070,150),
 (1310,240,1395,305),(1405,195,1445,275),(1470,260,1510,325),(1235,295,1290,415),(1460,300,1495,360),
 (30,580,100,660),(125,550,175,620),(60,650,115,710),(100,625,140,680),(180,555,265,635),(320,630,405,720),
 (30,780,115,880),(720,755,820,845),(870,745,955,830),(790,860,850,920),
 (1025,640,1095,730),(1270,585,1315,635),(1285,615,1435,760),(1035,840,1100,935),(1405,740,1455,810),(1390,815,1465,870),(1180,890,1240,940),(1105,850,1170,885)]),
4:dict(
 halls={'kitchen':[(60,110,470,340)],'pantry':[(540,100,840,265),(750,260,815,330)],'spider':[(960,60,1470,300)],
 'grain':[(40,455,340,590)],'central':[(500,335,1020,660),(680,660,740,700)],'nursery':[(1150,430,1475,600)],
 'wine':[(55,755,375,945)],'dining':[(480,720,990,940)],'laundry':[(1055,740,1475,945),(1085,520,1160,740)],
 'passages':[(280,340,345,720),(340,300,350,340),(780,180,900,200),(1210,300,1260,420)]},
 props=[(75,140,150,240),(55,245,125,340),(100,330,140,350),(155,150,190,200),(200,115,305,180),(205,230,335,310),(330,150,365,200),(370,180,390,200),(400,100,470,180),(365,205,430,305),(430,285,465,345),
 (575,90,620,160),(620,75,720,140),(730,100,785,140),(560,225,645,285),(650,215,710,285),(765,185,820,220),(780,110,825,170),
 (1040,150,1110,225),(1075,85,1135,135),(1180,70,1330,255),(1180,200,1340,255),(1045,290,1120,330),(1380,180,1470,260),(1225,305,1280,325),(1085,375,1145,430),
 (40,460,90,580),(95,450,215,570),(210,430,260,510),(275,530,355,590),(70,585,160,630),
 (1195,525,1285,600),(1320,515,1405,570),(1425,550,1480,605),(1275,465,1315,535),(1390,580,1420,625),(1415,445,1470,510),
 (60,740,205,900),(170,755,235,830),(235,755,305,850),(305,790,350,870),(55,870,120,945),(100,910,180,985),(150,900,200,970),(340,915,390,980),
 (510,730,590,815),(520,820,880,940),(855,710,975,830),
 (1175,815,1220,900),(1255,740,1420,800),(1250,800,1345,860),(1320,830,1360,885),(1370,800,1430,860),(1420,795,1460,845),(1360,890,1400,915)]),
5:dict(
 halls={'banquet':[(75,75,590,260),(370,250,450,330)],'entrance':[(775,95,885,230)],'flowers':[(1080,70,1380,250)],'gifts':[(40,360,375,520),(375,420,460,500)],
 'round hall':[(560,230,990,700),(470,320,560,600),(990,320,1080,600)],'barrels':[(1180,320,1495,550),(1080,415,1180,490)],
 'kitchen':[(75,640,490,860),(150,860,320,900)],'wardrobe':[(535,830,1000,970),(735,700,830,830)],'spider':[(1095,640,1475,920)]},
 props=[(110,70,165,165),(175,100,235,175),(195,65,230,100),(150,180,200,240),(100,185,150,235),(240,60,335,150),(350,50,470,120),(230,160,420,260),(455,95,570,200),(515,205,570,260),(560,90,605,185),
 (775,95,805,130),(875,95,905,130),
 (1085,90,1210,185),(1215,60,1300,95),(1245,120,1385,215),(1085,170,1145,235),(1365,60,1415,150),(1215,195,1260,235),
 (40,375,115,470),(110,335,200,420),(40,460,125,540),(135,440,200,520),(200,455,260,540),(100,500,165,545),(250,360,290,445),(325,365,385,440),
 (570,260,610,345),(935,255,975,325),(540,525,585,605),(970,515,1010,590),(690,180,760,240),(540,610,620,665),(910,605,975,665),(450,330,465,420),
 (1175,355,1230,405),(1250,300,1380,390),(1405,320,1450,390),(1235,405,1310,485),(1180,430,1230,505),(1420,400,1485,450),(1430,460,1495,540),(1335,495,1385,540),
 (135,625,225,720),(215,590,265,640),(260,600,285,720),(285,620,405,670),(265,720,455,790),(325,800,400,860),(400,800,455,850),(55,740,85,805),(60,810,125,865),(80,740,130,780),
 (590,820,695,925),(700,790,840,880),(670,885,790,975),(870,800,940,885),(895,880,935,920),(540,905,580,960),(975,925,1015,955),
 (1085,720,1160,770),(1200,650,1275,710),(1355,760,1410,800),(1150,845,1220,890),(1445,815,1510,865),(1350,890,1435,950)]),
6:dict(
 halls={'beds':[(60,90,465,340),(380,150,500,200)],'mushrooms':[(580,60,960,235),(750,235,800,290)],'spider':[(1085,80,1495,395)],
 'pens':[(40,400,325,660),(325,440,400,540)],'central':[(480,300,1190,650),(1190,420,1290,500),(1255,500,1300,630)],
 'water beds':[(95,780,445,950),(445,800,520,830)],'trellis':[(610,760,1040,960),(610,720,660,760)],'pantry':[(1095,655,1485,955)],
 'passages':[(380,200,440,440),(320,690,400,760)]},
 props=[(115,100,320,150),(340,100,380,155),(110,155,310,185),(338,150,450,185),(110,185,310,260),(338,195,450,260),(110,265,310,340),(338,270,450,340),
 (590,80,630,125),(605,100,720,195),(710,80,815,135),(820,75,925,135),(825,145,920,195),(940,115,985,160),(735,180,775,220),(940,170,970,215),
 (1110,90,1170,170),(1085,190,1135,285),(1230,115,1285,155),(1300,75,1465,215),(1400,250,1470,300),(1370,350,1450,400),(1455,300,1495,365),
 (45,400,115,500),(105,430,255,480),(270,425,295,480),(300,440,320,480),(40,485,345,545),(40,550,305,590),(40,590,70,660),(110,590,165,630),(215,590,270,625),(280,560,305,650),(45,640,320,670),
 (565,295,600,365),(1035,295,1065,365),(480,465,510,535),(1160,505,1195,555),(800,645,840,715),(490,575,570,655),(955,640,995,690),(1090,570,1140,615),(1135,385,1160,450),
 (65,755,115,830),(140,805,260,860),(295,805,415,860),(140,880,265,950),(295,880,415,950),(465,750,490,790),(465,885,495,945),(75,930,120,965),
 (610,865,650,915),(660,775,775,950),(810,775,920,955),(980,785,1040,955),(925,910,970,965),
 (1095,700,1135,850),(1145,650,1265,765),(1350,655,1440,770),(1435,690,1500,855),(1220,740,1315,875),(1100,865,1135,935),(1135,885,1180,950),(1185,885,1220,950),(1380,890,1420,950),(1420,850,1485,950)]),
}


def mask_of(rectangles):
    mask = np.zeros((FRAME_SIZE[1], FRAME_SIZE[0]), bool)
    for left, top, right, bottom in rectangles:
        mask[top:bottom, left:right] = True
    return mask


def largest_square_side(free):
    grid = free[::GRID_STEP, ::GRID_STEP]
    sides = np.zeros(grid.shape, int)
    for row, column in zip(*np.nonzero(grid)):
        neighbours = min(sides[row - 1, column], sides[row, column - 1], sides[row - 1, column - 1]) if row and column else 0
        sides[row, column] = neighbours + 1
    return int(sides.max()) * GRID_STEP


def measure_floor(number):
    annotation = FLOOR_ANNOTATION[number]
    props = mask_of(annotation['props'])
    halls = {name: mask_of(rectangles) for name, rectangles in annotation['halls'].items()}
    floor = np.logical_or.reduce(list(halls.values()))
    clear_share = 1 - (floor & props).sum() / floor.sum()
    squares = {name: largest_square_side(hall & ~props) for name, hall in halls.items()}

    overlay = np.zeros((FRAME_SIZE[1], FRAME_SIZE[0], 4), np.uint8)
    overlay[floor & ~props] = (0, 255, 0, 60)
    overlay[floor & props] = (255, 0, 0, 110)
    frame = Image.open(CANDIDATES[number]).convert('RGBA')
    Image.alpha_composite(frame, Image.fromarray(overlay)).convert('RGB').save(CROPS / f'v{number}_floor_mask.png')
    return clear_share, squares


def lightness(image):
    channels = np.asarray(image.convert('RGB'), float) / 255
    linear = np.where(channels <= 0.04045, channels / 12.92, ((channels + 0.055) / 1.055) ** 2.4)
    luminance = linear @ np.array([0.2126, 0.7152, 0.0722])
    return np.where(luminance > 0.008856, 116 * np.cbrt(luminance) - 16, 903.3 * luminance)


def measure_brightness(path, box=None):
    image = Image.open(path)
    values = lightness(image.crop(box) if box else image)
    lit = values[values > VOID_LIGHTNESS]
    return np.median(lit), (lit < SHADOW_LIGHTNESS).mean()


def save_evidence_crop(number, name, box, lines):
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
    save_author_sheet()
    save_comparison_sheet()
    for name, (path, box) in COMPARED_REFS.items():
        median, shadow_share = measure_brightness(path, box)
        print(f'{name}: median lightness {median:.0f}, shadow share {shadow_share:.0%}')
    for number, path in CANDIDATES.items():
        top, soles = HERO_TOP_AND_SOLES[number]
        left = HERO_LEFT[number]
        save_evidence_crop(number, 'hero', (left, top - 10, left + 90, soles + 10), (top, soles))
        heights = {}
        for name, (prop_left, prop_top, prop_right, prop_bottom) in TALL_PROPS[number].items():
            save_evidence_crop(number, name, (prop_left, prop_top - 15, prop_right, min(prop_bottom + 15, FRAME_SIZE[1])),
                               (prop_top, prop_bottom))
            heights[name] = prop_bottom - prop_top
        median, shadow_share = measure_brightness(path)
        clear_share, squares = measure_floor(number)
        print(f'v{number}: hero {soles - top} px, props {heights}, median lightness {median:.0f}, '
              f'shadow share {shadow_share:.0%}, clear floor {clear_share:.0%}, clear squares {squares}')


if __name__ == '__main__':
    main()
