#!/usr/bin/env python3
"""Measurements of the crypt and sewer concept candidates (round 3): comparison sheet, clear floor share, largest clear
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
CROPS = ROOT / 'frames/refs_dungeon_r3'
AUTHOR_SHEET = ROOT / 'study/floors18/dungeon_candidates_r3.png'
SHEET_TOOL = Path.home() / '.claude/skills/ref2game/scripts/sheet.py'
FONT = '/System/Library/Fonts/Helvetica.ttc'
FRAME_SIZE = (1536, 1024)
CANDIDATES = {number: ROOT / f'art/gen/ref_dungeon_v{number}.png' for number in range(13, 19)}
ACCEPTED_ROUND = {number: ROOT / f'art/gen/ref_dungeon_v{number}.png' for number in range(7, 13)}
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
NEAREST_LOOKS = 3


FLOOR_RGB_ACCEPTED = {7: (111, 71, 42), 8: (103, 56, 22), 9: (56, 50, 50), 10: (73, 45, 18), 11: (81, 90, 110), 12: (94, 39, 33)}

HERO_TOP_AND_SOLES = {13: (445, 520), 14: (507, 581), 15: (226, 292), 16: (438, 516), 17: (442, 516), 18: (394, 458)}
HERO_LEFT = {13: 700, 14: 440, 15: 795, 16: 700, 17: 705, 18: 690}

# crop box, top and bottom of the front face of a far wall
FAR_WALL_FACE = {
    13: ((640, 335, 740, 395), 353, 390), 14: ((160, 430, 260, 490), 463, 478), 15: ((880, 20, 980, 80), 44, 62),
    16: ((590, 325, 690, 385), 337, 352), 17: ((590, 330, 690, 390), 345, 369), 18: ((520, 185, 620, 245), 197, 217),
}

TALL_PROPS = {
    13: {'lantern on crate': (865, 762, 935, 845), 'coffin cart': (335, 785, 490, 895)},
    14: {'king sarcophagus': (1150, 68, 1300, 172)},
    15: {'candle press': (520, 565, 590, 662), 'lantern pedestal': (75, 715, 130, 805)},
    16: {'lantern on crate': (365, 742, 430, 832), 'pump': (475, 845, 590, 940)},
    17: {'boiler': (945, 68, 1090, 175)},
    18: {'storage tank': (115, 170, 255, 315)},
}

ACTOR_BOX = {13: (630, 420, 960, 620), 14: (390, 480, 720, 690), 15: (730, 200, 1070, 400), 16: (580, 420, 900, 620),
             17: (640, 420, 960, 620), 18: (610, 370, 940, 550)}
ACTOR_SHEET_COLUMNS = 3

# places that decide how a candidate reads: moat around an empty hall, glowing channel, closed-off channel, basin
READING_PLACES = {
    16: {'empty hall ringed by a channel': (20, 500, 440, 900), 'wooden bridge to the cache': (880, 680, 1140, 860)},
    17: {'basin in the cistern': (80, 110, 300, 280), 'channel into the right hall': (1180, 330, 1520, 720)},
    18: {'glowing channel under the sluices': (440, 225, 1100, 330), 'forge and anvil': (100, 600, 290, 720)},
}

# per candidate: walkable polygons of every hall and passage, rectangles of static objects standing on them, and
# channels as (width, polyline). Flat hatches, grates and bridges are decals and are not counted as objects.
FLOOR_ANNOTATION = {
13: dict(
 halls={
  'ossuary': [(25,230),(55,150),(150,115),(235,120),(330,105),(420,110),(430,200),(430,300),(410,340),(330,405),(210,408),(110,392),(50,340)],
  'embalming': [(900,200),(940,60),(1050,30),(1200,40),(1300,100),(1400,180),(1480,260),(1475,330),(1340,345),(1200,330),(1100,305),(1000,300),(950,280)],
  'main': [(320,470),(400,440),(500,420),(600,400),(800,400),(980,400),(1100,440),(1120,540),(1090,620),(1000,670),(850,690),(700,690),(560,680),(500,660),(380,650),(320,600)],
  'gravediggers': [(300,810),(360,740),(500,720),(630,740),(780,730),(900,740),(960,790),(950,830),(1000,880),(1060,890),(1000,950),(850,940),(700,970),(550,990),(480,1000),(330,940),(295,880)],
  'descent': [(1080,700),(1150,640),(1280,610),(1400,660),(1500,640),(1490,790),(1400,830),(1250,900),(1180,950),(1060,960),(1050,900),(1080,780)]},
 passages=[[(420,180),(500,170),(620,200),(780,180),(900,200),(905,260),(790,285),(540,290),(420,290)], [(310,420),(390,420),(410,490),(330,490)],
  [(540,660),(615,660),(625,760),(550,760)]],
 props=[(60,145,195,240),(40,245,165,345),(210,115,245,160),(240,145,350,200),(360,125,440,235),
  (1020,70,1130,130),(945,85,995,140),(1195,85,1265,155),(1150,85,1195,130),(1230,170,1345,260),(1350,270,1425,330),(1425,275,1460,315),
  (405,385,540,470),(330,530,420,630),(1005,535,1095,630),(975,590,1015,645),
  (335,785,485,895),(420,870,505,940),(760,870,890,945),(865,762,940,850),
  (1245,590,1410,725),(1380,620,1510,780),(1110,865,1245,945),(1290,860,1425,925)],
 channels=[]),
14: dict(
 halls={
  'main': [(30,630),(70,540),(130,490),(190,470),(250,440),(370,420),(490,415),(520,420),(690,430),(800,440),(880,500),(890,550),(900,625),(895,730),(880,800),(760,810),(700,800),(600,830),(480,835),(370,840),(250,820),(120,740),(30,670)],
  'vault': [(350,100),(400,60),(480,40),(560,40),(700,40),(790,55),(850,100),(860,200),(780,250),(540,290),(400,290),(350,220)],
  'kings chamber': [(1010,150),(1060,90),(1140,55),(1360,40),(1480,90),(1500,170),(1440,210),(1300,260),(1150,300),(1040,260)],
  'chapel': [(1040,430),(1160,400),(1250,395),(1340,380),(1440,410),(1500,450),(1500,600),(1440,660),(1320,690),(1150,690),(1040,640),(1010,560)],
  'descent': [(880,880),(900,800),(940,780),(1000,770),(1150,745),(1250,740),(1340,790),(1360,860),(1300,900),(1240,960),(1100,985),(960,980),(890,940)]},
 passages=[[(500,285),(600,285),(600,420),(500,420)], [(860,150),(1010,150),(1010,225),(860,225)], [(1250,290),(1340,290),(1340,400),(1250,400)],
  [(890,545),(1010,545),(1010,625),(890,625)]],
 props=[(180,455,320,545),(700,450,815,535),(120,675,250,760),(665,705,825,785),(340,770,475,810),(430,740,465,790),(145,510,180,545),(820,500,855,540),(80,695,120,730),
  (425,70,540,125),(555,70,685,115),(695,60,765,110),(385,90,430,135),(770,80,805,110),(750,145,835,225),
  (1150,68,1330,172),(1030,140,1090,225),(1400,140,1465,225),(1085,80,1130,115),(1395,85,1440,115),(1120,120,1155,140),(1375,120,1405,140),
  (1190,425,1325,485),(1140,420,1170,470),(1350,420,1380,470),(1070,510,1110,550),(1415,500,1455,540),(1370,560,1445,625),(1070,590,1110,650),(1435,615,1465,645),
  (965,755,1075,840),(1155,760,1290,880),(975,865,1060,940),(1100,890,1175,935),(905,880,945,935)],
 channels=[]),
15: dict(
 halls={
  'abbots tombs': [(20,200),(50,140),(90,100),(190,90),(300,90),(400,105),(430,150),(430,300),(410,380),(330,415),(180,420),(70,400),(30,330)],
  'main': [(550,230),(600,150),(680,100),(790,90),(900,50),(1050,40),(1200,45),(1260,100),(1400,150),(1460,220),(1420,330),(1340,390),(1190,420),(1070,440),(950,450),(830,420),(780,410),(680,390),(620,370),(570,300)],
  'candle store': [(500,490),(560,470),(640,470),(750,480),(830,480),(900,500),(940,540),(940,600),(950,640),(930,690),(860,730),(700,740),(540,740),(500,690),(490,600)],
  'reliquary': [(1060,740),(1100,680),(1180,650),(1300,650),(1440,670),(1490,730),(1490,900),(1440,960),(1300,985),(1150,975),(1070,920)],
  'descent': [(35,790),(60,710),(130,680),(300,665),(440,690),(480,760),(480,830),(560,880),(480,940),(300,980),(150,990),(60,950),(35,880)]},
 passages=[[(420,205),(550,205),(550,290),(430,290)], [(680,395),(770,395),(770,520),(680,520)], [(940,575),(1130,575),(1130,650),(940,650)],
  [(670,740),(760,740),(760,830),(670,830)], [(480,835),(760,835),(760,900),(480,900)]],
 props=[(110,135,215,190),(305,135,400,190),(112,330,215,385),(295,330,400,385),(230,130,275,180),(215,110,250,145),(50,235,90,290),(80,265,115,310),
  (910,55,1165,135),(630,160,690,250),(600,255,660,350),(1245,160,1305,255),(1285,255,1340,345),
  (540,510,590,545),(615,505,700,550),(745,490,815,550),(825,515,900,555),(520,570,590,665),(868,595,920,670),
  (1165,700,1275,755),(1340,700,1445,765),(1285,690,1335,730),(1405,805,1500,880),(1128,885,1195,945),
  (75,715,130,805),(140,725,260,830),(125,780,300,845),(370,725,445,780),(345,835,440,900),(35,805,75,845)],
 channels=[]),
16: dict(
 halls={
  'workshop': [(40,200),(70,140),(150,100),(300,85),(390,75),(460,150),(470,250),(420,330),(400,390),(300,395),(170,380),(90,360),(45,300)],
  'main': [(380,440),(480,380),(580,375),(740,385),(840,380),(920,400),(1000,430),(1040,470),(1040,560),(990,640),(920,690),(760,690),(600,690),(450,690),(400,650),(380,550)],
  'outfall': [(740,120),(800,80),(950,70),(1100,80),(1200,110),(1250,160),(1330,190),(1450,200),(1500,250),(1490,330),(1400,360),(1280,350),(1160,360),(1080,330),(1000,290),(900,290),(820,260),(740,230)],
  'empty hall': [(105,620),(175,570),(335,570),(345,650),(440,712),(440,725),(330,790),(300,840),(250,830),(180,780),(105,735)],
  'pump room': [(350,780),(410,730),(520,730),(700,730),(880,740),(940,790),(960,850),(940,900),(880,940),(700,960),(560,970),(400,950),(330,900)],
  'cache': [(1110,540),(1170,470),(1300,440),(1400,430),(1490,500),(1490,640),(1400,700),(1280,730),(1180,740),(1100,700),(1100,600)]},
 passages=[[(230,390),(345,390),(345,545),(240,545),(230,470)], [(745,235),(870,230),(880,300),(850,370),(745,370)], [(440,690),(900,690),(900,730),(440,730)],
  [(930,740),(1010,740),(1100,690),(1100,740),(1040,800),(930,810)]],
 props=[(150,115,285,185),(345,120,440,200),(290,120,345,150),(45,225,95,295),(85,300,195,370),(350,80,385,135),
  (365,745,430,835),(350,830,460,950),(475,850,590,940),(570,895,610,935),(600,905,700,960),
  (1115,495,1215,640),(1135,540,1170,590),(1345,525,1480,600),(1425,595,1495,690),(1415,615,1450,670),(1405,490,1450,530),
  (1300,200,1450,290),(1255,200,1300,270),(800,95,840,140),(500,350,530,395),(985,620,1015,670),(345,515,395,565),(830,365,890,420),(710,655,790,715)],
 channels=[(30,[(105,555),(340,560)]),(30,[(75,590),(60,690),(110,790),(200,840),(330,870)]),(30,[(355,560),(355,640),(440,715)]),
  (30,[(365,420),(365,690)]),(30,[(450,700),(700,705),(900,715),(990,790)]),(30,[(560,365),(745,365)]),(30,[(400,950),(900,960)]),
  (30,[(750,260),(780,350)]),(30,[(1080,330),(1250,200)])]),
17: dict(
 halls={
  'cistern': [(30,300),(35,170),(80,115),(240,100),(330,125),(430,150),(465,250),(460,330),(380,350),(300,380),(300,400),(180,390),(80,360),(40,340)],
  'main': [(520,400),(560,360),(660,350),(780,345),(900,350),(1100,335),(1140,380),(1150,500),(1110,580),(1030,640),(980,700),(900,720),(800,740),(700,730),(600,710),(540,690),(510,600),(510,470)],
  'filter room': [(25,640),(45,560),(80,520),(200,490),(300,490),(420,530),(465,560),(470,620),(420,690),(340,750),(240,790),(120,830),(60,840),(25,740)],
  'pump room': [(700,230),(780,200),(790,140),(840,80),(930,60),(1030,40),(1200,45),(1350,50),(1450,100),(1500,200),(1480,290),(1400,330),(1280,340),(1130,330),(1050,300),(900,290),(780,290),(700,285)],
  'watch': [(850,810),(880,770),(940,790),(1000,800),(1130,780),(1200,740),(1200,620),(1230,560),(1330,500),(1400,440),(1500,450),(1500,560),(1480,700),(1470,860),(1450,960),(1350,990),(1200,1010),(1080,970),(990,930),(900,900),(850,870)]},
 passages=[[(330,390),(440,390),(440,545),(330,545)], [(440,520),(520,520),(520,580),(440,580)], [(770,250),(840,250),(840,345),(770,345)], [(860,720),(930,720),(930,800),(860,800)], [(330,480),(500,480),(500,545),(330,545)]],
 props=[(85,120,285,265),(330,235,455,280),(375,110,430,170),(65,275,110,320),
  (560,345,780,440),(875,365,1000,440),(985,365,1075,435),(825,350,865,395),(1090,415,1150,585),
  (945,65,1190,190),(860,100,915,175),(1205,110,1285,200),(1295,140,1375,215),(1300,235,1360,295),(1385,285,1420,330),
  (40,590,150,810),(195,515,265,590),(280,520,335,590),(335,555,425,610),(125,545,175,590),
  (1125,780,1245,880),(1070,820,1130,860),(1020,805,1075,845),(1340,775,1415,855),(1305,680,1440,770),(1350,865,1395,925)],
 channels=[(24,[(470,160),(470,300)]),(24,[(462,400),(465,545)]),(24,[(490,390),(490,520)]),(24,[(790,200),(790,310),(1130,320)]),(24,[(1440,330),(1440,430)]),
  (24,[(480,520),(480,690)]),(24,[(600,720),(800,740)]),(24,[(530,300),(620,290),(780,290)]),(24,[(330,500),(330,600)])]),
18: dict(
 halls={
  'storm cistern': [(20,240),(30,130),(80,90),(230,70),(300,75),(405,140),(375,300),(340,370),(250,415),(180,410),(100,385),(25,360)],
  'main': [(445,340),(445,250),(520,210),(640,170),(760,150),(870,130),(960,150),(1040,200),(1060,330),(1085,410),(1080,520),(1040,570),(920,590),(750,600),(640,630),(560,600),(470,560),(440,480)],
  'cache': [(1130,160),(1180,130),(1300,125),(1440,150),(1480,200),(1480,330),(1440,400),(1340,440),(1220,440),(1130,400),(1115,300)],
  'repair yard': [(15,780),(55,640),(120,590),(200,570),(330,590),(430,610),(500,650),(520,730),(480,790),(500,840),(430,900),(300,940),(130,930),(40,880)],
  'outfall': [(985,720),(1030,640),(1160,610),(1300,600),(1400,620),(1490,700),(1500,830),(1450,910),(1350,950),(1200,950),(1050,930),(990,880)]},
 passages=[[(375,285),(445,285),(445,340),(375,340)], [(265,470),(440,470),(440,540),(350,540),(350,570),(275,575)], [(1045,285),(1135,285),(1135,345),(1045,345)], [(500,840),(980,840),(980,900),(520,900)]],
 props=[(115,170,255,315),(30,180,115,350),(305,160,355,225),(215,285,265,370),(250,110,300,145),
  (595,225,895,285),(935,225,1030,290),(540,265,575,310),(910,275,945,320),(955,500,1030,530),
  (1145,175,1240,240),(1210,165,1245,200),(1300,165,1500,270),(1350,200,1420,255),(1450,195,1480,240),
  (110,615,190,700),(230,630,285,680),(345,610,430,670),(65,780,150,870),(150,830,200,900),(70,730,105,780),
  (1095,625,1225,710),(1270,625,1385,705),(1075,690,1130,730),(1270,695,1340,730),(1440,730,1485,820),(1375,820,1415,865),(1420,715,1450,765)],
 channels=[(22,[(460,300),(1040,300)]),(22,[(50,920),(500,920),(990,900)]),(22,[(1000,930),(1480,930)]),(22,[(60,420),(440,430)]),(22,[(1130,430),(1480,420)]),(22,[(410,340),(420,540)])]),
}

def mask_of(rectangles):
    mask = np.zeros((FRAME_SIZE[1], FRAME_SIZE[0]), bool)
    for left, top, right, bottom in rectangles:
        mask[top:bottom, left:right] = True
    return mask


def mask_of_channels(channels):
    canvas = Image.new('1', FRAME_SIZE, 0)
    draw = ImageDraw.Draw(canvas)
    for width, points in channels:
        draw.line(points, fill=1, width=width)
    return np.array(canvas, bool)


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
    channels = mask_of_channels(annotation['channels'])
    halls = {name: mask_of_polygons([polygon]) for name, polygon in annotation['halls'].items()}
    floor = np.logical_or.reduce(list(halls.values()) + [mask_of_polygons(annotation['passages'])])
    clear = floor & ~props & ~channels
    clear_share = clear.sum() / floor.sum()
    squares = {name: largest_square_side(hall & ~props & ~channels) for name, hall in halls.items()}

    overlay = np.zeros((FRAME_SIZE[1], FRAME_SIZE[0], 4), np.uint8)
    overlay[clear] = (0, 255, 0, 60)
    overlay[floor & props] = (255, 0, 0, 110)
    overlay[floor & channels & ~props] = (0, 120, 255, 110)
    frame = Image.open(CANDIDATES[number]).convert('RGBA')
    Image.alpha_composite(frame, Image.fromarray(overlay)).convert('RGB').save(CROPS / f'v{number}_floor_mask.png')

    pixels = np.asarray(frame.convert('RGB'))[clear]
    floor_lightness = lightness(frame)[clear]
    return {
        'clear floor': f'{clear_share:.0%}',
        'channels': f'{(floor & channels).sum() / floor.sum():.0%}',
        'floor in deep shadow': f'{(floor_lightness < SHADOW_LIGHTNESS).mean():.0%}',
        'floor median lightness': f'{np.median(floor_lightness):.0f}',
        'fighting area fits at': f'{largest_fighting_area_share(halls[FIGHTING_HALL] & ~props & ~channels):.0%}',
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


def save_actor_sheet():
    boxes = [Image.open(CANDIDATES[number]).convert('RGB').crop(box) for number, box in ACTOR_BOX.items()]
    cell_width, cell_height = boxes[0].size
    rows = -(-len(boxes) // ACTOR_SHEET_COLUMNS)
    for name, convert in (('actors_colour', lambda image: image), ('actors_gray', lambda image: image.convert('L').convert('RGB'))):
        sheet = Image.new('RGB', (cell_width * ACTOR_SHEET_COLUMNS, cell_height * rows))
        for index, image in enumerate(boxes):
            sheet.paste(convert(image), ((index % ACTOR_SHEET_COLUMNS) * cell_width, (index // ACTOR_SHEET_COLUMNS) * cell_height))
        sheet.save(CROPS / f'{name}.png')


def save_comparison_sheet():
    images = [path for path, _ in COMPARED_REFS.values()] + list(CANDIDATES.values())
    subprocess.run(['python3', SHEET_TOOL, CROPS / 'compare_sheet.png', *images,
                    '--cols', '4', '--w', '512', '--label', '--bg', 'black'], check=True)
    eight_looks = list(ACCEPTED_ROUND.values()) + list(CANDIDATES.values())
    subprocess.run(['python3', SHEET_TOOL, CROPS / 'all_looks_sheet.png', *eight_looks,
                    '--cols', '4', '--w', '512', '--label', '--bg', 'black'], check=True)


def main():
    CROPS.mkdir(parents=True, exist_ok=True)
    if '--author-sheet' in sys.argv:
        save_author_sheet()
    save_comparison_sheet()
    save_actor_sheet()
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
        for name, box in READING_PLACES.get(number, {}).items():
            save_evidence_crop(number, name, box)
        median, shadow_share = measure_brightness(path)
        floor, floor_colours[number] = measure_floor(number)
        print(f'v{number}: hero {soles - top} px, far wall face {face_bottom - face_top} px, props {heights}, '
              f'median lightness {median:.0f}, shadow share {shadow_share:.0%}, {floor}, '
              f'floor rgb {floor_colours[number].astype(int).tolist()}')
    floor_colours.update({number: np.array(rgb) for number, rgb in FLOOR_RGB_ACCEPTED.items()})
    distances = {(first, second): float(np.linalg.norm(lab(floor_colours[first]) - lab(floor_colours[second])))
                 for first, second in combinations(floor_colours, 2)}
    for number in CANDIDATES:
        nearest = sorted(((distance, second if first == number else first) for (first, second), distance in distances.items()
                          if number in (first, second)))[:NEAREST_LOOKS]
        print(f'v{number} nearest floor colours (CIELAB): ' + ', '.join(f'v{other} {distance:.0f}' for distance, other in nearest))

if __name__ == '__main__':
    main()
