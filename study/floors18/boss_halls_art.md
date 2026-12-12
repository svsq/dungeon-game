# Залы боссов 2-го и 4-го этажей: недостающий арт (2329)

Залы лежат в реестре обликов (`live/data_looks.js`: `REDBRICK_BOSS_HALLS`, `GLACIER_BOSS_HALLS`). Ниже имена, которые залы уже ставят, а картинок
для них нет: сцена их пропускает, пока картинка не придёт. Размеры в view px (ширина × высота), как в `propSize` облика и в `live/sizes.js`
(`HEIGHT`, для декалей `DECAL_LONG` — длинная сторона). Стиль, палитра и масштаб — блоки «Red brick look» и «Glacier look» в `art/style_bible.txt`,
рефы `study/refs/ref_floor_redbrick.png` и `study/refs/ref_floor_glacier.png`. Пропы с альфой, вид 3/4 сверху, как у остального набора облика.

## Красный кирпич, гнездо паука (`boss_spider`, этаж 2)

| Имя | Вид | Размер | Строка для промпта |
|---|---|---|---|
| `cocoon_rb_a` | проп | 30 × 56 | a human-sized silk cocoon standing upright against a brick wall, grey-white spider silk wound tight, a boot showing at the bottom |
| `cocoon_rb_b` | проп | 48 × 32 | a silk cocoon lying on brick floor, wrapped body shape, loose silk strands stuck to the floor around it |
| `egg_clutch_rb` | проп | 56 × 40 | a heap of a dozen pale spider eggs bound in silk, faint sickly yellow-green glow from inside the eggs |
| `dc_webfloor_rb` | декаль | 120 (длинная сторона) | a sheet of torn spider silk spread flat over brick floor, thin and semi-transparent, strands running to the edges |
| `dc_bonepile_rb` | декаль | 50 | a small heap of gnawed bones and a skull on brick floor, bits of silk stuck to them |
| `wd_web_rb_a` | деталь стены | 40 × 48 | a thick cobweb hanging down the face of a red brick wall, dusty grey |
| `wd_web_rb_b` | деталь стены | 28 × 36 | a smaller cobweb with a silk strand running down a brick wall face |

## Ледник, зал некроманта (`boss_necro`, этаж 4)

Арта ледника пока нет вовсе (2322); здесь только то, что добавил зал сверх списка облика.

| Имя | Вид | Размер | Строка для промпта |
|---|---|---|---|
| `ice_altar_gl` | проп | 96 × 64 | a long altar slab carved out of blue ice, frozen offerings and a skull on top, cold blue rune light glowing inside the ice |
| `sarcophagus_gl_a` | проп | 56 × 64 | an upright stone sarcophagus sealed inside a block of clear blue ice, frost on its lid |
| `sarcophagus_gl_b` | проп | 88 × 48 | a stone sarcophagus lying in a slab of ice, its carved lid seen through the ice, snow drifted against it |
| `lectern_gl` | проп | 36 × 56 | a wooden lectern rimed with frost, an open old book on it, a candle stub frozen to its edge |
| `ice_column_gl` | проп | 44 × 80 | a thick column of blue ice from floor to ceiling, cracked, icicles at its foot; the fight's cover (drawn as the stone `pillar` until it comes) |
| `ritual_circle_gl` | декаль | 192 | a necromancer's ritual circle cut into frozen stone floor, runes in a ring, frost-filled grooves, faint dark stains |
| `dc_pages_gl` | декаль | 30 | a few loose torn book pages frozen to the floor |
| `wd_runes_gl` | деталь стены | 30 × 32 | glowing cold blue runes carved into an ice-covered stone wall face |

Остальное, что ставят залы, уже есть: у гнезда `web_nest_rb`, `cage_fence_rb_a/b`, `cage_door_rb`, `spider_egg_rb_a/b`, `dc_web_rb_a/b`,
`dc_bones_rb_a/b`, `dc_bloodpuddle_rb_a/b`, `dc_cloth_rb_a`, `dc_coins_rb`, `shackles_rb`, `wd_chain_rb_a`, `wd_hole_rb_b`, фонарь (`torch_stand` →
`lantern_rb_a`); у зала некроманта `candles`, `pillar` (пока на месте `ice_column_gl`) и имена из списка облика 2 (`brazier_gl`, `ice_block_gl`,
`dc_bones_gl_*`, `dc_bonepile_gl_*`, `dc_iceshard_gl_c`, `wd_icicles_gl_*`, `wd_frost_gl_a`), которые придут с артом ледника.

Когда картинка придёт: высота уже стоит в `live/sizes.js`; ширина в `propSize` облика должна совпасть с нарисованной (`floorLooksPropSizeCheck`).
