#!/usr/bin/env python3
"""Writes the horizontal mirror of an accepted art/gen picture as another art/gen picture, size and alpha unchanged.
The file being replaced goes to art/old first, unless it already equals the mirror, so a second run changes nothing.
  python3 tools/mirror_art.py SOURCE_NAME TARGET_NAME [...]  (pairs)
  python3 tools/mirror_art.py                                 (the pairs in MIRROR_PAIRS)
"""
import sys
import time

from PIL import Image, ImageOps

from decalsnap import GEN_DIR, archive_original

MIRROR_PAIRS = (('wd_web_rb_a', 'wd_web_rb_b'),)


def mirror(source_name, target_name, stamp):
    target = GEN_DIR / f'{target_name}.png'
    mirrored = ImageOps.mirror(Image.open(GEN_DIR / f'{source_name}.png').convert('RGBA'))
    if target.exists() and Image.open(target).convert('RGBA').tobytes() == mirrored.tobytes() and Image.open(target).size == mirrored.size:
        print('%s already mirrors %s' % (target_name, source_name))
        return
    if target.exists():
        archive_original(target, stamp)
    mirrored.save(target)
    print('%s = mirror of %s %dx%d' % (target_name, source_name, *mirrored.size))


def main():
    names = sys.argv[1:]
    pairs = list(zip(names[::2], names[1::2])) if names else list(MIRROR_PAIRS)
    stamp = time.strftime('%Y%m%d-%H%M%S')
    for source_name, target_name in pairs:
        mirror(source_name, target_name, stamp)


if __name__ == '__main__':
    main()
