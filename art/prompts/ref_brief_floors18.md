# Скелет промпта рефа этажей 1–8 (задача 2311)

Скелет для 2312–2315: общая шапка (входные картинки, камера, масштаб, правила) одна на все четыре типа, у каждого кандидата свой слот.
Числа сняты с `ref.png` (замеры и источники — `study/floors18/brief.md`, раздел «Общая рамка»). Промпты пишутся на английском; в
`art/prompts/ref_<тип>_v<N>.txt` кладутся блок «ШАПКА» без изменений и заполненный блок «СЛОТ ТИПА». Шапку не переписывать по типам:
если число надо поправить, правится здесь и во всех промптах раунда разом.

**Порядок второго раунда (решение автора 11.12.2026).** `ref.png` на вход не подаётся. Картинок две, порядок важен:

1. `study/refs/ref_cave_water_camera_v2.png` — только геометрия карты: рваные края, извилистые ходы, разные залы, перепады. Материалы,
   цвета, свет, вода и скала пещеры не берутся.
2. `study/floors18/hero_scale.png` — только герой (`art/gen/hero.png` высотой 72 px в центре прозрачного холста 1536×1024): облик,
   масштаб, пиксель. Камера и масштаб заданы в шапке словами.

Материалы, палитру, свет и комнаты каждому кандидату назначает автор промпта, и кандидаты заметно различаются между собой. Каждая
комната с первого взгляда объясняет, зачем она в подземелье; детских, жилых комнат, грядок, животных, праздников, круглого зала и
круговой планировки нет. Сюжет «последнего города» отменён.

Подача в генератор (из корня проекта):

```sh
python3 ~/.claude/skills/ref2game/scripts/gen.py one ref_<тип>_v<N> art/prompts/ref_<тип>_v<N>.txt --provider codex_without_style_bible --size 1536x1024 --alpha none --no-style-ref --ref "study/refs/ref_cave_water_camera_v2.png=floor plan shape only: the ragged outline of the map, the different hall shapes and the bending passages; take no material, colour, light, water or rock from it" --ref "study/floors18/hero_scale.png=the hero only, at his exact size on an empty canvas as large as the output: his look, his height and the pixel size; the empty background is not a scene"
```

Ключи не убирать: они не дают подмешать в промпт библию стиля и `ref.png`.

## ШАПКА (одинаковая у всех типов)

```
This is a CONCEPT FRAME of one MAN-MADE location of a top-down dungeon crawler, not a game asset. The two attached images have narrow jobs.

IMAGE 1 IS ONLY A FLOOR PLAN, NOT A PICTURE TO REPAINT. It happens to show a natural cave. Use only the SHAPE of its map: the ragged uneven outline against black void, halls of very different shapes and sizes, bays and notches in their edges, passages that bend and pinch, a crossing over a gap, small changes of level. Read it as a flat two-tone silhouette and then forget the picture. Nothing seen inside it may appear in your image: not its rock, boulders, water, waterfalls, plants, mushrooms, crystals, tent, campfire, treasure, colours or lighting. Your location is built by masons and carpenters: every wall and floor is made by hand from the materials named below. The built walls follow that irregular shape in short straight stretches at changing angles, with stepped corners, niches, buttresses and collapsed bits.

IMAGE 2 IS ONLY THE HERO, shown at his exact final size on an empty canvas as large as your image. Take from it his look, his height and the pixel size. Its empty background is not part of the scene.

CAMERA. A flat top-down 3/4 view of a 16-bit action RPG. The camera looks steeply down: the floor is seen almost from straight above and fills most of every room; of walls and objects you see the top and a short front face. Vertical edges stay vertical. No horizon, no vanishing point, no isometric diamond grid, no tilt.

SCALE. The hero (red cape, steel armour, a sword in his hand) is 72 pixels tall in the 1536x1024 image, 7 percent of the image height: small against the map. The image is about 21 hero heights wide and 14 tall. One floor tile is 27 pixels. A skeleton is 65 pixels, a goblin 61, a spider 45. Do not zoom in.

WALLS ARE VERY LOW. Every wall is 26 pixels from the floor to its top, one low course that reaches the hero's thigh. This includes the FAR wall at the top edge of each room: it is exactly as low as the near wall. Never paint a tall wall as a backdrop behind a room. Beyond a wall there is only its narrow flat top and then black void. Image 1 has tall rock behind its rooms: do not copy that. A change of level is a few steps, its drop no higher than a wall.

OBJECTS ARE LOW. Nothing static is taller than 54 pixels: the tallest object reaches the hero's chest, and the hero is taller than everything in the location. Furniture is squat and wide. No tall cupboards, bookcases, chimneys, pillars, statues, lamp posts, banners, hanging things, arches, canopies or anything else that covers floor.

PLAN. EXACTLY 5 ROOMS, the five listed below, and no other room or side chamber. Passages 55 to 80 pixels wide (2 to 3 tiles) join them, with black void between the rooms. Room 1 is the largest, at least 430 by 290 pixels, and its middle is completely empty so a fight can happen. Rooms 2 to 5 are each at least 300 by 260 pixels. In the middle of EVERY room lies an empty square of bare floor at least 220 by 220 pixels (8 by 8 tiles). Objects stand only along the walls, 3 to 5 per room, with gaps between them. The plan is lopsided and wandering: no round or octagonal room, no circular floor pattern, no rooms set in a ring around a central one. Every room can be reached on foot.

EVERY ROOM HAS AN OBVIOUS JOB. A player understands at first glance what each room was for and why it is down here, from two or three big unmistakable objects. Nothing domestic or cheerful: no bedroom, nursery or living room, no plants or crops, no farm animals or pets, no party decorations.

DARK. The image is dark and low-key. At least half of all floor lies in deep shadow, nearly black yet still readable. Light comes only from small sources, each a visible low object with a tight pool of light no wider than two hero heights; between the pools the floor sinks into darkness. No overall ambient light, no evenly lit room. The void around the location is pure black.

ACTORS. In room 1 stand the hero, one skeleton, one goblin and one spider, well apart. The spider is dark violet with red eyes. No floor is violet or purple, and under each monster the floor differs strongly from it in brightness, so every silhouette reads at once.

RENDERING. Crisp pixel art: every pixel a hard square of one flat colour on one even grid, one art pixel about 1.6 image pixels, a 1-pixel dark outline around characters and objects, no smooth gradients, no painterly blur.

READABLE FOR CUTTING INTO ELEMENTS. Each room shows a clean patch of its floor. At least one straight wall stretch of 8 tiles, an outer corner, an inner corner and a doorway are unobstructed. At least 10 different objects in all, at least 4 kinds of light, a few kinds of floor decals, at least 3 kinds of ground detail besides floor and wall.

NOT ALLOWED. No text, letters, numbers, UI, HUD, panels, minimap, health bars, logos or watermark.
```

