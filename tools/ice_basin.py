"""A frozen look's fountain basin (data_looks.js water.basin): the basin's painting with its water turned to ice.

python3 tools/ice_basin.py [src] [out]: reads art/gen/water_basin.png, writes art/gen/water_basin_ice.png, then run
`python3 tools/prep.py --only water_basin_ice`. The water's pixels (green over red and not under blue) take the ice's ramp: a body, a sheen
in diagonal bands, snow on the rim; the stone of the basin keeps every pixel it had.
"""
import sys
import numpy as np
from PIL import Image

SRC, OUT = (sys.argv[1:3] + ['art/gen/water_basin.png', 'art/gen/water_basin_ice.png'][len(sys.argv[1:3]):])
# how much greener than red a pixel is to be water, and how much bluer than green it may be
GREEN_OVER_RED, BLUE_OVER_GREEN = 8, 6
# the ice's ramp, dark to light: its body, the sheen's broad band and its bright streak across it (diagonal bands `SHEEN` px apart
# in x + y / 2, `BAND` and `STREAK` of it wide), and the snow on its rim (water pixels with stone right above them)
ICE = [(70, 96, 120), (118, 152, 176), (170, 202, 222), (222, 238, 246)]
SHEEN, BAND, STREAK = 96, 0.3, 0.08

img = np.asarray(Image.open(SRC).convert('RGBA')).copy()
rgb = img[..., :3].astype(int)
water = (img[..., 3] > 0) & (rgb[..., 1] > rgb[..., 0] + GREEN_OVER_RED) & (rgb[..., 1] >= rgb[..., 2] - BLUE_OVER_GREEN)
ys, xs = np.mgrid[0:img.shape[0], 0:img.shape[1]]
phase = ((xs + ys / 2) % SHEEN) / SHEEN
step = np.ones(water.shape, int)
step[phase < BAND] = 2
step[phase < STREAK] = 3
rim = water & ~np.vstack([np.zeros((1, water.shape[1]), bool), water[:-1]])
step[rim] = 3
ice = np.array(ICE)[step]
img[..., :3][water] = ice[water]
Image.fromarray(img).save(OUT)
print(f'{OUT}: {int(water.sum())} px of water turned to ice')
