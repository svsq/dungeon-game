"""Same-scale side-by-sides of a ref and game frames: the game's 32 view px cell shown at the ref's 23 px (hero 84 view px = 61 ref px).

python3 tools/measure/floors_fidelity/samescale.py REF OUT.png FRAME [FRAME...]  (a frame wider than 1920 px is a retina grab, taken
down to 1920 first). The ref's middle is cut to the size a 1920×1080 frame takes at that scale.
"""
import sys
from PIL import Image, ImageDraw

REF_PER_VIEW = 23 / 32
VIEW_W = 1920


def main():
    ref_path, out, frames = sys.argv[1], sys.argv[2], sys.argv[3:]
    ref = Image.open(ref_path).convert('RGB')
    tiles = []
    for f in frames:
        im = Image.open(f).convert('RGB')
        if im.width > VIEW_W:
            im = im.resize((VIEW_W, round(im.height * VIEW_W / im.width)), Image.LANCZOS)
        tiles.append((f.split('/')[-1], im.resize((round(im.width * REF_PER_VIEW), round(im.height * REF_PER_VIEW)), Image.LANCZOS)))
    w = max(t.width for _, t in tiles); h = max(t.height for _, t in tiles)
    x0 = max(0, (ref.width - w) // 2); y0 = max(0, (ref.height - h) // 2)
    tiles.insert(0, (ref_path.split('/')[-1] + ' (middle)', ref.crop((x0, y0, x0 + w, y0 + h))))
    cols = 2; rows = (len(tiles) + 1) // 2
    sheet = Image.new('RGB', (cols * (w + 8), rows * (h + 22)), (40, 40, 40)); d = ImageDraw.Draw(sheet)
    for i, (name, t) in enumerate(tiles):
        x, y = (i % cols) * (w + 8), (i // cols) * (h + 22)
        d.text((x + 4, y + 4), name, fill=(255, 255, 0)); sheet.paste(t, (x, y + 20))
    sheet.save(out)


if __name__ == '__main__':
    main()