## СЛОТ ТИПА (заполняется на каждый кандидат)

```
LOCATION: <the type, its floors, its place in the descent; the boss of the last floor as a hint in one sentence>.
THIS CANDIDATE: <short name of the idea>.
WALLS: <material>.
FLOOR: <material>.
PALETTE: <dominant colours>.
LIGHT: <at least 4 kinds of light sources, each a low object>.
PLAN OF THIS CANDIDATE: <how the 5 rooms are strung together; asymmetric, never a ring>.
THE FIVE ROOMS:
1. <MAIN HALL and its job; empty in the middle>
2. <ROOM and its job: two or three big unmistakable objects>
3. <...>
4. <...>
5. <...>
GROUND DETAILS: <at least 3 kinds besides floor and wall>.
```

## Заполнение по типам

| Слот | Подземелье (2312) | Крипты (2313) | Огненные глубины (2314) | Чертоги (2315) |
|---|---|---|---|---|
| LOCATION | the dungeon, floors 1 and 2: the first descent | the crypts, floors 3 and 4: deeper, older and quieter | the fiery depths, floors 5 and 6: a place where something was made and still works | the halls, floors 7 and 8: the finale of the chapter, the grandest place so far |
| Босс (намёк) | queen of the spiders, floor 2 | high necromancer, floor 4 | master of the forge, floor 6 | demon lord, floor 8 |
| Комнаты | столовая и винный погреб у всех кандидатов (понравились автору) | выбирает автор промпта | выбирает автор промпта | выбирает автор промпта |

Материалы не повторяют целиком затопленную пещеру, магму и соседние типы.

## Проверка кандидата

Критик 2312–2315 меряет по этому списку и пишет числа, не оценки на глаз: рост героя 66–80 px; грань любой стены, в том числе дальней,
не выше 26 px; ни один неподвижный предмет не выше 54 px; ровно 5 комнат; главный зал не меньше 430×290 px с пустой серединой; в каждой
комнате пустой квадрат пола не меньше 220×220 px; ходы 55–80 px; ровного пола не меньше двух третей; не меньше половины пола в глубокой
тени; прямой отрезок стены от 8 плиток, оба угла и дверной проём; не меньше 10 видов пропсов, 4 видов света, 3 видов деталей земли;
монстры читаются на полу; нет текста и панелей. По решению автора: назначение каждой комнаты понятно с первого взгляда; нет жилых и
детских комнат, грядок, животных, праздника, круглого зала и круговой планировки; из пещеры взята только геометрия. Отдельно — на
непохожесть: кандидат рядом с `ref.png`, `ref_cave_water.png`, `ref_cave_lava.png`, рефом 212 того же типа и остальными кандидатами на
одном листе (`sheet.py`). Кандидаты одного раунда различаются материалом стен и пола, палитрой и светом.

## Детали обязательны (решение автора 12.12.2026, раунд 4)

Все рефы 2313 и следующих получают блок требований по деталям в конце промпта (текст в `art/prompts/ref_dungeon_v27.txt` и `v28.txt`, от слов «DETAIL ROUND»). Цели в числах и разбор разрыва с пещерами: `study/floors18/detail_gap.md`; замеры: `python3 tools/measure/detail_gap.py <имена кадров>`.
Правка блока идёт во все промпты раунда разом. Блок не отменяет ничего из шапки: счёт крупных предметов (3–5 на комнату), пустые середины, высоты и темнота остаются; мелочь считается отдельно и мельче крупных предметов.

Доработка готового кадра (`ref_dungeon_v19` … `v26`, из v7–v13 и v17): на вход идёт только сам кадр, реф пещеры не подаётся (он тянет генератор нарисовать пещеру).

```sh
python3 ~/.claude/skills/ref2game/scripts/gen.py one ref_dungeon_v19 art/prompts/ref_dungeon_v19.txt --provider codex_without_style_bible --size 1536x1024 --alpha none --no-style-ref --ref "art/gen/ref_dungeon_v7.png=the frame to redraw with more fine detail: keep its map outline, every room, every large object, the hero and the monsters at the same places and poses, its palette and its light; only small detail is added"
```

Соответствие: v19 из v7, v20 из v8, v21 из v9, v22 из v10, v23 из v11, v24 из v12, v25 из v13, v26 из v17. Новый кадр по богатому описанию: v27 (облик v13) и v28 (облик v17), подача как в разделе выше (реф пещеры и `hero_scale.png`).
