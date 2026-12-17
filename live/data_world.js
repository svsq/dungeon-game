// live/data_world.js — biomes, floor archetypes, hazards, cave and magma packs, room shapes and plans, props' sizes and materials.
// One of the DATA files (ARCHITECTURE.md §4.2): pure data and pure helpers, no state; data.js checks the set.
(function (root) {
  const D = root.DATA || (root.DATA = {});
  const { TILE } = D;
  // rock, vein: the rock past the dungeon and under the fog of war (scene.js LIT) and the faint veins glowing in it [r, g, b, strength];
  // water: the colour of its shallow pools (scene.js WATER); seam: how much the wall tops' joints smoulder in the vein colour;
  // fill: the light an accent room of this biome is flooded with; dim: how much darker its pale floor stone is laid as an accent zone, so its light reads as pools
  // litSat: how much the lit pass saturates the light (1.6 by default, TASKS 163); 1 in the dungeon (TASKS 1789: its slate went brown under it)
  // candle: the warm light of the wall torches in a room without a hearth (TASKS 1787: the concept's side rooms, the biome's colour in its
  // braziers' pools only); hearth: how much wider and brighter a brazier's cold pool is [r, amt]; sconce: the reach of a wall torch in its colour;
  // candleR: a candle's pool against a torch's (the halls keep 1: 1787's floor between the hearths, L 18–20, was tuned on full pools); ambK, ambLvl: its neutral stone between them
  // flick: how a fire's light breathes, base + Σ amp·sin(2π·hz·t + ph·i), i the source's index or place so neighbours never beat in
  // step (TASKS 2149: a tester found the fires shimmering each on its own tiring, the town's most: its swing now a third of the old ±19 %, slow; the halls' half of it);
  // fireball: the rate (Hz) the fireball's edge and heart drift at, smooth (a 30 Hz stepped hash read as shimmer)
  const FLICK = { deep: { base: 0.85, waves: [[0.05, 1.45, 3.7], [0.03, 3.7, 1.3]] }, town: { base: 0.85, waves: [[0.035, 0.6, 3.7], [0.021, 1.3, 1.3]] }, fireball: 9 };
  const BIOMES = {
    dungeon: { name: TXT('BIOMES.dungeon.name'), rock: [0.05, 0.04, 0.052], water: [0.07, 0.1, 0.12], vein: [1.0, 0.4, 0.12, 0], amb: [0.11, 0.09, 0.10], torch: [1.0, 0.62, 0.26], litSat: 1.0, floor: 'floor_d_tex', wall: 'wall_d_tex', top: 'walltop_d_tex',
      tint: [1, 1, 1], roster: ['skeleton', 'goblin', 'spider', 'slime', 'skel_archer'], old: ['skeleton', 'goblin', 'spider'], from: { slime: 2, skel_archer: 2 }, props: ['rack', 'bookshelf', 'cage', 'statue', 'rack'] },
    crypt: { name: TXT('BIOMES.crypt.name'), rock: [0.034, 0.05, 0.04], water: [0.06, 0.11, 0.08], vein: [0.4, 1.0, 0.5, 0], amb: [0.09, 0.10, 0.09], ambK: 0.7, ambLvl: 1.2, torch: [0.35, 1.0, 0.4], candle: [1.0, 0.62, 0.26], candleR: 0.6, candleP: 0.5, fill: 0.08, floor: 'floor_c_tex', wall: 'wall_d_tex', top: 'walltop_d_tex',
      tint: [0.95, 1.0, 0.96], roster: ['skeleton', 'cultist', 'ghost', 'spider', 'skel_archer', 'skel_mage'], old: ['skeleton', 'cultist', 'ghost', 'spider'], from: { skel_archer: 3, skel_mage: 3 }, props: ['coffin', 'grave', 'statue', 'pillar', 'grave'] },
    lava: { name: TXT('BIOMES.lava.name'), rock: [0.064, 0.032, 0.022], vein: [1.0, 0.38, 0.08, 0.02], seam: 1.4, amb: [0.14, 0.09, 0.05], ambK: 0.7, ambLvl: 2.5, torch: [1.0, 0.45, 0.16], floor: 'floor_l_tex', wall: 'wall_d_tex', top: 'walltop_d_tex',
      tint: [1.04, 0.9, 0.84], roster: ['goblin', 'skeleton', 'cultist', 'brute', 'skel_ember', 'imp'], old: ['goblin', 'skeleton', 'cultist', 'brute'], from: { skel_ember: 5, imp: 5 }, lava: true, props: ['pillar', 'cage', 'rack', 'statue'] },
    arcane: { name: TXT('BIOMES.arcane.name'), rock: [0.036, 0.04, 0.068], water: [0.06, 0.09, 0.18], vein: [0.35, 0.6, 1.0, 0], amb: [0.11, 0.10, 0.09], ambK: 0.7, ambLvl: 1.6, torch: [0.16, 0.38, 1.0], candle: [1.0, 0.62, 0.26], hearth: [1.7, 3.6], sconce: 0.75, candleR: 1, fill: 0.06, dim: 0.75, floor: 'floor_a_tex', wall: 'wall_d_tex', top: 'walltop_d_tex',
      tint: [0.94, 0.96, 1.03], roster: ['ghost', 'skeleton', 'cultist', 'brute', 'fire_priest'], old: ['ghost', 'skeleton', 'cultist', 'brute'], from: { fire_priest: 7 }, tints: { fire_priest: [0.72, 0.86, 1.3, 0.7] }, props: ['crystal', 'statue', 'bookshelf', 'crystal', 'pillar'] },
    // cave: natural rock instead of masonry (scene.js caveBake, TASKS 303), lit cold (305): its own light is the mushrooms' (shroom)
    // and the crystals' (gem) glow, fire only by the camp and the merchant; ambK: how much of the dark's colour is the biome's
    // ambient rather than the common cool one; its props (TASKS 306) dress its halls to the ROOM_PLANS that have `cave`; its monsters
    // are the dungeon's with the drowned, the slime, the crab, the eel and the skeleton archer and mage (TASKS 307-311); from: the run's
    // first floor of a kind (TASKS 312), so each floor brings its own: the drowned and the slimes, then the crabs before the archers,
    // then the eels in the lakes and the mages
    cave: { name: TXT('BIOMES.cave.name'), rock: [0.026, 0.044, 0.052], water: [0.06, 0.1, 0.12], vein: [0.3, 0.7, 0.8, 0], amb: [0.098, 0.095, 0.1], ambK: 0.9, torch: [1.0, 0.62, 0.26],
      shroom: [0.28, 0.72, 0.76], gem: [0.32, 0.62, 1.0], floor: 'floor_cv_tex', wall: 'wall_cv_tex', top: 'walltop_cv_tex', shore: 'shore_cv_tex',
      cave: true, tint: [1, 1, 1], roster: ['skeleton', 'goblin', 'spider', 'drowned', 'slime', 'crab', 'eel', 'skel_archer', 'skel_mage'],
      from: { crab: 2, skel_archer: 2, eel: 3, skel_mage: 3 }, props: ['stalag_a', 'stalag_b', 'boulder_a', 'boulder_b', 'skel_cv', 'wreck_cv', 'tent_cv'] },
    // the magma caves (R-36, TASKS 399): a run of their own after the campaign's 12th, laid out as plateaus over lava and a chasm (400).
    // Their ash, basalt and crust are baked by scene.js MAGMA (TASKS 402); old: the kinds a cave pack fills its halls with
    // low and floorK lift the ground halfway to the concept's (TASKS 435, the player's choice): all the way, a priest's ring and
    // the other red telegraphs on the floor stop reading
    magma: { name: TXT('BIOMES.magma.name'), rock: [0.056, 0.026, 0.02], water: [0.06, 0.1, 0.12], vein: [1.0, 0.38, 0.08, 0.02], amb: [0.14, 0.07, 0.05], ambK: 0.9, ambLvl: 0.48, torchR: 0.72, low: [1.05, 0.8, 0.74], floorK: 1.14, heroGlow: [80, 1.0, 7, 70], torch: [1.0, 0.45, 0.16],
      shroom: [1.0, 0.45, 0.16], gem: [1.0, 0.38, 0.1], floor: 'floor_mg_tex', wall: 'wall_mg_tex', top: 'walltop_mg_tex', shore: 'shore_mg_tex',
      cave: true, tint: [1.04, 0.9, 0.84], roster: ['skeleton', 'goblin', 'brute', 'cultist', 'skel_archer', 'skel_ember', 'fire_priest', 'imp', 'salamander', 'golem'], old: ['skeleton', 'goblin', 'brute', 'cultist'], packs: 'MAGMA_PACKS',
      from: { cultist: 2, skel_ember: 2, imp: 1, brute: 3, fire_priest: 3, salamander: 1, golem: 3 }, props: ['basalt_a', 'basalt_b', 'boulder_mg_a', 'boulder_mg_b', 'skel_mg', 'obsidian_mg', 'banner_mg', 'cage'] },
    // the start town (R-17, TASKS 1002, 1004, 1005): a safe courtyard over the crypt, floor 0 of a run; earth with grass, cobbles on the square
    // and its paths; ambLvl: the open yard is half lit between its fires (the concept's median L ≈ 19, the dungeon's dark is ≈ 11), its fire the
    // concept's yellow-orange, not the dungeon's red; a cool shade between the pools, so the pools stand out of it (TASKS 2138: neutral, the
    // shadows read warmer than the concept's, a* 8.3 against 4.5); wallG: unlit masonry dark with deep seams (r10: L50 24.8 against 15); fireK: its fires' strength
    // big*: the square's fire is a tight pool with no wide spill (TASKS 2095, r9: its 70–110 px ring read L 35 against the concept's 21)
    town: { name: TXT('BIOMES.town.name'), rock: [0.008, 0.005, 0.008], water: [0.07, 0.1, 0.12], vein: [1.0, 0.4, 0.12, 0], amb: [0.155, 0.16, 0.18], ambK: 0.65, ambLvl: 1.05, fireK: 1.1, bigK: 0.4, bigR: 100, bigFall: 3.0, bigNear: 0.6, bigSpill: 0, torch: [1.0, 0.66, 0.36], torchR: 0.55, spill: [1.1, 0.35], topLift: 2.1, floorG: 1.7, wallG: [0.75, 0.62, 0, 1.35], floor: 'floor_tw_tex', pave: 'pave_tw_tex', wall: 'wall_tw_tex', top: 'walltop_tw_tex',
      tint: [1, 1, 1], roster: [], props: [], town: true, flick: FLICK.town },
  };

  const ARCH = {
    plateau: { cells: 600, gap: [2, 2], plat: [[15, 24], [11, 16]], small: [[8, 11], [7, 9]], bigTries: 500, grow: [30, 22], round: 3, edge: [1, 3], caches: [2, 3], cacheSize: 8, cacheRows: 3, arenaGap: 6, pop: 0.48, rag: 1, ridge: { w: [2, 3], bend: [1, 2] },
      mix: { arena: { n: [1, 2], box: [[24, 30], [15, 19]], grow: [36, 26], pop: 1.2 }, ridge: { n: [2, 3], box: [[18, 26], [4, 5]], grow: [30, 6], tall: 0.3, edge: [0, 1.5], rag: 0.7, pop: 0.5 },
        ledge: { n: [4, 6], box: [[6, 8], [5, 6]], grow: [9, 7], edge: [0, 1.2], rag: 0.6, pop: 0.3 } },
      deg: 2, loops: [1, 2], loopHops: 3, loopKeep: 0.85, loopLast: 0.7, ledges: [2, 4], band: [0.15, 0.45, 0.7], channel: 7, isle: 0.74, cliff: 10, path: [148, 168, 211, 0],
      // floor types (TASKS 426): each lays its own figure before the plateaus, which stand round it; the floors of a run never take
      // the same type twice running (the boss's keeps the plain plateaus for its arena). lake (427): the floor's figure, a lake of
      // lava in the middle of the map, its half-axes `fig` of the map's width and height, its middle at `at`; a chain of `isles`
      // islands across it, one big (the hoard's), the rest of the `isle` sizes after it in turn [w, h ranges]; `margin` cells of lava
      // between it and the plateaus on its shore, which are smaller there (plat, small, grow as the plain floor's), so they ring the
      // lake rather than fill the floor; islet: the noise over which basalt stands in it (1: none, a cell of rock in it read as a hole
      // into the dark; the lava shader's column clusters stand in it instead); share: its band of lava (selfCheck)
      // the lake's choice (TASKS 472): the islands chain across its short axis (`axis`: across its long one the way round was as
      // short), the start and the stairs past its two ends, the shore's plateaus a ring round it; save: the share of the walk round
      // the islands save ([least, most], the critic's 30–40 %), loose: the band once the strict tries are spent; path: the walk over
      // the islands, the floor's least
      // arena (TASKS 413): the magma caves' last hall, a broad ring of plateau round a lake of lava, w × h cells; the lake's half-axes
      // (lake) leave the ring wide enough for the colossus; a row of basalt slabs crosses the lake the short way (the hero may cut over,
      // the colossus is too broad for it); cover: basalt slabs standing on the ring, solid, stopping bolts
      arena: { w: 28, h: 20, lake: [7, 4.3], rag: 0.25, cover: 5 },
      // river (428): a wide winding river of lava across the map from edge to edge, `w` cells wide, its middle at `at` of the
      // height, swinging `amp` of it over `waves` bends; it widens round an island (`isle` cells, the hoard's) at `isleAt` of the
      // width; `cross`: the ways over it the plateaus on its banks keep (the island's included), spread along it; path: the least
      // walk to the stairs, 0.85 of the plain floor's (the ways over cut it short)
      river: { pop: 0.52, choice: 1.3, loose: 1.45, w: [5, 7], at: [0.44, 0.58], amp: [0.07, 0.12], waves: [1.1, 2], isle: [[9, 12], [6, 8]], isleAt: [0.3, 0.7], margin: 2, cross: [2, 3], path: [0, 90, 95, 0], share: [0.3, 0.6] },
      // chasm (429): the plateaus stand `gap` cells apart over the black chasm, no lava along their edges or in the gaps between (a
      // lake of it deep down, `lakes`), joined by narrow ridges bent less than the plain floor's (`ridge`), their straight runs chain
      // bridges over the dark but a share `neck` of them left a neck of rock
      chasm: { pop: 0.58, gap: [6, 5], plat: [[13, 20], [10, 14]], small: [[8, 11], [7, 9]], grow: [22, 16], ridge: { w: [2, 3], bend: [0, 0.6] }, neck: 0.25, lakes: 1, share: [0.02, 0.3],
        // alt (TASKS 1054): the second way over a bridge the walk can't go round: a deck `len` cells long, `off` cells and more off it
        alt: { off: 7, len: [3, 32], max: 3 } },
      // terrace (430): a lavafall down the top wall near one side of the map (`fallAt` of the width from it, the wall `wall` rows high
      // there) runs down to the bottom as a river `w` cells wide; on the wide side terraces step down, rows `rowH` high with `step`
      // rows of lava between, each `per` plateaus side by side, a row joined to the next at its one end and that to the next at
      // its other (a serpentine), its other end a share `short` of the width short; `branch` plateaus on the narrow side over the
      // river hang off the nearest terrace; rag, edge: their edges more ragged than the plain floor's
      // ledges (TASKS 433): small pads past the rows' short ends and over the river, dead ends off the serpentine
      // stepKeep (TASKS 475): the share of the longest stretch two rows run over together kept rock, a step down rather than lava
      // (TASKS 432) a row may be a narrow ridge (`ridgeRow`: its chance, height, plateaus in it) or a broad field (`broadRow`, one
      // a floor at most: two left too few rows for the walk to the stairs); never one plateau a row, which cut the walk short
      terrace: { pop: 0.49, stepKeep: 0.6, fallAt: [0.18, 0.26], wall: 7, w: [4, 5], rowH: [8, 11], step: [3, 5], per: [2, 4], ridgeRow: { p: 0.3, h: [4, 5], per: [2, 3] }, broadRow: { p: 0.15, h: [11, 12], per: [2, 3] }, short: [0.12, 0.3], branch: [1, 2], ledges: [2, 3], margin: 2, rag: 1.8, edge: [1, 4], path: [148, 168, 211, 0], share: [0.25, 0.68] },
      // cave (431): halls in the rock and long winding tunnels, as the water caves' are, the water lava: lakes in the rock on the
      // way between halls, a pool in a hall or two (`pools` at most) and streams across the tunnels (`streams` at most); its share of
      // the floor `goal` [low, high], a try that lays less than `least` of the low end laid anew;
      // pop: its halls are more than a floor's plateaus, each with its pack: as many monsters a floor as the plateaus'
      // loop (TASKS 1726): `n` tunnels more between halls `hops` and more apart on the tree and under `d` cells apart, each kept if no two
      // halls' walk falls under `keep` of what it was
      cave: { goal: [0.1, 0.16], least: 0.6, pools: 3, streams: 3, pop: 0.415, path: [0, 0, 0, 0], share: [0.06, 0.3], loop: { n: [2, 3], hops: 3, d: 40, keep: 0.85 },
        mix: { arena: { n: [1, 2], box: [[16, 20], [12, 15]], pop: 1.5 }, ledge: { n: [3, 4], box: [[6, 8], [5, 7]], pop: 0.6 } } },
      // first: the type of a run's first floor (the player's call 04.11.2026: the caves first, a lake's archers over the lava were too
      // much for the first floor)
      types: ['plain', 'lake', 'river', 'chasm', 'terrace', 'cave'], first: 'cave',
      // guard (TASKS 1729): a lava cave's only spike plates, `n` at most, each on the way in to a reward `far` cells off it; `hit`: a
      // stab's share of the hero's health there (TASKS 1936: at the crypt's 0.12 one plate by a chest took a fifth of it on floor 13)
      guard: { n: 2, far: [3, 8], hit: 0.07 },
      // stub (TASKS 1730): the wall raised behind the stairs up on a floor with no top wall near the start, `w` cells either side of
      // them and `deep` rows of rock, within `far` cells of the start room
      stub: { w: [2, 1], deep: 4, far: 10 },
      // a floor's title by its type (TASKS 471), so the player knows which question the floor asks; the boss's floor keeps its run's
      names: { plain: TXT('ARCH.plateau.names.plain'), lake: TXT('ARCH.plateau.names.lake'), river: TXT('ARCH.plateau.names.river'), chasm: TXT('ARCH.plateau.names.chasm'), terrace: TXT('ARCH.plateau.names.terrace'), cave: TXT('ARCH.plateau.names.cave') },
      // mix (TASKS 426): a floor of one of the figure types `over` takes the type `with` too, with the chance p, never on two floors running; riverBridges: the bridges over the chasm a river floor keeps at the least (its plateaus lie in two strips, the river on one side of each, so fewer face each other over the dark); gap: the plateaus' spacing then (the chasm's own left the ledges no room); pathKeep: the share of the figure's walk to the stairs kept (the bridges cut it)
      blend: { p: 0.35, over: ['lake', 'river', 'terrace'], with: 'chasm', gap: [4, 4], pathKeep: 0.75, riverBridges: 1 }, lake: { pop: 0.47, save: [0.3, 0.4], loose: [0.2, 0.5], path: [0, 60, 68, 0], axis: 'short', fig: [[0.3, 0.35], [0.26, 0.31]], at: [[0.46, 0.54], [0.52, 0.56]], isles: [2, 3],
        isle: [[[12, 15], [9, 11]], [[8, 10], [6, 8]], [[5, 7], [5, 6]]], margin: 2, plat: [[11, 16], [8, 11]], small: [[7, 10], [6, 8]], grow: [18, 13],
        islet: 1, share: [0.4, 0.66],
        mix: { arena: { n: [1, 1], box: [[16, 20], [10, 13]], grow: [22, 15], pop: 1.4 }, ridge: { n: [2, 3], box: [[14, 20], [4, 5]], grow: [22, 6], tall: 0.3, edge: [0, 1.5], rag: 0.7, pop: 0.8 },
          ledge: { n: [3, 5], box: [[6, 7], [5, 6]], grow: [8, 7], edge: [0, 1.2], rag: 0.6, pop: 0.5 } } },
      lava: { lakeCells: 1400, lake: [[5, 10], [4, 7]], lakeOff: [3, 8], lakeApart: 16, lakeMin: 20, river: [3, 5], bridge: 0.7, ridgeCost: 30, near: 4, dark: 9, falls: [1, 2], fallApart: 18, fallDeep: 3, vents: [0, 1], join: 0.8, joinMax: 40, isle: 0.62, crust: 0.3, share: [0.2, 0.4],
        // a hoard's islet (TASKS 476): a pad of floor (`pad` cells) out in the open lava, `ring` cells of it all round, its only way a
        // strip of thin crust two cells wide `len` cells long to the nearest plateau; `n` a floor
        islet: { pad: [3, 3], ring: 1, len: [4, 9], n: 1 },
        // alt (TASKS 1722): on a cave, terrace or plain floor (plain since TASKS 1922) the second way over a lava crossing the walk can't
        // go round: slabs two cells wide over `len` cells of lava, `off` cells and more off it (`wide` and more if the walk allows), `max` a
        // floor; the walk keeps `keep` of its length, and the way by them is `more` cells longer than the way over at the least
        alt: { off: 3, wide: 10, len: [1, 9], max: 4, keep: 0.7, more: 10,
          bend: { ring: [3, 9], len: 40, reach: 32, more: 16, round: 20, max: 8, tries: 12 },
          // dry (TASKS 1726): on a cave floor a tunnel round a crossing, its mouths `off` cells from it, `len` cells at most, `max` a floor, the
          // way round `more` cells longer than the way over at the least; failing that, sought again `ring` cells further off (TASKS 1922),
          // and one `pay` cells longer or more holds a chest half way
          dry: { off: [3, 10], len: 64, max: 3, more: 6, ring: 4, pay: 16 } } } },
    // the rooms-and-corridors floors' layouts (TASKS 379), each a set of knobs on the one generator (dungeon.js): room, the room count
    // of the floor's range taken (min: fewest a floor is laid with); rect, a plain room's size (cells, else by the map); shapes, the
    // shapes' weights over ROOM_SHAPES; gap, the rock kept between rooms; bends, the corridor length (cells) past which it takes one
    // bend and two; off, a bend's distance off the straight line; wide, the share of corridors three cells wide; loops, extra links
    // between rooms nearer than [0] cells, each with the chance [1]; nooks, dead-end nooks; pop, the monsters a room holds; chest, the
    // chance a plain room off the way holds a chest (dungeon_fill.js keeps its own when unset); grid, a
    // catacomb's chambers, all one size (cell) on a grid (step), joined to their neighbours only; minW, the narrowest map it is laid on; big, the first [0] rooms laid as plain
    // rooms of [1]×[2] (the merchant's and the stairs' room want one). On a hewn floor (a look with halls of its own, data_looks.js):
    // tunnel, the share of its links dug as winding tunnels; rough, the passes that break its long straight walls
    rooms: { name: TXT('ARCH.rooms.name'), room: 1, gap: [2, 3], bends: [16, 30], off: [2, 4], wide: 0.25, loops: [26, 0.28], nooks: [1, 2], pop: 1, tunnel: 0.1, rough: 2 },
    maze: { name: TXT('ARCH.maze.name'), room: 1.3, rect: [[5, 8], [4, 6]], big: [2, [9, 11], [7, 8]], shapes: { rect: 50, L: 14, T: 10, cross: 6, closet: 14, gallery: 6 }, gap: [3, 4], bends: [8, 18], off: [2, 5], wide: 0, loops: [30, 0.45], nooks: [3, 5], pop: 0.8, tunnel: 0.1, rough: 2 },
    // the vaults, the hewn looks' own: fewer and bigger halls set close, short ways between them two or three cells wide, the
    // halls holding more monsters and chests, and more nooks, so the floor keeps its count of both
    vaults: { name: TXT('ARCH.vaults.name'), room: 0.75, min: 6, rect: [[10, 14], [8, 11]], big: [1, [13, 16], [10, 12]], shapes: { rect: 62, L: 8, T: 6, pit: 8, closet: 8, gallery: 8 }, gap: [2, 3], bends: [24, 40], off: [1, 2], wide: 0.15, loops: [24, 0.4], nooks: [2, 3], pop: 1.3, chest: 0.4, tunnel: 0.1, rough: 2 },
    hall: { name: TXT('ARCH.hall.name'), room: 0.45, min: 6, minW: 64, rect: [[12, 16], [9, 12]], shapes: { rect: 20, hall: 30, round: 16, colonnade: 16, pit: 12, cross: 6 }, gap: [3, 4], bends: [24, 40], off: [2, 3], wide: 0.7, loops: [34, 0.2], nooks: [0, 1], pop: 1.7 },
    catacomb: { name: TXT('ARCH.catacomb.name'), room: 1.4, grid: { cell: [8, 6], step: [11, 9] }, gap: [2, 2], bends: [99, 99], off: [0, 0], wide: 0, loops: [12, 0.35], nooks: [1, 2], pop: 0.7 },
    // a fortress (TASKS 380): a courtyard (court: w × h) in the middle of the map behind `moat` cells of rock and a ring of corridor
    // `ring` cells wide, `gates` ways from the ring into it; the other rooms stand outside the ring and join it, not the court; the
    // court holds the floor's altar (chance `altar`) or a pack round an elite; the start and the stairs lie outside
    fortress: { name: TXT('ARCH.fortress.name'), room: 0.85, min: 6, minW: 72, court: { w: [14, 18], h: [10, 12], moat: 3, ring: 2, gates: 2, altar: 0.4 }, gap: [2, 3], bends: [16, 30], off: [2, 4], wide: 0.25, loops: [26, 0.2], nooks: [1, 2], pop: 1 },
    // a tomb (TASKS 378): no corridors at all, the rooms wall to wall as in a crypt: the map cut in two again and again (bsp: a
    // room's size between min and max, walls of two cells between), a patch of the pieces kept, each joined to its neighbours only,
    // by a way two cells wide through the wall between them (the doors of 77 stand in them)
    tomb: { name: TXT('ARCH.tomb.name'), room: 1.15, minW: 56, bsp: { min: [6, 5], max: [12, 10] }, gap: [2, 2], bends: [99, 99], off: [0, 0], wide: 0, loops: [99, 0.3], nooks: [0, 0], pop: 0.9 },
    // from which floor a layout may be laid, from its own floor on and never the one of the floor before (the weights are the floor's look's, data_looks.js); a run's 1st floor (but a hewn look's) and a boss's floor keep the plain rooms
    layFrom: { maze: 2, hall: 3, catacomb: 3, fortress: 3, tomb: 3 },
  };
  // a floor's modifier (R-18, TASKS 381), drawn with `chance` from the `from`th floor on a rooms floor that is no boss's, shown on
  // the banner and the minimap. water: the streams' cap over the plain two (≈×2 laid: a stream wants a plain fighting room); torch:
  // the share of a room's own wall torches kept, none hung for a dark corner (≈40 % of a plain floor's); light: the hero's lamp; dim, lit: the share of a plain floor's ambient light and of its fixed fires' and glows' light (TASKS 1364);
  // elites: plain monsters made elite, the first one's room with a chest of tier `chest`; gauntlet: a plate row down every straight
  // two-cell stretch of corridor this long (a winding way has few long ones: ≈2 rows a floor, not 0.5); gold: gold picked up; pop:
  // monsters a room; ambush: a hoard chest's ambush chance; not: biomes it skips (the fire floors have no streams);
  // notLay: layouts it skips (a tomb has no corridors to curse, a hall's are short). A floor laid with no room for its modifier is
  // laid again, and past the strict tries goes without it (dungeon.js MOD_HELD). The vows (TASKS 370) are to draw from this pool too
  const FLOOR_MOD = { from: 3, chance: 0.5 };
  const FLOOR_MODS = {
    flood: { name: TXT('FLOOR_MODS.flood'), w: 1, water: 3, not: ['lava'] },
    dark: { name: TXT('FLOOR_MODS.dark'), w: 1, torch: 0.7, light: 1.4, dim: 0.3, lit: 0.35, flame: 0.3, glint: 0.35 },
    lair: { name: TXT('FLOOR_MODS.lair'), w: 1, elites: 2, chest: 3 },
    cursed: { name: TXT('FLOOR_MODS.cursed'), w: 1, gauntlet: 5, gold: 1.5, notLay: ['tomb', 'hall'] },
    quiet: { name: TXT('FLOOR_MODS.quiet'), w: 1, pop: 0.7, ambush: 2 },
  };
  // the magma caves' hazards (TASKS 406), the first of what makes them harder than the water caves: a vent throws lava round it
  // every `per` seconds (drawn from the range, each its own phase), a hot ring on the floor, bubbles and a rising glow `warn` s
  // before; a rock drops from above on a pass between the plateaus or at the foot of the top wall, its shadow growing `warn` s
  // before. Both hurt whoever stands within `r` px (the ring's half-width; its height is ry of it, the floor seen at 3/4) for `burst`
  // s: the hero `hp` of his health past armour (a dash leaps it, as spikes), a vent setting him alight for `burn` s, a monster `mon`
  // grown with depth, and knock him away. n: how many a floor of the magma caves, 1st to 4th (more each floor to the 3rd, the boss's
  // fewer); apart: cells between two of a kind; aim: falling rocks laid first on the narrows of the walk to the stairs (TASKS 461);
  // clear: cells kept from the start's fire, the spawn, chests, monsters' posts and the
  // stairs (selfCheck)
  const HAZ = { vent: { per: [5, 7], warn: 1.2, burst: 0.35, r: 72, ry: 0.62, hp: 0.13, burn: 3, mon: 16, kb: 1.4, n: [3, 5, 8, 3], apart: 8, gate: { per: 4.6, hp: 0.2, tails: 2, pitch: 0.72, minCells: 3, off: 0.2, from: 0.1, to: 0.9, kb: 160, stun: 1, see: 14, deep: 3.5, deepMax: 3, calm: 8, shy: ['imp', 'skel_archer', 'cultist', 'fire_priest'] } },
    // (run, gap: an aimed rock is a run of 2·run + 1 down the walk, falling gap s one after another, TASKS 485)
    fall: { per: [4, 6.5], warn: 0.8, burst: 0.12, r: 34, ry: 0.62, hp: 0.11, burn: 0, mon: 14, kb: 0.8, n: [2, 4, 7, 2], apart: 6, aim: 2, run: 2, gap: 0.2 },
    // a terrace floor's lavafall surges (TASKS 475): every `per` s its river rises over its banks, `band` cells of floor either side
    // (the serpentine turns by it every other row): over the warning it creeps up to `creep` of the band, for `burst` s it floods
    // the whole of it and hurts as a vent does, then it ebbs back over `ebb` s. Nothing is laid in its reach
    surge: { per: [8, 10], warn: 1.6, burst: 0.7, ebb: 0.6, creep: 0.35, band: 2, hp: 0.12, burn: 2, mon: 14, kb: 0 }, clear: 3 };
  // the brink (TASKS 476): the hero is never pushed off an edge (the player's call 02.11.2026), so the edge's price is the monsters':
  // a blow that drives one at the lava or the chasm within `reach` px of it drives it `kb` times as far, and one within `near` px of
  // such an edge shows it (scene.js) so that pushing it off is a move to aim for, not luck
  const BRINK = { kb: 1.8, reach: [20, 36, 52], near: 34 };
  // where a hazard stands in its cycle at time t: 0 at the burst, the warning from per − warn to per
  // (lag: the seconds the floor stood still on a load, TASKS 1812, kept apart from ph, which also names a gate's row)
  const hazCycle = (z, t) => (t - (z.lag || 0)) / z.per + z.ph, hazClock = (z, t) => (hazCycle(z, t) % 1 + 1) % 1 * z.per;
  const ZONE = new WeakMap(), zoneOf = (z) => { let q = ZONE.get(z); if (!q) ZONE.set(z, q = new Set(z.cells)); return q; };
  const hazAxes = (z) => { const H = HAZ[z.k], r = H.r * (z.s || 1), d = z.d || 1; return [z.ax ? r * d : r, H.ry * r * (z.ay ? d : 1)]; };
  const hazIn = (z, x, y) => { if (z.k === 'surge') return zoneOf(z).has(Math.floor(y / TILE) * z.W + Math.floor(x / TILE)); const [rx, ry] = hazAxes(z); return Math.hypot((x - z.x) / rx, (y - z.y) / ry) < 1; };
  // how far a surge has risen over its band at time t, 0..1 (TASKS 475)
  const surgeLevel = (z, t) => { const H = HAZ.surge, c = hazClock(z, t); if (c < H.burst) return 1; if (c < H.burst + H.ebb) return 1 - (c - H.burst) / H.ebb;
    const w = c - (z.per - H.warn); return w >= 0 ? H.creep * w / H.warn : 0; };

  // the caves' packs by role (TASKS 312), a hall's weight for each when it can hold it: line, a crab or two just inside the way the
  // hero comes in with the archers (and from the 3rd floor a mage) at the far end behind them; shore, drowned in the hall's shallows;
  // hall, slimes in a big hall (area in cells); bones, the old dungeon's kinds, now and then with an archer or a mage at the back.
  // eel: the chance of an eel in a hall's deep water and in each lake between halls, by floor
  const CAVE_PACKS = { line: 3, shore: 3, hall: 2, bones: 2, hallArea: 110, eel: [0, 0, 0.6, 0.7], lake: [0, 0, 0.5, 0.7], old: [...BIOMES.dungeon.old] };
  // the magma caves' packs by role (TASKS 412), each a hall's pick by weight once its kinds have come (BIOMES.magma.from: the 1st
  // floor skeletons, goblins and archers, the 2nd smouldering skeletons and cultists, the 3rd fire priests and demons). plan: in
  // order, [kinds (a kind twice is drawn twice as often), how many, where, keep (cut last when the hall is small)]: near, a few steps in from the way the hero comes; back, the far end; any. The first entry is
  // the pack's own: a smaller hall cuts the rest first, a bigger one adds more of the last
  // the magma caves' halls (TASKS 434): one or two of a floor's big plateaus off the way to the stairs are a hall of the cult's, each
  // its own pack (MAGMA_PACKS, `extra` more of it), props and reward. need: the roster's kind it wants (the hall waits for its
  // floor); w: its weight; area: a hall's least box, in cells; n: halls a floor [least, most], two with the chance `two`
  //   sanctum: the fire priests' circle as on ref_cave_lava, candles round it, braziers either side, the hoard on the circle
  //   forge: the cult's forge and anvil against the rock, a weapon rack, the hoard by the anvil and a heap of gold
  //   nest: the smouldering dead's nest strewn with the charred and their bones, heaps of gold and a chest
  //   prison: the cult's cages with its prisoners' things piled by them, a chest
  // pay (TASKS 1054: every hall paid one chest of the 2nd tier, as the lake's way round does): the hall's chest tier, and what it holds
  // over that: the sanctum's circle blesses the hero once its priests are dead (GIFTS.bless for the floor), the forge's chest
  // `forge` arms of `min` rarity and up, the nest the most gold (`gold` heaps) for the deadliest hall, the prison the prisoners' stash
  // (`stash`: potions and a scroll with the one item)
  const MAGMA_HALLS = { area: 80, n: [1, 1], two: 0.5, blessOff: 14,
    kinds: { sanctum: { need: 'fire_priest', pack: 'pyre', extra: 1, w: 3, pay: { tier: 1, bless: 1 } },
      forge: { need: 'golem', pack: 'rock', extra: 1, w: 3, early: 1, pay: { tier: 2, gold: 1, forge: { n: 2, min: 2, slots: ['weapon', 'armor', 'offhand'] } } },
      // (the nest its own pack alone, TASKS 1041: with 2 extra it held 5–7, their blasts a chain; the prison less often: 54 halls of 134)
      nest: { need: 'skel_ember', pack: 'nest', extra: 0, w: 2, pay: { tier: 3, gold: 3 } },
      prison: { need: 'skeleton', pack: 'rush', extra: 1, w: 1, pay: { tier: 2, gold: 1, stash: { hp_potion: 3, mp_potion: 1, scroll: 1 } } } } };
  // the event rooms (R-12, TASKS 361, 1817): one pool for every run and biome (the crypt's floors, the caves, the magma, a run through
  // the town). An event is an entry here and a rule in sim_events.js (EVENT_RULES[id]), with an optional placer in
  // dungeon.js (EVENT_PLACE[id]) for its prop. dungeon.js marks its room (r.event) off the walk from the start to the stairs, in a plain
  // fight's room only, on a stream of its own, so a floor with no event is laid exactly as before.
  //   w: weight (0: never drawn; a vow or a check asks for it by opts.events); minF/maxF: the depth (stageOf) it comes from/to;
  //   room: 'combat' keeps the room's pack, 'treasure' sends it away; modes: the runs it is in (all when absent); ask: E opens a
  //   yes/no question before it starts; goal: the town's lair quest (1021) may take its room
  // n: events a floor [least, most], the second with the chance `two`; cap: the floor's special rooms together at most (events, magma
  // halls, the altar); area: a room's least box, in cells; near: the reach of E at its spot, in px.
  // The floor's special rooms, read by the lair quest and the vows (DUNGEON.specials): an event of this pool, a magma hall
  // (MAGMA_HALLS, laid by the magma's own code with its packs and props: moving it here would lay every magma floor anew), the altar
  // of gifts. R-35's shrines come as entries of this pool
  // hex: what a floor's curse adds to the monsters' blows, per curse on it (the cursed chest's, a bitter fountain's), TASKS 364
  const EVENTS = { n: [1, 2], two: 0.4, cap: 3, area: 30, near: 60, hex: 0.2,
    pool: {
      probe: { w: 0, minF: 1, room: 'treasure', ask: 1, name: TXT('EVENTS.probe.name'), say: TXT('EVENTS.probe.say'), yes: TXT('EVENTS.probe.yes'), no: TXT('EVENTS.probe.no'), prompt: TXT('EVENTS.probe.prompt'), done: TXT('EVENTS.probe.done') },
      // the skull door (TASKS 362): a skull over each way in and the bones on its floor tell of it from the doorway; «yes» drops a
      // grate in every way in, and its waves of the floor's own roster rise one after another, gap s apart; the last one down lifts the
      // grates and leaves the chest of `pay` on its spot. TASKS 2132: waves[0]..waves[1] of them, rolled as the floor is laid; the first
      // size[0] + depth / perF strong, the last size[1] + depth / perF (EVENTS.trialWave), `elites` of the last one elites. Its room
      // holds the last wave at PACK_AREA cells a monster, and never less than `area` (EVENTS.trialArea).
      // pay: the chest by the number of waves, its tier and `up` (finds rolled that many floors deeper, as the cursed chest's): five or
      // six waves pay the cache's tier the three waves paid before 2132, fewer less, more more
      trial: { w: 3, minF: 1, room: 'treasure', ask: 1, goal: 1, area: 42, waves: [3, 8], size: [2, 4], perF: 3, elites: 1, gap: 1.6, retry: 0.25, tries: 12,
        pay: { 3: { chest: 3 }, 4: { chest: 3, up: 1 }, 5: { chest: 4 }, 6: { chest: 4 }, 7: { chest: 4, up: 1 }, 8: { chest: 5 } },
        name: TXT('EVENTS.trial.name'), say: TXT('EVENTS.trial.say'), yes: TXT('EVENTS.trial.yes'), no: TXT('EVENTS.trial.no'), prompt: TXT('EVENTS.trial.prompt'), done: TXT('EVENTS.trial.done') },
      // the blood altar (TASKS 363): `cost` of the health the hero has now (never the last point) for one find of `item`, an epic or
      // better made for his class, on the altar. Its own reward, not a power: the altar of gifts (a room of its own) gives those.
      // solid: the prop's radius, it stays when done
      blood: { w: 2, minF: 1, room: 'treasure', ask: 1, goal: 1, cost: 0.25, solid: 20, item: { q: 3, min: 3, lo: 0, hi: 2, lag: 1, own: 1 },
        name: TXT('EVENTS.blood.name'), say: TXT('EVENTS.blood.say'), yes: TXT('EVENTS.blood.yes'), no: TXT('EVENTS.blood.no'), prompt: TXT('EVENTS.blood.prompt'), done: TXT('EVENTS.blood.done') },
      // the cursed chest (TASKS 364): a chest of tier `chest` whose finds are rolled `up` floors deeper, opened only by «yes», which
      // curses the floor (EVENTS.hex) for as long as the hero is on it; the curse is the floor's, kept with it
      hex: { w: 2, minF: 2, room: 'combat', ask: 1, chest: 4, up: 1,
        name: TXT('EVENTS.hex.name'), say: TXT('EVENTS.hex.say'), yes: TXT('EVENTS.hex.yes'), no: TXT('EVENTS.hex.no'), prompt: TXT('EVENTS.hex.prompt'), done: TXT('EVENTS.hex.done') },
      // the fountain (TASKS 364): a drink heals to the full, or with the chance `odd` it blesses (GIFTS.bless) or curses (EVENTS.hex) the
      // floor, half and half; both are the floor's, kept with it. near: E reaches round its basin
      fountain: { w: 2, minF: 1, room: 'treasure', ask: 1, odd: 1 / 3, solid: 40, near: 84,
        name: TXT('EVENTS.fountain.name'), say: TXT('EVENTS.fountain.say'), yes: TXT('EVENTS.fountain.yes'), no: TXT('EVENTS.fountain.no'), prompt: TXT('EVENTS.fountain.prompt') },
      // the goblin's table (TASKS 365): one throw of two dice of `faces` sides. The least stake is stake[0] + stake[1] × depth gold, set
      // as the floor is built (its question names it); the player raises it by that much a step, up to bet.most steps. A double pays
      // the stake back thrice, a sum of winSum or more twice, anything else the goblin keeps (pay: what comes back, lose, win, jack;
      // with six faces that falls 1/2, 1/3, 1/6). tag: how high over the spot its prompt stands, over the goblin's head
      dice: { w: 2, minF: 1, room: 'treasure', ask: 1, stake: [20, 10], bet: { most: 5 }, faces: 6, winSum: 8, pay: [0, 2, 3], solid: 30, near: 84, tag: 120,
        name: TXT('EVENTS.dice.name'), say: TXT('EVENTS.dice.say'), yes: TXT('EVENTS.dice.yes'), no: TXT('EVENTS.dice.no'), prompt: TXT('EVENTS.dice.prompt') },
      // the dark room (TASKS 365): no light in it but the hero's own, and the minimap never shows it, so no event mark either (it would
      // give it away). It starts as he steps in and ends with its pack down; every monster of its pack drops its loot `loot` times.
      // walk: it starts on entering, no spot and no question; hide: off the minimap; pack: the least of its monsters
      dark: { w: 3, minF: 2, room: 'combat', walk: 1, hide: 1, loot: 2, pack: 2,
        name: TXT('EVENTS.dark.name'), done: TXT('EVENTS.dark.done') },
      // the captive (TASKS 366): a wayfarer caged in a room whose pack keeps it, one of the pack carrying its key (`key` 'cage' on him,
      // dropped as a door's is, TASKS 78; any key of the floor fits, so it may go to the locked door instead). Unlocked, he follows the
      // hero to the floor's merchant, who takes `off` off his prices, or to the stairs up, where he pays shards[0] + shards[1] × depth,
      // whichever first; on a floor with no stairs up, to the merchant or else the start room. He never fights: he stops while a waking monster is within `fear`, and `hits` blows from
      // monsters at his side (one each `cd` s) send him running off alone, unpaid. He waits where he stands while the floor is left.
      // gap: how near he keeps; reach: how near the goal ends it; rig: his figure, a townsfolk rig (his own is TASKS 2025)
      // foot: how far under his point his cage stands (view px), its picture hiding the floor behind it
      captive: { w: 2, minF: 1, room: 'combat', ask: 1, goal: 1, near: 84, tag: 130, cage: 1, r: 11, spd: 150, gap: 64, fear: 150, hits: 3, cd: 0.9, reach: 90,
        off: 0.25, shards: [4, 1], rig: 'town_porter', lead: 1, foot: 14,
        name: TXT('EVENTS.captive.name'), say: TXT('EVENTS.captive.say'), yes: TXT('EVENTS.captive.yes'), no: TXT('EVENTS.captive.no'), prompt: TXT('EVENTS.captive.prompt') },
      // the library (TASKS 368): no question, as reading costs nothing; E at its lectern opens one note of the floor's era out of the
      // notes' own pool (sim_town.js libraryNote) and pays `xp` of the hero's level's need, so a room off the way is worth the walk even
      // to a player who skips the lore. town: only in the run through the town, the one the notes are in; biomes: the built towns'
      // eras, as shelves and a lectern have no place in a flooded cave or by the magma; shelves: at most this many new ones on its back wall
      library: { w: 2, minF: 1, room: 'treasure', town: 1, biomes: ['dungeon', 'crypt', 'lava', 'arcane'], solid: 16, near: 70, tag: 84, xp: 0.15, shelves: 2,
        name: TXT('EVENTS.library.name'), prompt: TXT('EVENTS.library.prompt') } } };
  // the cursed chest's text names the curse's own number, which EVENTS holds only once its table is built
  TXT.bind('EVENTS.hex.say', EVENTS); EVENTS.pool.hex.say = TXT('EVENTS.hex.say');
  TXT.bind('EVENTS.dice.say', EVENTS.pool.dice); EVENTS.pool.dice.say = TXT('EVENTS.dice.say');
  // a pack's room per monster, in cells: a room's own pack (dungeon_fill.js) and a skull door's wave (TASKS 2132) never crowd it more
  const PACK_AREA = 9;
  EVENTS.trialWave = (i, n, depth) => { const P = EVENTS.pool.trial, [a, b] = P.size; return a + Math.round((b - a) * i / Math.max(1, n - 1)) + Math.floor(depth / P.perF); };
  EVENTS.trialArea = (depth) => Math.max(EVENTS.pool.trial.area, PACK_AREA * EVENTS.trialWave(1, 2, depth));
  // the room floors' own packs (the campaign's 1st–8th), after CAVE_PACKS and MAGMA_PACKS: a combat room takes one with the chance
  // `share`, drawn by its weight `w` among those whose first kind its floor's roster holds (BIOMES[*].from); a plan's entries are
  // [kinds, [least, most]] in order, the room filled up from the last entry's kinds; every other room keeps the plain fill of the
  // biome's `old` kinds. The kinds moved in from the caves and the magma come only so, a small share of the floors' monsters
  const ROOM_PACKS = { share: 0.3, byBiome: {
    dungeon: { volley: { w: 2, plan: [[['skel_archer'], [1, 1]], [['skeleton', 'goblin'], [1, 2]]] }, ooze: { w: 1, plan: [[['slime'], [2, 3]], [['goblin'], [0, 1]]] } },
    crypt: { volley: { w: 2, plan: [[['skel_archer'], [1, 2]], [['skeleton'], [1, 2]]] }, rite: { w: 1, plan: [[['skel_mage'], [1, 1]], [['skeleton', 'ghost'], [1, 2]]] } },
    lava: { ember: { w: 1, plan: [[['skel_ember'], [2, 2]], [['skeleton', 'goblin'], [1, 2]]] }, spark: { w: 1, plan: [[['imp'], [2, 3]], [['goblin'], [0, 1]]] } },
    arcane: { pyre: { w: 1, plan: [[['fire_priest'], [1, 1]], [['skeleton', 'cultist', 'ghost'], [1, 2]]] } } } };
  const MAGMA_PACKS = {
    // (w: a weight, or one a floor: TASKS 465, the 1st floor's packs were 70 % shooters, so the archers' line comes a third as often there)
    line: { w: [1, 3], plan: [[['skel_archer'], [1, 2], 'back'], [['skeleton', 'skeleton', 'goblin'], [2, 3], 'near']] },
    // (nest: the smouldering dead's own hall; with the ember pack's archer it was half archers, TASKS 488; never drawn at random. A
    // fire priest at the back, TASKS 1647: its pyres under the hero's feet make the ground he backs off to unsafe, so the answer is
    // where to stand, not only to run; the smouldering last again, as a big hall is topped up with the last entry's kind: it took 3–4 priests;
    // a hall for three keeps the priest and two of them)
    nest: { w: 0, plan: [[['skel_ember'], [3, 4], 'any'], [['fire_priest'], [1, 1], 'back', 1], [['skel_ember'], [0, 0], 'any']] },
    rush: { w: 1, plan: [[['goblin'], [2, 3], 'near'], [['skeleton'], [1, 1], 'any']] },
    ember: { w: 3, plan: [[['skel_ember'], [2, 3], 'any'], [['skel_archer'], [0, 1], 'back']] },
    cult: { w: 2, plan: [[['cultist'], [2, 2], 'back'], [['skeleton', 'skeleton', 'goblin'], [1, 2], 'near']] },
    pyre: { w: 3, plan: [[['fire_priest'], [1, 1], 'back'], [['skeleton', 'goblin', 'brute'], [2, 3], 'near']] },
    brute: { w: 2, plan: [[['brute'], [1, 1], 'near'], [['goblin'], [2, 3], 'any']] },
    // imps across a river from the way in (TASKS 407), salamanders in the lava by the hall (408), golems on the ridge in front of the
    // priests (409): bank, a cell of the hall by its lava, the far half first; lava, a cell of lava at the hall's edge
    imps: { w: [0, 2], plan: [[['imp'], [3, 4], 'bank'], [['skeleton', 'goblin'], [0, 1], 'near']] },
    // (spark: the 1st floor's imps, the player's decision 11.11.2026 on TASKS 1921, amending 465: the chapter opened on the crypt's
    // own pack, so two imps come with goblins there, never with archers; a small hall keeps the two alone)
    spark: { w: [4, 0], plan: [[['imp'], [2, 2], 'back'], [['goblin'], [2, 3], 'near']] },
    lava: { w: 2, plan: [[['salamander'], [1, 2], 'lava'], [['skeleton', 'skel_archer', 'goblin'], [1, 2], 'any']] },
    rock: { w: 2, plan: [[['golem'], [1, 1], 'near'], [['fire_priest', 'cultist'], [1, 1], 'back'], [['imp'], [0, 2], 'bank']] },
  };

  // what a blow on a big prop sounds and looks like: wood rocks and sheds splinters, stone shudders and chips, metal rings and
  // sparks, crystal chimes and flashes, sacks slump
  // how wide each floor prop draws, in view px (its display height in sizes.js times its sprite's aspect); the generator keeps
  // these apart so no two overlap on screen. A gold heap draws as the `treasure` sprite, a small pile as `shop_gold`
  // how a room is furnished (dungeon.js: furnish): tall props in a row or in mirrored pairs against the back wall, coffins or
  // crystals in mirrored rows on the floor with an aisle between, stacks of barrels and crates in corners, a table with candles by
  // a side wall, pots in a line along one, bones by the walls; the middle and the ways in stay open. `need`: the plan suits a room
  // whose biome (or zone) has any of these props; `w`: its weight among the plans that suit
  // the shapes of the rooms-and-corridors floors' rooms (dungeon.js, TASKS 374), each a weight p of a room's draw: rect, a box; L
  // and T, a box with a foot or a stem; cross; round, an oval hall; colonnade, a long hall with two rows of pillars; pit, a hall
  // round a chasm in its middle (a combat room's: no fire, stairs or altar stands by it); gallery, long and narrow; closet, a small
  // room off the way (never the start, the stairs, the merchant or the altar); hall, a big one (maps from `from` cells wide); tier,
  // a fight's hall on two levels (TASKS 375): a gallery at the back behind a railing over a drop, steps down to the floor below
  const ROOM_SHAPES = { rect: { p: 34 }, L: { p: 12 }, T: { p: 10 }, cross: { p: 9 }, round: { p: 8 }, colonnade: { p: 8 }, pit: { p: 7 }, gallery: { p: 5 }, closet: { p: 4 }, hall: { p: 3, from: 72 }, tier: { p: 10, from: 64 } };
  // a water cave's water (dungeon_terrain.js): goal, the wet share of the floor it aims at, [base, span]; least, the share below which
  // the floor is laid anew; more, the share the extra rounds fill up to; lakes, [fewest, most], one more on a map over bigArea
  // cells; pools and streams, the most it lays; refill, how much more of its hall an extra round's pool takes
  const CAVE_WATER = { goal: [0.2, 0.1], least: 0.15, more: 0.17, lakes: [2, 3], bigArea: 4800, pools: 6, streams: 2, refill: 0.2 };
  // a rift across the way between rooms (dungeon_terrain.js): a straight stretch of corridor two cells wide, `run` cells long and
  // more, `off` cells and more off every room, crossed by a rift `span` [fewest, most] cells along it that runs `reach` cells into
  // the rock either side, under a plank bridge; two rifts `apart` cells apart at least; `cut`: a wider way's floor beside the deck
  // the rift may take, cells each side, `ledge` of it at least; `decks`: the axes its deck may run along ('x' across the screen, 'y'
  // down it; both when not given); `posts: false` lays its bridge without posts; `openAbove`: no cell of it under rock (a wall's face); `halls`: it may
  // cross a fighting hall's box (the back wall's rows kept), no other room's; `bypass`: every room is walked to with its deck shut,
  // the stairs within that many times the walk over it; `pay`: its bridge leads somewhere, the shorter way to the stairs or floor only it
  // reaches, that many cells and more, where a chest is laid
  const RIFT = { run: 6, off: 2, span: [3, 4], reach: [2, 4], apart: 12 };
  // a hewn floor's terrain details by kind (a floor look's relief, data_looks.js, names the kinds it takes and may set their knobs
  // over these). pit: `n` [fewest, most] halls of at least `size` cells round a chasm (a pit room); rift: `n` [fewest, most] rifts
  // into the dark across its ways, its knobs RIFT's, and islet: rock it leaves enclosed under this many cells goes into it. A hewn
  // floor's rift stops at the wall's line: it takes only the way's own floor beside the deck, never the rock, and its deck runs down
  // the screen, so no cell of the dark lies under a wall's face (laid across the screen, its far side did). A hewn
  // brink: on the share `p` of the floors one pit of `size` ([width range], [height range]) across the walk from the spawn to the
  // stairs inside a fighting hall (dungeon_brinks.js), `ring` cells of floor kept all round it, `ends` cells of the walk left clear at
  // each end, `tries` places tried: the short way runs along its edge, a way a cell off it is no longer than `bypass` times that.
  // floor's water is no relief of it: its look's small waters (data_looks.js `waters`)
  const RELIEF = {
    pit: { n: [1, 1], size: [10, 8] },
    brink: { p: 0.5, size: [[3, 5], [2, 3]], ring: 2, ends: 6, tries: 60, bypass: 1.3 },
    rift: { ...RIFT, n: [1, 1], run: 6, span: [2, 2], off: 0, cut: 4, ledge: 1, reach: [0, 0], decks: ['y'], posts: false, openAbove: true, halls: true, bypass: 1.5, pay: 6, islet: 30 },
  };
  const SET_ROOMY = 75;
  // the most of a stretch's dry floor its solid pieces and standing lights take: a set lays no solid piece past it, so a small or
  // ragged stretch keeps its table and leaves out the benches and crates that would leave the hero no room round it
  const SET_CROWD = 0.18;
  // the glacier's standing lanterns: a hall's set and the look's standing lights take one of them by place; a set lays one only as
  // its corner allows (the author's decision of 18.12.2026: fewer lanterns on crates in the plans, the halls lit by their braziers and fires)
  const GLACIER_LANTERNS = ['lantern_crate_gl_a', 'lantern_keg_gl'];
  const ROOM_PLANS = {
    arena: { need: [], w: 0, bones: 0 },
    armory: { need: ['rack'], w: 3, back: { n: ['rack'], mode: 'row', max: 3 }, stacks: 1, table: 0.4, bones: 1 },
    library: { need: ['bookshelf'], w: 2, back: { n: ['bookshelf'], mode: 'pairs', max: 1 }, table: 0.9 },
    prison: { need: ['cage'], w: 2, back: { n: ['cage'], mode: 'row', max: 3 }, bones: 3 },
    hall: { need: ['pillar'], w: 2, back: { n: ['pillar'], mode: 'pairs', max: 2, center: 'statue' }, bones: 1 },
    gallery: { need: ['statue'], w: 2, back: { n: ['statue'], mode: 'pairs', max: 2 }, stacks: 1, bones: 1 },
    crypt: { need: ['coffin', 'grave'], w: 3, back: { n: ['statue', 'pillar'], mode: 'pairs', max: 1 }, floor: { n: ['coffin', 'grave'], mode: 'rows' }, bones: 2 },
    sanctum: { need: ['crystal'], w: 3, back: { n: ['bookshelf', 'statue'], mode: 'pairs', max: 1 }, floor: { n: ['crystal'], mode: 'pair' } },
    store: { need: [], w: 2, stacks: 2, table: 0.3, bones: 1, side: 'pot',
      set: [{ n: ['bench_rb_a', 'bench_rb_b', 'desk_rb_a'], at: 'back', k: [0, 1] }, { n: ['rope_rb', 'bucket_rb', 'stool_rb', 'side_table_rb', 'wicker_flask_rb', 'woodpile_rb'], at: 'wall', k: [2, 4] },
        { n: ['bottle_crate_rb_a', 'arrows_crate_rb', 'barrel_cradle_rb_b'], at: 'corner', k: [0, 1] },
        { n: ['bench_gl_a', 'bench_gl_b', 'desk_gl_b'], at: 'back', k: [0, 1] }, { n: ['rope_gl_a', 'rope_gl_b', 'keg_gl_a', 'stool_gl_a', 'frost_crate_gl', 'sacks_gl_b'], at: 'wall', k: [1, 3] },
        { n: ['arrows_crate_gl', 'barrel_cradle_gl_b'], at: 'corner', k: [0, 1] }, { n: ['dc_strawbed_gl_a', 'dc_strawbed_gl_b', 'dc_strawbed_gl_c'], at: 'wall', k: [0, 1] }],
      litter: ['dc_rubble_rb_b', 'dc_pebbles_rb', 'dc_rubble_gl_b', 'dc_clods_gl', 'hoop_gl'] },
    // the red brick halls (a look's props, data_looks.js): none fits a floor whose look has not those props. `floor` mode `center`: one piece at the room's middle;
    // min: the least [w, h] of a room's box the plan takes. On a dressed floor (dungeon_dress.js) `set` lays the hall's set piece after
    // the plan's back row and floor: each entry `k` [fewest, most] of `n` (a decal's name lies on the floor), placed `at`: `back` against
    // the top wall, `wall` by any wall (a list of places: the first that takes it), `corner` in a corner, `row` across the room `depth` rows (1 when unset) in front of the top wall, `mid` at the
    // middle, `floor` anywhere off the middle, `by` round a piece of `of` (`side` above, below or beside it, within `reach` cells; `snug`
    // stands close against it, `straight` keeps to its column), `on` over a piece of `of`; `mid` lets a piece into the hall's clear
    // middle, `open` leaves it walked over (not solid). litter: the small things its pieces take round them; pay: the plan's set piece
    // pays a chest (data_looks.js dress.pay); least: the fewest cells of dry floor in the stretch for the entry to be laid at all (a small
    // hall keeps its table and benches and leaves out the hearth that would crowd it); no entry's solid piece goes past SET_CROWD
    guardroom: { need: ['rack_sword_rb_a'], w: 3, min: [7, 5], back: { n: ['rack_sword_rb_a'], mode: 'row', max: 2 }, floor: { n: ['round_table_rb'], mode: 'center' }, stacks: 1, bones: 1,
      set: [{ n: ['shields_rb'], at: ['back', 'wall'], k: [1, 1] }, { n: ['rack_spear_rb', 'rack_sword_rb_b'], at: 'back', k: [0, 1] }, { n: ['stool_rb'], at: 'by', of: ['round_table_rb'], side: 'beside', snug: 1, mid: 1, k: [1, 2] },
        { n: ['arrows_crate_rb'], at: 'corner', k: [1, 1] }, { n: ['desk_rb_a', 'desk_rb_b'], at: 'wall', k: [0, 1] }, { n: ['stove_rb'], at: 'back', k: [0, 1] }, { n: ['anvil_slab_rb'], at: 'wall', k: [0, 1] }],
      litter: ['scroll_rb', 'chain_floor_rb', 'dc_shavings_rb', 'dc_nails_rb'] },
    winecellar: { need: ['wine_rack_rb_a'], w: 3, min: [8, 6], back: { n: ['wine_rack_rb_a', 'wine_rack_rb_b'], mode: 'row', max: 2 }, stacks: 0, bones: 0, pay: 1,
      set: [{ n: ['barrel_cradle_rb_a', 'barrel_cradle_rb_b'], at: 'row', depth: 3, mid: 1, k: [3, 4] }, { n: ['dc_bloodpuddle_rb_a', 'dc_bloodpuddle_rb_b'], at: 'by', of: ['barrel_cradle_rb_a', 'barrel_cradle_rb_b'], side: 'below', mid: 1, k: [1, 1] },
        { n: ['bucket_rb'], at: 'by', of: ['barrel_cradle_rb_a', 'barrel_cradle_rb_b'], side: 'below', snug: 1, mid: 1, k: [1, 1] }, { n: ['bottle_crate_rb_a', 'bottle_crate_rb_b'], at: 'corner', k: [1, 2] },
        { n: ['wicker_flask_rb'], at: 'wall', k: [0, 1] }, { n: ['grate_small_rb_a', 'grate_small_rb_b', 'grate_big_rb'], at: 'floor', k: [0, 1] }],
      litter: ['dc_glass_rb', 'dc_glass_rb', 'bowl_rb'] },
    dininghall: { need: ['long_table_rb_a'], w: 3, min: [9, 6], stacks: 0, bones: 1,
      set: [{ n: ['long_table_rb_a', 'long_table_rb_c'], at: 'mid', mid: 1, k: [1, 1] }, { n: ['bench_rb_a', 'bench_rb_b'], at: 'by', of: ['long_table_rb_a', 'long_table_rb_c'], side: 'above', snug: 1, mid: 1, k: [1, 1] },
        { n: ['bench_rb_a', 'bench_rb_b'], at: 'by', of: ['long_table_rb_a', 'long_table_rb_c'], side: 'below', snug: 1, mid: 1, k: [1, 2] }, { n: ['hearth_ring_rb'], at: ['back', 'row', 'floor'], k: [1, 1], least: SET_ROOMY }, { n: ['stove_rb'], at: 'back', k: [0, 1], least: SET_ROOMY },
        { n: ['cauldron_rb'], at: 'on', of: ['hearth_ring_rb'], k: [1, 1] }, { n: ['dc_embers_rb'], at: 'by', of: ['hearth_ring_rb'], side: 'below', k: [1, 2] },
        { n: ['woodpile_rb'], at: 'by', of: ['hearth_ring_rb', 'stove_rb'], side: 'beside', k: [1, 1] }, { n: ['bucket_rb', 'side_table_rb'], at: 'wall', k: [0, 1] }, { n: ['hatch_rb_a', 'hatch_rb_b'], at: 'floor', k: [0, 1] }],
      litter: ['bowl_rb', 'dc_crumbs_rb', 'dc_grease_rb'] },
    cells: { need: ['cage_fence_rb_a'], w: 2, min: [9, 7], bones: 3,
      set: [{ n: ['cage_fence_rb_a', 'cage_fence_rb_b'], at: 'row', depth: 2, backed: 1, mid: 1, k: [2, 3] }, { n: ['cage_door_rb'], at: 'by', of: ['cage_fence_rb_a', 'cage_fence_rb_b'], side: 'beside', snug: 1, open: 1, k: [1, 2] },
        { n: ['dc_strawbed_rb_a', 'dc_strawbed_rb_b'], at: 'by', of: ['cage_fence_rb_a', 'cage_fence_rb_b'], side: 'above', k: [1, 2] }, { n: ['shackles_rb'], at: 'by', of: ['cage_fence_rb_a', 'cage_fence_rb_b'], side: 'above', open: 1, k: [0, 1] },
        { n: ['spider_egg_rb_a', 'spider_egg_rb_b'], at: 'by', of: ['cage_fence_rb_a', 'cage_fence_rb_b'], side: 'above', open: 1, k: [0, 2] },
        { n: ['chain_table_rb'], at: 'by', of: ['cage_fence_rb_a', 'cage_fence_rb_b'], side: 'below', reach: 3, k: [0, 1] }, { n: ['grate_big_rb', 'hatch_rb_a'], at: 'floor', k: [0, 1] }],
      litter: ['shackles_rb', 'bowl_rb', 'chain_floor_rb', 'dc_strawspill_rb_a', 'dc_strawspill_rb_b'] },
    dais: { need: ['dais_rb'], w: 1, min: [9, 7], bones: 0, pay: 1,
      set: [{ n: ['dais_rb'], at: ['back', 'row', 'floor'], mid: 1, k: [1, 1] }, { n: ['carpet_rb'], at: 'by', of: ['dais_rb'], side: 'below', straight: 1, reach: 3, mid: 1, k: [2, 3] },
        { n: ['scroll_rb'], at: 'by', of: ['dais_rb'], side: 'below', open: 1, mid: 1, k: [1, 2] }, { n: ['rope_rb'], at: 'wall', k: [0, 1] }, { n: ['anvil_slab_rb'], at: 'wall', k: [0, 1] }],
      litter: ['scroll_rb', 'dc_wax_rb'] },
    // the glacier's halls, the same way (study/floors18/glacier_elements.md §8): the armory by its grindstone, the garrison round its
    // brazier, the ice store by its heap of ice blocks, the kitchen round the fire under its cauldron, the brewery, the wine cellar with
    // its broken barrel, the spider's nest in a corner under its web
    icearmory: { need: ['rack_sword_gl_a'], w: 3, min: [7, 5], back: { n: ['rack_sword_gl_a', 'rack_sword_gl_b'], mode: 'row', max: 2 }, stacks: 1, bones: 1,
      set: [{ n: ['shields_gl'], at: ['back', 'wall'], k: [1, 1] }, { n: ['rack_spear_gl', 'rack_axe_gl'], at: 'back', k: [0, 1] }, { n: ['grindstone_gl'], at: ['wall', 'floor'], k: [1, 1] },
        { n: ['trough_gl'], at: 'by', of: ['grindstone_gl'], side: 'beside', snug: 1, k: [1, 1] }, { n: GLACIER_LANTERNS, at: 'corner', k: [0, 1] },
        { n: ['arrows_crate_gl', 'frost_crate_gl'], at: ['corner', 'wall'], k: [1, 2] }, { n: ['hatch_gl_a', 'hatch_gl_b'], at: 'floor', k: [0, 1] }],
      litter: ['dc_splinters_gl', 'dc_iceshard_gl_b', 'hoop_gl', 'rope_gl_a'] },
    garrison: { need: ['brazier_gl'], w: 3, min: [9, 6], stacks: 0, bones: 1,
      set: [{ n: ['brazier_gl'], at: ['row', 'back', 'floor'], depth: 2, k: [1, 1] }, { n: ['dc_ash_gl_a', 'dc_ash_gl_b'], at: 'by', of: ['brazier_gl'], side: 'below', k: [1, 2] },
        { n: ['rack_spear_gl'], at: 'back', k: [1, 1] }, { n: ['rack_sword_gl_b'], at: 'back', k: [0, 1] }, { n: ['dummy_gl'], at: 'floor', k: [1, 2] },
        { n: ['bench_gl_a', 'bench_gl_b'], at: 'wall', k: [0, 2] }, { n: ['ice_block_gl'], at: 'corner', k: [0, 2] }],
      litter: ['dc_ash_gl_a', 'dc_bones_gl_b', 'dc_pelt_gl', 'stool_gl_b'] },
    icestore: { need: ['ice_pile_gl'], w: 2, min: [8, 5], stacks: 1, bones: 0, pay: 1,
      set: [{ n: ['ice_pile_gl'], at: ['back', 'wall'], k: [1, 1] }, { n: ['ice_block_gl'], at: 'by', of: ['ice_pile_gl'], side: 'beside', k: [1, 2] },
        { n: ['dc_iceshard_gl_a', 'dc_iceshard_gl_b', 'dc_iceshard_gl_c'], at: 'by', of: ['ice_pile_gl', 'ice_block_gl'], side: 'below', k: [1, 2] },
        { n: ['sacks_gl_a', 'sacks_gl_b'], at: 'wall', k: [1, 2] }, { n: ['dc_grain_gl'], at: 'by', of: ['sacks_gl_a', 'sacks_gl_b'], side: 'below', k: [0, 1] },
        { n: ['keg_gl_a', 'keg_gl_b', 'barrel_open_gl'], at: 'wall', k: [1, 2] }, { n: GLACIER_LANTERNS, at: 'corner', k: [0, 1] }, { n: ['grate_gl_a', 'grate_gl_b'], at: 'floor', k: [0, 1] }],
      litter: ['dc_iceshard_gl_c', 'dc_iceshard_gl_d', 'dc_grit_gl', 'rope_gl_b', 'hoop_gl'] },
    kitchen: { need: ['cauldron_gl'], w: 3, min: [9, 6], stacks: 0, bones: 1,
      set: [{ n: ['long_table_gl_a', 'long_table_gl_b', 'long_table_gl_c'], at: 'mid', mid: 1, k: [1, 1] },
        { n: ['bench_gl_a', 'bench_gl_b'], at: 'by', of: ['long_table_gl_a', 'long_table_gl_b', 'long_table_gl_c'], side: 'above', snug: 1, mid: 1, k: [1, 1] },
        { n: ['bench_gl_a', 'bench_gl_b'], at: 'by', of: ['long_table_gl_a', 'long_table_gl_b', 'long_table_gl_c'], side: 'below', snug: 1, mid: 1, k: [1, 2] },
        { n: ['campring_gl'], at: ['back', 'row', 'floor'], k: [1, 1], least: SET_ROOMY }, { n: ['cauldron_gl'], at: 'on', of: ['campring_gl'], k: [1, 1] },
        { n: ['dc_ash_gl_a', 'dc_ash_gl_b'], at: 'by', of: ['campring_gl'], side: 'below', k: [1, 2] }, { n: ['sacks_gl_a', 'keg_gl_a'], at: 'by', of: ['campring_gl'], side: 'beside', k: [0, 1] },
        { n: ['bowl_stone_gl'], at: 'wall', k: [0, 1] }, { n: ['hatch_gl_a', 'hatch_gl_b'], at: 'floor', k: [0, 1] }],
      litter: ['dc_crumbs_gl', 'dc_bones_gl_a', 'dc_pelt_gl', 'dc_splinters_gl'] },
    brewery: { need: ['barrel_open_gl'], w: 2, min: [8, 6], stacks: 1, bones: 0,
      set: [{ n: ['barrel_open_gl', 'keg_gl_a', 'keg_gl_b'], at: 'back', k: [2, 3] }, { n: ['campring_gl'], at: ['row', 'floor'], k: [0, 1] }, { n: ['cauldron_gl'], at: 'on', of: ['campring_gl'], k: [1, 1] },
        { n: ['sacks_gl_a', 'sacks_gl_b'], at: 'corner', k: [1, 2] }, { n: ['dc_grain_gl'], at: 'by', of: ['sacks_gl_a', 'sacks_gl_b'], side: 'below', k: [1, 1] },
        { n: ['trough_gl'], at: 'wall', k: [0, 1] }, { n: GLACIER_LANTERNS, at: 'corner', k: [0, 1] }, { n: ['grate_gl_a', 'grate_gl_b'], at: 'floor', k: [0, 1] }],
      litter: ['dc_grain_gl', 'dc_strawspill_gl_b', 'hoop_gl', 'dc_winedrops_gl_b'] },
    icecellar: { need: ['wine_rack_gl_a'], w: 3, min: [8, 6], back: { n: ['wine_rack_gl_a', 'wine_rack_gl_b'], mode: 'row', max: 2 }, stacks: 0, bones: 0, pay: 1,
      set: [{ n: ['barrel_cradle_gl_a', 'barrel_cradle_gl_b'], at: 'row', depth: 3, mid: 1, k: [3, 4] }, { n: ['barrel_broken_gl'], at: ['wall', 'floor'], k: [1, 1], least: SET_ROOMY },
        { n: ['dc_winepuddle_gl'], at: 'by', of: ['barrel_broken_gl'], side: 'below', mid: 1, k: [1, 1] }, { n: ['dc_winedrops_gl_a', 'dc_winedrops_gl_b'], at: 'by', of: ['barrel_broken_gl'], side: 'beside', k: [1, 2] },
        { n: ['keg_gl_a', 'keg_gl_b'], at: 'by', of: ['barrel_cradle_gl_a', 'barrel_cradle_gl_b'], side: 'below', snug: 1, mid: 1, k: [1, 1] },
        { n: GLACIER_LANTERNS, at: 'corner', k: [0, 1] }, { n: ['grate_gl_a', 'grate_gl_b'], at: 'floor', k: [0, 1] }],
      litter: ['dc_bottle_gl', 'dc_winedrops_gl_b', 'hoop_gl'] },
    nest: { need: ['spider_egg_gl_a'], w: 1, min: [9, 7], bones: 3, pay: 1,
      set: [{ n: ['web_nest_gl'], at: 'corner', k: [1, 1] }, { n: ['spider_egg_gl_a', 'spider_egg_gl_b'], at: ['corner', 'wall'], open: 1, k: [2, 3] },
        { n: ['dc_bonepile_gl_a', 'dc_bonepile_gl_b'], at: 'wall', k: [1, 2] }, { n: ['desk_gl_a', 'desk_gl_b'], at: 'wall', k: [1, 1] }, { n: ['rack_axe_gl'], at: 'back', k: [0, 1] },
        { n: ['frost_crate_gl', 'arrows_crate_gl'], at: 'corner', k: [1, 2] }, { n: ['hatch_gl_a', 'hatch_gl_b'], at: 'floor', k: [0, 1] }],
      litter: ['dc_bones_gl_a', 'dc_bones_gl_b', 'dc_pelt_gl', 'dc_coins_gl'] },
    // a colonnade room's (TASKS 374): never drawn for another room
    colonnade: { need: ['pillar', 'statue'], w: 0, floor: { n: ['pillar', 'statue'], mode: 'colonnade' }, stacks: 1, bones: 1 },
    // a cave hall's dressing (dungeon.js, TASKS 306), [min, max] of each: `rocks` stalagmites and boulders against the rock (a
    // crystal now and then by the water), more in a big hall; `skel` dead explorers sat against it, `bones` by it; `stacks` of
    // barrels and crates; `wreck` a boat's wreck on the shore of deep water; `tent` an abandoned camp. They need the cave's own
    // props, so no campaign room takes them
    grotto: { need: ['stalag_a'], w: 3, cave: { rocks: [3, 6], bones: [0, 1] } },
    ossuary: { need: ['skel_cv'], w: 2, cave: { rocks: [1, 3], skel: [1, 2], bones: [2, 4] } },
    wreck: { need: ['wreck_cv'], w: 2, cave: { wreck: 1, rocks: [1, 3], skel: [0, 1], stacks: [0, 1] } },
    camp: { need: ['tent_cv'], w: 1, cave: { tent: 1, stacks: [1, 1], skel: [0, 1], rocks: [0, 2] } },
    // the magma caves' halls (TASKS 405), the same way: `rocks` basalt stumps and boulders by the edge (obsidian now and then),
    // `skel` the charred dead, `banners` the cult's on their posts, `cages` of its prisoners, `stacks` of its barrels and crates
    cinder: { need: ['basalt_a'], w: 3, magma: { rocks: [7, 11], bones: [1, 3], skel: [0, 1], stacks: [0, 1] } },
    pyre: { need: ['skel_mg'], w: 2, magma: { rocks: [4, 7], skel: [1, 3], bones: [3, 5], stacks: [0, 1] } },
    cultden: { need: ['banner_mg'], w: 2, magma: { banners: [1, 3], cages: [0, 1], rocks: [3, 5], bones: [2, 3], skel: [0, 1], stacks: [1, 2] } },
    holding: { need: ['cage'], w: 1, magma: { cages: [1, 3], stacks: [1, 2], rocks: [3, 5], bones: [1, 3], skel: [0, 1] } },
  };
  const PROP_W = { chest: 53, coffin: 81, grave: 50, statue: 61, pillar: 81, crystal: 49, cage: 51, rack: 69, bookshelf: 103, table: 59, brazier: 57,
    altar: 67, gold: 96, goldpile: 46, barrel: 45, crate: 48, pot: 32, vase_a: 30, vase_b: 43, vase_c: 30, candlestick: 22, candelabra: 46, torch_stand: 26, crystal_cv: 68,
    stalag_a: 55, stalag_b: 44, boulder_a: 62, boulder_b: 63, wreck_cv: 107, tent_cv: 115, shroom_a: 42, shroom_b: 47, skel_cv: 51,
    anvil_tw: 37, forge_tw: 83, forge_mg: 83, basalt_a: 66, basalt_b: 62, boulder_mg_a: 62, boulder_mg_b: 63, obsidian_mg: 68, skel_mg: 51, banner_mg: 70, vent_mg: 53, arch_mg: 250, stairs: 82, cage_big: 110, cage_big_open: 109 };
  // and how tall (sizes.js heights): with the width, the sprite's box an item lying behind the prop disappears in
  const PROP_H = { chest: 52, coffin: 51, grave: 51, statue: 117, pillar: 89, crystal: 81, cage: 81, rack: 71, bookshelf: 107, table: 52, brazier: 51,
    altar: 56, gold: 52, goldpile: 32, barrel: 56, crate: 51, pot: 36, vase_a: 60, vase_b: 48, vase_c: 60, candlestick: 60, candelabra: 66, torch_stand: 76, crystal_cv: 84,
    stalag_a: 54, stalag_b: 74, boulder_a: 44, boulder_b: 32, wreck_cv: 50, tent_cv: 80, shroom_a: 40, shroom_b: 56, skel_cv: 44,
    anvil_tw: 40, forge_tw: 64, forge_mg: 64, basalt_a: 72, basalt_b: 44, boulder_mg_a: 44, boulder_mg_b: 32, obsidian_mg: 84, skel_mg: 44, banner_mg: 96, vent_mg: 22, arch_mg: 172, stairs: 64, cage_big: 104, cage_big_open: 112 };
  // the fires of the standing lights from the foot's middle at their SIZES heights: [dx, up, w, h] in view px (wick tips and the
  // post's basket); a look's painting of one has its own (data_looks.js light.flame)
  const STAND_FLAME = { candlestick: [[0, 59, 9, 15]], candelabra: [[0, 64, 9, 15], [-16, 54, 8, 13], [16, 54, 8, 13]], torch_stand: [[0, 69, 18, 32]] };
  const PROP_MAT = { table: 'wood', rack: 'wood', bookshelf: 'wood', coffin: 'wood', shop_shelf: 'wood', shop_barrel: 'wood', shop_crate: 'wood',
    statue: 'stone', pillar: 'stone', grave: 'stone', cage: 'metal', brazier: 'metal', candlestick: 'metal', candelabra: 'metal', torch_stand: 'metal', shop_lantern: 'metal', shop_armor: 'metal', shop_weapons: 'metal',
    crystal: 'crystal', crystal_cv: 'crystal', shop_sacks: 'cloth', shop_gold: 'cloth', fire: 'fire', bones: 'bone',
    stalag_a: 'stone', stalag_b: 'stone', boulder_a: 'stone', boulder_b: 'stone', wreck_cv: 'wood', tent_cv: 'cloth', skel_cv: 'bone',
    skel_mg: 'bone', fence_mg: 'chain', vent_mg: 'ember', anvil_tw: 'metal', forge_tw: 'stone', forge_mg: 'stone',
    basalt_a: 'stone', basalt_b: 'stone', boulder_mg_a: 'stone', boulder_mg_b: 'stone', obsidian_mg: 'crystal', banner_mg: 'cloth' };

  // a trapped chest (TASKS 1357): from: first floor it appears on; p: chance per chest, max per floor; fuse: seconds from the click to
  // the blast, time to step or dash away; r: the blast's reach; hp: share of max health, never the killing blow
  const CHEST_TRAP = { from: 2, p: 0.1, max: 2, fuse: 0.55, r: 96, hp: 0.2 };
  const MIMIC = { from: 3, p: 0.08 };
  // a boss's chest opens by itself after the win (TASKS 2169): auto: play seconds after its seal falls, long enough to see it fall;
  // edge: how far inside the camera's window the chest must be, so it never opens where the hero cannot see it
  const BOSS_CHEST = { auto: 1.2, edge: 48 };
  // a statue that slides aside off a secret (TASKS 1354): p: chance a top-wall secret takes this cover where the statue fits
  // planned: the same chance in a room dressed to a matching plan, plans: those rooms (TASKS 1355); hostP: chance a room hosting a secret takes one of the plans
  // slide: seconds the stone takes to grind aside; the cell it leaves stays blocked until it is gone
  const STATUE_SECRET = { p: 0.35, planned: 0.85, plans: ['gallery', 'hall', 'crypt', 'sanctum', 'library'], hostP: 0.6, slide: 1.2 };
  // a struck coffin may let out what lies in it (TASKS 1353): rolled once per coffin, one per room at most; rise: seconds it takes to climb out
  const COFFIN = { p: (f) => Math.min(0.35, 0.12 + 0.03 * f), rise: 1 };
  // a boat's wreck on a shore (TASKS 1361): `hp` blows break it; then `loot` is the chance of something found in it, else `ghosts` of its crew;
  // `rest`: the painting of what is left lying there, its keel and half its ribs (TASKS 1736: only splinters marked where it had stood)
  const SHELF_SECRET = { hp: 3 };
  const WRECK = { hp: 3, loot: 0.55, q: 1, ghosts: [3, 4], lo: 1, hi: 2, lag: 2, rest: 'wreck_cv_broken' };
  for (const b of Object.values(BIOMES)) b.flick = b.flick || FLICK.deep;
  // the merchant's goods along a back wall are drawn wider than PROP_W lays them (it keeps them apart as the floor is filled, so
  // it stays as it is); the wall they stand against is the drawn width's. One width for the generator's wall spans and their check
  const SHOP_PROP_W = { shop_shelf: 72, shop_armor: 47, shop_weapons: 65 };
  const backPropWidth = (n) => SHOP_PROP_W[n] || PROP_W[n];
  // the pieces that stand against a top wall: a plan's back row, a set's pieces laid at the back, the merchant's goods
  const WALL_PIECES = new Set([...Object.keys(SHOP_PROP_W), ...Object.values(ROOM_PLANS).flatMap((P) => [...(P.back ? P.back.n : []),
    ...(P.set || []).filter((e) => [].concat(e.at).includes('back')).flatMap((e) => e.n)])]);
  Object.assign(D, { GLACIER_LANTERNS, ROOM_PACKS, SHOP_PROP_W, backPropWidth, WALL_PIECES, FLICK, PACK_AREA, STATUE_SECRET, SHELF_SECRET, COFFIN, WRECK, MIMIC, CHEST_TRAP, BOSS_CHEST, BIOMES, ARCH, HAZ, BRINK, hazCycle, hazClock, hazIn, hazAxes, surgeLevel, CAVE_PACKS, MAGMA_HALLS, EVENTS, MAGMA_PACKS, ROOM_SHAPES, CAVE_WATER, RIFT, RELIEF, ROOM_PLANS, SET_CROWD, PROP_W, PROP_H, PROP_MAT, STAND_FLAME, FLOOR_MOD, FLOOR_MODS });
})(typeof window !== 'undefined' ? window : globalThis);
