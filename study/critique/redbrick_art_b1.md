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
