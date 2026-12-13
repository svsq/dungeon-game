# Критик ассетов облика 1 (красный кирпич), пачки 1а и 2 (задача 2321)

Дата: 12.12.2026. Слепой проход: сначала смотрел файлы и реф, потом читал блок стиля и список. Что смотрел: `art/gen/{floor,floorpath,wall,walltop,rim}_rb_tex.png`, 12 пропсов пачки 2, реф `study/refs/ref_floor_redbrick.png` (кропы ×3–×4), для уровня качества `floor_mg_tex`, `wall_mg_tex`, `walltop_mg_tex`, `wall_cv_tex`, `forge_mg`, `stairs_mg` и старые `floor_d_tex`, `wall_d_tex`, `walltop_d_tex`, `rack`, `barrel`, `table`. Замеры: цифры ниже посчитаны скриптом по файлам. `seamy.py` не запускал: он перезаписывает `art/gen`. Нарезки, `prep.py` и игру не запускал.

## 1. Вердикт

Стиль идёт правильно, менять его не надо. Пиксельный язык, палитра, толщина контура и теплота совпадают с рефом. Но три листа неверны по материалу, а пол ещё и по шву. Идти к пачкам 3 и 4 можно только после правки листов. Пропсы пачки 2 в основном годятся, по ним правки точечные.

Главная причина: промпты просят то, чего нет на рефе. Пол описан как «running bond, одна клетка высотой, ряд сдвинут против ряда», и генератор честно нарисовал кирпичную кладку. На рефе плиты разного размера, ряды не сквозные. Верх стены описан как «ровно 6 на 6 камней», вышла решётка одинаковых подушек.

## 2. Оценки по осям (1–10)

| Ось | Пол | Тропа | Стена | Верх стены | Обод | Пропсы |
|:---|---:|---:|---:|---:|---:|---:|
| Материал и пиксель против рефа | 3 | 6 | 5 | 4 | 4 | 6 |
| Шов на повторе | 3 | 8 | 8 | 8 | 7 | н/д |
| Читаемость на сетке 2×2 | 6 | 7 | 7 | 6 | 6 | 6 |
| Видимый повтор | 4 | 5 | 6 | 3 | 6 | н/д |
| Палитра | 5 | 7 | 5 | 7 | 6 | 7 |
| Масштаб | 7 | 7 | 7 | 7 | 5 | 7 |
| Единство набора | 5 | 6 | 6 | 4 | 4 | 5 |
| Отличие от пещер и магмы | 9 | 9 | 9 | 9 | 9 | 9 |

Причины, коротко:

- **Пол, материал 3.** Это кирпичная стена, положенная на землю. Ряды сквозные, высота плит везде одна клетка, швы идут через весь лист. У рефа плиты в 1–3 клетки шириной, бывают в 2 клетки высотой, швы упираются в чужие плиты, у каждой плиты свой тон и зерно, на стыках красные точки, углы скруглены. В нашем листе есть только скошенные углы и пятнистая заливка.
- **Пол, шов 3.** Строк в листе 15,5, а не 16: швы стоят на y = 0, 66, 131 … 991, а лист кончается на 1024. Последняя строка вдвое ниже (33 px). Это видно на повторе как узкий ряд через каждые 16 клеток. Разница крайних строк пикселей 42 при обычных 0,7 (у `floor_mg_tex` 3,0 при 1,7).
- **Пол, палитра 5.** Среднее (101, 56, 35) против рефа (105, 67, 43). Зелёного меньше, насыщенность 0,66 против 0,58: пол рыжее и «краснее», у рефа серо-коричневый, как сухая земля. Вокруг кладка стен красная, пол должен от неё отличаться.
- **Пол, повтор 4.** Трещины в листе одной формы (короткая диагональ 8–14 px, штук 9), мелкие чёрточки зерна одинаковые. Тоны плит меняются слабо (разброс 25/18/10 при 21 у рефа, но у рефа он в плитах, у нас в пятнах внутри плит).
- **Тропа (`floorpath_rb_tex`).** Ближе всего к рефу из всех листов: плиты, скруглённые углы, красные точки на стыках, зерно. Минусы: сетка жёсткая (вертикальные швы идут на одних и тех же x через 8 строк подряд), период 8 клеток коротковат, цвет чуть рыжий. Для тропы и коридоров годится.
- **Стена, материал 5.** Кладка аккуратная, но слишком ровная и слишком красная: G среднее 26 при 41 у рефа, насыщенность 0,83 при 0,72. На рефе кирпичи с неровными краями, часть серо-лиловых, часть тёпло-оранжевых на свету. У нас кирпичи одной ширины, швы линейкой, светлых кирпичей около 10 в виде одинаковых коричневых прямоугольников, трещин 8 одной формы. Из 20 строк по промпту вышло 18 (кирпич 14,2 view px вместо 13): терпимо, но принять как факт.
- **Верх стены, материал 4 и повтор 3.** 256² с крупными блоками сам по себе правильный: камень 21×20 view px, как у рефа (17×16 ref). Но блоки идут строгим чередованием тёмный-светлый по столбцам, автокорреляция 0,95 при сдвиге на два камня: это узор, а не камень. Края у всех одинаковые («кнопка» со скосом слева и сверху), без зерна и сколов, цвет заливкой. У рефа шапка с тёплой светлой кромкой сверху, тёмным низом, разной шириной камня, серо-коричневым зерном. Старый `walltop_d_tex` живее: камни разной формы.
- **Обод, масштаб 5 и единство 4.** Строка кирпича в ободе 38 px листа, то есть 9,5 view px, у стены 14 view px. Кирпичи обода в 1,5 раза мельче, чем в стене, на рефе они одинаковые. Шапка обода тоньше и темнее шапки верха стены. Горизонтальный шов 5,3 при обычных 1,3 (граница, не провал).
- **Пропсы.** Чистая пиксельная графика, один контур и один свет сверху слева, альфа жёсткая без каймы и мусора (по каждому файлу одна связная фигура, без полупрозрачных пикселей). Все не выше 64 view px. Против рефа они беднее: ровная студийная заливка, нет грязи и сколов, нет перспективы 3/4 у плоских вещей. Подробно в разделе 4.

## 3. Прямые ответы на вопросы автора

- **Пол сейчас как кладка кирпича, а реф показывает плиты?** Да. Это главный провал пачки. Видно сразу на плитке 2×2: полосы строк по 33 view px, как в стене. Причина в промпте (раздел 5).
- **Верх стены 256² с крупными блоками соответствует рефу?** По размеру камня да (21×20 view px против 21×20), по виду нет: решётка одинаковых «подушек» с чередованием по столбцам. Нужны разные ширины камней, зерно, сколы, светлая тёплая кромка сверху, тёмный низ.
- **Реф живее?** Да. У рефа неровные швы, сколы, красные точки на стыках, зерно на плитах, разные тона у соседей, мелочь вроде щебня на стыке. У нас швы по линейке, заливка пятнами.
- **Пропсы как чистые иконки?** Частично да. Лучше всего бочка, котёл, щиты (видны объём и износ). Иконками выглядят: стойка с мечами (четыре одинаковых меча строго по линейке, вертикально), стеллаж (12 одинаковых бутылок), ограда клетки (садовый штакетник с шипами), помост (плоские оранжевые плиты без кладки), очаг (гладкий овал), длинный стол (вид сверху, тарелки через равные промежутки). На рефе вещи стоят в сцене: мечи наискось, бутылки разных цветов, стол в 3/4 с тканью с одного края, очаг квадратом из блоков.
- **Единый стиль в наборе?** Нет по проекции: стойки, стеллаж, ограда, помост смотрят прямо в лоб, бочка, котёл, щиты, стол «сверху сбоку», очаг почти сверху. Старые `table`, `barrel` и пропсы магмы дают 3/4 с видимым верхом.
- **Отличие от пещер и магмы?** Хорошее. Кирпич против скалы, тёплая палитра против серой, плиты против пятен. Старые стены `wall_d`, `walltop_d` вариативнее, чем новые, это шаг назад по живости.

## 4. Файлы: принять / доработать / перегенерировать

**Перегенерировать (до первого кадра и до пачки 1б)**

