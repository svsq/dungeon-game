# builds the glacier rim end pieces without the image provider: each one is cut out of an accepted rim corner,
# so the stone and the snow cap have the size of the rim itself
#   python3 tools/edge_end_gl.py
# the cut keeps one cap and one stone column, repeats the stone course under it and fills the canvas edge to edge
import os
import shutil

import numpy as np
from PIL import Image
from scipy import ndimage as nd

CANVAS_WIDTH, CANVAS_HEIGHT = 1024, 1536
OUTLINE_COLOR = (10, 14, 24, 255)
OUTLINE_SOURCE_PIXELS = 16
PREVIEW = 'frames/edge_end_gl_preview.png'
PREVIEW_PIXELS_PER_VIEW_PIXEL = 4
RIM_DISPLAY_HEIGHT, END_DISPLAY_HEIGHT = 64, 50
PREVIEW_GAP = 24
PREVIEW_BACKGROUND = (70, 80, 96)


class EndCut:
    def __init__(self, name, source, columns, cap_top, course_top, course_bottom, mirror_second_course=False, roof_slope=None):
        self.name = name
        self.source = source
        self.columns = columns
        self.cap_top = cap_top
        self.course_top = course_top
        self.course_bottom = course_bottom
        self.mirror_second_course = mirror_second_course
        self.roof_slope = roof_slope


END_CUTS = (
    EndCut('edge_end_gl_a', 'edge_outer_gl_a', columns=(550, 1014), cap_top=480, course_top=715, course_bottom=955, mirror_second_course=True),
    EndCut('edge_end_gl_b', 'edge_outer_gl_b', columns=(441, 1024), cap_top=418, course_top=708, course_bottom=966, roof_slope=((740, 418), (1024, 520))),
)


def load(path):
    return np.array(Image.open(path).convert('RGBA'))


def above_roof_slope(height, width, slope, origin):
    mask = np.zeros((height, width), bool)
    if slope:
        (x_start, y_start), (x_end, y_end) = slope
        columns = np.arange(width) + origin[0]
        roof_row = y_start + (columns - x_start) * (y_end - y_start) / (x_end - x_start) - origin[1]
        mask = (np.arange(height)[:, None] < roof_row[None, :]) & (columns >= x_start)[None, :]
    return mask


def stack_second_course(piece, course_top_row, mirror):
    course = piece[course_top_row:]
    return np.vstack([piece, course[:, ::-1] if mirror else course])


def fill_canvas(piece):
    height, width = piece.shape[:2]
    scale = max(CANVAS_WIDTH / width, CANVAS_HEIGHT / height)
    scaled = Image.fromarray(piece).resize((round(width * scale), round(height * scale)), Image.NEAREST)
    return np.array(scaled)[: CANVAS_HEIGHT, -CANVAS_WIDTH:], scale


def outline_left_edge(canvas, width):
    column = canvas[:, :width]
    column[column[..., 3] > 0] = OUTLINE_COLOR


def cut_cap_top(window, cap_top_row, roof_slope, origin):
    solid = window[..., 3] > 0
    kept = solid.copy()
    kept[:cap_top_row] = False
    kept &= ~above_roof_slope(*window.shape[:2], roof_slope, origin)
    cut = window.copy()
    cut[~kept] = 0
    removed = solid & ~kept
    ring = kept & nd.binary_dilation(removed, iterations=OUTLINE_SOURCE_PIXELS)
    cut[ring] = OUTLINE_COLOR
    return cut[cap_top_row:]


def build(cut):
    source = load(f'art/gen/{cut.source}.png')
    first, last = cut.columns
    window_top = cut.cap_top - OUTLINE_SOURCE_PIXELS
    window = source[window_top: cut.course_bottom, first:last]
    window = cut_cap_top(window, OUTLINE_SOURCE_PIXELS, cut.roof_slope, (first, window_top))
    piece = stack_second_course(window, cut.course_top - cut.cap_top, cut.mirror_second_course)
    canvas, scale = fill_canvas(piece)
    outline_left_edge(canvas, round(OUTLINE_SOURCE_PIXELS * scale))
    return canvas, scale


def content_size_in_view_pixels(canvas):
    box = Image.fromarray(canvas).getchannel('A').getbbox()
    return box, (box[2] - box[0]) * END_DISPLAY_HEIGHT / CANVAS_HEIGHT, (box[3] - box[1]) * END_DISPLAY_HEIGHT / CANVAS_HEIGHT


def preview_tile(image, display_height):
    height = display_height * PREVIEW_PIXELS_PER_VIEW_PIXEL
    return image.resize((round(image.width * height / image.height), height), Image.BOX)


def write_preview(rim_name, end_names):
    tiles = [preview_tile(Image.open(f'art/gen/{n}.png').convert('RGBA'), h) for n, h in [(rim_name, RIM_DISPLAY_HEIGHT)] + [(n, END_DISPLAY_HEIGHT) for n in end_names]]
    sheet = Image.new('RGB', (sum(t.width for t in tiles) + PREVIEW_GAP * (len(tiles) + 1), max(t.height for t in tiles) + 2 * PREVIEW_GAP), PREVIEW_BACKGROUND)
    x = PREVIEW_GAP
    for tile in tiles:
        sheet.paste(tile, (x, PREVIEW_GAP), tile)
        x += tile.width + PREVIEW_GAP
    os.makedirs(os.path.dirname(PREVIEW), exist_ok=True)
    sheet.save(PREVIEW)


def main():
    for cut in END_CUTS:
        target, backup = f'art/gen/{cut.name}.png', f'art/old/{cut.name}.png'
        if not os.path.exists(backup):
            shutil.copy(target, backup)
        canvas, scale = build(cut)
        Image.fromarray(canvas).save(target)
        box, width, height = content_size_in_view_pixels(canvas)
        print(f'{cut.name}: canvas {canvas.shape[1]}x{canvas.shape[0]}, content box {box}, {width:.1f}x{height:.1f} view px at height {END_DISPLAY_HEIGHT}, scale {scale:.3f}')
    write_preview(END_CUTS[0].source, [cut.name for cut in END_CUTS])


if __name__ == '__main__':
    main()
