# Скелет промпта рефа этажей 1–8 (задача 2311)

Скелет для 2312–2315: общая шапка (камера, масштаб, правила) одна на все четыре типа, у каждого типа свой открытый слот. Числа
сняты с `ref.png` (замеры и источники — `study/floors18/brief.md`, раздел «Общая рамка»). Промпты пишутся на английском, как все
`art/prompts/ref_*.txt`; из этого файла в `art/prompts/ref_<тип>_v<N>.txt` кладутся блок «ШАПКА» без изменений и заполненный
блок «СЛОТ ТИПА». Шапку не переписывать по типам: если число надо поправить, правится здесь и во всех промптах разом.

Подача в генератор: `python3 <skill>/scripts/gen.py one ref_<тип>_v<N> art/prompts/ref_<тип>_v<N>.txt --provider codex_without_style_bible --size 1536x1024 --alpha none --no-style-ref --ref "ref.png=guidance for the camera, the scale and the pixel rendering only; do not copy its rooms, props, colours, lighting or composition"`.
Ключи не убирать: они не дают подмешать в промпт библию стиля. Единственный вход-картинка — `ref.png`, он передаётся через `--ref`
с этой ролью. Не добавлять `--ref` с пещерами, магмой, старыми рефами 212 и кандидатами других типов: они тянут облик за собой.

## ШАПКА (одинаковая у всех типов)

```
This is a CONCEPT FRAME of one location type of the same game as Image 1, not a game asset. Image 1 is guidance for the CAMERA,
the SCALE and the pixel RENDERING only. Do not copy its rooms, architecture, props, colours, lighting or composition: the
location below is new and must look different from Image 1.

CAMERA. Exactly the camera of Image 1: a flat top-down 3/4 dungeon-crawler view. The floor is seen almost straight from above
and fills most of the frame. Only the front face of walls and props is visible. No horizon, no perspective convergence, no
isometric relief, no tilt.

SCALE. The hero (red cape, steel breastplate, sword) is about 72 pixels tall in the 1536x1024 image (about 7 percent of the
image height) and is the tallest thing standing in the frame. One floor tile is about 27 pixels. Skeleton about 65 pixels,
goblin about 61, spider about 45. The frame is therefore about 21 hero heights wide and 14 tall.

RENDERING. As Image 1: pixel art, every pixel a hard square of one flat colour on one even grid, one pixel is about 1.6 image
pixels, a 1-pixel dark outline around characters and props, no smooth gradients or painterly blur. Low-key: deep shadow, strong
falloff of light, saturated colour only in light sources and in the location's own accent. Unlit rock beyond the rooms is pure
black void.

PLAN. One continuous play area made of several halls and passages, not one room: 4 to 6 halls of different size and shape joined
by 2 to 3 tile wide passages and doorways, cut out of black void and filling the frame edge to edge. The central hall is at least
6 hero heights wide and 4 deep and is free of props, so a fight can happen: the hero stands in it with 2 or 3 monsters
(skeleton, goblin, spider). Every walkable place is reachable: any hazard, gap or deep surface is crossed by a visible path,
bridge or stepping stones. At least two thirds of the interior is plain walkable floor.

HEIGHT LIMITS. Walls are LOW: only a short front face, one row of blocks, at most 26 pixels, along the edge of each hall. No
tall walls or cliffs. Nothing static (prop, statue, pillar, obelisk, column, stalagmite, tree, machine) rises above two tiles,
about 54 pixels: the hero is taller than every static object. Nothing covers the floor: no roofs, ceilings, overhangs, arches
or bridges that hide floor, no hanging objects, no mist or smoke sheet over the floor, no foreground that blocks the view of a
hall. The floor of every hall is visible in full.

READABLE FOR CUTTING INTO ELEMENTS. Every hall has a clear patch of open floor of at least 3 by 3 hero heights without props,
lights or decals, to cut a floor texture from it; where the floor material changes, the edge is visible. At least one straight
wall run of 8 tiles or more, an outer corner, an inner corner and a doorway are visible and not hidden by actors. At least
10 different props stand apart from each other and from the walls, each with about one hero height of free floor around it, none
overlapping an actor. Every light source is a visible object with its own pool of light on the floor around it; at least 4 kinds
of light or glow. A few kinds of floor decals (stains, litter, cracks) lie in the open floor. At least 3 kinds of ground detail
other than plain floor and wall (the location chooses which). The whole 1536x1024 image is the play area.

NOT ALLOWED. No text, no letters, no numbers, no UI, no HUD, no panels, no minimap, no health bars, no logos, no watermark.
```

