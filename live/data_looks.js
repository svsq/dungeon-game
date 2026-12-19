// live/data_looks.js — the floor looks: the registry a floor's dressing is read from, and the runs' maps of floor to look.
// One of the DATA files (ARCHITECTURE.md §4.2): pure data and pure helpers, no state; data.js checks the set.
// A look is a record: the biome it stands on (BIOMES holds its textures, light, foes and props), its own decal pool, cobweb chance,
// layout weights, accent zones, extra props, room plan weights, texture repeat periods, and the fields later stages fill: set-piece
// halls, terrain details, light. A new look is a new entry, and a run lists which floors take it in RUNS.<id>.looks.
// Every biome has a look of its own id, so a floor with no look named takes its biome's.
(function (root) {
  const D = root.DATA || (root.DATA = {});
  const { ARCH, BIOMES, GLACIER_LANTERNS, TILE } = D;
  // planWeight: plan name → weight, over ROOM_PLANS' own; zones: the biomes an accent room may take (none: the floor keeps one look);
  // sheets: the textures a look lays in place of its biome's (floor, wall, top), plus floorPath (the corridors' floor) and rim (the low
  // rim's strips, one strip's height a cell); tile: the px after which each of them repeats, whole cells; skin: the biome's colour
  // fields it overrides (floorGrade, wallGrade, topGrade, topTint: the grade and tint a sheet painted in its own colour takes); bright:
  // its brightness in play against its concept frame (REDBRICK_BRIGHT; none: not held to one);
  // propSize: name → [width, height, material] of the props only this look has, read into PROP_W, PROP_H and PROP_MAT; halls: the forms a hewn floor cuts its plain rooms to (none: the floor
  // keeps the old straight-walled rooms); cavern: a hewn floor laid as caves (REDBRICK_CAVERN; none: as rooms and corridors);
  // relief: a hewn floor's terrain details; cacheNooks: [fewest, most] cells a hewn floor's cache is dug out past its long side, so it
  // reads as a pocket of the cave, not a slot cut in the rock; cacheSweep: whether a floor whose random tries laid fewer caches than it wanted
  // tries every host cell and side left (halls a few cells apart leave caches room only in the pockets between them and round the cluster); light: its lights (REDBRICK_LIGHT); bossHalls: its bosses' halls (REDBRICK_BOSS_HALLS);
  // webs: the cobweb decals its rooms' top corners take; spun: the top corner a web or a nest of its is drawn spun into (-1 left, 1 right;
  // unset: left), so a web hung in the other corner, or laid in a hall's corner on that side, is mirrored; banner: the chance a stretch of top wall hangs a banner; biomeProps: whether
  // its rooms draw on the biome's props as well as its own; alt: prop name → the paintings this look draws it as (the prop keeps its
  // name, light and sound); dress: a hewn floor's dressing (dungeon_dress.js), none for the looks laid the old way; breaks: its props a
  // blow breaks (CASK), none for a look whose props only rock; water: how its water is drawn (WATER_FIELDS), none for the old pools;
  // waters: the small waters its hewn floors lay (REDBRICK_WATERS), none for a floor laid the old way;
  // doorSides: the walls of a room a door may stand in ('u' its top wall, 'd' its bottom, 'l', 'r' its sides); faceJoints: a dark joint
  // down the wall's face at every cell, for a wall sheet laid in blocks a cell wide (a sheet of bricks runs its courses on unbroken,
  // and a joint every cell read as thin dark lines down it: only the wall's ends are marked); wholeOnFace: a piece against the top wall
  // (a back row's, a shop's shelves and stands) stands whole on one flat stretch of face of one height, never across a step or a corner;
  // trap: its rooms' spike plates (trapIssues): the plate's painting, its spikes' (the tall one, the short one), the back hole of each
  // cluster across the plate (x, y) as measured from the painting, the plate's grade, the patterns a trapped room lays them in, the most plates a room
  // takes (null: as many as its pattern lays), and whether two plates of a room may share a row or a column; topScatter: its wall-top sheet is laid
  // a cell-sized block at a time, each cell drawing one of the sheet's blocks at random (a sheet of separate lumps, the glacier's snow
  // caps, repeated along a long wall at its period read as a stamped row); secretCovers: what may hide
  // a cache dug from a top wall, drawn at random (a banner, a bookshelf, a statue in front of it, or a lever: a mechanism near it);
  // doorArt: its doors' stone in the tone of its walls, frame the back wall's doorway (jambs and lintel, drawn face-on round the leaf), side
  // a side wall's doorway in the edge-on leaf's oblique view and sideOpening its opening as shares of that painting [x0, y0, x1, y1]
  // (tools/measure/door_opening.py), the leaf fitted in it; stone the grade of both paintings (painted mid-tone, not as dark as the wall
  // sheets their walls' own grade brightens), leaf the saturation and brightness the leaf takes in the look (none: the old arch, and a
  // side wall's own top for its jambs)
  // wallBand: its walls drawn as the concept's ribbon one stone thick, the wall top laid only `reach` cells of rock out from the floor
  // and the faces, the abyss past it cut along the cells' edges (none: the old mass of tops, broken off into the abyss block by block)
  const ROOM_SIDES = ['u', 'd', 'l', 'r'];
  // cap: the px of wall top drawn over a face, the low rim then drawn as the same caps; course: how those caps are laid, as the
  // concepts' separate blocks (view px): blocks `block` wide along the wall, `gap` apart, each a top over a darker `front`, its top
  // corners rounded by `round`, standing up to `lift` over the line, its tone within `tone`; a front rim hangs `hang` px of its wall's
  // face into the abyss under its blocks; a side wall is a column of blocks `side.block` tall, `side.width` wide (their outer edges
  // `side.jag` apart) over an inner face `side.inner` wide; `bare` (and `side.bare` down a side wall) the share of blocks whose top
  // is the front sheet's stone; shade: the brightness the front, the top's lit lip, the hung face (its top, its foot) and the inner
  // face take against the top, the dark over the lower third of the top (its round falling away) and over the joint above the hung
  // face, and the brightness of a bare top. slant: its walls run obliquely where the floor's edge steps (dungeon_slants.js
  // wallSlants reads these knobs): a level stretch of `run` columns between two steps, and a step of `rise` rows, the staircase a
  // side wall goes down in, as the concepts' side walls slant; an upright end of a bay up to `end` rows tall is cut to a point,
  // as the concepts' halls end in a wedge of wall and never in an upright one
  const SLANT_WALLS = ['back', 'front'];
  const CAP_COURSE = { front: 10, block: [20, 28], gap: 2, round: 5, lift: [0, 4], tone: [0.8, 1.15], hang: [8, 16],
    side: { block: [14, 20], front: 6, width: 20, jag: 4, inner: 6, bare: 0 }, bare: 0, shade: { front: 0.45, lip: 1.4, under: 0.3, joint: 0.75, hang: [0.8, 0.3], inner: 0.4, bare: 1 } };
  const WALL_BAND = { reach: 1, cap: 24, course: CAP_COURSE, slant: { rise: 3, run: 3, end: 6, deep: { back: 4, front: 3 } } };
  // the glacier's caps are its big blocks carrying their snow in mounds, rounder and standing higher; as in the concept some along a
  // wall are bare stone, their tops the front sheet's stone lit, and their fronts are lit slate under the snow, not a dark band
  const SNOW_BAND = { ...WALL_BAND, course: { ...CAP_COURSE, block: [30, 42], round: 7, lift: [1, 6], bare: 0.3, side: { ...CAP_COURSE.side, block: [20, 28] },
    shade: { ...CAP_COURSE.shade, front: 1.5, under: 0.6, bare: 1.6 } } };
  // the old mass of wall tops: laid out to this many cells of rock; a band is never thicker
  const WALL_MASS_REACH = 3;
  const PLAIN_SECRET_COVERS = ['banner', 'banner', 'shelf', 'shelf', 'statue', 'statue', 'lever', 'lever'];
  // a hewn look owns no banner, bookshelf or statue: its caches open by a mechanism only, never behind the biome's old paintings
  const MECHANISM_COVERS = ['lever'];
  const TRAP_PATTERNS = ['scatter', 'checker', 'diagonal'];
  const PLAIN_TRAP = { plate: 'trap_plate', spikes: ['trap_spike', 'trap_spike_s'], holes: { x: [0.29, 0.70], y: [0.255, 0.655] }, grade: [1, 1, 0, 1], patterns: TRAP_PATTERNS, perRoom: null, aligned: true };
  const LOOK_DEFAULTS = { trap: PLAIN_TRAP, web: 0.3, decals: [], props: [], lay: { rooms: 1 }, zones: [], planWeight: {}, sheets: {}, skin: {}, propSize: {}, tile: { floor: 288, wall: 224, top: 96 }, halls: [], relief: {}, light: {}, bossHalls: {},
    webs: ['dc_web'], spun: {}, cacheNooks: [0, 0], cacheSweep: false, banner: 0.5, biomeProps: true, alt: {}, dress: {}, cavern: null, breaks: {}, water: null, waters: null, doorSides: ROOM_SIDES, faceJoints: true, wholeOnFace: false, secretCovers: PLAIN_SECRET_COVERS, topScatter: false, bright: null, chasm: null, pitDrop: false, wallBand: null, raggedFog: false, webAnchor: 0, doorArt: null };
  // webAnchor: the most cells off the rock a web trap of a spiders' room hangs (0: anywhere on its floor)
  // raggedFog: the fog of war opens as the magma caves' does, in a ragged oval round the hero and past a room's own floor only a ragged
  // reach of cells (sim_core.js reveal), for a look whose halls run open into each other (the sight's box and a room's box cut its fog
  // in straight lines through the floor)
  // a look with a low rim for its rooms' bottom walls: a leaf there stands taller than its wall, with no jamb beside it and nothing for
  // the open leaf to lie against, so its doors stand only in the tall walls
  const RIM_DOOR_SIDES = ['u', 'l', 'r'], WEB_ANCHOR = 1;
  // a look's water (scene_world.js lookWater, LOOK_WATER in scene_core.js), read at a glance as floor, shallows a hero wades and deep
  // water no one crosses: shallow, the shallows' colour laid `see` thick over the floor under them (1 hides the floor); deep, the deep
  // water's colour, opaque; lip, the band `lipW` view px wide where water meets the floor, along every bank or only the top ones
  // (lipSides, LIP_SIDES), lipGlow of it showing in the dark; brink, the line where the shallows drop into the deep;
  // streak, the colour of the strokes a stream runs with, of the swells and of the rings drops leave in still water (drips: how many);
  // snow, the frozen banks' patches of snow on the floor beside the ice; rag, how ragged the water's edge runs off the cells' line; wet, how dark the floor goes in a
  // thin band beside open water;
  // bank, how dark the wet band of floor a cell wide round the deep water goes (0: none); shine, how strongly the fires and glints show
  // in it; flow, how strongly a stream's shallows run streaked down their flow (0: all of it lies still); own, the share of its own
  // colour it shows unlit, so it keeps its hue under the fires' orange; frozen, the shallows a sheet
  // of ice with cracks and snow along their banks, every source frozen where it fell and nothing ringing round what stands in it;
  // basin, the painting of a fountain's basin
  const WATER_COLOURS = ['shallow', 'deep', 'lip', 'brink', 'streak', 'snow'], WATER_SHARES = ['see', 'bank', 'shine', 'flow', 'own', 'lipGlow', 'rag', 'drips', 'wet'], LIP_SIDES = ['all', 'top'];
  // what walking in a floor's shallows is: wade, the share of the pace kept (1 for ice, which holds a foot as the floor does), stepMat, the
  // material a step on it sounds and kicks up as, grip, the share of its own pull on its pace a body's feet keep (1: the floor's own, no
  // slide; below 1 the body changes its pace, to start, to stop and to turn, by only that share each step, so it slides on). A floor whose
  // look draws no water of its own (the old pools, the caves) has WATER_FEET.
  const WATER_FEET = { wade: 0.75, stepMat: 'water', grip: 1 }, STEP_MATERIALS = ['water', 'stone'];
  const ZONE_BIOMES = ['crypt', 'arcane', 'dungeon'], ROOM_BIOMES = ['dungeon', 'crypt', 'lava', 'arcane'];
  const BIOME_LOOKS = {
    dungeon: { decals: ['dc_crack', 'dc_grime', 'dc_rubble', 'dc_slab', 'dc_straw', 'dc_shards', 'dc_leaves'], web: 0.35, lay: { rooms: 3, maze: 2 } },
    crypt: { decals: ['dc_moss', 'dc_bones', 'dc_crack', 'dc_grime', 'dc_puddle'], web: 0.6, lay: { rooms: 2, catacomb: 3, hall: 1, maze: 1, fortress: 1, tomb: 3 } },
    lava: { decals: ['dc_soot', 'dc_rubble', 'dc_crack', 'dc_slab', 'dc_soot'], web: 0.15, lay: { rooms: 2, hall: 2, maze: 2, fortress: 1 } },
    arcane: { decals: ['dc_puddle', 'dc_crack', 'dc_grime', 'dc_slab'], web: 0.6, lay: { rooms: 2, hall: 2, catacomb: 1, maze: 1, fortress: 2, tomb: 1 } },
    cave: { decals: ['dc_moss', 'dc_pebbles', 'dc_rubble', 'dc_moss', 'dc_silt', 'dc_pebbles', 'dc_crack'], web: 0.35 },
    magma: { decals: ['dc_soot', 'dc_ash_mg', 'dc_crack', 'dc_splash_mg', 'dc_soot', 'dc_ash_mg', 'dc_rubble', 'dc_splash_mg'] },
  };
  // how the generator lights a room: lightRoom adds lights until `cover` of its floor lies within `reach` of some light's LIGHT_R
  // (cover 1: no dark corner); sconce: the gap in cells between the top wall's torches, sconceP: the chance each is hung; sticks: the most standing lights at its
  // foot; posts: the chance of a pair of torch posts by a way in; candles: the chance of a candle group; arrival: whether the first floor's
  // start room is lit for the step down from the town (two sconces, two posts, two candle groups by the stairs); cost: the kinds of light
  // added for a dark stretch, the cheapest nearest first (top, side: a wall sconce; brazier; stand: a torch post by a wall; candles),
  // a kind left out never added; bare: kinds priced like cost's, taken only by a room none of cost's kinds could light at all;
  // lootCost: the same for a chest a rule leaves in the dark (cover under 1), lit within a light's whole reach; yields: the lights laid
  // here that a dressed hall takes back once a piece of its own set lights it (a glow with `lightsHall`, dungeon_dress.js); standGap: the
  // fewest cells between a standing light the rule adds and any standing light already there, so a row of the same lantern never forms
  // (0: none; the pair of posts by a way in stands as a pair)
  // sconceAs: what stands where a top-wall sconce is drawn: 'torch' the sconce itself, 'candles' a group of candles at the wall's foot
  const SCONCE_KINDS = ['torch', 'candles'];
  const LIGHT_RULE = { sconceAs: 'torch', cover: 1, reach: 1, sconce: [3, 5], sconceP: 1, sticks: 3, posts: 0.8, candles: 0.6, arrival: true, cost: { top: 0, side: 0.5, brazier: 1.5, candles: 3 }, bare: {}, lootCost: {}, yields: [], standGap: 0 };
  // the fewest cells between two standing lights of a dressed look
  const LOOK_STAND_GAP = 4;
  const LIGHT_COSTS = ['top', 'side', 'brazier', 'stand', 'candles'];
  const lightRuleOf = (look) => ({ ...LIGHT_RULE, ...(look.light.rule || {}) });
  const define = (id, rec) => Object.assign(JSON.parse(JSON.stringify(LOOK_DEFAULTS)), rec, { id });
  const FLOOR_LOOKS = {};
  for (const [id, rec] of Object.entries(BIOME_LOOKS)) FLOOR_LOOKS[id] = define(id, { biome: id, zones: ROOM_BIOMES.includes(id) ? ZONE_BIOMES.filter((z) => z !== id) : [], ...rec });
  // the two looks of the floors laid anew: their tables are their biomes' until their own art and tables come in. Their floors are
  // hewn: halls lists the forms a plain room's box is cut to (weight p; round, the corners' exponent drawn from its range, 2 an oval
  // and higher squarer; rag, how far the edge's waves wander; edge, the noise's [inset, swing] in cells), relief the terrain details
  // (RELIEF, data_world.js) with the knobs each sets over the defaults
  const fromBiome = (id, rec) => define(id, { ...FLOOR_LOOKS[rec.biome], zones: [], ...rec });
  // a hewn floor's layouts: their knobs on its content (the halls' monsters and chests); the floor's plan is its cavern's
  const HEWN_LAY = { vaults: 1 };
  // a hewn look's floor of caves (dungeon_caverns.js), a record of `cavern`: size, the floor's map [width, height] in cells, over its
  // run's (the halls keep their boxes, a map that holds more of them lays more); halls, [fewest, most] big halls (a boss's counted), the
  // first the middle one of hub's box ([width range], [height range]) cut to one of hubForms, set off the map's middle by up to
  // hubJitter of its size, the rest of hall's cut to one of forms,
  // each set beside one laid before, gap cells of rock between their boxes, open to it by a mouth `mouth` cells wide; halls not joined
  // keep gulf cells of dark between their boxes at least, and two set a gap apart side by side are opened to each other as well;
  // along: the chance a hall a mouth joins (chamber.along: a chamber) is tried first on an end of its anchor's long axis, lying its way,
  // so the floor opened to each other runs on as a gallery; the rest are set beside any side, stepped off the row;
  // huddle (chamber.huddle): of this many places drawn with room for a box it takes the one nearest the middle hall (1: the first drawn), so the floor gathers
  // round that hall and does not trail off in rows; rag (none: its ways run straight): the necks, gates, passages and loops past the cells a door takes at each end, the `bend`
  // share of them stepping a cell aside and back, `widen` [fewest, most] cells of each a cell wider; loop: n, [fewest, most] necks w wide laid between halls already joined through others, `gap` cells of rock apart face to face,
  // so the floor's ways run round a block of dark and the stairs have a second way;
  // neck: n, [fewest, most] of the joins laid as necks, w wide over gap cells of rock to a hall of its `hall` box (the boss's hall
  // hangs off the floor by one a door wide); gate: n, [fewest, most] of the joins laid as gates, a door wide over gap cells of rock; chamber: n, [fewest,
  // most] small rooms of its `box` cut to one of its forms, each off a hall: `shut` [fewest, most] of them off it by a passage a door
  // wide over `passage` cells of rock (a door may shut it), the rest set against it and open by a mouth `mouth` cells wide, `gulf`
  // cells off the other boxes. A form (hubForms, forms, chamber.forms) is a look's hall record with a kind and its kind's knobs
  // (dungeon_forms.js): box, its own box over its join's, turn, that box may stand either way. flare: the cells a way's leg inside a box,
  // from the box's side in to its form's floor, opens out either side with each cell in (`each`; 0: the leg runs straight), `most` cells at most; smooth: the passes that round the rock;
  // islet: rock inside the floor under this many cells is dug out; rough: the passes that break its long straight walls; trim: the
  // passes that square off the edge's one-cell teeth; point: a bay's upright end `tall` [least, most] rows is narrowed to `tip` rows,
  // each column in from it `step` rows taller above and under (dungeon_caverns.js pointEnds), as the concepts' halls end in a point (the tip is as tall as the wall band's slant cuts to a wedge, and wide enough for a cache's fake wall to stand in); chamber.gap: the rock between an open chamber's box and its hall's; pop and
  // chest: the halls' monsters and chests over the layout's. shape: what its floors measure, the self-check's bounds (sim_checks_caverns.js): halls, the floor's share
  // in stretches nine cells wide and more, at least; width, the floor's median width, at least; corridors, the share in narrow ways
  // off the halls, at most; straight, the edge's share in straight runs [least, most]; rooms, the stretches five cells wide and more a
  // floor falls into, at least; biggest, the biggest stretch seven cells wide and more, its share of the floor, at most; forms, the
  // halls' forms the floors checked show, at least; spread, the biggest hall's box
  // over the smallest's on a floor, at least; doors, the share of the campaign's doors on the floors of the same numbers, at least
  // (the glacier's lower: no flooded lowland closes a hall's second way now, so fewer of its halls take doors); rings, the rock blocks
  // a floor's ways run round (enclosed rock of `islet` cells and more) a floor, at least; choice, the share of the floors with a second
  // way to the stairs (the first's middle shut) no longer than SECOND_WAY times the first, at least; aspect, the median of its stretches
  // seven cells wide's long side over the short, at least; teeth, the one-cell knobs and niches in a floor's edge, at most; blunt, the
  // cells a floor's bays end in upright (in ends as tall as its `point` takes), at most.
  const CAVERN_SHAPE_FIELDS = ['halls', 'width', 'corridors', 'rooms', 'biggest', 'forms', 'spread', 'doors', 'rings', 'choice', 'aspect', 'teeth', 'blunt'];
  // a hall of the concepts' is a pointed oval, not a box: its sides run obliquely from a short level back wall down to its ends
  // (`round` under 2), the box cuts it level where it reaches past (`reach`, across and down), and its edge steps in and out every
  // few cells (`ripple`, dungeon_forms.js), so the wall band's slants (WALL_BAND) draw it as short oblique stretches
  const FORM_EDGE = { round: [1.35, 1.7], rag: 0.2, edge: [0, 0], reach: [1.2, 1.3], ripple: { order: [6, 9], cells: [0.5, 1] } };
  const REDBRICK_HUB_FORMS = [{ id: 'cave_hub', kind: 'lobes', p: 1, n: [3, 4], main: [[0.6, 0.8], [0.7, 0.9]], lobe: [[0.35, 0.5], [0.4, 0.6]], ...FORM_EDGE }];
  const REDBRICK_HALL_FORMS = [
    { id: 'cave_oval', kind: 'oval', p: 3, ...FORM_EDGE },
    { id: 'cave_lobes', kind: 'lobes', p: 2, n: [2, 3], main: [[0.65, 0.85], [0.75, 0.95]], lobe: [[0.35, 0.5], [0.4, 0.6]], ...FORM_EDGE },
    { id: 'cave_gallery', kind: 'gallery', p: 3, box: [[22, 28], [10, 13]], turn: 1, n: [2, 3], bend: [0.6, 1], blob: [[0.75, 0.9], [0.65, 0.85]], ...FORM_EDGE },
    { id: 'cave_tongue', kind: 'tongue', p: 1, box: [[20, 26], [10, 12]], turn: 1, len: [4, 6], width: [3, 4], front: 0.6, ...FORM_EDGE }];
  // (a chamber standing tall takes a box of its own, wider than a lying one's short side: the cells a room keeps whole whatever its
  // form, dungeon_hewn.js keptBoxes, fill a box nine cells wide from side to side and leave it a rectangle)
  const REDBRICK_CHAMBER_FORMS = [{ id: 'nook_oval', kind: 'oval', p: 2, ...FORM_EDGE },
    { id: 'nook_lobes', kind: 'lobes', p: 1, n: [2, 2], main: [[0.65, 0.85], [0.7, 0.9]], lobe: [[0.4, 0.5], [0.45, 0.6]], ...FORM_EDGE },
    { id: 'nook_tall', kind: 'oval', p: 2, box: [[10, 12], [13, 15]], ...FORM_EDGE }];
  const GLACIER_CHAMBER_FORMS = REDBRICK_CHAMBER_FORMS.map((form) => (form.box ? { ...form, box: [[10, 12], [12, 14]] } : form));
  // (the halls of both looks stand apart as the concepts' rooms do, each behind its own ribbon of wall with the dark past it, and open
  // to each other by passages two or three cells wide: the author's decision of 17.12.2026 over the caves' wide mouths)
  // a second way to the stairs: the first walk's middle shut (all but `ends` cells at each end), the stairs walked to within `ratio`
  // times its steps, as the game critic's tool walks it (tools/measure/floors_game/terrain3.cjs)
  const SECOND_WAY = { ratio: 1.5, ends: 3 };
  const REDBRICK_CAVERN = { size: [76, 56], halls: [5, 7], hub: [[26, 30], [12, 14]], hubJitter: 0.12, hall: [[18, 25], [10, 12]], gap: [3, 3], gulf: 4, mouth: [2, 3], along: 0.5, huddle: 10,
    neck: { n: [1, 1], w: [2, 3], gap: [3, 4], hall: [[18, 22], [10, 12]] }, gate: { n: [0, 1], gap: [3, 4] }, loop: { n: [5, 7], w: [2, 3], gap: [3, 6] }, route: SECOND_WAY, rag: null,
    chamber: { n: [4, 5], along: 0.4, huddle: 10, box: [[12, 16], [9, 10]], shut: [1, 2], mouth: [2, 3], gap: [3, 3], passage: [3, 3], gulf: 3, forms: REDBRICK_CHAMBER_FORMS },
    hubForms: REDBRICK_HUB_FORMS, forms: REDBRICK_HALL_FORMS, flare: { each: 1, most: 3 }, smooth: 0, islet: 30, rough: 0, trim: 4, point: { tall: [5, 12], tip: 4, step: 1 }, pop: 1.6, chest: 0.5,
    shape: { halls: 0.4, width: 7, corridors: 0.1, straight: [0.25, 0.5], rooms: 7, biggest: 0.22, forms: 3, spread: 1.7, doors: 0.25, rings: 0.3, choice: 0.4, aspect: 1.4, teeth: 6, blunt: 6 } };
  const GLACIER_HUB_FORMS = [{ ...REDBRICK_HUB_FORMS[0], id: 'ice_hub', p: 3, main: [[0.6, 0.8], [0.8, 1]] }, { id: 'ice_ring', kind: 'pillar', p: 2, column: [[2.5, 3.5], [2, 2.5]], ...FORM_EDGE }];
  const GLACIER_HALL_FORMS = [
    { id: 'ice_oval', kind: 'oval', p: 3, ...FORM_EDGE },
    { id: 'ice_lobes', kind: 'lobes', p: 2, n: [2, 3], main: [[0.7, 0.9], [0.85, 1]], lobe: [[0.4, 0.55], [0.45, 0.65]], ...FORM_EDGE },
    { id: 'ice_gallery', kind: 'gallery', p: 3, box: [[16, 22], [10, 12]], turn: 1, n: [2, 3], bend: [0.6, 1], blob: [[0.75, 0.9], [0.65, 0.85]], ...FORM_EDGE }];
  // (the glacier's concept is drawn larger than the brick's, its hero 82 px against 60: read at its own cell its rooms are 11–13 by
  // 7–10 cells round a middle hall some 20 by 10)
  const GLACIER_CAVERN = { ...REDBRICK_CAVERN, size: [68, 52], hub: [[20, 24], [10, 12]], hall: [[14, 24], [9, 11]], neck: { ...REDBRICK_CAVERN.neck, w: [2, 2], hall: [[14, 24], [9, 11]] },
    chamber: { ...REDBRICK_CAVERN.chamber, box: [[10, 13], [9, 10]], forms: GLACIER_CHAMBER_FORMS }, hubForms: GLACIER_HUB_FORMS, forms: GLACIER_HALL_FORMS,
    shape: { halls: 0.3, width: 6, corridors: 0.1, straight: [0.25, 0.5], rooms: 7, biggest: 0.22, forms: 3, spread: 1.8, doors: 0.15, rings: 0.4, choice: 0.4, aspect: 1.2, teeth: 6, blunt: 6 } };
  // a breakable prop: hp, the blows it takes; loot, the pot whose drops it pays (sim_world.js POT_DROPS); kind, the break it sounds as;
  // debris, what it leaves on the floor [material, pieces, spread] (scene_actors.js DEBRIS_LOOK); leaves, the piece of the look left standing
  // where it broke, painted and lit as itself (a lamp on a crate leaves its lamp: its light is the hall's)
  const CASK = { hp: 2, loot: 'pot', kind: 'barrel', debris: ['wood', 10, 1.3] }, CRATE = { hp: 1, loot: 'pot', kind: 'crate', debris: ['wood', 8, 1] },
    SMALL = { hp: 1, loot: 'pot', kind: 'crate', debris: ['wood', 5, 0.8] }, LAMP_CRATE_GL = { ...CRATE, leaves: 'lantern_gl' };
  const REDBRICK_BREAKS = { barrel_cradle_rb_a: CASK, barrel_cradle_rb_b: CASK, bottle_crate_rb_a: CRATE, bottle_crate_rb_b: CRATE, arrows_crate_rb: CRATE, bucket_rb: SMALL, wicker_flask_rb: SMALL };
  const GLACIER_BREAKS = { barrel_cradle_gl_a: CASK, barrel_cradle_gl_b: CASK, barrel_open_gl: CASK, keg_gl_a: CRATE, keg_gl_b: CRATE, frost_crate_gl: CRATE, arrows_crate_gl: CRATE,
    sacks_gl_a: SMALL, sacks_gl_b: SMALL, lantern_crate_gl_a: LAMP_CRATE_GL, lantern_keg_gl: LAMP_CRATE_GL, torch_stand: LAMP_CRATE_GL, candelabra: LAMP_CRATE_GL };
  const REDBRICK_PROP_SIZE = {
      rack_sword_rb_a: [109, 64, 'wood'], rack_sword_rb_b: [84, 64, 'wood'], rack_spear_rb: [82, 64, 'wood'], stove_rb: [40, 64, 'metal'],
      shields_rb: [72, 64, 'metal'], barrel_cradle_rb_a: [73, 64, 'wood'], barrel_cradle_rb_b: [40, 60, 'wood'], wine_rack_rb_a: [67, 64, 'wood'],
      wine_rack_rb_b: [73, 64, 'wood'], long_table_rb_a: [217, 64, 'wood'], long_table_rb_b: [220, 47, 'wood'], long_table_rb_c: [174, 64, 'wood'],
      hearth_ring_rb: [164, 64, 'stone'], cauldron_rb: [58, 56, 'metal'], cage_fence_rb_a: [153, 54, 'metal'], cage_fence_rb_b: [184, 42, 'metal'],
      cage_door_rb: [35, 64, 'metal'], dais_rb: [213, 64, 'stone'], arrows_crate_rb: [53, 64, 'wood'], desk_rb_a: [144, 64, 'wood'],
      desk_rb_b: [128, 64, 'wood'], round_table_rb: [98, 64, 'wood'], stool_rb: [29, 32, 'wood'], side_table_rb: [40, 40, 'wood'],
      bucket_rb: [29, 32, 'wood'], bottle_crate_rb_a: [40, 64, 'wood'], bottle_crate_rb_b: [55, 36, 'wood'], lantern_rb_a: [23, 58, 'metal'],
      lantern_rb_b: [31, 52, 'metal'], wicker_flask_rb: [29, 44, 'wood'], grate_big_rb: [104, 64, 'metal'], grate_small_rb_a: [53, 31, 'metal'],
      grate_small_rb_b: [67, 31, 'metal'], bench_rb_a: [87, 28, 'wood'], bench_rb_b: [107, 30, 'wood'], woodpile_rb: [29, 50, 'wood'],
      hatch_rb_a: [76, 50, 'wood'], hatch_rb_b: [92, 58, 'wood'], chain_table_rb: [139, 64, 'wood'], spider_egg_rb_a: [37, 40, 'cloth'],
      spider_egg_rb_b: [37, 36, 'cloth'], bowl_rb: [20, 10, 'wood'], shackles_rb: [28, 15, 'metal'], chain_floor_rb: [32, 28, 'metal'],
      scroll_rb: [26, 12, 'cloth'], anvil_slab_rb: [45, 30, 'metal'], rope_rb: [50, 36, 'cloth'],
      cocoon_rb_a: [21, 56, 'cloth'], cocoon_rb_b: [66, 32, 'cloth'], egg_clutch_rb: [66, 40, 'cloth'],
  };
  // the red brick floor's dressing (dungeon_dress.js; numbers from study/floors18/redbrick_elements.md):
  // decals: `per100` laid a room for every 100 cells of its floor, `foot` the share of them at a wall's foot, `fight` the share of a
  // fighting room's drawn from the fight pool, `light` the share by a lamp or a candle; `path` a corridor cell's chance of one; `most`
  // the share of a floor's decals one painting may take, so no one of them reads as a stamp
  // (`near`: its marks lie within that many cells of the rock, and `open` of the floor's own wear lie on every 100 cells of the open
  // floor farther in, where the concepts' halls are clean; without `near` they lie over the whole room)
  // pools: the decals of each kind of place; material: the floor's own wear, the only marks a hall's clear middle takes
  // clear: a hall's middle square `middle` cells a side keeps nothing but the material (never more than the room less `margin` cells
  // each side), and nothing stands within `hero` cells of the spawn, the stairs, a door's cells, a trap's plate or the start's fire
  // litter: the chance each piece of a hall takes a small thing within `reach` cells of it (its plan's litter); `by`: the small things
  // laid only by a piece of their `of`, `most` of them to a room
  // apart: a piece or a small thing is laid by one of its own kind only when no cell `apart` cells off one takes it; pile: the pot
  // kinds a pile of them takes in turn, so no pot stands by its own kind
  // wall: wall details on the faces of the top walls, `per8` for every 8 cells of face, each kind's width (view px), the height its
  // foot is hung at over the wall's foot [lowest, highest] and its weight p
  // edges: the rim's corner and end pieces by the bend they cover; pay: `n` set-piece halls a floor whose plan pays a chest of `tier`
  // ways: what a hall keeps open (dungeon_ways.js): nothing solid on its lanes between its openings nor `throat` cells in from one, no
  // drawing over an opening, over a passage `mouth` cells out of it, over the stairs or the `front` rows before them by more than `pad`
  // view px; a piece drawn `wall` view px wide or wider stands within `near` cells of the rock or deep water unless its plan lets it
  // into the middle; rooms of the types `skip` keep their own layout; plug: such a piece is not drawn over a narrow way up from its
  // cells (floor `run` rows straight up, each `wide` cells across or less) by `cover` of the way's first cell, its drawing's `edge` px
  // at each side left out, nor under a hall's top opening, its foot within `rows` rows of it and its drawing over `share` of its
  // width (a way up seen behind it), for a piece drawn `least` view px wide or wider; aloof: the pieces `n` that stand no nearer
  // than `reach` cells to an opening (a bench by one read as a bar across it); ford: a stream's ford and this many cells of floor
  // off each of its banks take nothing solid
  // a dressing's long foot pieces (its `row` pool, the names of its `runs`): each lies along a top or bottom wall on a run of its
  // `runs` foot cells (its drawn width over a cell's, rounded up), `depth` of its cell deep against the wall, over about `cover` of the
  // foot cells that take one
  const FOOT_ROW = { depth: 0.8, cover: 0.6 };
  // the decals a dressed floor lays to 100 cells of its floor [least, most]: the concept's norm of at most 60 a screen at play zoom
  // (tools/measure/floorrich.cjs reads 8.2 to 8.7 decals a screen for each one to 100 cells)
  const DECALS_FLOOR = [5.5, 7.5];
  // the share of a piece's flat litter (a stain, a scatter of rubble by it) laid: its small things stay, its marks come under the
  // floor's decal norm
  const LITTER_FLAT = 0.25;
  const REDBRICK_FOOT_ROW = { ...FOOT_ROW, runs: { dc_footrubble_rb_a: 3, dc_footrubble_rb_b: 3, dc_footrubble_rb_c: 2, dc_footrubble_rb_d: 2, dc_footrubble_rb_e: 2 } };
  const GLACIER_FOOT_ROW = { ...FOOT_ROW, runs: { dc_snowbank_gl_b: 3, dc_snowbank_gl_c: 2, dc_snowdrift_gl_a: 2, dc_snowdrift_gl_b: 2, dc_strawspill_gl_a: 2, dc_rubble_gl_a: 2 } };
  const WAYS = { throat: 3, mouth: 2, front: 2, pad: 4, wall: 48, near: 1, ford: 2, skip: ['shop', 'secret'], plug: { least: 40, run: 3, wide: 3, cover: 0.4, edge: 4, rows: 4, share: 0.5 }, aloof: { n: [], reach: 0 } };
  // a dressed look's halls are laid from its set-pieces (dungeon_dress.js), never piece by piece: `sets` (the author's decision of
  // 17.12.2026). per: the cells of a hall's dry floor to each set-piece it takes (one at least), most: the most a hall takes; list: the
  // records, each one composition. plans: the hall plans it dresses (ROOM_PLANS); key: a hall takes one of its plan's keys first, the
  // rest drawn by weight w; room, floor: the most of it a hall and a floor take; least: the fewest cells of dry floor in the hall;
  // turns: the ways it is laid (SET_TURNS: plain as written, mirror its left and right swapped); pieces: its pieces in order, each a
  // plan set's entry (ROOM_PLANS). The first is laid near the middle of the hall's stretch the set-piece falls to, and the set-piece
  // only if it stands; the rest round the pieces before (`of` names them, else round the first), `at: 'back'` with `side` left or
  // right of its `of` against the top wall; gap: a set-piece's pieces take the cells this many cells off a standing light and off
  // another set-piece's pieces first, and a standing light keeps as far off a set-piece (two set-pieces, or a set-piece and the
  // lanterns, side by side down a wall read as the old row). lids: the look's hatches and grates (`names`): a hall lays one painting of them, `room`
  // at the most, and a floor `floor` at the most; a set-piece's lid entry (`lid`) takes the hall's painting
  const SET_TURNS = ['plain', 'mirror'], PLAIN_TURN = ['plain'];
  const piece = (n, at, q = {}) => ({ n: [].concat(n), at, k: [1, 1], ...q });
  const lidPiece = (names, q = {}) => ({ n: names, lid: 1, at: 'floor', k: [1, 1], ...q });
  const setPiece = (id, plans, w, pieces, q = {}) => ({ id, plans, w, room: 1, floor: 2, turns: PLAIN_TURN, pieces, ...q });
  const RB_HATCHES = ['hatch_rb_a', 'hatch_rb_b'], RB_GRATES = ['grate_small_rb_a', 'grate_small_rb_b'];
  const RB_CASKS = ['barrel_cradle_rb_a', 'barrel_cradle_rb_b'], RB_TABLES = ['long_table_rb_a', 'long_table_rb_c'], RB_BENCHES = ['bench_rb_a', 'bench_rb_b'];
  const RB_FENCES = ['cage_fence_rb_a', 'cage_fence_rb_b'], RB_DESKS = ['desk_rb_a', 'desk_rb_b'];
  // the red brick's halls as its concept dresses them (study/floors18/redbrick_elements.md §8): the guard room's back wall a stage of
  // racks, stove and shields side by side, its dice table with stools, its writing desk; the wine cellar's casks in a row with a bucket
  // under them and its racks; the dining hall's long tables with their benches and the hearth with its wood; the cells behind their
  // fences; the dais with its carpet
  const SET_GAP = 3;
  // a set-piece's piece beside another against the top wall: on the same wall, else by the wall it turns into (a hall's back wall runs
  // in flat stretches of a few cells between its steps, and a second rack rarely found one beside the first)
  const BACK_ROW = ['back', 'wall'];
  const REDBRICK_SETS = { per: 100, most: 3, gap: SET_GAP, list: [
    setPiece('rb_armory_wall', ['guardroom'], 3, [piece('rack_sword_rb_a', 'back'), piece('rack_spear_rb', BACK_ROW, { of: ['rack_sword_rb_a'], side: 'right' }),
      piece('shields_rb', BACK_ROW, { of: ['rack_spear_rb'], side: 'right', k: [0, 1] })], { key: 1, turns: SET_TURNS }),
    setPiece('rb_stove_wall', ['guardroom'], 2, [piece('stove_rb', 'back'), piece('rack_sword_rb_b', BACK_ROW, { of: ['stove_rb'], side: 'left' }),
      piece('shields_rb', BACK_ROW, { of: ['stove_rb'], side: 'right', k: [0, 1] })], { key: 1, turns: SET_TURNS, floor: 1 }),
    setPiece('rb_dice_table', ['guardroom'], 3, [piece('round_table_rb', 'floor'), piece('stool_rb', 'by', { of: ['round_table_rb'], side: 'beside', snug: 1, k: [1, 2] }),
      lidPiece(RB_GRATES, { at: 'by', of: ['round_table_rb'], side: 'below', reach: 3 })]),
    setPiece('rb_writing_desk', ['guardroom', 'dais'], 2, [piece(RB_DESKS, 'wall'), piece('stool_rb', 'by', { of: RB_DESKS, side: 'right', snug: 1, k: [0, 1] })], { turns: SET_TURNS }),
    setPiece('rb_arrows_corner', ['guardroom', 'store'], 2, [piece('arrows_crate_rb', 'corner'), piece('bottle_crate_rb_b', 'by', { of: ['arrows_crate_rb'], side: 'beside', snug: 1, k: [0, 1] })], { floor: 3 }),
    setPiece('rb_anvil', ['guardroom', 'dais'], 1, [piece('anvil_slab_rb', 'wall'), piece('rope_rb', 'by', { of: ['anvil_slab_rb'], side: 'beside', k: [0, 1] })]),
    setPiece('rb_cask_row', ['winecellar'], 3, [piece(RB_CASKS, 'row', { depth: 3, mid: 1, k: [3, 4] }), piece('bucket_rb', 'by', { of: RB_CASKS, side: 'below', snug: 1, mid: 1 }),
      piece(['dc_bloodpuddle_rb_a', 'dc_bloodpuddle_rb_b'], 'by', { of: RB_CASKS, side: 'below', mid: 1 }), lidPiece(RB_GRATES, { at: 'by', of: RB_CASKS, side: 'below', reach: 3 })], { key: 1 }),
    setPiece('rb_wine_racks', ['winecellar'], 4, [piece('wine_rack_rb_a', 'back'), piece('wine_rack_rb_b', BACK_ROW, { of: ['wine_rack_rb_a'], side: 'right' }),
      piece('wicker_flask_rb', 'by', { of: ['wine_rack_rb_b'], side: 'right', k: [0, 1] })], { turns: SET_TURNS }),
    setPiece('rb_bottle_corner', ['winecellar', 'store'], 2, [piece('bottle_crate_rb_a', 'corner'), piece('bottle_crate_rb_b', 'by', { of: ['bottle_crate_rb_a'], side: 'beside', snug: 1, k: [0, 1] }),
      piece('wicker_flask_rb', 'by', { of: ['bottle_crate_rb_a'], side: 'beside', k: [0, 1] })], { floor: 3 }),
    setPiece('rb_feast_table', ['dininghall'], 3, [piece(RB_TABLES, 'mid', { mid: 1 }), piece(RB_BENCHES, 'by', { of: RB_TABLES, side: 'above', snug: 1, mid: 1 }),
      piece(RB_BENCHES, 'by', { of: RB_TABLES, side: 'below', snug: 1, mid: 1 })], { key: 1, room: 2, floor: 3 }),
    setPiece('rb_hearth', ['dininghall'], 3, [piece('hearth_ring_rb', ['back', 'row', 'floor']), piece('cauldron_rb', 'on', { of: ['hearth_ring_rb'] }),
      piece('dc_embers_rb', 'by', { of: ['hearth_ring_rb'], side: 'below', k: [1, 2] }), piece('woodpile_rb', 'by', { of: ['hearth_ring_rb'], side: 'right' }),
      lidPiece(RB_HATCHES, { at: 'by', of: ['hearth_ring_rb'], side: 'below', reach: 3 })], { least: D.SET_ROOMY, turns: SET_TURNS }),
    setPiece('rb_kitchen_stove', ['dininghall'], 1, [piece('stove_rb', 'back'), piece('woodpile_rb', 'by', { of: ['stove_rb'], side: 'right', snug: 1 }),
      piece(['bucket_rb', 'side_table_rb'], 'by', { of: ['stove_rb'], side: 'left', k: [0, 1] })], { turns: SET_TURNS }),
    setPiece('rb_bench_wall', ['dininghall', 'store', 'dais'], 1, [piece(RB_BENCHES, 'back'), piece('rope_rb', 'by', { of: RB_BENCHES, side: 'right', k: [0, 1] })], { turns: SET_TURNS }),
    setPiece('rb_cell_row', ['cells'], 3, [piece(RB_FENCES, 'row', { depth: 2, backed: 1, mid: 1, k: [2, 3] }), piece('cage_door_rb', 'by', { of: RB_FENCES, side: 'beside', snug: 1, open: 1, k: [1, 2] }),
      piece(['dc_strawbed_rb_a', 'dc_strawbed_rb_b'], 'by', { of: RB_FENCES, side: 'above', k: [1, 2] }), piece('shackles_rb', 'by', { of: RB_FENCES, side: 'above', open: 1, k: [0, 1] }),
      piece(['spider_egg_rb_a', 'spider_egg_rb_b'], 'by', { of: RB_FENCES, side: 'above', open: 1, k: [0, 2] })], { key: 1 }),
    setPiece('rb_chain_table', ['cells'], 3, [piece('chain_table_rb', ['floor', 'wall']), piece('stool_rb', 'by', { of: ['chain_table_rb'], side: 'right', snug: 1, k: [0, 1] })], { turns: SET_TURNS }),
    setPiece('rb_cell_drain', ['cells'], 2, [lidPiece(['grate_big_rb', 'hatch_rb_a'])]),
    setPiece('rb_dais', ['dais'], 1, [piece('dais_rb', ['back', 'row', 'floor'], { mid: 1 }), piece('carpet_rb', 'by', { of: ['dais_rb'], side: 'below', straight: 1, reach: 3, mid: 1, k: [2, 3] }),
      piece('scroll_rb', 'by', { of: ['dais_rb'], side: 'below', open: 1, mid: 1, k: [1, 2] })], { key: 1, floor: 1 }),
    setPiece('rb_store_bench', ['store'], 2, [piece(RB_BENCHES, 'back'), piece(['bucket_rb', 'stool_rb'], 'by', { of: RB_BENCHES, side: 'right', k: [0, 1] }),
      piece('rope_rb', 'by', { of: RB_BENCHES, side: 'left', k: [0, 1] })], { key: 1, turns: SET_TURNS, floor: 3 }),
    setPiece('rb_store_desk', ['store'], 1, [piece('desk_rb_a', 'back'), piece('stool_rb', 'by', { of: ['desk_rb_a'], side: 'below', snug: 1, k: [0, 1] })], { key: 1 }),
    setPiece('rb_woodpile', ['store', 'dininghall'], 2, [piece('woodpile_rb', 'wall'), piece(['side_table_rb', 'wicker_flask_rb'], 'by', { of: ['woodpile_rb'], side: 'beside', k: [0, 1] })], { floor: 3 }),
    setPiece('rb_cask_corner', ['store'], 1, [piece('barrel_cradle_rb_b', 'corner'), piece('bucket_rb', 'by', { of: ['barrel_cradle_rb_b'], side: 'beside', k: [0, 1] })]),
  ] };
  const REDBRICK_LIDS = { names: [...RB_HATCHES, ...RB_GRATES, 'grate_big_rb'], room: 2, floor: 4 };
  const GL_HATCHES = ['hatch_gl_a', 'hatch_gl_b'], GL_GRATES = ['grate_gl_a', 'grate_gl_b'];
  const GL_CASKS = ['barrel_cradle_gl_a', 'barrel_cradle_gl_b'], GL_TABLES = ['long_table_gl_a', 'long_table_gl_b', 'long_table_gl_c'], GL_BENCHES = ['bench_gl_a', 'bench_gl_b'];
  const GL_SWORDS = ['rack_sword_gl_a', 'rack_sword_gl_b'], GL_SACKS = ['sacks_gl_a', 'sacks_gl_b'], GL_KEGS = ['keg_gl_a', 'keg_gl_b'], GL_DESKS = ['desk_gl_a', 'desk_gl_b'];
  // the glacier's halls as its concept dresses them (study/floors18/glacier_elements.md §8): the armory's back wall of racks and
  // shields and its grindstone over the trough; the garrison's back wall a stage, the brazier before the spear rack, the dummy and the
  // sword rack; the ice store's heap; the kitchen's fire under the cauldron and its tables; the brewery's kegs; the wine cellar's casks
  // in a row, its racks round a lantern on a crate and its broken cask; the spider's corner; its lanterns on crates where the concept
  // stands them, the halls lit by their braziers and fires (the author's decision of 18.12.2026)
  const GLACIER_SETS = { per: 60, most: 4, gap: SET_GAP, list: [
    setPiece('gl_weapon_wall', ['icearmory'], 3, [piece('rack_spear_gl', 'back'), piece(GL_SWORDS, BACK_ROW, { of: ['rack_spear_gl'], side: 'right' }),
      piece('shields_gl', BACK_ROW, { of: GL_SWORDS, side: 'right', k: [0, 1] })], { key: 1, turns: SET_TURNS }),
    setPiece('gl_grindstone', ['icearmory'], 3, [piece('grindstone_gl', ['wall', 'floor']), piece('trough_gl', 'by', { of: ['grindstone_gl'], side: 'right', snug: 1 }),
      piece(GLACIER_LANTERNS, 'by', { of: ['grindstone_gl'], side: 'left', k: [0, 1] })], { key: 1, turns: SET_TURNS }),
    setPiece('gl_arrow_crates', ['icearmory', 'nest', 'store'], 2, [piece('arrows_crate_gl', ['corner', 'wall']), piece('frost_crate_gl', 'by', { of: ['arrows_crate_gl'], side: 'beside', snug: 1, k: [0, 1] })], { floor: 3 }),
    setPiece('gl_armory_hatch', ['icearmory', 'nest'], 1, [lidPiece(GL_HATCHES)]),
    setPiece('gl_brazier_stage', ['garrison'], 3, [piece('brazier_gl', ['row', 'back', 'floor'], { depth: 2 }), piece(['dc_ash_gl_a', 'dc_ash_gl_b'], 'by', { of: ['brazier_gl'], side: 'below', k: [1, 2] }),
      piece('rack_spear_gl', BACK_ROW, { of: ['brazier_gl'], side: 'right' }), piece('dummy_gl', BACK_ROW, { of: ['rack_spear_gl'], side: 'right', k: [0, 1] }),
      piece('rack_sword_gl_b', BACK_ROW, { of: ['dummy_gl', 'rack_spear_gl'], side: 'right', k: [0, 1] })], { key: 1, turns: SET_TURNS }),
    setPiece('gl_dummy', ['garrison'], 2, [piece('dummy_gl', 'floor'), piece('ice_block_gl', 'by', { of: ['dummy_gl'], side: 'beside', k: [0, 1] })]),
    setPiece('gl_bench', ['garrison', 'store'], 2, [piece(GL_BENCHES, 'wall'), piece('stool_gl_a', 'by', { of: GL_BENCHES, side: 'beside', k: [0, 1] })], { floor: 3 }),
    setPiece('gl_ice_blocks', ['garrison', 'icestore'], 1, [piece('ice_block_gl', 'corner'), piece('ice_block_gl', 'by', { of: ['ice_block_gl'], side: 'beside', snug: 1, k: [0, 1] })]),
    setPiece('gl_ice_heap', ['icestore'], 3, [piece('ice_pile_gl', ['back', 'wall']), piece('ice_block_gl', 'by', { of: ['ice_pile_gl'], side: 'beside', k: [1, 2] }),
      piece(['dc_iceshard_gl_a', 'dc_iceshard_gl_b', 'dc_iceshard_gl_c'], 'by', { of: ['ice_pile_gl', 'ice_block_gl'], side: 'below', k: [1, 2] }),
      piece('rope_gl_a', 'by', { of: ['ice_pile_gl'], side: 'beside', k: [0, 1] })], { key: 1 }),
    setPiece('gl_sacks', ['icestore', 'brewery', 'kitchen'], 2, [piece(GL_SACKS, 'wall'), piece('dc_grain_gl', 'by', { of: GL_SACKS, side: 'below', k: [0, 1] }),
      piece('keg_gl_a', 'by', { of: GL_SACKS, side: 'beside', snug: 1, k: [0, 1] })], { floor: 3 }),
    setPiece('gl_kegs', ['icestore', 'brewery'], 2, [piece([...GL_KEGS, 'barrel_open_gl'], 'wall', { k: [1, 2] }), piece(GLACIER_LANTERNS, 'by', { of: [...GL_KEGS, 'barrel_open_gl'], side: 'beside', k: [0, 1] })]),
    setPiece('gl_store_grate', ['icestore', 'brewery', 'icecellar', 'store'], 1, [lidPiece(GL_GRATES)], { floor: 3 }),
    setPiece('gl_kitchen_fire', ['kitchen'], 3, [piece('campring_gl', ['back', 'row', 'floor']), piece('cauldron_gl', 'on', { of: ['campring_gl'] }),
      piece(['dc_ash_gl_a', 'dc_ash_gl_b'], 'by', { of: ['campring_gl'], side: 'below', k: [1, 2] }), piece(['sacks_gl_a', 'keg_gl_a'], 'by', { of: ['campring_gl'], side: 'beside', k: [0, 1] })],
    { key: 1, least: D.SET_ROOMY }),
    setPiece('gl_feast_table', ['kitchen'], 3, [piece(GL_TABLES, 'mid', { mid: 1 }), piece(GL_BENCHES, 'by', { of: GL_TABLES, side: 'above', snug: 1, mid: 1 }),
      piece(GL_BENCHES, 'by', { of: GL_TABLES, side: 'below', snug: 1, mid: 1 })], { key: 1, room: 2, floor: 3 }),
    setPiece('gl_bowl', ['kitchen'], 1, [piece('bowl_stone_gl', 'wall'), piece('stool_gl_a', 'by', { of: ['bowl_stone_gl'], side: 'beside', k: [0, 1] })]),
    setPiece('gl_kitchen_hatch', ['kitchen'], 1, [lidPiece(GL_HATCHES)]),
    setPiece('gl_brew_kegs', ['brewery'], 3, [piece('barrel_open_gl', 'back'), piece('keg_gl_a', BACK_ROW, { of: ['barrel_open_gl'], side: 'right' }),
      piece('keg_gl_b', BACK_ROW, { of: ['barrel_open_gl'], side: 'left', k: [0, 1] })], { key: 1, turns: SET_TURNS }),
    setPiece('gl_brew_fire', ['brewery'], 2, [piece('campring_gl', ['row', 'floor']), piece('cauldron_gl', 'on', { of: ['campring_gl'] }), piece('trough_gl', 'by', { of: ['campring_gl'], side: 'beside', k: [0, 1] })]),
    setPiece('gl_lantern_crates', ['brewery', 'icestore'], 1, [piece(GLACIER_LANTERNS, 'corner'), piece('frost_crate_gl', 'by', { of: GLACIER_LANTERNS, side: 'beside', snug: 1, k: [0, 1] })]),
    setPiece('gl_cask_row', ['icecellar'], 3, [piece(GL_CASKS, 'row', { depth: 3, mid: 1, k: [3, 4] }), piece(GL_KEGS, 'by', { of: GL_CASKS, side: 'below', snug: 1, mid: 1 })], { key: 1 }),
    setPiece('gl_wine_racks', ['icecellar'], 4, [piece('wine_rack_gl_a', 'back'), piece(GLACIER_LANTERNS, BACK_ROW, { of: ['wine_rack_gl_a'], side: 'right', k: [0, 1] }),
      piece('wine_rack_gl_b', BACK_ROW, { of: ['wine_rack_gl_a', ...GLACIER_LANTERNS], side: 'right' })], { turns: SET_TURNS }),
    setPiece('gl_broken_cask', ['icecellar'], 2, [piece('barrel_broken_gl', ['wall', 'floor']), piece('dc_winepuddle_gl', 'by', { of: ['barrel_broken_gl'], side: 'below', mid: 1 }),
      piece(['dc_winedrops_gl_a', 'dc_winedrops_gl_b'], 'by', { of: ['barrel_broken_gl'], side: 'beside', k: [1, 2] })], { least: D.SET_ROOMY }),
    setPiece('gl_spider_corner', ['nest'], 3, [piece('web_nest_gl', 'corner'), piece(['spider_egg_gl_a', 'spider_egg_gl_b'], ['corner', 'wall'], { open: 1, k: [2, 3] }),
      piece(['dc_bonepile_gl_a', 'dc_bonepile_gl_b'], 'wall', { k: [1, 2] })], { key: 1 }),
    setPiece('gl_dice_table', ['nest'], 3, [piece(GL_DESKS, 'wall'), piece('stool_gl_a', 'by', { of: GL_DESKS, side: 'right', snug: 1, k: [0, 1] })], { turns: SET_TURNS }),
    setPiece('gl_axe_rack', ['nest'], 2, [piece('rack_axe_gl', 'back'), piece('frost_crate_gl', 'by', { of: ['rack_axe_gl'], side: 'right', k: [0, 1] })], { turns: SET_TURNS }),
    setPiece('gl_store_bench', ['store'], 2, [piece([...GL_BENCHES, 'desk_gl_b'], 'back'), piece(['rope_gl_a', 'rope_gl_b'], 'by', { of: [...GL_BENCHES, 'desk_gl_b'], side: 'beside', k: [0, 1] })], { key: 1, floor: 3 }),
    setPiece('gl_store_crates', ['store'], 2, [piece(['arrows_crate_gl', 'barrel_cradle_gl_b'], 'corner'), piece('frost_crate_gl', 'by', { of: ['arrows_crate_gl', 'barrel_cradle_gl_b'], side: 'beside', snug: 1, k: [0, 1] }),
      piece(['dc_strawbed_gl_a', 'dc_strawbed_gl_b', 'dc_strawbed_gl_c'], 'by', { of: ['arrows_crate_gl', 'barrel_cradle_gl_b'], side: 'below', k: [0, 1] })], { key: 1, floor: 3 }),
  ] };
  const GLACIER_LIDS = { names: [...GL_HATCHES, ...GL_GRATES], room: 2, floor: 3 };
  const REDBRICK_DRESS = {
    // (at most 60 decals a screen, as the concept lays: the foot of the walls takes its rubble, the hall's floor its blood and dirt;
    // the half of them in the walls' band of a few long pieces, so one piece may take a sixth of the floor's decals)
    decals: { per100: 2.5, foot: 0.25, row: REDBRICK_FOOT_ROW, floor: DECALS_FLOOR, fight: 0.25, light: 0.1, path: 0.02, most: 0.16, near: 2, open: 0.8 },
    pools: {
      wear: ['dc_drag_rb', 'dc_crack_rb_a', 'dc_crack_rb_b', 'dc_crack_rb_c', 'dc_crack_rb_d', 'dc_damp_rb_a', 'dc_damp_rb_b', 'dc_brickpatch_rb_a', 'dc_brickpatch_rb_b', 'dc_brickpatch_rb_c', 'dc_grease_rb',
        'dc_bloodsplat_rb_a', 'dc_bloodsplat_rb_b', 'dc_blooddrops_rb_a', 'dc_blooddrops_rb_b'],
      foot: ['dc_rubble_rb_a', 'dc_rubble_rb_b', 'dc_rubble_rb_c', 'dc_pebbles_rb', 'dc_glass_rb', 'dc_nails_rb', 'dc_shavings_rb', 'dc_moss_rb', 'dc_strawspill_rb_a'],
      row: Object.keys(REDBRICK_FOOT_ROW.runs),
      fight: ['dc_bloodsplat_rb_a', 'dc_bloodsplat_rb_b', 'dc_bloodsplat_rb_c', 'dc_blooddrops_rb_a', 'dc_blooddrops_rb_b', 'dc_bones_rb_a', 'dc_bones_rb_b', 'dc_coins_rb', 'dc_cloth_rb_a', 'dc_cloth_rb_b'],
      light: ['dc_wax_rb', 'dc_embers_rb', 'dc_coins_rb', 'dc_grease_rb'],
      path: ['dc_drag_rb', 'dc_crack_rb_c', 'dc_pebbles_rb', 'dc_rubble_rb_c', 'dc_blooddrops_rb_b', 'dc_strawspill_rb_b'],
    },
    material: ['dc_crack_rb_a', 'dc_crack_rb_b', 'dc_crack_rb_c', 'dc_crack_rb_d', 'dc_damp_rb_a', 'dc_damp_rb_b', 'dc_brickpatch_rb_a', 'dc_brickpatch_rb_b', 'dc_brickpatch_rb_c', 'dc_drag_rb'],
    clear: { middle: 8, margin: 3, hero: 1 },
    litter: { p: 1, flat: LITTER_FLAT, reach: 2 },
    apart: 3, pile: ['barrel', 'crate'],
    wall: { per8: 14, kinds: {
      wd_ring_rb_a: { w: 15, lift: [18, 26], p: 3 }, wd_ring_rb_b: { w: 15, lift: [18, 26], p: 2 }, wd_chain_rb_a: { w: 10, lift: [24, 30], p: 2 }, wd_chain_rb_b: { w: 10, lift: [24, 30], p: 1 },
      wd_cloth_rb: { w: 25, lift: [14, 20], p: 1 }, wd_hole_rb_a: { w: 21, lift: [8, 44], p: 2 },
      wd_crack_rb_a: { w: 38, lift: [6, 40], p: 2 }, wd_crack_rb_b: { w: 28, lift: [6, 40], p: 2 }, wd_crack_rb_c: { w: 20, lift: [6, 40], p: 2 },
      wd_bracket_rb_a: { w: 12, lift: [26, 34], p: 1 }, wd_bracket_rb_b: { w: 12, lift: [26, 34], p: 1 }, wd_shelf_rb: { w: 72, lift: [0, 0], p: 1 },
      wd_soot_rb_a: { w: 50, lift: [22, 26], p: 1 }, wd_soot_rb_b: { w: 44, lift: [22, 26], p: 1 }, wd_web_rb_a: { w: 40, lift: [20, 34], p: 1 }, wd_web_rb_b: { w: 28, lift: [10, 40], p: 1 } } },
    edges: { outerL: ['edge_outer_rb_a'], outerR: ['edge_outer_rb_b'], innerL: ['edge_inner_rb_b'], innerR: ['edge_inner_rb_a'], endL: ['edge_end_rb_b'], endR: ['edge_end_rb_a'] },
    pay: { n: 1, tier: 2 },
    // the pieces that lie flat in the floor: laid as decals, so nothing walks behind them
    flat: ['grate_small_rb_a', 'grate_small_rb_b', 'grate_big_rb', 'hatch_rb_a', 'hatch_rb_b', 'carpet_rb', 'web_nest_rb'],
    // the big pieces that keep a cell off deep water all round their drawn width (a table or a cage at the brink read as standing over it)
    offDeep: ['long_table_rb_a', 'long_table_rb_b', 'long_table_rb_c', 'cage_fence_rb_a', 'cage_fence_rb_b', 'hearth_ring_rb', 'dais_rb'],
    // a plan already laid on the floor is drawn again at this share of its weight
    repeat: 0.35,
    // a room is furnished to its plan once for every `furnish` cells of its dry floor and lit once for every `lit` (dungeon_fill.js
    // partsOf, litPartsOf): a cave's hall as big as three of the old rooms reads as three of them side by side
    // (lit like it is furnished, every 45 cells, a floor stood 18 standing lanterns against the concept's 13; furnished every 75 cells,
    // a hall's set stood in the middle of its long stretch, a fifth of its solid pieces off the walls; lit every 75 cells, the floor
    // stood 14.75 lanterns and 14 lights a screen against 8–12 once the halls' pointed ends held a cache in their tips, every cache
    // lighting its chest with a lamp of its own: the halls' stretches take the caches' lamps back)
    furnish: 45, lit: 95,
    // fill: what the old furnishing lays in a dressed hall, `bones` the share of its plan's bones and `stacks` the most piles of barrels
    // and crates a stretch (two piles a stretch beside the plans' own casks stood 8–10 barrels in a frame; the dressing lays its bones as stains)
    fill: { bones: 0.75, stacks: 1 },
    ways: WAYS,
    // a locked room lays its reward before its furniture (dungeon_fill.js layReward)
    rewardFirst: true, sets: REDBRICK_SETS, lids: REDBRICK_LIDS,
  };
  // the red brick floor's light (study/floors18/redbrick_elements.md §9: 8–9 sources a frame, lanterns on the floor, candles on a
  // table, the hearth under the cauldron, the stove's slits, a white patch from a ceiling grate; deep shadow between the pools):
  // rule, how the generator lights a room (over LIGHT_RULE); glow, the look's props that throw light (reach: cells, for the
  // generator; lightsHall: the hall it stands in needs no light of the rule's `yields`; up, r, amt, col: their pool in the scene; core: a small bright pool at the flame [r, amt];
  // fire: the glow drawn over its cold painting [r, amt], in flameCol when given, the pool's col being paler; embers: the sparks off it); stand: the light of a
  // standing light painted as one of the look's [r, amt, col]; flame: where that painting holds its fire, as STAND_FLAME (data_world.js); shaft: the daylight from a ceiling grate (`plans` it falls into
  // first, its patch's `grid` of panes `pane` view px apart, `col`, `amt`, the dust column's height `up`, `reach` cells for the generator);
  // lows: the light the water throws back in the dark, a soft pool [r, amt, col] over its banks, one to every `step` cells of the floor
  // edging it (over the water's middle it lit the water up to the floor's own level, and the two read as one); tone: a painting's colour scaled down [r, g, b], for the pale ice
  // that, lit as the floor, stood out brighter than the hero and the boss;
  // scene: the biome's light fields the look sets (scene.js, scene_light.js: ambient, fire colour and reach, the abyss's stone)
  const REDBRICK_FIRE = [1, 0.6, 0.27], REDBRICK_LAMP = [1, 0.74, 0.36];
  const REDBRICK_LIGHT = {
    rule: { cover: 0.08, reach: 0.45, sconce: [10, 16], sconceP: 0.1, sticks: 0, posts: 0.1, candles: 0.1, arrival: false, cost: { stand: 0 }, lootCost: { stand: 0, candles: 1 }, yields: ['torch_stand'], standGap: LOOK_STAND_GAP },
    // (its fires burn a yellow-orange, not a deep one: over the warm floor and wood a deep orange light took barrels, crates and the
    // floor under it to a pure orange, a half of the frame saturated warm against the concept's 0.42, where its wood stays brown)
    glow: {
      hearth_ring_rb: { reach: 4, lightsHall: true, up: 22, r: 210, amt: 1.25, col: REDBRICK_FIRE, core: [70, 1.6], fire: [22, 0.8], embers: 5 },
      stove_rb: { reach: 2, up: 18, r: 110, amt: 0.7, col: [0.87, 0.48, 0.1], fire: [8, 0.6] },
    },
    // (at 1.3 and 1.15 the lamps' pools stood 1.81–1.84 over the floor against the concept's 1.44, the frame read as an orange ground)
    stand: { lantern_rb_a: [215, 1.1, REDBRICK_LAMP], lantern_rb_b: [185, 0.98, REDBRICK_LAMP] },
    flame: { lantern_rb_a: [[0, 40, 6, 10]], lantern_rb_b: [[0, 26, 7, 12]] },
    shaft: { plans: ['winecellar', 'cells'], grid: 4, pane: 24, col: [0.95, 1, 1.06], amt: 3.2, up: 110, reach: 2 },
    // (the brick's water had no light of its own and sank to the void's level, read as a pit: a dull warm sheen off it)
    lows: { r: 170, amt: 0.25, col: [0.72, 0.58, 0.44], step: 6 },
    // (the ambient lights the floor between the pools to the concept's (REDBRICK_BRIGHT): at 0.88 of an orange one its median luma was
    // 30 against 65 and a sixth of it lay in shadow; a near-white one, as an orange one this strong took the floor to S 0.78)
    scene: { amb: [0.28, 0.26, 0.24], ambK: 0.9, ambLvl: 1.8, torch: [1, 0.64, 0.3], torchR: 0.7, rock: [0.04, 0.026, 0.022] },
  };
  // the red brick's water (WATER_COLOURS): murky and warm as the brick round it, the deep water at about 0.7 of the floor's light so it
  // reads as water and not as a pit, the shallows dark olive-brown under a dark wet edge, below the floor's light; a dark wet band of
  // floor round the deep (a pale lip and a thin olive film read as a sticker laid on the floor, lighter than it)
  const REDBRICK_WATER = { shallow: [0.05, 0.052, 0.034], deep: [0.1, 0.155, 0.13], lip: [0.06, 0.045, 0.03], brink: [0.06, 0.06, 0.045], streak: [0.34, 0.33, 0.25], snow: [0, 0, 0],
    see: 0.75, bank: 0.35, shine: 0.6, flow: 1, own: 0.06, lipGlow: 0, rag: 0.14, drips: 1, wet: 0.35, lipW: 2.5, lipSides: 'all', frozen: false, basin: 'water_basin', ...WATER_FEET };
  // a look's small waters (dungeon_waters.js), the only water its hewn floors lay, none of it deep: share, the most of the floor's
  // walked cells all of it covers (a stream's dry ford counted); apart, the fewest cells between two sources on one top wall; kinds,
  // each `n` [fewest, most] a floor, laid leaks first, then fountains, then streams, while the share lasts. leak: water out of a hole
  // in a top wall's face (`holes`, wall details its dressing hangs, `lift` [least, most] view px over the wall's foot) running down
  // to a puddle of `puddle` [least, most] cells at its foot: its pour `pour` of a fountain's, out of the hole's lower lip `lip` of the
  // hole's height over its bottom edge, landing `landing` view px under the wall's foot; fountain: a mask on a room's top wall
  // spouting into a basin, stream: a culvert at its foot, each run down the room's box to a drain, `width` [narrowest, widest] cells
  const REDBRICK_WATERS = { share: 0.05, apart: 6, kinds: {
    leak: { n: [1, 3], puddle: [4, 8], holes: ['wd_hole_rb_a'], lift: [16, 28], pour: 0.6, lip: 0.25, landing: 6 },
    fountain: { n: [0, 1], width: [1, 2] }, stream: { n: [1, 2], width: [1, 2] } } };
  // a look's boss halls, by the boss that waits in one (bossHalls): the boss's floor cuts its hall to the look's own plan.
  // box: the hall's box in cells [w, h]; form: the form its box is cut to (a `halls` entry); clear: the cells kept open round the boss;
  // set: its pieces as a plan's set (ROOM_PLANS), laid whether or not the look's plans name them; `at: 'ring'` lays a piece `ring`
  // [nearest, farthest] cells off the hall's middle; `cover` makes a piece one the fight shelters behind; litter: the small things
  // round its pieces; wall: its top walls' own details, hung before the floor's (a dressing's `wall`); light: its own lights, read with
  // the look's (`glow`, `stand`)
  const REDBRICK_BOSS_HALLS = {
    // the spider's nest (study/floors18/redbrick_elements.md, the cells' nest grown into a hall): cocoons in the old cells and along
    // the walls, silk over the floor and the walls, eggs, bones and blood, a clutch of eggs giving off a sick light
    boss_spider: { box: [20, 14], form: { id: 'nest', p: 1, round: [1.8, 2.2], rag: 1.1, edge: [0.2, 1.2] }, clear: 2,
      set: [{ n: ['web_nest_rb'], at: 'corner', k: [2, 3] }, { n: ['cage_fence_rb_a', 'cage_fence_rb_b'], at: 'row', depth: 2, backed: 1, k: [1, 1] },
        { n: ['cage_door_rb'], at: 'by', of: ['cage_fence_rb_a', 'cage_fence_rb_b'], side: 'beside', snug: 1, open: 1, k: [1, 1] },
        { n: ['cocoon_rb_a', 'cocoon_rb_b'], at: 'by', of: ['cage_fence_rb_a', 'cage_fence_rb_b'], side: 'above', open: 1, k: [1, 1] },
        { n: ['cocoon_rb_a', 'cocoon_rb_b'], at: ['corner', 'wall'], k: [1, 2] }, { n: ['egg_clutch_rb'], at: ['corner', 'wall'], k: [1, 1] },
        { n: ['spider_egg_rb_a', 'spider_egg_rb_b'], at: 'by', of: ['egg_clutch_rb', 'cocoon_rb_a', 'cocoon_rb_b'], open: 1, k: [2, 3] },
        { n: ['dc_webfloor_rb', 'dc_web_rb_a', 'dc_web_rb_b'], at: 'floor', mid: 1, k: [5, 8] }, { n: ['dc_bonepile_rb', 'dc_bones_rb_a', 'dc_bones_rb_b'], at: 'wall', k: [3, 5] },
        { n: ['dc_bloodpuddle_rb_a', 'dc_bloodpuddle_rb_b'], at: 'floor', k: [1, 2] }, { n: ['torch_stand'], at: 'wall', k: [1, 1] }],
      litter: ['dc_bones_rb_a', 'dc_cloth_rb_a', 'shackles_rb', 'dc_coins_rb'],
      wall: { per8: 6, kinds: { wd_web_rb_a: { w: 40, lift: [20, 34], p: 3 }, wd_web_rb_b: { w: 28, lift: [10, 40], p: 3 }, wd_chain_rb_a: { w: 10, lift: [24, 30], p: 1 } } },
      light: { glow: { egg_clutch_rb: { reach: 2, up: 12, r: 120, amt: 0.6, col: [0.6, 0.85, 0.35], core: [34, 0.9] } } } },
  };
  const REDBRICK_DECALS = ['dc_webfloor_rb', 'dc_bonepile_rb', 'dc_crack_rb_a', 'dc_crack_rb_b', 'dc_crack_rb_c', 'dc_crack_rb_d', 'dc_rubble_rb_a', 'dc_rubble_rb_b', 'dc_rubble_rb_c', 'dc_damp_rb_a', 'dc_damp_rb_b', 'dc_brickpatch_rb_a', 'dc_brickpatch_rb_b', 'dc_brickpatch_rb_c', 'dc_bloodsplat_rb_a', 'dc_bloodsplat_rb_b', 'dc_bloodsplat_rb_c', 'dc_blooddrops_rb_a', 'dc_blooddrops_rb_b', 'dc_pebbles_rb', 'dc_bones_rb_a', 'dc_bones_rb_b', 'dc_strawspill_rb_a', 'dc_strawspill_rb_b', 'dc_cloth_rb_a', 'dc_cloth_rb_b', 'dc_crumbs_rb', 'dc_moss_rb', 'dc_wax_rb', 'dc_shavings_rb',
    'dc_bloodpuddle_rb_a', 'dc_bloodpuddle_rb_b', 'dc_strawbed_rb_a', 'dc_strawbed_rb_b', 'dc_embers_rb', 'dc_footrubble_rb_a', 'dc_footrubble_rb_b', 'dc_footrubble_rb_c', 'dc_footrubble_rb_d', 'dc_footrubble_rb_e'];
  const GLACIER_PROP_SIZE = {
      rack_sword_gl_a: [96, 47, 'wood'], rack_spear_gl: [68, 49, 'wood'], grindstone_gl: [56, 64, 'stone'], shields_gl: [104, 50, 'metal'],
      barrel_cradle_gl_a: [88, 63, 'wood'], wine_rack_gl_a: [73, 64, 'wood'], ice_pile_gl: [92, 64, 'crystal'], cauldron_gl: [60, 54, 'metal'],
      long_table_gl_a: [144, 59, 'wood'], brazier_gl: [52, 64, 'metal'], dummy_gl: [48, 64, 'wood'], stairs_gl: [96, 59, 'stone'],
      rack_sword_gl_b: [79, 64, 'wood'], rack_axe_gl: [70, 51, 'wood'], lantern_crate_gl_a: [41, 64, 'wood'], lantern_crate_gl_b: [66, 46, 'wood'], lantern_keg_gl: [27, 64, 'wood'], lantern_gl: [22, 36, 'metal'],
      trough_gl: [64, 28, 'wood'], arrows_crate_gl: [67, 64, 'wood'], frost_crate_gl: [54, 56, 'wood'], ice_block_gl: [52, 50, 'crystal'],
      hoop_gl: [48, 19, 'metal'], rope_gl_a: [34, 30, 'cloth'], rope_gl_b: [40, 23, 'cloth'], campring_gl: [89, 40, 'stone'],
      barrel_cradle_gl_b: [79, 60, 'wood'], keg_gl_a: [33, 46, 'wood'], keg_gl_b: [39, 44, 'wood'], barrel_open_gl: [42, 56, 'wood'],
      barrel_broken_gl: [84, 60, 'wood'], sacks_gl_a: [60, 44, 'cloth'], sacks_gl_b: [57, 47, 'cloth'], wine_rack_gl_b: [80, 64, 'wood'],
      bowl_stone_gl: [50, 37, 'stone'], bench_gl_a: [63, 22, 'wood'], bench_gl_b: [64, 22, 'wood'], long_table_gl_b: [160, 63, 'wood'],
      long_table_gl_c: [128, 59, 'wood'], stool_gl_a: [40, 40, 'wood'], stool_gl_b: [38, 36, 'wood'], desk_gl_a: [120, 64, 'wood'],
      desk_gl_b: [111, 50, 'wood'], spider_egg_gl_a: [30, 42, 'cloth'], spider_egg_gl_b: [30, 38, 'cloth'], stairs_small_gl: [49, 23, 'stone'],
      hatch_gl_a: [72, 36, 'wood'], hatch_gl_b: [80, 44, 'wood'], grate_gl_a: [54, 36, 'metal'], grate_gl_b: [58, 36, 'metal'],
      ice_altar_gl: [96, 56, 'crystal'], sarcophagus_gl_a: [46, 64, 'crystal'], sarcophagus_gl_b: [87, 37, 'crystal'], lectern_gl: [38, 56, 'wood'], ice_column_gl: [44, 80, 'crystal'],
  };
  const GLACIER_CASKS = ['barrel_cradle_gl_a', 'barrel_cradle_gl_b', 'barrel_open_gl', 'barrel_broken_gl', 'keg_gl_a', 'keg_gl_b'];
  const GLACIER_DECALS = ['dc_icecrack_gl_a', 'dc_icecrack_gl_b', 'dc_icecrack_gl_c', 'dc_icecrack_gl_d', 'dc_frostslab_gl_a', 'dc_frostslab_gl_b', 'dc_frostslab_gl_c',
    'dc_snowdrift_gl_a', 'dc_snowdrift_gl_b', 'dc_snowdrift_gl_c', 'dc_snowbank_gl_a', 'dc_snowbank_gl_b', 'dc_snowbank_gl_c',
    'dc_iceshard_gl_a', 'dc_iceshard_gl_b', 'dc_iceshard_gl_c', 'dc_iceshard_gl_d', 'dc_icepuddle_gl_a', 'dc_icepuddle_gl_b', 'dc_melt_gl', 'dc_grit_gl', 'dc_coins_gl', 'dc_bottle_gl',
    'dc_strawspill_gl_a', 'dc_strawspill_gl_b', 'dc_strawbed_gl_a', 'dc_strawbed_gl_b', 'dc_strawbed_gl_c', 'dc_bones_gl_a', 'dc_bones_gl_b', 'dc_bonepile_gl_a', 'dc_bonepile_gl_b',
    'dc_rubble_gl_a', 'dc_rubble_gl_b', 'dc_rubble_gl_c', 'dc_winepuddle_gl', 'dc_winedrops_gl_a', 'dc_winedrops_gl_b', 'dc_bloodsplat_gl', 'dc_grain_gl', 'dc_ash_gl_a', 'dc_ash_gl_b',
    'dc_web_gl_a', 'dc_web_gl_b', 'web_nest_gl', 'dc_clods_gl', 'dc_crumbs_gl', 'dc_pelt_gl', 'dc_splinters_gl', 'ritual_circle_gl', 'dc_pages_gl'];
  // the glacier floor's dressing, read as REDBRICK_DRESS (numbers from study/floors18/glacier_elements.md): snow drifts at every wall's
  // foot, ice cracks and frost over the slabs, a hall's clear middle keeps only cracks and a little snow. The top walls' faces hang
  // icicles under their snow caps far more than anything else; rimHang: the small icicles under the low rim's cap, `per8` for every 8
  // cells of rim with floor right over it, each kind's width, its foot's height over the rim cell's foot [lowest, highest] and weight p
  const ICICLES_SMALL = { w: 24, lift: [46, 48], p: 3 }, ICICLES_MID = { w: 28, lift: [36, 38], p: 2 }, ICICLES_LONG = { w: 26, lift: [22, 24], p: 1 };
  const RIM_ICICLES = { w: 24, lift: [3, 5], p: 1 };
  const GLACIER_DRESS = {
    decals: { per100: 1.5, foot: 0.25, row: GLACIER_FOOT_ROW, floor: DECALS_FLOOR, fight: 0.25, light: 0.1, path: 0.02, most: 0.16, near: 2, open: 0.8 },
    pools: {
      wear: ['dc_icecrack_gl_a', 'dc_icecrack_gl_b', 'dc_icecrack_gl_c', 'dc_icecrack_gl_d', 'dc_frostslab_gl_a', 'dc_frostslab_gl_b', 'dc_frostslab_gl_c', 'dc_icepuddle_gl_a', 'dc_icepuddle_gl_b'],
      // (the small drifts twice over were the floor's most common decals, 51 a floor, read as grey clouds in the dark: the banks and frost take their turns)
      foot: ['dc_snowdrift_gl_c', 'dc_rubble_gl_b', 'dc_rubble_gl_c', 'dc_strawspill_gl_b', 'dc_grit_gl', 'dc_iceshard_gl_c', 'dc_iceshard_gl_d', 'dc_clods_gl', 'dc_splinters_gl'],
      row: Object.keys(GLACIER_FOOT_ROW.runs),
      fight: ['dc_bloodsplat_gl', 'dc_bloodsplat_gl', 'dc_bones_gl_a', 'dc_bones_gl_b', 'dc_bonepile_gl_b', 'dc_coins_gl', 'dc_pelt_gl', 'dc_iceshard_gl_a', 'dc_iceshard_gl_b'],
      light: ['dc_ash_gl_a', 'dc_ash_gl_b', 'dc_melt_gl', 'dc_coins_gl', 'dc_crumbs_gl'],
      path: ['dc_icecrack_gl_c', 'dc_iceshard_gl_b', 'dc_rubble_gl_c', 'dc_grit_gl', 'dc_strawspill_gl_b'],
    },
    material: ['dc_icecrack_gl_a', 'dc_icecrack_gl_b', 'dc_icecrack_gl_c', 'dc_icecrack_gl_d', 'dc_frostslab_gl_a'],
    clear: { middle: 8, margin: 3, hero: 1 },
    // (an iron hoop off a cask lay as a flat oval two or three to a room, away from any cask, and read as a stamp: one a room, by a cask)
    litter: { p: 1, flat: LITTER_FLAT, reach: 2, by: { hoop_gl: { of: GLACIER_CASKS, most: 1 } } },
    apart: 3, pile: ['barrel', 'crate'],
    wall: { per8: 6.5, kinds: {
      wd_icicles_gl_a: ICICLES_SMALL, wd_icicles_gl_b: ICICLES_SMALL, wd_icicles_gl_c: ICICLES_SMALL, wd_icicles_gl_d: ICICLES_MID, wd_icicles_gl_e: ICICLES_MID, wd_icicles_gl_f: ICICLES_MID,
      wd_icicles_gl_g: ICICLES_LONG, wd_icicles_gl_h: ICICLES_LONG, wd_frost_gl_a: { w: 14, lift: [4, 20], p: 1.5 }, wd_frost_gl_b: { w: 14, lift: [4, 26], p: 1.5 }, wd_frost_gl_c: { w: 16, lift: [4, 32], p: 1.5 },
      wd_ring_gl_a: { w: 15, lift: [18, 26], p: 1 }, wd_ring_gl_b: { w: 15, lift: [18, 26], p: 1 }, wd_post_gl_a: { w: 12, lift: [0, 2], p: 0.5 }, wd_post_gl_b: { w: 12, lift: [0, 2], p: 0.5 },
      wd_cloth_gl: { w: 14, lift: [14, 22], p: 0.5 }, wd_hole_gl_a: { w: 31, lift: [8, 36], p: 1 }, wd_hole_gl_b: { w: 31, lift: [8, 36], p: 1 } } },
    rimHang: { per8: 2, kinds: { wd_icicles_gl_d: RIM_ICICLES, wd_icicles_gl_e: RIM_ICICLES, wd_icicles_gl_f: RIM_ICICLES } },
    edges: { outerL: ['edge_outer_gl_a'], outerR: ['edge_outer_gl_b'], innerL: ['edge_inner_gl_b'], innerR: ['edge_inner_gl_a'], endL: ['edge_end_gl_b'], endR: ['edge_end_gl_a'] },
    pay: { n: 1, tier: 2 },
    flat: ['grate_gl_a', 'grate_gl_b', 'hatch_gl_a', 'hatch_gl_b', 'stairs_small_gl', 'web_nest_gl', 'ritual_circle_gl'],
    offDeep: ['long_table_gl_a', 'long_table_gl_b', 'long_table_gl_c', 'campring_gl'],
    // (a stretch of 76 cells laid 58 props a screen against the concept's 45–50)
    repeat: 0.15, furnish: 90, ways: { ...WAYS, aloof: { n: ['bench_gl_a', 'bench_gl_b'], reach: 2 } }, rewardFirst: true, sets: GLACIER_SETS, lids: GLACIER_LIDS,
  };
  // the glacier floor's light (glacier_elements.md §9: 8 sources a frame, lanterns on crates, a brazier, the fire under the kitchen's
  // cauldron, a cold glow off the ice and the trough's water; the world cold blue, the fires' pools orange on the snow), read as REDBRICK_LIGHT.
  // (the ambient lights the floor between the pools to the concept's (GLACIER_BRIGHT): at the brick's old 0.88 the floor's median luma
  // was 29 against 75 and a fifth of it lay in shadow. It is all but white, the stone's own blue-grey its colour: a blue one this strong
  // took the floor to S 0.46 against the concept's 0.30; the fires are a paler orange than the brick's, as a full orange turned the
  // blue stone olive and the snow yellow)
  // (the light is not saturated further, litSat 1 as the dungeon's: the crypt's 1.6 and a blue ambient turned the grey-blue stone cobalt;
  // the ice's glow likewise paler)
  const ICE_GLOW = [0.66, 0.78, 0.88], LANTERN_GL = [1, 0.84, 0.62];
  // a brazier's own flame, and the paler pool it throws (its full orange turned the necromancer's back wall olive and its snow beige)
  const FIRE_GL = [1, 0.62, 0.2], FIRE_POOL_GL = [1, 0.74, 0.48];
  const GLACIER_LIGHT = {
    // (no sconce on the ice: a candle group burns at the wall's foot where one would hang, and the cover is a hundredth more to keep
    // the lit share of the floor the sconces gave)
    rule: { sconceAs: 'candles', cover: 0.11, reach: 0.45, sconce: [10, 16], sconceP: 0.1, sticks: 0, posts: 0, candles: 0, arrival: false, cost: { stand: 0 }, bare: { candles: 3 }, lootCost: { stand: 0, candles: 1 }, yields: ['torch_stand'], standGap: LOOK_STAND_GAP },
    glow: {
      brazier_gl: { reach: 4, lightsHall: true, up: 40, r: 230, amt: 1.6, col: FIRE_POOL_GL, flameCol: FIRE_GL, core: [70, 1.6], fire: [16, 0.9], embers: 4 },
      campring_gl: { reach: 3, lightsHall: true, up: 14, r: 190, amt: 1.5, col: [1, 0.5, 0.12], core: [60, 1.5], fire: [18, 0.8], embers: 4 },
      ice_pile_gl: { reach: 2, up: 30, r: 90, amt: 0.45, col: ICE_GLOW },
    },
    // (at 1.5 the lanterns' pools stood 1.66 over the floor against the concept's 1.32)
    stand: { lantern_crate_gl_a: [220, 1.28, LANTERN_GL], lantern_crate_gl_b: [200, 1.19, LANTERN_GL], lantern_keg_gl: [220, 1.28, LANTERN_GL], lantern_gl: [200, 1.19, LANTERN_GL] },
    flame: { lantern_crate_gl_a: [[0, 36, 6, 10]], lantern_crate_gl_b: [[26, 14, 5, 9]], lantern_keg_gl: [[0, 38, 6, 10]], lantern_gl: [[0, 9, 6, 10]] },
    lows: { r: 210, amt: 0.4, col: ICE_GLOW, step: 5 },
    tone: { ice_column_gl: [0.68, 0.74, 0.82], ice_altar_gl: [0.8, 0.84, 0.9] },
    scene: { amb: [0.16, 0.165, 0.18], ambK: 0.9, ambLvl: 2.1, torch: [1, 0.76, 0.5], torchR: 0.7, candle: [1, 0.78, 0.54], candleP: 1, rock: [0.018, 0.026, 0.045], litSat: 1 },
  };
  // the glacier's water: frozen. The shallows a sheet of ice a little lighter than the slabs, cut to the cells' line, a pale rim only
  // along its top banks and snow lying in patches beside it (a rim all round and ragged snow over its edge read as a white zigzag of
  // lightning), the deep water open holes in it, dark blue-green under a pale rim of ice; no wet band, the ice's own rim marks the drop
  const GLACIER_WATER = { shallow: [0.2, 0.235, 0.265], deep: [0.05, 0.14, 0.18], lip: [0.78, 0.86, 0.92], brink: [0.7, 0.82, 0.9], streak: [0.5, 0.58, 0.64], snow: [0.66, 0.71, 0.76],
    see: 0.7, bank: 0, shine: 0.35, flow: 0, own: 0.05, lipGlow: 0.3, rag: 0, drips: 0, wet: 0, lipW: 4, lipSides: 'top', frozen: true, basin: 'water_basin_ice', wade: 1, stepMat: 'stone', grip: 0.15 };
  // the glacier's small waters, the brick's frozen as its water is: a leak an icicle down to a puddle of ice, a fountain and a stream
  // ice where they ran; its floors are bigger, so the same waters take a smaller share of them
  const GLACIER_WATERS = { share: 0.04, apart: 6, kinds: {
    leak: { ...REDBRICK_WATERS.kinds.leak, holes: ['wd_hole_gl_a', 'wd_hole_gl_b'], lift: [10, 20] },
    fountain: REDBRICK_WATERS.kinds.fountain, stream: REDBRICK_WATERS.kinds.stream } };
  // the necromancer's hall in the ice, read as REDBRICK_BOSS_HALLS: a ritual circle ringed with candles at its middle, an altar of ice
  // between two braziers and the dead sealed in ice at its back, lecterns with their books, bones, and stacks of ice blocks the fight
  // shelters behind (the concept keeps its ice in tied stacks of blocks: columns of it stood out as no piece of the concept, and a
  // single tied block read as a chest)
  const GLACIER_BOSS_HALLS = {
    boss_necro: { box: [18, 16], form: { id: 'crypt', p: 1, round: [2.2, 2.8], rag: 0.7, edge: [0, 0.9] }, clear: 2,
      set: [{ n: ['ritual_circle_gl'], at: 'mid', mid: 1, k: [1, 1] }, { n: ['ice_altar_gl'], at: ['back', 'row'], k: [1, 1] },
        { n: ['brazier_gl'], at: 'by', of: ['ice_altar_gl'], side: 'beside', k: [2, 2] }, { n: ['sarcophagus_gl_a', 'sarcophagus_gl_b'], at: ['back', 'wall'], k: [1, 2] },
        { n: ['ice_pile_gl'], at: 'ring', ring: [4, 6.5], mid: 1, cover: 1, k: [2, 3] }, { n: ['candles'], at: 'ring', ring: [2, 3.2], mid: 1, open: 1, k: [2, 3] },
        { n: ['lectern_gl'], at: 'wall', k: [1, 1] }, { n: ['dc_pages_gl'], at: 'by', of: ['lectern_gl'], side: 'below', k: [1, 1] },
        { n: ['dc_bonepile_gl_a', 'dc_bonepile_gl_b', 'dc_bones_gl_a', 'dc_bones_gl_b'], at: 'wall', k: [3, 5] }, { n: ['ice_block_gl'], at: 'corner', k: [0, 1] }],
      litter: ['dc_bones_gl_a', 'dc_iceshard_gl_c', 'dc_pages_gl'],
      wall: { per8: 6, kinds: { wd_runes_gl: { w: 30, lift: [14, 30], p: 3 }, wd_icicles_gl_g: ICICLES_LONG, wd_icicles_gl_d: ICICLES_MID, wd_frost_gl_a: { w: 14, lift: [4, 20], p: 1 } } },
      // (the altar's ice glows under the boss and the hero: brighter, it drew the eye off the fight)
      light: { glow: { ice_altar_gl: { reach: 3, lightsHall: true, up: 26, r: 180, amt: 0.45, col: [0.45, 0.72, 1], core: [40, 0.45] } } } },
  };
  // a look's drop, its pits and rifts (scene_map.js lookPits): a hole in the floor, never water. `depth` the dark at its bottom, near
  // black; its far side the look's own wall going down into it, its wall sheet at `wallK` of the wall's light, the dark closing over it
  // in `fall` view px; a dark rim `rim` [colour, view px, alpha] where the floor's slabs break off on every side, no pale lip; `map`
  // its colour on the minimap. Its bridge is a plank deck laid low, no rails nor posts (scene_world.js planks)
  const REDBRICK_CHASM = { depth: [0.012, 0.009, 0.008], wallK: 0.8, fall: 32, rim: [[0.012, 0.008, 0.006], 4, 0.8], map: '#100c0b' };
  // the glacier's a crack in the ice: a blue-grey dark at its bottom, its ice walls going down inward
  const GLACIER_CHASM = { depth: [0.016, 0.022, 0.034], wallK: 0.7, fall: 32, rim: [[0.008, 0.012, 0.02], 4, 0.8], map: '#0b1017' };
  // a hewn look's trapped rooms lay their plates scattered or in a staircase, never in the checker's grid: a hall of a dozen plates
  // in rows read as a laid-out board of dark squares (floors_frame_r2)
  const HEWN_TRAP_RULE = { patterns: ['scatter', 'diagonal'], perRoom: 4, aligned: false };
  // the glacier's plate is a slab of its own frosted stone, its spikes ice teeth; the slab is drawn darker and harder than painted, as at
  // its painted value it lay paler than the floor round it and its holes faded into the rime
  // the glacier's wall face is drawn a fifth darker than painted: its blocks are painted light with rime on the ledges, and at their painted
  // value the face lay at L 25 against the concept's 20 and its luma over 0.55 of the floor's
  const GLACIER_WALL_GRADE = [1, 0.8, 0, 1];
  // the red brick's wall face is drawn a little duller than painted: the concept's bricks are dark bordeaux, and painted that dark the
  // face reads 0.48 of the floor's luma (the concept 0.51) without darkening it in the grade. Its floor a little lighter than painted, so its
  // grey-brown slabs read the concept's L 28 C 23 in play (tools/measure/floors_frame/slabfair.py)
  const REDBRICK_WALL_GRADE = [0.85, 1, 0, 1], REDBRICK_FLOOR_GRADE = [1, 1.06, 0, 1];
  // the red brick's plate is a slab of its own floor stone in a frame of brick, its spikes the plain steel ones; two at most to a room
  // (three grey steel squares to a hall read as a pattern laid over the floor). Its brick frame painted clean and red stands out of the
  // worn floor as a marker, so it is drawn duller than the floor
  const REDBRICK_PLATE_GRADE = [0.85, 1, 0, 1];
  const REDBRICK_TRAP = { ...PLAIN_TRAP, ...HEWN_TRAP_RULE, plate: 'trap_plate_rb', holes: { x: [0.31, 0.69], y: [0.26, 0.63] }, grade: REDBRICK_PLATE_GRADE, perRoom: 2 };
  // its cap stones duller and lighter than painted: the concept's rim reads C 12 with tops a step over its brick face
  const REDBRICK_TOP_GRADE = [0.7, 1.45, 0, 1];
  // a look's brightness in play against its concept frame, each read [the concept's, how far play may stray below and above it]:
  // tools/measure/floors_frame/reffloor.py measures the concept, tools/floorcheck.mjs play's frames (tools/lib/lookbright.mjs names the
  // reads: the floor's and the back wall face's median luma, the face's over the floor's, the fires' pools' over the floor's, the
  // floor's saturation, hue and dark share, the frame's white, hot and clipped shares). A side's null: no bound there. The pools stand
  // at least as bright over the floor as the concept's, as the dark between the lights stays
  const LOOK_BRIGHT_TOLERANCE = { floor: [10, 10], face: [7, 7], faceToFloor: [0.08, 0.08], pool: [0, 0.6], floorSat: [0.1, 0.1], floorHue: [10, 10],
    dark: [null, 0.05], white: [null, 0.001], hot: [null, 0.01], clip: [null, 0.002] };
  const REDBRICK_BRIGHT = { concept: { floor: 65, face: 33, faceToFloor: 0.51, pool: 1.44, floorSat: 0.6, floorHue: 22, dark: 0.02, white: 0, hot: 0.0062, clip: 0.0005 },
    tolerance: LOOK_BRIGHT_TOLERANCE };
  const GLACIER_BRIGHT = { concept: { floor: 75, face: 40, faceToFloor: 0.54, pool: 1.32, floorSat: 0.3, floorHue: 216, dark: 0.06, white: 0.0002, hot: 0.017, clip: 0.0009 },
    tolerance: LOOK_BRIGHT_TOLERANCE };
  const GLACIER_PLATE_GRADE = [1, 0.75, 0, 1.15];
  const GLACIER_TRAP = { ...PLAIN_TRAP, ...HEWN_TRAP_RULE, plate: 'trap_plate_gl', spikes: ['trap_spike_gl', 'trap_spike_s_gl'], holes: { x: [0.30, 0.70], y: [0.23, 0.65] }, grade: GLACIER_PLATE_GRADE };
  // a look's light with its boss halls' own lights over it
  const hallsLit = (light, halls) => { const own = (k) => Object.values(halls).map((h) => (h.light || {})[k]);
    return { ...light, glow: Object.assign({}, light.glow, ...own('glow')), stand: Object.assign({}, light.stand, ...own('stand')), flame: Object.assign({}, light.flame, ...own('flame')) }; };
  Object.assign(FLOOR_LOOKS, {
    redbrick: fromBiome('redbrick', { biome: 'dungeon', lay: HEWN_LAY, cavern: REDBRICK_CAVERN, decals: REDBRICK_DECALS, props: Object.keys(REDBRICK_PROP_SIZE), propSize: REDBRICK_PROP_SIZE, breaks: REDBRICK_BREAKS,
      doorArt: { frame: 'door_frame_rb', side: 'door_side_rb', sideOpening: [0.264, 0.168, 0.712, 0.961], stone: [0.8, 0.82, 0, 1], leaf: [0.8, 0.85] },
      sheets: { floor: 'floor_rb_tex', floorPath: 'floorpath_rb_tex', wall: 'wall_rb_tex', top: 'walltop_rb_tex', rim: 'rim_rb_tex' }, tile: { floor: 512, floorPath: 256, wall: 256, top: 256, rim: 256 },
      skin: { floorGrade: REDBRICK_FLOOR_GRADE, wallGrade: REDBRICK_WALL_GRADE, topGrade: REDBRICK_TOP_GRADE, topTint: [1, 1, 1, 0] }, bright: REDBRICK_BRIGHT, water: REDBRICK_WATER, waters: REDBRICK_WATERS, chasm: REDBRICK_CHASM, pitDrop: true, trap: REDBRICK_TRAP, doorSides: RIM_DOOR_SIDES, faceJoints: false, wholeOnFace: true, secretCovers: MECHANISM_COVERS, wallBand: WALL_BAND, raggedFog: true, webAnchor: WEB_ANCHOR,
      planWeight: { armory: 0, library: 0, prison: 0, hall: 0, gallery: 0, crypt: 0, sanctum: 0, store: 2, guardroom: 3, winecellar: 3, dininghall: 3, cells: 2, dais: 1 },
      halls: [{ id: 'square', p: 4, round: [2.8, 3.6], rag: 0.5, edge: [-0.2, 0.7] }, { id: 'vault', p: 4, round: [2.2, 2.8], rag: 0.7, edge: [0, 0.9] },
        { id: 'cellar', p: 2, round: [1.8, 2.2], rag: 1, edge: [0.2, 1.2] }],
      relief: { pit: { n: [1, 1] }, brink: {} }, cacheNooks: [1, 2], cacheSweep: true,
      webs: ['dc_web_rb_a', 'dc_web_rb_b'], spun: { dc_web_rb_a: -1, dc_web_rb_b: -1 }, banner: 0, biomeProps: false, dress: REDBRICK_DRESS, light: hallsLit(REDBRICK_LIGHT, REDBRICK_BOSS_HALLS), bossHalls: REDBRICK_BOSS_HALLS,
      alt: { torch_stand: ['lantern_rb_a', 'lantern_rb_b'], candlestick: ['lantern_rb_b'], candelabra: ['lantern_rb_a', 'lantern_rb_b'], shop_shelf: ['wine_rack_rb_a', 'wine_rack_rb_b'], shop_crate: ['bottle_crate_rb_b'], table: ['side_table_rb'] } }),
    // (the glacier's floor sheet is painted at a saturation of 0.42 where the concept's floor reads 0.30: its floor grade takes a quarter off)
    glacier: fromBiome('glacier', { biome: 'crypt', lay: HEWN_LAY, cavern: GLACIER_CAVERN, decals: GLACIER_DECALS, props: Object.keys(GLACIER_PROP_SIZE), propSize: GLACIER_PROP_SIZE, breaks: GLACIER_BREAKS,
      doorArt: { frame: 'door_frame_gl', side: 'door_side_gl', sideOpening: [0.252, 0.246, 0.706, 0.961], stone: [0.9, 0.95, 0, 1], leaf: [0.55, 0.8] },
      sheets: { floor: 'floor_gl_tex', floorPath: 'floorpath_gl_tex', wall: 'wall_gl_tex', top: 'walltop_gl_tex', capFront: 'capfront_gl_tex', rim: 'rim_gl_tex' }, tile: { floor: 512, floorPath: 256, wall: 256, top: 256, capFront: 256, rim: 256 },
      skin: { floorGrade: [0.75, 1, 0, 1], wallGrade: GLACIER_WALL_GRADE, topGrade: [1, 1, 0, 1], topTint: [1, 1, 1, 0] }, bright: GLACIER_BRIGHT, water: GLACIER_WATER, waters: GLACIER_WATERS, chasm: GLACIER_CHASM, pitDrop: true, trap: GLACIER_TRAP, doorSides: RIM_DOOR_SIDES, faceJoints: false, wholeOnFace: true, secretCovers: MECHANISM_COVERS, topScatter: true, wallBand: SNOW_BAND, raggedFog: true, webAnchor: WEB_ANCHOR,
      planWeight: { armory: 0, library: 0, prison: 0, hall: 0, gallery: 0, crypt: 0, sanctum: 0, store: 2, icearmory: 3, garrison: 3, icestore: 2, kitchen: 3, brewery: 2, icecellar: 3, nest: 1 },
      webs: ['dc_web_gl_a', 'dc_web_gl_b'], spun: { dc_web_gl_a: 1, dc_web_gl_b: 1, web_nest_gl: 1 }, banner: 0, biomeProps: false, dress: GLACIER_DRESS, light: hallsLit(GLACIER_LIGHT, GLACIER_BOSS_HALLS), bossHalls: GLACIER_BOSS_HALLS,
      // (lantern_crate_gl_b, a wide crate under snow with its lantern on its side, reads as a chest: no light is painted as it)
      // (a table with its candles is a snowed stool: the broken one, stool_gl_b, holds no candles)
      alt: { torch_stand: GLACIER_LANTERNS, candlestick: GLACIER_LANTERNS, candelabra: GLACIER_LANTERNS, table: ['stool_gl_a'], shop_shelf: ['wine_rack_gl_a', 'wine_rack_gl_b'], pillar: ['ice_column_gl'] },
      halls: [{ id: 'block', p: 3, round: [2.8, 3.8], rag: 0.6, edge: [-0.2, 0.8] }, { id: 'vault', p: 4, round: [2.2, 2.8], rag: 0.8, edge: [0, 1] },
        { id: 'grotto', p: 3, round: [1.8, 2.2], rag: 1.1, edge: [0.2, 1.3] }],
      relief: { rift: { run: 4 }, brink: { p: 0.65, size: [[3, 4], [2, 2]] } }, cacheNooks: [1, 2], cacheSweep: true }),
  });
  // a look's relief kind with its knobs over the defaults
  const reliefOf = (look, kind) => (look.relief[kind] ? { ...D.RELIEF[kind], ...look.relief[kind] } : null);

  // what the looks' own props measure, into the tables the generator and the sim read
  for (const look of Object.values(FLOOR_LOOKS)) for (const [name, [w, h, mat]] of Object.entries(look.propSize)) { D.PROP_W[name] = w; D.PROP_H[name] = h; D.PROP_MAT[name] = mat; }

  // (a biome with no look of its own, the town's, is drawn as a plain look of it)
  const PLAIN_LOOKS = new Map(), plainLook = (biome) => { if (!PLAIN_LOOKS.has(biome)) PLAIN_LOOKS.set(biome, define(biome, { biome })); return PLAIN_LOOKS.get(biome); };
  const floorLookOf = (st) => FLOOR_LOOKS[st.look || st.biome] || plainLook(st.biome);
  // what a look's prop leaves standing once broken (its `breaks` record's `leaves`), nothing for most
  const leftStanding = (L, d) => (L.breaks[d.n] || {}).leaves;
  const waterFeetOf = (st) => floorLookOf(st).water || WATER_FEET;
  // a floor's biome as the scene draws it: the biome's record with the look's sheets, skin and light over it (the same object while the look is the same)
  // the look as the scene can draw it, `has` telling a painting it holds: a sheet with no art yet gives way to the biome's sheet and its repeat
  const drawnLooks = new Map();
  const drawnLook = (st, has = () => true) => { const look = floorLookOf(st), missing = Object.keys(look.sheets).filter((k) => !has(look.sheets[k]));
    if (!missing.length) return look; const key = look.id + '/' + missing.join();
    if (!drawnLooks.has(key)) drawnLooks.set(key, { ...look, sheets: Object.fromEntries(Object.entries(look.sheets).filter(([k]) => !missing.includes(k))),
      tile: { ...look.tile, ...Object.fromEntries(missing.filter((k) => k in LOOK_DEFAULTS.tile).map((k) => [k, LOOK_DEFAULTS.tile[k]])) } });
    return drawnLooks.get(key); };
  // the look's own decals and paintings: its pool, webs, dressing's pools and flat pieces, and its props
  const ownedBy = new Map();
  const lookOwns = (L, n) => { if (!ownedBy.has(L)) { const DR = L.dress || {}; ownedBy.set(L, new Set([...L.decals, ...L.webs, ...Object.values(DR.pools || {}).flat(), ...(DR.flat || []), ...L.props])); } return ownedBy.get(L).has(n); };
  const mapBiomes = new Map();
  const mapBiome = (st, has) => { const look = drawnLook(st, has), key = look.id + '/' + look.biome + '/' + Object.keys(look.sheets).join(); if (!mapBiomes.has(key)) mapBiomes.set(key, { ...BIOMES[look.biome], ...Object.fromEntries(['floor', 'wall', 'top'].filter((k) => look.sheets[k]).map((k) => [k, look.sheets[k]])), ...look.skin, ...(look.light.scene || {}) }); return mapBiomes.get(key); };
  // a run's floor → look: `list` is [{ look, from, to }], the floors a look stands on counted in the run
  const floorLookAt = (list, f) => { const q = list.find((e) => f >= e.from && f <= e.to); if (!q) throw new Error('no floor look is set for floor ' + f); return q.look; };
  const looksBiome = (list) => (f) => FLOOR_LOOKS[floorLookAt(list, f)].biome;

  // what a registry or a map of floors to looks gets wrong, as lines for a check: unknown names, a look without its biome, a floor with none or two
  const DOOR_ART_PIECES = ['frame', 'side'];
  const LOOK_FIELDS = { trap: 'object', biome: 'string', web: 'number', decals: 'array', props: 'array', lay: 'object', zones: 'array', planWeight: 'object', tile: 'object', sheets: 'object', skin: 'object', propSize: 'object', halls: 'array', relief: 'object', light: 'object', bossHalls: 'object',
    webs: 'array', spun: 'object', cacheNooks: 'array', cacheSweep: 'boolean', banner: 'number', biomeProps: 'boolean', alt: 'object', dress: 'object', cavern: 'object', breaks: 'object', water: 'object', waters: 'object', doorSides: 'array', faceJoints: 'boolean', wholeOnFace: 'boolean', secretCovers: 'array', topScatter: 'boolean', bright: 'object', chasm: 'object', pitDrop: 'boolean', wallBand: 'object', raggedFog: 'boolean', webAnchor: 'number', doorArt: 'object' };
  const kindOf = (v) => (Array.isArray(v) ? 'array' : typeof v);
  const isRange = (a, low) => Array.isArray(a) && a.length === 2 && a.every((v) => typeof v === 'number' && v >= low) && a[0] <= a[1];
  const hallIssues = (h) => [typeof h.id === 'string' && h.id ? null : 'has no id', h.p > 0 ? null : 'has no weight', isRange(h.round, 1) ? null : 'has no corner range from 1',
    h.rag >= 0 ? null : 'has no edge waves', Array.isArray(h.edge) && h.edge.length === 2 && h.edge.every((v) => typeof v === 'number') ? null : 'has no edge noise'].filter(Boolean);
  // a cavern record (REDBRICK_CAVERN): its counts and boxes are ranges, its counts of cells and chances numbers, its forms lists of a
  // look's halls' records (each kind's own knobs are its shaper's to check, dungeon_forms.js), a form's own box a pair of ranges
  const CAVERN_RANGES = [['halls'], ['hub', 0], ['hub', 1], ['hall', 0], ['hall', 1], ['gap'], ['mouth'], ['neck', 'n'], ['neck', 'w'], ['neck', 'gap'], ['neck', 'hall', 0],
    ['neck', 'hall', 1], ['gate', 'n'], ['gate', 'gap'], ['chamber', 'n'], ['chamber', 'box', 0], ['chamber', 'box', 1], ['chamber', 'shut'], ['chamber', 'mouth'], ['chamber', 'gap'], ['chamber', 'passage'], ['loop', 'n'], ['loop', 'w'], ['loop', 'gap'], ['point', 'tall'], ['shape', 'straight']];
  const CAVERN_NUMBERS = [['flare', 'each'], ['flare', 'most'], ['along'], ['chamber', 'along'], ['huddle'], ['chamber', 'huddle'], ['gulf'], ['smooth'], ['islet'], ['rough'], ['trim'], ['pop'], ['chest'], ['chamber', 'gulf'], ['hubJitter'], ['point', 'tip'], ['point', 'step'], ['route', 'ratio'], ['route', 'ends']];
  const CAVERN_FORM_LISTS = [['hubForms'], ['forms'], ['chamber', 'forms']];
  const fieldAt = (o, path) => path.reduce((v, k) => (v === null || v === undefined ? v : v[k]), o);
  const cavernIssues = (C) => { const out = [];
    for (const path of CAVERN_RANGES) if (!isRange(fieldAt(C, path), 0)) out.push(`has no range ${path.join('.')}`);
    for (const path of CAVERN_NUMBERS) if (!(typeof fieldAt(C, path) === 'number' && fieldAt(C, path) >= 0)) out.push(`has no ${path.join('.')}`);
    for (const k of CAVERN_SHAPE_FIELDS) if (!(typeof (C.shape || {})[k] === 'number' && C.shape[k] >= 0)) out.push(`measures no ${k}`);
    if (C.size !== undefined && !(Array.isArray(C.size) && C.size.length === 2 && C.size.every((v) => Number.isInteger(v) && v > 0))) out.push('has a map size that is no [width, height] in cells');
    for (const path of CAVERN_FORM_LISTS) { const list = fieldAt(C, path), name = path.join('.');
      if (!Array.isArray(list) || !list.length) { out.push(`has no ${name}`); continue; }
      for (const h of list) { hallIssues(h).forEach((s) => out.push(`its ${name} «${h.id}» ${s}`));
        if (h.box !== undefined && !(Array.isArray(h.box) && h.box.length === 2 && h.box.every((a) => isRange(a, 1)))) out.push(`its ${name} «${h.id}» has a box that is no pair of ranges`); } }
    return out; };
  // a dressing (REDBRICK_DRESS) is whole or absent: its decal shares, pools, clear squares, wall details and rim pieces
  const DRESS_PARTS = ['decals', 'pools', 'material', 'clear', 'litter', 'apart', 'pile', 'wall', 'edges', 'pay'];
  // a set of wall details (a dressing's `wall`): each kind with its width, weight and lift
  const hangIssues = (spec) => Object.entries((spec || {}).kinds || {}).filter(([, q]) => !(q.w > 0 && q.p > 0 && Array.isArray(q.lift) && q.lift[0] <= q.lift[1])).map(([n]) => `hangs ${n} with no width, weight or lift`);
  const dressIssues = (DR) => { if (!Object.keys(DR).length) return []; const out = DRESS_PARTS.filter((k) => DR[k] === undefined).map((k) => `has no ${k}`);
    for (const [k, list] of Object.entries(DR.pools || {})) if (!Array.isArray(list) || !list.length) out.push(`pool ${k} is empty`);
    for (const n of DR.material || []) if (!(DR.pools.wear || []).includes(n)) out.push(`takes ${n} into the clear middles, which is not of its wear`);
    if (!(DR.decals && DR.decals.most > 0 && DR.decals.most <= 1)) out.push('lets one decal take no share of the floor\'s');
    if (!(DR.decals && Array.isArray(DR.decals.floor) && DR.decals.floor[0] <= DR.decals.floor[1])) out.push('lays its decals to no band a floor');
    const row = (DR.decals || {}).row;
    if (!row !== !(DR.pools || {}).row) out.push('has a pool of long foot pieces without their runs, or runs without the pool');
    if (row && !(row.depth > 0 && row.depth <= 1 && row.cover > 0 && row.cover <= 1 && DR.pools.row.every((n) => Number.isInteger(row.runs[n]) && row.runs[n] > 0))) out.push('lays its long foot pieces on no run of whole cells, no depth within a cell or no share of the wall\'s foot');
    out.push(...hangIssues(DR.wall), ...hangIssues(DR.rimHang));
    if (DR.rimHang && !(DR.rimHang.per8 > 0)) out.push('hangs nothing under its rim');
    for (const k of ['furnish', 'lit']) if (DR[k] !== undefined && !(DR[k] > 0)) out.push(`${k === 'lit' ? 'lights' : 'furnishes'} its rooms by no count of cells`);
    if (DR.fill && !Object.values(DR.fill).every((v) => v >= 0)) out.push('fills its halls by no share or count');
    if (DR.ways && !(['throat', 'mouth', 'front', 'pad', 'wall', 'near'].every((k) => DR.ways[k] >= 0) && Array.isArray(DR.ways.skip))) out.push('keeps its ways by no counts');
    return out; };
  // a boss hall (REDBRICK_BOSS_HALLS): its box, its form, its pieces each with a place the dressing knows and a count, its wall details and its lights
  const SET_PLACES = ['back', 'wall', 'corner', 'row', 'mid', 'floor', 'by', 'on', 'ring'], HALL_LEAST = 8;
  // the sides a piece is laid on round another (a set entry's `side`), and how each of a set-piece's turns reads them
  const SET_SIDES = ['above', 'below', 'beside', 'left', 'right'], SET_TURN_SIDES = { plain: {}, mirror: { left: 'right', right: 'left' } };
  // a set's entry (a boss hall's, a set-piece's): its names and count, a place the dressing knows, a ring's reach, the piece it is laid by and the side
  const setEntryIssues = (e) => { const out = [], at = [].concat(e.at), tag = (e.n || []).join('/');
    if (!Array.isArray(e.n) || !e.n.length || !isRange(e.k, 0)) out.push(`lays ${tag || 'a piece'} with no names or count`);
    if (!at.every((q) => SET_PLACES.includes(q))) out.push(`lays ${tag} at a place the dressing does not know`);
    if (at.includes('ring') && !isRange(e.ring, 0)) out.push(`lays ${tag} on a ring with no reach`);
    if ((at.includes('by') || at.includes('on')) && !(Array.isArray(e.of) && e.of.length)) out.push(`lays ${tag} by no piece`);
    if (e.side !== undefined && !SET_SIDES.includes(e.side)) out.push(`lays ${tag} on a side not of ${SET_SIDES.join(', ')}`);
    return out; };
  const bossHallIssues = (h) => { const out = [];
    if (!(Array.isArray(h.box) && h.box.length === 2 && h.box.every((v) => Number.isInteger(v) && v >= HALL_LEAST))) out.push(`has no box of whole cells from ${HALL_LEAST}`);
    hallIssues(h.form || {}).forEach((s) => out.push(`its form ${s}`));
    if (!(h.clear >= 0)) out.push('keeps nothing clear round its boss');
    if (!Array.isArray(h.set) || !h.set.length) out.push('lays no pieces');
    for (const e of h.set || []) out.push(...setEntryIssues(e));
    if (h.wall && !(h.wall.per8 > 0)) out.push('hangs nothing on its walls');
    return out.concat(hangIssues(h.wall)); };
  // a look's set-pieces (REDBRICK_SETS) and lids: counts, every record's plans, weight, caps, turns and pieces, a piece laid by or
  // beside another of its own set-piece laid before it, its lids the look's own flat pieces and laid only by a lid entry, and a key
  // set-piece for every plan the look weighs
  const setPiecesOf = (L) => ((L.dress || {}).sets || { list: [] }).list;
  const isCount = (v) => Number.isInteger(v) && v >= 1;
  const setsIssues = (L) => { const DR = L.dress || {}, S = DR.sets, lids = DR.lids, out = []; if (!S) return DR.decals ? ['lays its halls from no set-pieces'] : out;
    if (!(S.per > 0 && isCount(S.most) && S.gap >= 0)) out.push('lays its halls\' set-pieces by no count of cells, no most or no gap');
    if (!lids || !(Array.isArray(lids.names) && lids.names.length && lids.names.every((n) => (DR.flat || []).includes(n)) && isCount(lids.room) && isCount(lids.floor) && lids.room <= lids.floor)) out.push('lays its lids as no flat pieces or by no counts');
    const lidNames = new Set((lids || {}).names || []), ids = new Set();
    for (const P of S.list) { const tag = `set-piece «${P.id}»`, pieces = Array.isArray(P.pieces) ? P.pieces : [];
      if (typeof P.id !== 'string' || !P.id || ids.has(P.id)) out.push(`${tag} has no id or one listed twice`); ids.add(P.id);
      if (!Array.isArray(P.plans) || !P.plans.length || P.plans.some((k) => !D.ROOM_PLANS[k])) out.push(`${tag} dresses a plan not of ROOM_PLANS`);
      if (!(P.w > 0 && isCount(P.room) && isCount(P.floor) && P.room <= P.floor)) out.push(`${tag} has no weight, or no most a hall and a floor`);
      if (P.least !== undefined && !(P.least >= 0)) out.push(`${tag} asks no number of cells`);
      if (!Array.isArray(P.turns) || !P.turns.length || P.turns.some((t) => !SET_TURN_SIDES[t])) out.push(`${tag} turns in no way of ${Object.keys(SET_TURN_SIDES).join(', ')}`);
      if (!pieces.length) out.push(`${tag} lays no pieces`);
      pieces.forEach((e, i) => { const before = pieces.slice(0, i).flatMap((q) => q.n), name = (e.n || []).join('/');
        setEntryIssues(e).forEach((s) => out.push(`${tag} ${s}`));
        if (e.of && !e.of.some((n) => before.includes(n))) out.push(`${tag} lays ${name} by no piece of its own laid before it`);
        if ((e.side === 'left' || e.side === 'right') && !e.of) out.push(`${tag} lays ${name} ${e.side} of no piece`);
        if (!(e.n || []).every((n) => lookOwns(L, n))) out.push(`${tag} lays ${name}, not of the look`);
        if (e.lid ? !(e.n || []).every((n) => lidNames.has(n)) : (e.n || []).some((n) => lidNames.has(n))) out.push(`${tag} lays ${name} as a lid that is none, or a lid outside a lid entry`); }); }
    for (const [plan, w] of Object.entries(L.planWeight)) if (w > 0 && D.ROOM_PLANS[plan].need.some((n) => L.props.includes(n)) && !S.list.some((P) => P.key && P.plans.includes(plan))) out.push(`its plan ${plan} has no key set-piece`);
    if (L.planWeight.store > 0 && !S.list.some((P) => P.key && P.plans.includes('store'))) out.push('its plan store has no key set-piece');
    return out; };
  // a light record (REDBRICK_LIGHT): its rule's knobs are LIGHT_RULE's, every glow and standing light has its pool, a shaft its patch
  const COLOUR = (c) => Array.isArray(c) && c.length === 3 && c.every((v) => typeof v === 'number' && v >= 0);
  const lightIssues = (Lt) => { const out = [];
    for (const [k, v] of Object.entries(Lt.rule || {})) if (!(k in LIGHT_RULE) || kindOf(v) !== kindOf(LIGHT_RULE[k])) out.push(`its rule sets «${k}», which LIGHT_RULE has not as ${kindOf(v)}`);
    const rule = { ...LIGHT_RULE, ...(Lt.rule || {}) };
    if (!(rule.cover > 0 && rule.cover <= 1 && rule.reach > 0 && rule.reach <= 1)) out.push('its rule covers no share of the floor');
    if (!isRange(rule.sconce, 1)) out.push('its sconces have no gap');
    if (!SCONCE_KINDS.includes(rule.sconceAs)) out.push(`its sconces stand as «${rule.sconceAs}», not one of ${SCONCE_KINDS.join(', ')}`);
    for (const k of [...Object.keys(rule.cost), ...Object.keys(rule.bare), ...Object.keys(rule.lootCost)]) if (!LIGHT_COSTS.includes(k)) out.push(`its rule adds a light «${k}» no room lays`);
    for (const [n, g] of Object.entries(Lt.glow || {})) if (!(g.reach > 0 && g.r > 0 && g.amt > 0 && COLOUR(g.col))) out.push(`the glow of ${n} has no reach, pool or colour`);
    for (const [n, q] of Object.entries(Lt.stand || {})) if (!(Array.isArray(q) && q[0] > 0 && q[1] > 0 && COLOUR(q[2]))) out.push(`the standing light ${n} has no pool`);
    for (const n of Object.keys(Lt.stand || {})) if (!(Lt.flame || {})[n]) out.push(`the standing light ${n} has no flame`);
    for (const [n, fs] of Object.entries(Lt.flame || {})) if (!(Array.isArray(fs) && fs.length && fs.every((f) => Array.isArray(f) && f.length === 4 && f.every((v) => typeof v === 'number') && f[1] > 0 && f[2] > 0 && f[3] > 0))) out.push(`the flame of ${n} is not [dx, up, w, h] in view px`);
    for (const [n, col] of Object.entries(Lt.tone || {})) if (!(COLOUR(col) && col.every((v) => v > 0 && v <= 1))) out.push(`the tone of ${n} is no colour to scale down by`);
    const LW = Lt.lows; if (LW && !(LW.r > 0 && LW.amt > 0 && LW.step >= 1 && COLOUR(LW.col))) out.push('its lowlands have no pool');
    const S = Lt.shaft; if (S && !(Array.isArray(S.plans) && S.grid > 0 && S.pane > 0 && S.amt > 0 && S.reach > 0 && COLOUR(S.col))) out.push('its shaft has no patch');
    return out; };
  // a look's water (WATER_COLOURS, WATER_SHARES): every colour set, every share from 0 to 1, frozen a yes or no, the basin a painting's name
  const waterIssues = (W) => [...WATER_COLOURS.filter((k) => !COLOUR(W[k])).map((k) => `has no ${k} colour`),
    ...WATER_SHARES.filter((k) => !(typeof W[k] === 'number' && W[k] >= 0 && W[k] <= 1)).map((k) => `has no ${k} share from 0 to 1`),
    typeof W.frozen === 'boolean' ? null : 'is neither frozen nor open', W.lipW > 0 ? null : 'has no lip width', LIP_SIDES.includes(W.lipSides) ? null : 'has no lip sides', W.wade > 0 && W.wade <= 1 ? null : 'has no wade share above 0 up to 1', W.grip > 0 && W.grip <= 1 ? null : 'has no grip above 0 up to 1', STEP_MATERIALS.includes(W.stepMat) ? null : 'has no step material', typeof W.basin === 'string' && W.basin ? null : 'has no basin painting'].filter(Boolean);
  // a look's small waters (REDBRICK_WATERS): a share of the floor, the sources' gap, each kind one WATER_KIND_RANGES knows with its
  // count and its own ranges; a leak's holes wall details its dressing hangs (the dressing gives their widths), its pour a share
  const WATER_KIND_RANGES = { leak: ['n', 'puddle', 'lift'], fountain: ['n', 'width'], stream: ['n', 'width'] };
  const watersIssues = (L) => { const S = L.waters, out = [], hung = ((L.dress || {}).wall || {}).kinds || {};
    if (!(S.share > 0 && S.share <= 1)) out.push('wet no share of the floor from 0 to 1');
    if (!(S.apart >= 0)) out.push('keep their sources no number of cells apart');
    for (const [kind, q] of Object.entries(S.kinds || {})) { if (!WATER_KIND_RANGES[kind]) { out.push(`lay «${kind}», not one of ${Object.keys(WATER_KIND_RANGES).join(', ')}`); continue; }
      for (const k of WATER_KIND_RANGES[kind]) if (!isRange(q[k], 0)) out.push(`lay ${kind} with no range ${k}`); }
    const leak = (S.kinds || {}).leak;
    if (leak && !(Array.isArray(leak.holes) && leak.holes.length && leak.holes.every((n) => hung[n]))) out.push('let a leak out of a hole its dressing hangs on no wall');
    if (leak && !(leak.pour > 0 && leak.pour <= 1 && leak.lip >= 0 && leak.lip <= 1)) out.push('pour a leak no share of a fountain\'s pour out of no lip of its hole');
    if (leak && !(leak.landing >= 0)) out.push('land a leak\'s pour nowhere under its wall');
    if (leak && !(leak.puddle && leak.puddle[0] >= 1)) out.push('leave a leak no puddle');
    return out; };
  // a breakable prop (CASK): one of the look's own or a piece the look paints as its own (`alt`), with its blows, its pot, its break and
  // its debris; what it leaves standing is a prop of the look
  const breakIssues = (L, n, B) => [(L.propSize || {})[n] || (L.alt || {})[n] ? null : 'is no prop of the look', B.leaves === undefined || (L.propSize || {})[B.leaves] ? null : 'leaves a piece that is no prop of the look', Number.isInteger(B.hp) && B.hp >= 1 ? null : 'takes no whole number of blows',
    typeof B.loot === 'string' && typeof B.kind === 'string' ? null : 'pays no pot or breaks as nothing',
    Array.isArray(B.debris) && B.debris.length === 3 && typeof B.debris[0] === 'string' && Number.isInteger(B.debris[1]) && B.debris[1] > 0 && B.debris[2] > 0 ? null : 'leaves no [material, pieces, spread]'].filter(Boolean);
  const isShare = (v) => typeof v === 'number' && v >= 0 && v <= 1;
  const trapIssues = (T) => [typeof T.plate === 'string' && T.plate ? null : 'has no plate painting', Array.isArray(T.spikes) && T.spikes.length === 2 && T.spikes.every((n) => typeof n === 'string' && n) ? null : 'has no tall and short spike paintings',
    Array.isArray(T.grade) && T.grade.length === 4 && T.grade.every((v) => typeof v === 'number') ? null : 'has no grade for its plate',
    ['x', 'y'].every((k) => Array.isArray((T.holes || {})[k]) && T.holes[k].length === 2 && T.holes[k].every(isShare)) ? null : 'has no holes across its plate',
    Array.isArray(T.patterns) && T.patterns.length && T.patterns.every((k) => TRAP_PATTERNS.includes(k)) ? null : `lays its plates in patterns not of ${TRAP_PATTERNS.join(', ')}`,
    T.perRoom === null || (Number.isInteger(T.perRoom) && T.perRoom > 0) ? null : 'caps a room\'s plates at no whole number', typeof T.aligned === 'boolean' ? null : 'says not whether plates may share a row'].filter(Boolean);
  // a look's brightness record (REDBRICK_BRIGHT): each read of the concept a number with its tolerance, a pair of sides each a bound
  // from 0 or none, one side bound at least
  const isSide = (v) => v === null || (typeof v === 'number' && v >= 0);
  const brightIssues = (B) => { if (kindOf(B.concept) !== 'object' || kindOf(B.tolerance) !== 'object') return ['has no concept or no tolerance'];
    return Object.entries(B.concept).flatMap(([k, v]) => { const t = B.tolerance[k];
      return [typeof v === 'number' && Number.isFinite(v) ? null : `reads ${k} as no number`,
        Array.isArray(t) && t.length === 2 && t.every(isSide) && t.some((q) => q !== null) ? null : `holds ${k} to no [below, above] tolerance`].filter(Boolean); }); };
  // a wall band's course (CAP_COURSE): every span a [least, most] of px from 0, its front and gaps inside its blocks, its shades shares
  const isSpan = (v) => Array.isArray(v) && v.length === 2 && v.every((q) => typeof q === 'number' && q >= 0) && v[0] <= v[1];
  const courseIssues = (band) => { const C = band.course, S = C.side || {}, H = C.shade || {};
    return [['block', 'lift', 'tone', 'hang'].every((k) => isSpan(C[k])) && isSpan(S.block) ? null : 'has a block, lift, tone or hang that is no [least, most] span',
      C.front > 0 && C.front < band.cap ? null : `has a front that is no part of its ${band.cap} px cap`,
      C.gap >= 0 && C.gap < C.block[0] && C.round >= 0 && C.round * 2 <= C.block[0] - C.gap ? null : 'has gaps or rounded corners that eat its narrowest block',
      S.front > 0 && S.front < S.block[0] && S.width > 0 && S.inner >= 0 && S.jag >= 0 && S.width + S.inner + S.jag <= TILE ? null : `has a side column that is no part of a ${TILE} px cell`,
      H.front > 0 && isShare(H.inner) && isShare(H.joint) && isShare(H.under) && H.lip > 0 && H.bare > 0 && isShare(C.bare) && isShare(S.bare) && Array.isArray(H.hang) && H.hang.length === 2 && H.hang.every(isShare) ? null : 'has no shares for its shades'].filter(Boolean); };
  const looksIssues = (looks, runs) => { const out = [];
    for (const [id, L] of Object.entries(looks)) {
      if (L.id !== id) out.push(`look ${id}: its id reads «${L.id}»`);
      for (const [k, kind] of Object.entries(LOOK_FIELDS)) if (kindOf(L[k]) !== kind) out.push(`look ${id}: ${k} is not ${kind}`);
      if (!BIOMES[L.biome]) out.push(`look ${id}: the biome «${L.biome}» is not one of BIOMES`);
      if (!isRange(L.cacheNooks, 0)) out.push(`look ${id}: cacheNooks is no [fewest, most]`);
      for (const cover of Array.isArray(L.secretCovers) ? L.secretCovers : []) if (!PLAIN_SECRET_COVERS.includes(cover)) out.push(`look ${id}: the cache cover «${cover}» is not one of ${[...new Set(PLAIN_SECRET_COVERS)].join(', ')}`);
      for (const side of Array.isArray(L.doorSides) ? L.doorSides : []) if (!ROOM_SIDES.includes(side)) out.push(`look ${id}: the door side «${side}» is not one of ${ROOM_SIDES.join(', ')}`);
      for (const z of L.zones || []) if (!BIOMES[z]) out.push(`look ${id}: the zone «${z}» is not one of BIOMES`);
      for (const k of Object.keys(L.lay || {})) if (!ARCH[k]) out.push(`look ${id}: the layout «${k}» is not one of ARCH`);
      for (const h of Array.isArray(L.halls) ? L.halls : []) hallIssues(h).forEach((s) => out.push(`look ${id}: the hall «${h.id}» ${s}`));
      for (const [k, knobs] of Object.entries(L.relief || {})) { if (!D.RELIEF[k]) { out.push(`look ${id}: the relief «${k}» is not one of RELIEF`); continue; }
        for (const [knob, v] of Object.entries(knobs)) if (kindOf(v) !== kindOf(D.RELIEF[k][knob])) out.push(`look ${id}: the relief «${k}» sets «${knob}», which RELIEF's has not as ${kindOf(v)}`); }
      for (const k of new Set(['floor', 'wall', 'top', ...Object.keys(L.sheets || {})])) if (!Number.isInteger((L.tile || {})[k]) || L.tile[k] < 1) out.push(`look ${id}: the ${k} repeat period is not a whole number of cells`);
      for (const [k, name] of Object.entries(L.sheets || {})) if (typeof name !== 'string' || !name) out.push(`look ${id}: the ${k} sheet has no texture name`);
      if (L.doorArt) { for (const k of DOOR_ART_PIECES) if (typeof L.doorArt[k] !== 'string' || !L.doorArt[k]) out.push(`look ${id}: its doors have no ${k} painting`);
        if (!(Array.isArray(L.doorArt.stone) && L.doorArt.stone.length === 4 && Array.isArray(L.doorArt.leaf) && L.doorArt.leaf.length === 2 && [...L.doorArt.stone, ...L.doorArt.leaf].every((v) => typeof v === 'number' && v >= 0))) out.push(`look ${id}: its door stone or leaf has no grade`);
        const o = L.doorArt.sideOpening; if (!(Array.isArray(o) && o.length === 4 && o.every((v) => v >= 0 && v <= 1) && o[0] < o[2] && o[1] < o[3])) out.push(`look ${id}: its side doors' opening is no box of shares`); }
      for (const [n, v] of Object.entries(L.propSize || {})) if (!(Array.isArray(v) && v.length === 3 && Number.isInteger(v[0]) && Number.isInteger(v[1]) && v[0] > 0 && v[1] > 0 && typeof v[2] === 'string')) out.push(`look ${id}: the prop ${n} has no [width, height, material]`);
      for (const [n, B] of Object.entries(L.breaks || {})) breakIssues(L, n, B).forEach((s) => out.push(`look ${id}: the breakable ${n} ${s}`));
      for (const n of L.props || []) if (!D.PROP_W[n] && !BIOMES[L.biome].props.includes(n)) out.push(`look ${id}: the prop ${n} has no width`);
      for (const [old, names] of Object.entries(L.alt || {})) if (!Array.isArray(names) || !names.length || names.some((n) => !(L.props || []).includes(n))) out.push(`look ${id}: the prop ${old} is painted as a prop not of the look`);
      // (a standing light painted as one of the look's burns where that painting holds its fire: a lantern on a crate burnt at a torch's height, over the crate)
      for (const [old, names] of Object.entries(L.alt || {})) if (D.STAND_FLAME[old]) for (const n of names) if (!((L.light || {}).flame || {})[n]) out.push(`look ${id}: the standing light ${old} is painted as ${n}, which has no flame`);
      for (const [n, side] of Object.entries(L.spun || {})) if (![-1, 1].includes(side) || !lookDecals(L).has(n)) out.push(`look ${id}: ${n} is spun into no top corner, or is no decal of the look`);
      dressIssues(L.dress || {}).forEach((s) => out.push(`look ${id}: its dressing ${s}`));
      setsIssues(L).forEach((s) => out.push(`look ${id}: its dressing's ${s}`));
      if (L.cavern) { cavernIssues(L.cavern).forEach((s) => out.push(`look ${id}: its cavern ${s}`)); if (!L.halls.length) out.push(`look ${id}: a cavern on a look with no halls, which no floor lays hewn`); }
      for (const [boss, h] of Object.entries(L.bossHalls || {})) { if (!D.BOSSES[boss]) out.push(`look ${id}: the hall of «${boss}», which is not one of BOSSES`);
        bossHallIssues(h).forEach((s) => out.push(`look ${id}: the hall of ${boss} ${s}`));
        lightIssues(h.light || {}).forEach((s) => out.push(`look ${id}: the hall of ${boss}'s light ${s}`)); }
      lightIssues(L.light || {}).forEach((s) => out.push(`look ${id}: its light ${s}`));
      if (L.water) waterIssues(L.water).forEach((s) => out.push(`look ${id}: its water ${s}`));
      if (L.waters) { watersIssues(L).forEach((s) => out.push(`look ${id}: its small waters ${s}`)); if (!L.halls.length) out.push(`look ${id}: small waters on a look with no halls, which no floor lays hewn`); }
      trapIssues(L.trap || {}).forEach((s) => out.push(`look ${id}: its trap ${s}`));
      if (L.bright) brightIssues(L.bright).forEach((s) => out.push(`look ${id}: its brightness ${s}`));
      if (L.wallBand && !(Number.isInteger(L.wallBand.reach) && L.wallBand.reach >= 1 && L.wallBand.reach <= WALL_MASS_REACH)) out.push(`look ${id}: its wall band reaches no whole 1 to ${WALL_MASS_REACH} cells of rock`);
      if (L.wallBand && !L.sheets.top) out.push(`look ${id}: a wall band with no wall-top sheet of its own`);
      if (L.wallBand && L.wallBand.cap !== undefined && !(L.wallBand.cap > 0 && L.wallBand.cap <= TILE)) out.push(`look ${id}: its wall band's cap is no 1 to ${TILE} px`);
      if (L.wallBand && L.wallBand.course) courseIssues(L.wallBand).forEach((s) => out.push(`look ${id}: its wall band's course ${s}`));
      const slant = L.wallBand && L.wallBand.slant;
      if (slant && !(slant.rise >= 1 && slant.run >= 1 && slant.deep && SLANT_WALLS.every((wall) => Number.isInteger(slant.deep[wall]) && slant.deep[wall] >= 1))) out.push(`look ${id}: its wall band's slant has no rise, run and rows of rock by wall (${SLANT_WALLS.join(', ')})`);
      if (slant && slant.end !== undefined && !(Number.isInteger(slant.end) && slant.end >= 1 && slant.end <= 2 * slant.rise)) out.push(`look ${id}: its wall band's slant cuts a bay's end of ${slant.end} rows, not a whole number up to twice its rise`); }
    for (const [mode, M] of Object.entries(runs)) { if (!M.looks) continue;
      for (let f = 1; f <= M.floors; f++) { const on = M.looks.filter((e) => f >= e.from && f <= e.to);
        if (on.length !== 1) out.push(`run ${mode}: floor ${f} has ${on.length} looks, not one`); }
      for (const e of M.looks) if (!looks[e.look]) out.push(`run ${mode}: the look «${e.look}» is not in the registry`); }
    return out; };

  // every decal a look's floor may carry: its pool, its webs, its dressing's pools and flat pieces, and what the plans' and its boss halls' set pieces lay flat
  const lookDecals = (L) => { const DR = L.dress || {}, flat = new Set(DR.flat || []), flatName = (n) => n.startsWith('dc_') || flat.has(n);
    const planNames = DR.decals ? [...Object.values(D.ROOM_PLANS || {}), ...Object.values(L.bossHalls), ...setPiecesOf(L).map((P) => ({ set: P.pieces }))].flatMap((P) => [...(P.set || []).flatMap((e) => e.n), ...(P.litter || [])]).filter(flatName) : [];
    return new Set([...L.decals, ...L.webs, ...Object.values(DR.pools || {}).flat(), ...flat, ...planNames]); };
  // the hall a look gives the boss of a floor (none: the floor's boss waits in a plain hall of the look)
  const bossHallOf = (look, boss) => (boss && look.bossHalls[boss]) || null;
  // the row pieces a set marks `backed` (a fence closing a cell against the top wall), by name, with the rows of floor they close
  const backedRows = () => new Map([...Object.values(D.ROOM_PLANS), ...Object.values(FLOOR_LOOKS).flatMap((L) => Object.values(L.bossHalls))].flatMap((P) => P.set || [])
    .concat(Object.values(FLOOR_LOOKS).flatMap((L) => setPiecesOf(L).flatMap((P) => P.pieces))).filter((e) => e.at === 'row' && e.backed).flatMap((e) => [].concat(e.n).map((n) => [n, e.depth || 1])));
  // a plan's entries on a look's floor: its own set and every piece of the look's set-pieces that dress it
  const planEntries = (L, plan) => [...(((D.ROOM_PLANS || {})[plan] || {}).set || []), ...setPiecesOf(L).filter((P) => P.plans.includes(plan)).flatMap((P) => P.pieces)];
  // the pieces the looks' set-pieces stand against a top wall stand as a plan's back row does
  for (const L of Object.values(FLOOR_LOOKS)) for (const e of setPiecesOf(L).flatMap((P) => P.pieces)) if ([].concat(e.at).includes('back')) e.n.forEach((n) => D.WALL_PIECES.add(n));
  Object.assign(D, { FLOOR_LOOKS, floorLookOf, backedRows, planEntries, setPiecesOf, SET_TURN_SIDES, leftStanding, waterFeetOf, bossHallOf, drawnLook, lookOwns, mapBiome, lookDecals, floorLookAt, looksBiome, looksIssues, reliefOf, LOOK_DEFAULTS, WALL_MASS_REACH, LIGHT_RULE, lightRuleOf, WATER_KIND_RANGES });
})(typeof window !== 'undefined' ? window : globalThis);