1. `floor_rb_tex`. Кирпичная кладка вместо плит и шов с половинной строкой. Правка промпта в разделе 5.
2. `walltop_rb_tex`. Узор чередованием, нет зерна и разных камней. Правка в разделе 5.
3. `dais_rb`. Ровные оранжевые плиты без кладки, из-за этого читается как коробка; тон #c97735 плоский, ступени без блоков. Реф: ступени из тёсаных светлых блоков с видимым верхом.
4. `hearth_ring_rb`. Гладкий овал; на рефе квадратное кольцо из прямоугольных блоков с разными тонами и светлой кромкой.
5. `cage_door_rb`. Тёмно-серое на тёмном: средняя яркость 41 при полу 67, при высоте 51 ref px створка 28 px шириной читается тёмным прямоугольником без прутьев.

**Доработать (лёгкая правка промпта, второй проход; можно принять временно)**

6. `wall_rb_tex`. Принять как запасной, перегенерировать после пола: добавить неровные кирпичи, серо-лиловые и тёплые оранжевые, разные трещины. Стена ключевая, на ней ещё держатся кромки пачки 1б (Image 3).
7. `rim_rb_tex`. Строка кирпича 9,5 view px вместо 14. Переделать после стены, чтобы кирпич был того же размера.
8. `long_table_rb_a`. Вид сверху, дорожка по всей длине, предметы через равные промежутки. Нужен вид 3/4 и неровная раскладка.
9. `cage_fence_rb_a`. Шипы и фронтальный штакетник, средняя яркость 44. Нужны плоский верхний рельс, толстые прутья, светлая кромка.

**Принять (с замечаниями)**

10. `floorpath_rb_tex`. Лучший лист набора; принять. Брать его как образец для нового пола. В коде не растягивать больше 8 клеток периода на открытых местах.
11. `barrel_cradle_rb_a`. Лучший пропс: объём, обручи, кран, рама. Принять.
12. `cauldron_rb`. Принять. Тёмная жидкость, огонь делает свет игры.
13. `shields_rb`. Принять. Ближе всего к рефу.
14. `stove_rb`. Принять. На H 64 корпус 40 view px шириной (на рефе 55): пропс маленький, это цена среза трубы, допустимо.
15. `rack_spear_rb`. Принять. Одинаковые наконечники по линейке, но на 32 px экрана не видно.
16. `wine_rack_rb_a`. Принять. Одинаковые тёмно-зелёные бутылки; во втором виде (`wine_rack_rb_b`, пачка 3а) попросить красные и зелёные бутылки вперемешку.
17. `rack_sword_rb_a`. Принять временно. Мечи вертикальные и ровные; второй вид (`rack_sword_rb_b`, пачка 3а) попросить с наклоном.

Размеры: по габаритам записи манифеста пока выше нарисованного: `rack_sword_rb_a` по пропорции 1,71 даёт при H 64 ширину 109 view px (в манифесте 88), `long_table_rb_a` 4,15 даёт 266 (224), `dais_rb` 4,3 даёт 274, `stove_rb` 0,62 даёт 40 (50). `sizes.js` ставит высоту, ширину берёт из пропорции файла, поэтому ширину в манифесте поправить на фактическую.

## 5. Предложения по промптам (файлы не менял; вставить в `art/prompts/<имя>.txt`)

Общее для всех листов: подавать генератору в Image 2 не весь реф, а кроп нужного материала (пол: `study/refs/ref_floor_redbrick.png` область x 420–700, y 500–680; стена: x 620–900, y 330–450; верх стены и обод: x 0–300, y 40–200). Целый кадр с чёрной пустотой и кладкой стен подталкивает генератор рисовать кирпич в полу.

**`floor_rb_tex.txt`, заменить абзац Subject целиком:**

> Subject: worn flagstone paving seen straight from above, NOT brickwork and not a brick-like pattern. Irregular rectangular slabs of clearly different sizes, like a real cellar floor: most are 2 cells wide and 1 tall (32x16 art pixels), many are 3 wide and 1 tall (48x16), some are 1x1 (16x16), some are 2x2 (32x32) or 2 wide and 2 tall with an L-shaped neighbour. Seams do NOT run straight across the canvas: a seam stops where it meets a slab edge and the next one starts at another place; never more than 3 slabs in a row share the same joint line; no two neighbouring rows look alike. Each slab has its own tone among #483022 #654229 #704d32 #86613f, more muted and browner-grey than the red brick walls (low saturation, like dry earth and sandstone, less orange). The stone surface has fine grain: 2 to 3 tones of speckle, a few darker pits, and on some slabs a 1-pixel warm lighter edge (#a0724a) along the bottom and right edge only. Most slab corners are rounded by 1 to 2 art pixels. Seams are 1 art pixel of #33110d; where three or four seams meet put a single dark-red pixel dot (#4a1b12), as in the concept. A few seams are 2 pixels wide where a slab is chipped. About one slab in ten has a hairline crack of 6 to 14 art pixels, and every crack has a different shape and direction (some straight, some bent, some vertical). Never grey, never cool, never blue.

**`floor_rb_tex.txt`, в Composition добавить:**

> Seam rule: the canvas is exactly 16 rows of 16 art pixels. A horizontal seam lies at y=0 and the next one at y=256, which is the same seam wrapped, so no row is cut in half at the top or the bottom edge; count the rows: 16 rows from the top edge to the bottom edge, where a 2-cell-tall slab counts as 2 rows. The same for columns.

**`walltop_rb_tex.txt`, заменить Subject:**

> Subject: the top course of a red brick wall: squared cap stones seen from slightly above in the game's 3/4 view. Each stone shows a lighter top face (upper 5 art pixels, #6a3e2f with a 1-pixel warm lit top edge #a66f47) and a darker front face (lower 4 to 5 art pixels, #44231e). Six courses of stones, each course about 10 art pixels tall. Stones in a course have different widths, from 7 to 13 art pixels, and the joints of one course do not line up with the joints two courses above or below. Tones (#44231e #6a3e2f and one worn lighter #7d4a36) are spread at random: no two neighbouring stones have the same tone, and no column, checker or alternating pattern appears anywhere. Every stone has fine grain (2 tones of speckle), about one in four has a chipped corner or a small crack, and a few are worn and rounded. Joints are near-black red-brown (#160908), 1 art pixel. Never grey.

(Оставить: 64x64 art px, блок 4x4, бесшовно в обе стороны.)

**`wall_rb_tex.txt`, добавить в Subject перед последним предложением:**