## СЛОТ ТИПА (заполняется на каждый кандидат)

Слот ничего не говорит о материалах, поверхностях, рельефе, цвете и свете: их кандидат придумывает сам. Строка ANGLE необязательна
и идёт от автора промпта, не от брифа.

```
LOCATION: <name of the type and its floors>.
PLACE IN THE STORY: <one or two lines of mood and position in the descent, kept open>.
POSSIBLE BOSS HALL: <the boss of the last floor, as a hint only: one hall of the plan may be the place of this boss; the look is
yours>.
MUST NOT RESEMBLE: <the list of the other types and places, by their role names only>.
OPEN: Invent the location yourself: its materials, its surfaces, its terrain, its light sources and its colours, its props and
the signature features that make it one clearly recognisable place. Nothing in this prompt limits these choices except the
camera, scale, height and plan rules above.
ANGLE: <optional: one sentence about the PLAN or the idea of the place, chosen per candidate by the prompt author; never a
material, a colour or a prop list>.
```

## Заполнение по типам

| Слот | Подземелье (2312) | Крипты (2313) | Огненные глубины (2314) | Чертоги (2315) |
|---|---|---|---|---|
| LOCATION | the first descent below the town, floors 1 and 2 | the second descent, floors 3 and 4 | the third descent, floors 5 and 6 | the last descent of the chapter, floors 7 and 8 |
| PLACE IN THE STORY | the cellars of the last city; the first thing seen after the town; a place the hero is still strong enough for | the ancestors' burial quarter; deeper, older and quieter than the first descent | the craftsmen's quarter; a place where something was made and still works | the town hall and the scholars' halls; the finale of the chapter, the grandest place so far |
| POSSIBLE BOSS HALL | queen of the spiders, floor 2 | high necromancer, floor 4 | master of the forge, floor 6 | demon lord, floor 8 |
| MUST NOT RESEMBLE | the crypts, the fiery depths, the halls of floors 7-8, a flooded natural cave, a magma cavern | the dungeon, the fiery depths, the halls of floors 7-8, a flooded natural cave, a magma cavern | the dungeon, the crypts, the halls of floors 7-8, a flooded natural cave, a magma cavern | the dungeon, the crypts, the fiery depths, a flooded natural cave, a magma cavern |

Строки PLACE IN THE STORY и POSSIBLE BOSS HALL взяты из `docs/WORLD_BIBLE.md` (раздел «Эпохи и боссы кампании») и сказаны так, чтобы не
подсказывать вид. Автор пишет свои строки вместо них, если захочет.

## Проверка кандидата

Критик 2312–2315 меряет по этому списку и пишет числа, не оценки на глаз: рост героя 66–80 px; передняя грань стены не выше 26 px;
ни один неподвижный предмет не выше 54 px; центральный зал не меньше 6×4 ростов героя и без пропсов; 4–6 залов и 2–3 ходов шириной
2–3 плитки; ровного пола не меньше двух третей; чистые участки пола 3×3 роста в каждом зале; прямой отрезок стены от 8 плиток, оба
угла и дверной проём; не меньше 10 видов пропсов, не меньше 4 видов света, не меньше 3 видов деталей земли; нет текста и панелей.
Отдельно — на непохожесть: кандидат рядом с `ref.png`, `ref_cave_water.png`, `ref_cave_lava.png`, рефом 212 того же типа и кандидатами других
типов на одном листе (`sheet.py`). Меряется вид в целом: отдельный общий элемент не в счёт, отклоняется кандидат, который целиком читается
как та же локация.