> Bricks are slightly uneven: widths vary from 8 to 13 art pixels inside one course, corners are rounded by one pixel, a few bricks are shifted by one pixel up or down. About one brick in ten is a desaturated grey-mauve (#4a3238 #5a4448) and about one in ten a warm lit orange-red (#a8582a), so the wall is not one flat red. Cracks: three or four, each a different shape. Mortar stays near-black (#160908), with an occasional gap or loose mortar pixel. Courses: 20 courses of 6 art pixels with one 7-pixel course every fifth row, not 18.

**`rim_rb_tex.txt`, поменять описание полосы:**

> Every strip, from its top edge down: 5 art pixels of cap stones (the same stones as the high wall top: lighter top face with a warm lit edge, darker front face), then one full course of red brick 7 art pixels tall (same brick size as the high wall: 10 to 13 art pixels wide, tones #45170f #522317 #673320 #976240, some grey-mauve and some warm orange), then the upper 4 art pixels of the next course. Strips differ in where stones, bricks and chips fall.

**`dais_rb.txt`, заменить Subject:**

> Subject: a three-tier stone dais of cut sandy blocks seen from the game's 3/4 view: you see the top face and the front face of each of the three tiers. Every tier top is made of square blocks 12 to 16 art pixels wide with 1-pixel joints, block tones #a65f2b #c97735 #e29849 mixed unevenly, a 1-pixel lighter edge on the top-left of each block, a few chipped corners; every tier front face is darker (#8a4a24 #6a3414) and also divided into blocks. Tiers shrink toward the back. Bare stone only: no carpet, no scrolls, no cloth. The whole thing is no taller than 64 view pixels.

**`hearth_ring_rb.txt`, заменить Subject:**

> Subject: a square ring of cut light-sandy stone blocks around a dark ash pit, seen from the game's 3/4 view (not an oval): four blocks along the front, five along each side, the back side half hidden. Every block is a rectangle about 14 by 12 art pixels with its own tone (#c97735 #e29849 #a65f2b), 1-pixel lighter top-left edge, a darker front face. Inside the ring: dark ash and a few unlit black charcoal lumps and one crossed pair of unburnt logs; no fire, no glow, no embers.

**`cage_door_rb.txt`, добавить в Subject:**

> The frame and bars are dark iron but every bar and the frame carry a 1-pixel lighter steel edge on their top-left side (#7a7684) and a few rust-orange pixels (#8a4a24), so the gate stays readable against dark floor and brick. Bars 3 art pixels thick with 3 art pixels of gap, a thicker frame of 4 pixels, hinges and a padlock in lighter steel. Drawn as an open gate leaf at a 3/4 angle, as in the concept's cell doors.

**`cage_fence_rb_a.txt`, добавить в Subject:**

> No spikes: a flat top rail and rounded post caps. Bars 3 art pixels thick with a 1-pixel steel highlight (#7a7684) on the top-left of each bar, seen from the game's 3/4 view slightly from above so the top rail shows its upper face. Straw tufts show between the bars at the bottom.

**`long_table_rb_a.txt`, заменить Subject, главное:**

> A long wooden table seen from the game's 3/4 view: the tabletop is a band of planks seen at an angle (about 40% of the height), then the front apron and two thick legs. Not a flat top-down view. Items sit unevenly, not at equal intervals: a plate with food at one end, a tilted mug, a half loaf, a knife and bones in a loose cluster, two coins. A red cloth hangs over one end only and does not cover the table. Grime and knife cuts on the planks.

**Для пачки 3 (учесть до генерации):**

- `rack_sword_rb_b`: мечи висят наклонно (±10°), разной длины, один из трёх это топор, золотые рукояти (#c88e34); не четыре одинаковых по линейке.
- `wine_rack_rb_b`: бутылки зелёные и красно-коричневые вперемешку, две пустые ячейки, одна бутылка лежит косо.
- Всем пропсам добавить в Constraints: «a little grime: dark dirt in the crevices, a few nicks and rust or blood specks, no clean studio finish». Рефные вещи грязные, наши стерильные.

## 6. Порядок работ

1. Перегенерировать `floor_rb_tex` и `walltop_rb_tex` (с кропами в Image 2), принять `floorpath_rb_tex` как есть.
2. Доработать `wall_rb_tex`, затем `rim_rb_tex` под тот же размер кирпича.
3. Пересоздать `dais_rb`, `hearth_ring_rb`, `cage_door_rb`; доработать ограду и длинный стол.
4. Только после этого пачка 1б (кромки берут `wall_rb_tex` и `rim_rb_tex` как Image 3) и пачки 3. Вторую волну критика сделать по листам (плитка 3×3 на глаз и те же замеры шва: разница крайних строк у пола должна быть не больше 4).
5. Размеры в `sizes.js` ставить по фактическим пропорциям файлов, не по манифесту.

# Раунд 2 (после правок `21bf55b0`, арт `50963910`)

Порядок: сначала новые файлы оценены слепо по тем же осям, потом сверка с разделами 2–4 выше. Замеры скриптом, плитка 2×2, макет «верх + стена + пол + обод» в масштабе игры. Нарезки, `prep.py`, игру не запускал.

## Вердикт

К пачке 1б идти можно: `wall_rb_tex` и `rim_rb_tex` принять как образец для кромок. Остальные пачки (3, 4) тоже можно запускать. Ещё один круг нужен на одном листе: `floor_rb_tex`. Он не блокирует кромки и пропсы, делать параллельно. Мелкая правка есть у `rim_rb_tex` (пост-обработка).

## Оценки раунда 2 (было в скобках)

| Ось | Пол | Стена | Верх стены | Обод |
|:---|---:|---:|---:|---:|
| Материал и пиксель против рефа | 6 (3) | 7 (5) | 6 (4) | 7 (4) |
| Шов на повторе | 5 (3) | 8 (8) | 8 (8) | 6 (7) |
| Читаемость на сетке 2×2 | 7 (6) | 7 (7) | 7 (6) | 7 (6) |
| Видимый повтор | 5 (4) | 7 (6) | 6 (3) | 6 (6) |
| Палитра | 5 (5) | 7 (5) | 7 (7) | 7 (6) |
| Масштаб | 7 (7) | 8 (7) | 7 (7) | 8 (5) |
| Единство набора | 6 (5) | 7 (6) | 7 (4) | 7 (4) |

## Листы

- **`floor_rb_tex`: ещё круг.** Стало плитами, не кладкой: плиты 1×1…2×2 клетки, швы не сквозные, красные точки на стыках, скруглённые углы, разные трещины. Шов по высоте закрыт: разница крайних строк 6,1 при 42 раньше, узкого ряда нет (плитка 2×2 это подтверждает). Остались три дефекта:
  1. Швы лежат на краях листа. Вертикальный шов на x = 0 в 99% строк, горизонтальный на y = 0 в 96% столбцов. На повторе через каждые 16 клеток идёт сквозная прямая линия на всю высоту и ширину, видно на плитке. У рефа так не бывает.
  2. Тоны плит почти одинаковые: разброс средней яркости между плитами 6,2 при 14,5 у рефа. Четыре тона палитры не используются, зерна нет, всё одной рыжей заливкой. Насыщенность 0,68 при 0,58 у рефа, цвет по-прежнему рыжее и краснее (G 60 против 67 у рефа).
  3. Плит мелких много (1×1 и 1×2), у рефа чаще 2–3 клетки шириной. Трещины одной формы (короткая диагональ) примерно 10 штук.
- **`wall_rb_tex`: принять.** 20 рядов, швы по высоте и ширине без разрыва (5% выше нормы по горизонтали, не видно). Появились серо-лиловые и тёпло-оранжевые кирпичи, края неровные, G среднее 29 (было 26, реф 41): всё ещё краснее рефа, но читается как живая кладка. Минус: трещины одной формы «Y» шесть раз; можно оставить, на 3 рядах лица не заметно.
- **`walltop_rb_tex`: принять.** Чередования по столбцам нет, камни разной ширины, светлая тёплая кромка и тёмный лоб, сколы. Автокорреляция 0,66 при 0,95 раньше. Риск: на толстой массе стены (2 и больше клетки в глубину) строки камней дают «террасы» (макет показывает ступенчатый вид); оценить на первом кадре. Светлая полоса идёт посередине камня, у рефа она на верхней кромке: не блокирует.
- **`rim_rb_tex`: принять, мелкая правка.** Кирпич обода 11 view px против 12,5 у стены (раньше 9,5 против 14), ширина та же, шапка того же языка, что верх стены. Дефект: по ширине листа шов 10,6 при 4,5, в полосах 1 и 4 одиночная вертикальная линия в 1 px через середину кирпича на склейке. Лечится сдвигом на половину ширины и заливкой полосы по образцу `tools/seamy.py` (по горизонтали), либо игнорировать: линия тонкая, повторяется раз на 8 клеток.
- **`floorpath_rb_tex`**: без изменений, принят.

## Пропсы (единая проекция)

- **`dais_rb`: принять.** Три яруса из тёсаных блоков, виден верх и лоб, 3/4. Тон оранжевее рефа, но свет игры его уберёт. Ширина при H 64 около 216.
- **`hearth_ring_rb`: принять.** Квадратное кольцо из блоков, 3/4, брёвна и уголь без огня. Ширина при H 64 около 166.
- **`cage_door_rb`: принять.** Светлая сталь на кромках, прутья читаются, створка под углом 3/4. Яркость выросла: p90 90 при 93 раньше, но теперь есть светлая кромка и тёплая ржавчина. При ширине 34 view px на экране остаётся узкой, но видна.
- **`cage_fence_rb_a`: принять.** Нет шипов, плоский рельс, шишки на столбах, солома между прутьями, 3/4.
- **`long_table_rb_a`: принять.** Вид 3/4, предметы вразброс, ткань только с одного края. Ширина при H 64 около 220, в манифесте 224: совпало.
- Проекция в наборе теперь единая: 3/4 у всех новых пропсов, фронтальны только стойки и стеллаж у стены, как в старых `rack`.
- Альфа у всех пяти чистая: одна связная фигура, полупрозрачных пикселей нет.

## Правка для `floor_rb_tex` (раунд 3, добавить в Composition и Subject; файл не менял)

> Edge rule: no seam, joint or slab edge may lie on the left, right, top or bottom edge of the canvas; slabs must cross every edge so that the same slab continues on the opposite edge. Slab size: most slabs are 2 or 3 cells wide and 1 or 2 cells tall, at most one slab in five is 1x1. Tone: every slab gets its own tone from the four (#483022 #654229 #704d32 #86613f), about a quarter of the slabs in each, with clear difference between neighbours; add 2-tone grain speckle on every slab. Less orange: slab colour is a dry earthy brown-grey, saturation lower than the brick walls. Cracks: at most six in the whole canvas, each of a different shape, direction and length.

Если не хочется ещё круга ради шва: на краях листа можно сдвинуть лист на 512 px по обеим осям и заменить прямую линию заливкой, как в `tools/seamy.py`, но это лечит только шов, не тон и не размер плит.

## Порядок

1. Пачка 1б (кромки) и остальные пачки идут сейчас: `wall_rb_tex`, `rim_rb_tex`, `walltop_rb_tex` приняты. Для `rim_rb_tex` при желании пост-правка шва.
2. `floor_rb_tex` раунд 3 параллельно, с правкой выше; до первого кадра облика автору пол либо уходит на третий круг, либо идёт как есть с пометкой в записке.
3. Заметки пачки 3 из раздела 5 остаются в силе (наклонные мечи, разноцветные бутылки, «грязь» в Constraints).

# Раунд 3 (пол после `e600f925`, пропсы пачек 3а–3в, кромки 1б)

Порядок: сначала файлы оценены слепо, потом сверка с разделами выше. Замеры скриптом по файлам, плитка 2×2, зум по сомнительным. Декали и детали стены не смотрел (не сгенерированы). Нарезки, `prep.py`, игру не запускал.

## Итог

- **Принять:** `floor_rb_tex` (с пост-правкой, без перегенерации) и 34 из 35 пропсов пачек 3а–3в.
- **Ещё раз:** все шесть кромок `edge_*_rb_*`, и `barrel_cradle_rb_b` (низкий приоритет).
- **Не создан:** `stairs_rb` (промпт есть, файла нет).
- **Главное замечание:** кромки не ложатся в клетку и не совпадают по масштабу кирпича со стеной. Спрайт занимает 36–84% холста, плечо угла несёт 3 камня, а по манифесту это одна клетка 36×36 view px. Если поставить его по манифесту, кирпич выйдет в 3 раза мельче стенного.

## 1. Пол

`floor_rb_tex`: **принять с пост-правкой.** Сверка с раундом 2 (оценка материала 6, шов 5, повтор 5): теперь материал 7, шов 7, повтор 7.

- Швы больше не лежат на краях: стыковка по x в 13% строк (было 99%), по y в 44% столбцов (было 96%). Самая длинная прямая линия шва 5 клеток по вертикали и 4,5 по горизонтали, сквозных линий нет. Повтор на плитке 2×2 не бросается в глаза, периодичность внутри листа 0,03 (было 0,5).
- Размер плит соответствует рефу: 2–3 клетки шириной, 1–2 высотой, есть L-образные. Трещин шесть, разной формы. Красные точки на стыках есть.
- Лоскутность подтверждаю. Разброс тона по плитам в норме (10,7 против 9,8–14,4 у трёх участков рефа), но скачок между соседними плитами 9,9 против 7,1 у рефа, то есть на 40% резче, и плиты залиты плоско, без зерна. Тёмные плиты рядом со светлыми дают пёстрый вид на плитке. Цвет по-прежнему рыжий: насыщенность 0,67 против 0,58 у рефа, G среднее 60 против 67.
- Дефект шва: слабая вертикальная линия в 1 px через плиты на склейке по ширине (3 места) и ступенька тона на склейке по высоте. Разница крайних столбцов 9,8 при норме 6,6, строк 18,1 при 7,3.

Пост-правка скриптом в `tools/` (источник `art/old/`, как у `seamy.py`): (1) залить склейку по обеим осям (сдвиг на половину листа и перекрёстная заливка полосы 12 px), (2) сжать контраст тона плит к среднему на 25%, (3) снизить насыщенность на 10%. Если автору не нравится результат, перегенерировать со строкой: «Slab tones differ only slightly between neighbours (one tone step), every slab has 2-tone grain speckle, colour is a dry earthy brown-grey with lower saturation than the brick walls, at most one slab in four is smaller than 2 cells.»

## 2. Пропсы пачек 3а–3в (35 файлов)

Проверено: 3/4, высота, повторы, альфа, список. Все файлы: альфа жёсткая (полупрозрачных пикселей нет), без касаний края холста, одна связная фигура (у `spider_egg_rb_b` 5 кусков из-за лоскутов паутины, у `bowl_rb` 2 из-за ложки: так задумано). Высота по манифесту везде H ≤ 64 view px (54 px рефа). Проекция единая: 3/4 у всех стоячих вещей, сверху плоские только решётки и люки, как на полу и должно быть. Грязь, сколы и пятна (кровь на бочке и столе, ржавчина) есть, иконочности нет.

**Принять (34):** `rack_sword_rb_b` (меч, топор, булава наклонно, как просил раунд 1), `arrows_crate_rb`, `desk_rb_a`, `desk_rb_b`, `round_table_rb`, `stool_rb`, `side_table_rb`, `bucket_rb`, `wine_rack_rb_b` (бутылки разных цветов, одна лежит), `bottle_crate_rb_a`, `bottle_crate_rb_b`, `lantern_rb_a`, `lantern_rb_b`, `wicker_flask_rb`, `grate_big_rb`, `long_table_rb_b`, `long_table_rb_c`, `bench_rb_a`, `bench_rb_b`, `woodpile_rb`, `hatch_rb_a`, `hatch_rb_b`, `grate_small_rb_a`, `grate_small_rb_b`, `cage_fence_rb_b`, `chain_table_rb`, `spider_egg_rb_a`, `spider_egg_rb_b`, `bowl_rb`, `shackles_rb`, `chain_floor_rb`, `scroll_rb`, `anvil_slab_rb`, `rope_rb`.

Замечания к принятым, не блокируют:

- **Ширина по пропорции файла выше манифеста.** При фиксированной высоте получается: `long_table_rb_b` 307 view px (манифест 224), `cage_fence_rb_b` 242 (160), `hatch_rb_b` 92 (72), `grate_small_rb_b` 68 (44), `bench_rb_a` 90 (72), `bench_rb_b` 109 (92), `grate_big_rb` 104 (88), `desk_rb_a` 145 (128), `chain_table_rb` 140 (120). `barrel_cradle_rb_a` и `_b` наоборот уже: 73 (96). В `sizes.js` ставить размер по ширине там, где она в манифесте важна (столы и ограда: по ширине, высота выйдет меньше), остальное по высоте.
- **Низкий контраст:** `grate_small_rb_a` и `_b` тёмные (средняя яркость 20–23 при полу 67), читаются рамкой. `cage_fence_rb_b` серый на сером, шипы вернулись и погнутый прут посередине: годится как «сломанная» версия, но не как основная.
- **Мелкие вещи в масштабе игры** (`bowl_rb` 10 px высотой, `scroll_rb` 12, `shackles_rb` 15 при H из манифеста) читаются только цветом пятна, это ожидаемо.
- **Различимость вариантов.** Хорошо различаются `rack_sword_rb_a/b`, `long_table_rb_a/b/c`, `lantern_rb_a/b`, `bench_rb_a/b`. Слабо: `wine_rack_rb_a/b` и `hatch_rb_a/b` (один силуэт, разное содержимое, терпимо), `spider_egg_rb_a/b` (один силуэт, разные лоскуты).

**Ещё раз (низкий приоритет): `barrel_cradle_rb_b`.** Силуэт совпадает с `_a` на 92%, угол тот же, отличается красным пятном и цветом обруча. На рефе бочки в ряд, но игра ставит их рядом, и две одинаковые бочки читаются копиями. Правка промпта, добавить в Subject:

> Version B stands upright on its end, as a smaller keg without a cradle, seen from the game's 3/4 view, with the lid and two iron hoops visible, a bung hole on the lid, a wine stain on one stave, no tap. It must not share the silhouette of version A.

**Не создан: `stairs_rb`.** Промпт есть (`art/prompts/stairs_rb.txt`). Нужен до сборки `RB_PROPS`, иначе у облика нет своей лестницы. Остальные пункты списка `redbrick_elements.md` (стойки, печь, щиты, бутыли, фонарь, поленница, наковальня, бухта, ограда, створка, стол с цепями, яйца паука) закрыты. Не хватает из списка: паутины в углу и гнезда (идут декалями 4б, 4г).

## 3. Кромки 1б (6 файлов): все ещё раз

Тон совпадает: кирпич и шапка из палитры стены и обода, есть серо-лиловые кирпичи, светлая тёплая кромка шапки, контур тот же. Не совпадают масштаб и посадка в клетку.

- **Масштаб кирпича.** Спрайт, по манифесту, 36 view px (клетка). В спрайте на плечо угла приходится по 3 шапочных камня и 3–4 кирпича в ряду. Чтобы кирпич совпал с кирпичом стены (21×12,5 view px), весь спрайт надо ставить шириной около 100–120 view px, то есть 3–3,5 клетки. По манифесту кирпич выйдет в 3 раза мельче стенного.
- **Посадка в клетку.** Фигура занимает от 36% до 84% холста: `edge_outer_rb_a` 66%×63%, `edge_outer_rb_b` 74%×66%, `edge_inner_rb_a` 84%×79%, `edge_inner_rb_b` 69%×63%, `edge_end_rb_a` 54%×50%, `edge_end_rb_b` 43%×36%. Поля неравные и сдвинуты, края фигуры не лежат на краях клетки, а `prep` идёт с `notrim`, значит позиция в игре зависит от случайных полей. Кладка рамки кромки не продолжает кладку обода: по высоте рамка у кромки (кирпич в 1,5 ряда) та же, но в клетку не помещается.
- **Корень проблемы в промпте:** он одновременно говорит «36 на 36 view px, примерно 18×18 арт-пикселей» (тогда в нём помещается 1,7 кирпича) и «кирпич как на Image 3» (10–13 арт-пикселей шириной), плюс «fills the canvas with a small margin» и «transparent background with generous margins». Генератор выбрал кирпич Image 3, клетку проигнорировал.
- **Стыковка с кладкой:** по тону принять, по лицу чуть глаже стены (без зерна), на фоне шума `wall_rb_tex` кромка выглядит чище. Допустимо: так и задумано (`no fine noise`).

Решение: считать кромку куском в 2×2 клетки (64×64 view px, 32×32 арт-пикселя), кирпич и камень оставить как у стены, а в манифесте и `sizes.js` поставить H 64 (конец стены 72×100 view). На 32 арт-пикселях помещается 2,5 кирпича в ряду: угол и торец читаются.

**Правка во все шесть промптов `edge_*_rb_*.txt`: заменить абзац «In the game it is only 36 by 36…» и фразу «Transparent background with generous margins» на:**

> In the game this piece covers exactly 2 by 2 tiles, 64 by 64 view pixels, which is 32 by 32 art pixels, so the whole canvas is this square and the piece fills it edge to edge: its left and right outline touch the left and right canvas edges, its bottom face touches the bottom edge, the top of the cap row touches the top edge. The bricks are the same size as in Image 3: 10 to 13 art pixels wide and 6 to 7 art pixels tall, so one course holds only two or three bricks across the piece and the corner stone is one single big stone of about 14 by 14 art pixels. Cap row 6 to 7 art pixels, then one full course and the upper half of a second course. No margin and no empty border: nothing is drawn outside the square, and the background outside the outline is transparent only where the corner leaves the square open.

Для `edge_end_rb_a/b` вместо «64 by 64» писать «72 by 100 view pixels (36 by 50 art pixels)», для остальных четырёх 64 на 64. В `redbrick_manifest.md` и `sizes.js`: `edge_outer/inner` H 64 (ш 64), `edge_end` H 100 (ш 72), cap `128x128` и `144x200`.

Если 2×2 клетки слишком грубо для рельефа (мелкие уступы в полклетки), альтернатива: оставить 1 клетку 36×36 и просить в промпте один камень шапки и один целый кирпич в ряду, бóльшие камни, чем в стене, как на рефе (угловой камень 28×28 ref px, больше обычного 17×16). Тогда кромка читается как угловой камень, а не как кусок кладки. Выбор за автором.

## 4. Порядок

1. Пол: пост-правка скриптом (раздел 1), потом принят.
2. Пропсы: принять 34, в `sizes.js` ширины по таблице замечаний. `barrel_cradle_rb_b` второй волной. Создать `stairs_rb`.
3. Кромки: перегенерировать все шесть по правке раздела 3. Остальные листы (`wall_rb_tex`, `rim_rb_tex`, `walltop_rb_tex`) уже приняты и не меняются.
4. Декали и детали стены, когда сгенерированы: отдельный круг. Брать то же правило: размер детали сверять по кирпичу стены (21×12,5 view px).

# Раунд 4 (кромки, `barrel_cradle_rb_b`, `stairs_rb`, декали 4а–4г, детали стены 4д–4е, пол после `tools/fix_floor_rb.py`)

Порядок: слепой замер и просмотр, потом сверка с разделами выше. Для декалей и деталей стены собрал макет в масштабе игры: спрайт по `sizes`-размеру из манифеста на плитке пола или стены, затем сетка мира 2×2 (nearest). Нарезки, `prep.py`, игру не запускал.

## Итог

- **Принять:** пол, `barrel_cradle_rb_b`, `stairs_rb`, 22 декали сразу и 19 после `gridsnap`, 9 деталей стены.
- **Ещё раз:** 6 кромок, 3 декали (`dc_damp_rb_b`, `dc_grease_rb`, `dc_strawbed_rb_b`), 6 деталей стены (`wd_hole_rb_b/c`, `wd_crack_rb_a/b`, `wd_chain_rb_a`, `wd_soot_rb_a`).
- **Главное замечание:** масштаб кирпича внутри спрайтов. У кромок и у деталей стены с вшитой кладкой кирпич в 2–4 раза мельче стенного (стена 21×12,5 view px). Мелкая кладка внутри `wd_hole_rb_b` при H 13 из манифеста читается как кирпичная крошка. Детали стены не должны нести кладку, кроме дыры в один кирпич.
- **Мелкие декали** (меньше 24 view px) на сетке 2×2 исчезают или дают одно-два пятна. Это ожидаемо и закрыто планом `gridsnap` из манифеста, нужно только его выполнить.
- Своё исправление: в раунде 3 я назвал торец 72×100 view px. Это вдвое больше рефа (35×50 view px). Возвращаю 36×50.

## 1. Пол после `tools/fix_floor_rb.py`: принять

Лучше раунда 3: насыщенность 0,62 (было 0,67, реф 0,58), скачок между соседними плитами 7,0 (было 9,9, реф 7,1), среднее (100, 61, 38) против (105, 67, 43) у рефа. Горизонтальный шов на склейке залит, линии в 1 px через плиты нет. На плитке 2×2 повтор не виден, лоскутности нет. Остался только размытый светлый след в 12 px на склейке по высоте (две плиты), виден лишь при увеличении. Разброс тона по плитам 7,5 при 9,8–14,4 у рефа: чуть плосковат, не блокирует.

## 2. Кромки: все шесть ещё раз

Улучшилось: холст заполнен (outer и inner 100%×100%, поля 0–1 px), одна связная фигура, альфа чистая, тон и палитра совпадают с `wall_rb_tex` и `rim_rb_tex`, есть серо-лиловые кирпичи, шапка с тёплой кромкой.

Не принято:

- **Высота и кирпич.** Плечо L (шапка и кладка) высотой 19 view px при ободе 31: стык с прямым ободом даст ступеньку в 12 px. Курс кирпича 6–7 view px при 11 у обода и 12,5 у стены, то есть в лице 2,5 курса вместо 1,5. Ширина кирпича 16–31 view px, нормальная, кирпич получился плоским и широким. Шапочный камень 16×8 view px при 22×11 у обода.
- **Торцы** `edge_end_rb_a/b`: холст 1024×1536 (2:3), фигура 100%×48% и 42% высоты, пустые поля сверху и снизу по 26 view px, низ кладки не на низу холста. Содержимое ландшафтное (1,38:1), а нужен портрет. Это промах моей формулировки раунда 3: торец 72×100 вдвое больше рефа.

**Правка промптов `edge_outer_rb_a/b.txt`, `edge_inner_rb_a/b.txt`: заменить абзац «The bricks are the same size as in Image 3…» на:**

> The horizontal arm of the L is exactly 16 art pixels tall, which is half of the canvas height: a cap row of 5 art pixels on top, then ONE full course of bricks 7 art pixels tall, then only the upper 4 art pixels of a second course. Never three thin courses. Each brick is 10 to 13 art pixels wide and 7 tall, the same size as the bricks of Image 3, so a course holds two or three bricks across the arm. The cap stones are 11 to 14 art pixels wide and 5 tall, the corner stone is one single stone of about 14 by 14 art pixels. The arm stands on the bottom edge of the canvas and its top edge lies on the middle line of the canvas.

**Правка `edge_end_rb_a/b.txt`, заменить размерный абзац:**

> In the game this piece is 36 by 50 view pixels, which is 18 by 25 art pixels, so the whole canvas is this portrait rectangle and the piece fills it edge to edge: its bottom face touches the bottom edge, its top touches the top edge, left and right outlines touch the side edges. One big squared end stone of about 16 by 12 art pixels on top, below it the end face of the wall: two courses of bricks 7 art pixels tall, one or two bricks across (10 to 13 art pixels each). No empty margin and nothing outside the rectangle.

В манифесте и `sizes.js` торец вернуть к H 50 (ш 36), `cap=72x100 notrim`, холст генерации 1024×1536.

## 3. `barrel_cradle_rb_b` и `stairs_rb`: принять

- `barrel_cradle_rb_b`: стоячая бочка с пробкой и пятном вина, силуэт не повторяет `_a`, альфа чистая, поля нормальные.
- `stairs_rb`: пять ступеней с кирпичными щёками, 3/4, тон в палитре, ширина при H 64 около 94 (по манифесту 96). Замечание: на рефе ступени каменные светлые, у нас деревянные доски. Для облика погреба допустимо, перегенерировать не требую.

## 4. Декали (42 файла)

Все файлы: альфа жёсткая (полупрозрачных пикселей нет), края холста не задеты, цвета в палитре (зелёный только мох и стекло, фиолетового нет). Виды все из списка, разнообразие хорошее: кровь 3 кляксы, 2 лужи, 2 капли, 4 трещины, 2 пятна влаги, 3 заплаты кирпича, 2 паутины, 3 щебня, 2 соломы, 2 лежанки, 2 кости, 2 ткани.

**Принять как есть (читаются на плитке 2×2):** `dc_bloodpuddle_rb_a`, `dc_bloodpuddle_rb_b`, `dc_bloodsplat_rb_a`, `dc_bloodsplat_rb_b`, `dc_bloodsplat_rb_c`, `dc_damp_rb_a`, `dc_drag_rb`, `dc_cloth_rb_a`, `dc_cloth_rb_b`, `dc_brickpatch_rb_a`, `dc_brickpatch_rb_b`, `dc_brickpatch_rb_c`, `dc_web_rb_a`, `dc_web_rb_b`, `dc_rubble_rb_a`, `dc_strawbed_rb_a`, `carpet_rb`, `web_nest_rb`.

**Принять после `gridsnap`:** на сетке 2×2 (1 пиксель мира = 2 view px) эти декали рисуются мельче пикселя или тонкой линией и пропадают или дают смазанное пятно. Меньше 24 view px: `dc_blooddrops_rb_a`, `dc_blooddrops_rb_b`, `dc_rubble_rb_b`, `dc_rubble_rb_c`, `dc_coins_rb`, `dc_strawspill_rb_a`, `dc_strawspill_rb_b`, `dc_bones_rb_a`, `dc_bones_rb_b`, `dc_pebbles_rb`, `dc_moss_rb`, `dc_embers_rb`, `dc_wax_rb`, `dc_shavings_rb`, `dc_crumbs_rb`, `dc_glass_rb`, `dc_nails_rb`. Трещины `dc_crack_rb_a/b/c/d`: линия в 1 арт-пиксель, на тёмной плите почти не видна; при `gridsnap` брать линию толщиной в 1 пиксель мира (2 view px) и светлее на 15%. Мох сейчас три зелёных квадрата без формы: при привязке к сетке сделать два-три пятна по 2×2 пикселя мира.

**Ещё раз:**

- `dc_damp_rb_b`: внутри пятна вшита Т-образная линия шва плит, она не совпадёт со швами пола. Добавить в промпт: «No lines, no seams, no joints, no slab edges inside the stain: the stain is one organic blotch of three damp brown tones with a ragged outline.»
- `dc_grease_rb`: жёсткий чёрный ромб с кольцом оранжевых пикселей внутри, читается как дыра или ожог, а не сальное пятно. Добавить: «An irregular oily dark blotch with a soft ragged outline and two or three tiny lighter highlight pixels on top, not a diamond, no ring, no orange, no symmetry.»
- `dc_strawbed_rb_b`: на соломе серый предмет (крыса или камень), которого нет в списке; лежанка должна быть чистой. Добавить: «Only straw, no animal, no stone, no object on or in the straw; the outline is a ragged oval and the straw strands run in two directions.»

## 5. Детали стены (17 файлов)

Альфа чистая, край холста не задет, цвет в палитре. Размер проверен по кирпичу стены: во всех деталях с вшитой кладкой кирпич в 2–4 раза мельче стенного при высоте из манифеста.

**Принять:** `wd_ring_rb_a`, `wd_ring_rb_b`, `wd_chain_rb_b`, `wd_cloth_rb`, `wd_hole_rb_a`, `wd_crack_rb_c`, `wd_soot_rb_b`, `wd_bracket_rb_a`, `wd_bracket_rb_b` (кольца, цепь, скобы после `gridsnap` по плану), и `wd_shelf_rb` с оговоркой: кирпичный фон полки в 0,85 от стенного и отличается по тону от стены, но полка стоит как отдельная ниша, терпимо.

**Ещё раз:**

- `wd_hole_rb_b`, `wd_hole_rb_c`: при H 13 в спрайт вшито 4–5 курсов мелкого кирпича, кирпич в 4 view px вместо 12,5, читается как крошка. Правка: «A missing brick: a dark chipped hole exactly the size of ONE brick of Image 3 (10 to 13 art pixels wide and 7 tall), a few loose brick crumbs on its lower edge, nothing else. No bricks drawn around or inside the hole, no mortar lines, the wall around it is the wall of the game.»
- `wd_crack_rb_a`, `wd_crack_rb_b`: вшита кладка из 3 и 2 курсов мелкого кирпича. Правка: «Only a crack: a dark jagged crack line 1 to 2 art pixels wide crossing two brick courses and one vertical mortar joint, transparent background, no bricks drawn, no mortar, nothing else.»
- `wd_chain_rb_a`: цепь на вшитой колонне красного кирпича, колонна не совпадёт с кладкой стены. Правка: «Only the chain and its top bracket and bottom shackle ring, transparent background, no bricks behind it, no wall.» Образец: `wd_chain_rb_b`.
- `wd_soot_rb_a`: вшит блок кладки 4 курса мельче стенного с проступившими краями плиты. Правка: «Only the soot: a dark irregular smudge fanning upward with ragged edges, semi-dark brown-black tones only, transparent background, no bricks, no mortar.» Образец: `wd_soot_rb_b`.

Если кладку внутри деталей не убирать, альтернатива без перегенерации: поставить размеры по кирпичу стены (`wd_hole_rb_b` H 50, `wd_crack_rb_a` H 44, `wd_soot_rb_a` H 50), но тогда вшитые края заплат видны на стене. Не рекомендую.

## 6. Порядок

1. `gridsnap` для списка раздела 4 и деталей стены (кольца, скобы) по манифесту.
2. Перегенерировать: 6 кромок, 3 декали, 6 деталей стены (раздел 2, 4, 5).
3. Остальное принято, облик 1 готов по арту, кроме этих 15 файлов.

# Раунд 5 (пачка fix4 и зал паука; коммиты `c45671ad`, `8031cbae`)

Порядок: сначала слепой замер и просмотр, потом сверка с разделами 2–5 выше. Проверка размера: кромки по размеру холста 64×64 view px (торец 36×50), кирпич против стены 21×12,5 view px, макет на плитке пола и на стене в масштабе игры (сетка 2×2). Ничего не генерировал, `prep.py` не запускал.

## Итог

- **Принять (18 из 22):** `edge_outer_rb_a`, `edge_inner_rb_a`, `edge_end_rb_a`, `edge_end_rb_b`, `dc_damp_rb_b`, `dc_grease_rb`, `dc_strawbed_rb_b`, `wd_hole_rb_b`, `wd_hole_rb_c`, `wd_chain_rb_a`, `wd_soot_rb_a`, `wd_crack_rb_a`, `wd_crack_rb_b` (трещины после `gridsnap`), `cocoon_rb_a`, `cocoon_rb_b`, `dc_bonepile_rb`, `dc_webfloor_rb`, `wd_web_rb_a`, `wd_web_rb_b` (после `gridsnap`).
- **Переделать (3):** `edge_outer_rb_b`, `edge_inner_rb_b`, `egg_clutch_rb`.
- **Главная претензия раунда 4 закрыта наполовину.** Кирпич не мельче стенного у `edge_outer_rb_a`, `edge_inner_rb_a` и торцов. У `_b`-кромок он остался мелким.

## 1. Пачка fix4 (15 файлов)

**Кромки.** Холст заполнен у всех: outer и inner 100%×100%, поля 0 px (у `edge_inner_rb_b` 11–12 px и 17 отдельных кусков), альфа жёсткая, полупрозрачных пикселей нет. Торцы 36 view px шириной, холст 1024×1536.

- `edge_outer_rb_a`: принять. Кирпич в лице 21×10 view px, шапочные камни 21×9, плечо 27 view px при ободе 31, угловой камень один. Высота кирпича на 20% ниже стенной, терпимо.
- `edge_inner_rb_a`: принять. Те же размеры, короткий внешний угол читается.
- `edge_end_rb_a`: принять с оговоркой. Размер 36×43,5 view px, сверху пустое поле 7 view px, снизу 3. Торцевой камень крупный и гладкий (36×22 view px), в рефе угловой камень 35 view px, так что допустимо. Кладка торца 2 курса по 2 кирпича.
- `edge_end_rb_b`: принять. Заполняет 93% высоты, низ на низу холста, два курса по 11 view px, большой камень сверху.
- `edge_outer_rb_b`: **переделать.** Кирпич в плече 13–14 view px шириной и 6–7 высотой, то есть вдвое мельче стенного, курса 2,5 вместо 1,5. Вертикальное плечо из 4–5 одинаковых больших блоков.
- `edge_inner_rb_b`: **переделать.** Кирпич ещё мельче (12×5,5 view px), на 17 отдельных кусков, поля 11–12 px, нет тёмного контура в 1 px, который есть у остальных, кирпичи бледнее и розовее палитры стены. Не стыкуется с ободом по тону и стилю.

Правка для `edge_outer_rb_b.txt` и `edge_inner_rb_b.txt`: перегенерировать, добавив в `ref` принятые `art/gen/edge_outer_rb_a.png` и `art/gen/edge_inner_rb_a.png` («Image 4: the accepted corner of this kit: take its brick size, its outline and its tones exactly») и в конец Subject:

> Every brick is 10 to 13 art pixels wide and 6 to 7 tall, never smaller: in the horizontal arm one course holds exactly two or three bricks, never four or five. Every brick and stone has the dark 1-pixel outline (#231010) and the same warm red tones as Image 3, no pale pink, no outline-free soft edges. The whole piece is ONE connected shape touching all four canvas edges, no loose bricks, no empty border.

**Остальные 9 файлов fix4.** Альфа чистая, края холста не задеты, различимость в масштабе игры проверена.

- `dc_damp_rb_b`: принять. Шва внутри больше нет, органическое пятно трёх тонов.
- `dc_grease_rb`: принять. Неровное тёмное пятно, кольца и ромба нет.
- `dc_strawbed_rb_b`: принять. Предмет убран, чистая солома; плетение чуть похоже на циновку, не блокирует.
- `wd_hole_rb_b`, `wd_hole_rb_c`: принять. Дыра в один кирпич, без вшитой кладки; на стене читается как выбитый кирпич (в масштабе игры 21×13 view px).
- `wd_chain_rb_a`: принять. Цепь без колонны кирпича.
- `wd_soot_rb_a`: принять. Копоть без кладки, форма лучше, чем в `_b`.
- `wd_crack_rb_a`, `wd_crack_rb_b`: принять после `gridsnap`. Чистые линии без вшитой кладки, но в масштабе игры чёрная линия 1 арт-пикселя на тёмном кирпиче почти не видна. Утолстить до 1 пикселя мира (2 view px) в `tools/gridsnap.py` и осветлить внутреннюю кромку на 15%.

## 2. Зал паука (7 файлов)

Все файлы: альфа жёсткая, края холста не задеты, цвета кремовые, пепельно-розовые и коричневые.

- `cocoon_rb_a`: принять. Стоящий кокон из лент, видны ботинок и тёмное пятно, читается как жертва. Высота 56, ширина 30 view px.
- `cocoon_rb_b`: принять. Лежащий кокон в 3/4, силуэт отличается от `_a`.
- `dc_bonepile_rb`: принять. Череп, кости, нить паутины; палитра кремовая.
- `dc_webfloor_rb`: принять. В масштабе игры читается как паутина на полу. Линии розоватые, у веерных нитей нет колец, это не классическая сеть, терпимо для паутины по полу.
- `wd_web_rb_a`: принять. Большая сеть со свисающими нитями, линия в 1 арт-пиксель читается при H 48.
- `wd_web_rb_b`: принять после `gridsnap` (план манифеста). В масштабе игры почти не видна: тонкая линия цвета стены.
- `egg_clutch_rb`: **переделать.** Шестнадцать оливково-зелёных яиц. Зелёный в облике допустим только как несколько пятнышек мха, а яйца паука на `spider_egg_rb_a/b` бледные серо-кремовые. На плитке пола кладка торчит зелёным пятном.

Правка для `egg_clutch_rb.txt`, добавить в Subject:

> The eggs are pale grey-cream (#9a8e86 #b9ada3 #d8cdc2) with a darker shell edge (#6a5c58), exactly like the eggs of the accepted spider eggs in Image 3, never green, never olive, never yellow. They lie in a nest of dark purple-brown webbing (#4a3640) crossed by cream web strands (#c9b9a3), a few eggs cracked open and dark inside.

В `ref` добавить `art/gen/spider_egg_rb_a.png` как образец тона и формы яйца.

## 3. Сверка со старым отчётом

- Раздел 5 раунда 4 (кромки, высота 19 view px, курс 6–7 view px): у `_a` исправлено (27 view px, курс 10), у `_b` нет.
- Раздел 5 про детали стены с вшитой кладкой: закрыт полностью.
- Декали `dc_damp_rb_b`, `dc_grease_rb`, `dc_strawbed_rb_b`: закрыты полностью.

# Раунд 6 (fix5, снап трещин и паутины, грязные файлы в рабочем дереве; коммит `5ee2887f`)

Порядок: слепой замер и просмотр, потом сверка с разделом «Раунд 5». Для трещин собрал макет на стене в масштабе игры (сетка 2×2) рядом со старой версией из `art/old`. Ничего не генерировал, `prep.py` не запускал.

## Итог

- **Принять:** `edge_outer_rb_b`, `edge_inner_rb_b`, `egg_clutch_rb`, `wd_crack_rb_a`.
- **Переделать:** `wd_crack_rb_b`, `wd_web_rb_b` (причины и правка `tools/gridsnap_rb.py` ниже).
- **Девять грязных файлов** в рабочем дереве: это второй прогон `gridsnap_rb.py` по уже привязанным файлам. Оставить версию из `HEAD`, рабочую откатить.

## 1. fix5: три файла

- `edge_outer_rb_b`: принять. Холст 100%×100%, одна связная фигура, полупрозрачных пикселей нет. Кирпич в плече 22–26×11 view px (стенной 21×12,5), шапочные камни 22×9, курсов 1,5 (шапка, полный курс, верх следующего), плечо 27 view px при ободе 31. Тёмный контур есть, цвет в палитре стены, снизу один серо-лиловый кирпич. Раньше было 13–14×6, 2,5 курса.
- `edge_inner_rb_b`: принять. Тот же размер кирпича (19×10 view px), контур есть, один кусок, поля 0 px, плечо 24 view px. Бледно-розовый тон ушёл. Замечание: слева узкая тёмная полоса боковой грани в 3 view px, не мешает.
- `egg_clutch_rb`: принять. Яйца серо-кремовые и розоватые, без оливкового, тёмная оболочка, три вскрытых яйца с тёмной внутренностью, паутина кремовая, основание тёмно-коричневое. Тон совпадает со `spider_egg_rb_a`. Поля 85 px, силуэт 853×514, альфа чистая.

## 2. Снап трещин и паутины (cap 4 view px на ячейку 2 view px)

Макет на стене в масштабе игры:

- `wd_crack_rb_a`: принять. Читается: тёмная ступенчатая диагональ из четырёх отрезков. Минус: линия обрывистая (4 куска) и занимает половину длины исходной трещины, но на кирпиче читается как трещина, а не как пятно.
- `wd_crack_rb_b`: **переделать.** Не читается как трещина: две чёрные клетки-«кляксы» (3×2 и 2×1 ячейки) без связной линии, на стене выглядит как дыра или копоть.
- `wd_web_rb_b`: **переделать.** Это ярко-розовая непрозрачная буква «Т» (шапка в 5 ячеек и ножка в 5 ячеек), светлее любого кирпича. Не похожа на паутину и не похожа на `wd_web_rb_a`.

Чего не хватает скрипту `tools/gridsnap_rb.py` (утолщение не нужно, дело в другом):

1. Паутина идёт через режим трещин (`startswith(('dc_crack','wd_crack','wd_web'))`), поэтому её цвет осветляется на 15% (`CRACK_LIGHTEN`), и серо-лиловая нить становится розовой. Для `wd_web_*` отключить осветление.
2. Покрытие ячейки (`CRACK_COVERAGE` 0,12) выкидывает ячейки, которые линия задевает краем, и линия рассыпается. Для тонких линий брать ячейку, если в ней есть хотя бы 4% непрозрачных пикселей, а цвет ячейки брать как самый тёмный (трещина) или самый насыщенный (паутина) непрозрачный пиксель, не среднее.
3. После снапа проверять связность по 8 соседям: если компонент один и длина меньше 60% исходной, снап отклонять и брать исходник со смещением сетки на пол-ячейки.
4. Для паутины ставить альфа 200 вместо 255, чтобы нить не была плотнее кирпича.

Если правка скрипта не нужна: `wd_web_rb_b` можно заменить зеркалом и обрезкой принятого `wd_web_rb_a`, `wd_crack_rb_b` повторно привязать из `art/old/wd_crack_rb_b-20261212-233455.png` (исходник 1024).

## 3. Грязные файлы в `git status`

Файлы: `dc_blooddrops_rb_b`, `dc_crack_rb_a/b/c/d`, `dc_embers_rb`, `dc_rubble_rb_b/c`, `dc_wax_rb`. Сравнил рабочую версию с `HEAD`.

- **Что это:** тот же `gridsnap_rb.py`, прогнанный второй раз по уже привязанным файлам. В `art/old` для каждого файла есть вторая копия с отметкой `20261212-233134`, и она по размеру равна версии из `HEAD` (то есть копия уже привязанного, а не исходника 1024). Картинки не заменены, но сдвинуты.
- **Что изменилось:** трещины `dc_crack_rb_a..d` по числу пикселей те же (3264, 3072, 1088, 2112), но осветлены второй раз (среднее 41→46 у `_a`). `dc_blooddrops_rb_b` и `dc_embers_rb` стали плотнее (896→1664 и 768→1024 непрозрачных пикселей). `dc_rubble_rb_b` на 13% больше. `dc_rubble_rb_c` (80×48 → 80×56) и `dc_wax_rb` (48×32 → 48×40) сменили пропорции и вытянулись по высоте, воск раздулся с 704 до 1408 пикселей.
- **Порча или нет:** не порча, а двойной снап (потеря формы мелкая, но у `dc_wax_rb` и `dc_rubble_rb_c` видна).
- **Что оставить:** версию из `HEAD` (`git checkout -- <девять файлов>`). Кому нужны более заметные трещины: поднять `CRACK_LIGHTEN` в скрипте и один раз привязать из исходников `art/old/<имя>-20261212-180513.png`, не повторно. Защита: скрипту стоит отказываться от файла, если его размер уже равен снапнутому (кратен 8 и не больше `cap`×2).

# Раунд 7 (`wd_crack_rb_b`, `wd_web_rb_b` после исправленного `gridsnap_rb.py`; коммит `cdbab42f`)

Смотрел файлы, макет на стене в масштабе игры (сетка 2×2) и исходник `art/old/wd_web_rb_b-20261213-123908.png`. Ничего не генерировал, `prep.py` не запускал.

## Итог

- **Принять:** `wd_crack_rb_b`.
- **Переделать:** `wd_web_rb_b`. Цвет исправлен, но форму паутины снап не вернул.

## `wd_crack_rb_b`: принять

Файл 56×24 ячеек, одна связная фигура, цвет почти чёрный (среднее 7,2,4). Три ступени идут вниз по диагонали, на кирпиче читается как скол и трещина, а не как дыра. Прежние две слепые «кляксы» ушли. Грубовата (толстая 3-ячеечная ступень в середине), но для трещины на стене достаточно.

## `wd_web_rb_b`: переделать

- Цвет теперь кремовый (среднее 194,176,149), не розовый. Это принято.
- Форма всё равно «Т»: ровный вертикальный стебель в 7 ячеек и короткая горизонталь сверху с левой «ножкой». На стене в масштабе игры это столб или указатель, не паутина.
- Причина не в скрипте. Исходник сам тонкая линия в один арт-пиксель: одна нить вниз и две-три короткие нити у верха. Так и просил промпт («one long silk strand running down with a small torn web at the top»). Снап по ячейке 4 view px такую линию сохраняет, но сам рисунок не веер.

Правка промпта `wd_web_rb_b.txt`: заменить описание формы на

> a small corner cobweb, wider than it is tall: three straight silk strands fan out from one top corner point, with two curved cross threads joining them like a fan, a torn gap at one end and two threads hanging loose below; every thread is 2 art pixels wide, never a single long line and never a cross or a T shape; dusty grey-cream silk (#c8b89a, shadows #a47f84), proportion 28:36, filling about 80% of the canvas.

Запасной путь без генерации: `wd_web_rb_a` уже принят и имеет веерную форму; для `_b` поставить его зеркало (`sizes.js` `wd_web_rb_b: 36`) через небольшой скрипт отражения перед `prep.py`.

## Дополнение к раунду 7: `wd_web_rb_b` (коммит `3efbd417`)

`wd_web_rb_b` теперь отражённая копия принятой `wd_web_rb_a`, файл 1024×1024 без снапа. На стене в масштабе игры (30×36 view px) это серо-лиловая сеть нитей, читается как паутина, не «Т», не розовая. От `_a` отличается только размером и отражением: на одной стене два рядом заметны как один рисунок. Принять; в игре ставить `_b` в других местах, не рядом с `_a`. Красный кирпич закрыт: отклонённых файлов нет.
