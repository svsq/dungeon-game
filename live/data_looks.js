// live/data_looks.js — the floor looks: the registry a floor's dressing is read from, and the runs' maps of floor to look.
// One of the DATA files (ARCHITECTURE.md §4.2): pure data and pure helpers, no state; data.js checks the set.
// A look is a record: the biome it stands on (BIOMES holds its textures, light, foes and props), its own decal pool, cobweb chance,
// layout weights, accent zones, extra props, room plan weights, texture repeat periods, and the fields later stages fill: set-piece
// halls, terrain details, light. A new look is a new entry, and a run lists which floors take it in RUNS.<id>.looks.
// Every biome has a look of its own id, so a floor with no look named takes its biome's.
(function (root) {
  const D = root.DATA || (root.DATA = {});
  const { ARCH, BIOMES } = D;
  // planWeight: plan name → weight, over ROOM_PLANS' own; zones: the biomes an accent room may take (none: the floor keeps one look);
  // sheets: the textures a look lays in place of its biome's (floor, wall, top), plus floorPath (the corridors' floor) and rim (the low
  // rim's strips, one strip's height a cell); tile: the px after which each of them repeats, whole cells; skin: the biome's colour
  // fields it overrides (floorGrade, wallGrade, topGrade, topTint: the grade and tint a sheet painted in its own colour takes);
  // propSize: name → [width, height, material] of the props only this look has, read into PROP_W, PROP_H and PROP_MAT; halls: the forms a hewn floor cuts its plain rooms to (none: the floor
  // keeps the old straight-walled rooms); relief: a hewn floor's terrain details; light, bossHalls: kept for the stages that lay them
  const LOOK_DEFAULTS = { web: 0.3, decals: [], props: [], lay: { rooms: 1 }, zones: [], planWeight: {}, sheets: {}, skin: {}, propSize: {}, tile: { floor: 288, wall: 224, top: 96 }, halls: [], relief: {}, light: {}, bossHalls: {} };
  const ZONE_BIOMES = ['crypt', 'arcane', 'dungeon'], ROOM_BIOMES = ['dungeon', 'crypt', 'lava', 'arcane'];
  const BIOME_LOOKS = {
    dungeon: { decals: ['dc_crack', 'dc_grime', 'dc_rubble', 'dc_slab', 'dc_straw', 'dc_shards', 'dc_leaves'], web: 0.35, lay: { rooms: 3, maze: 2 } },
    crypt: { decals: ['dc_moss', 'dc_bones', 'dc_crack', 'dc_grime', 'dc_puddle'], web: 0.6, lay: { rooms: 2, catacomb: 3, hall: 1, maze: 1, fortress: 1, tomb: 3 } },
    lava: { decals: ['dc_soot', 'dc_rubble', 'dc_crack', 'dc_slab', 'dc_soot'], web: 0.15, lay: { rooms: 2, hall: 2, maze: 2, fortress: 1 } },
    arcane: { decals: ['dc_puddle', 'dc_crack', 'dc_grime', 'dc_slab'], web: 0.6, lay: { rooms: 2, hall: 2, catacomb: 1, maze: 1, fortress: 2, tomb: 1 } },
    cave: { decals: ['dc_moss', 'dc_pebbles', 'dc_rubble', 'dc_moss', 'dc_silt', 'dc_pebbles', 'dc_crack'], web: 0.35 },
    magma: { decals: ['dc_soot', 'dc_ash_mg', 'dc_crack', 'dc_splash_mg', 'dc_soot', 'dc_ash_mg', 'dc_rubble', 'dc_splash_mg'] },
  };
  const define = (id, rec) => Object.assign(JSON.parse(JSON.stringify(LOOK_DEFAULTS)), rec, { id });
  const FLOOR_LOOKS = {};
  for (const [id, rec] of Object.entries(BIOME_LOOKS)) FLOOR_LOOKS[id] = define(id, { biome: id, zones: ROOM_BIOMES.includes(id) ? ZONE_BIOMES.filter((z) => z !== id) : [], ...rec });
  // the two looks of the floors laid anew: their tables are their biomes' until their own art and tables come in. Their floors are
  // hewn: halls lists the forms a plain room's box is cut to (weight p; round, the corners' exponent drawn from its range, 2 an oval
  // and higher squarer; rag, how far the edge's waves wander; edge, the noise's [inset, swing] in cells), relief the terrain details
  // (RELIEF, data_world.js) with the knobs each sets over the defaults
  const fromBiome = (id, rec) => define(id, { ...FLOOR_LOOKS[rec.biome], zones: [], ...rec });
  const HEWN_LAY = { rooms: 2, maze: 1, vaults: 3 };
  const REDBRICK_PROP_SIZE = {
      rack_sword_rb_a: [109, 64, 'wood'], rack_sword_rb_b: [84, 64, 'wood'], rack_spear_rb: [82, 64, 'wood'], stove_rb: [40, 64, 'metal'],
      shields_rb: [72, 64, 'metal'], barrel_cradle_rb_a: [73, 64, 'wood'], barrel_cradle_rb_b: [68, 60, 'wood'], wine_rack_rb_a: [67, 64, 'wood'],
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
  };
  const REDBRICK_DECALS = ['dc_crack_rb_a', 'dc_crack_rb_b', 'dc_crack_rb_c', 'dc_crack_rb_d', 'dc_rubble_rb_a', 'dc_rubble_rb_b', 'dc_rubble_rb_c', 'dc_damp_rb_a', 'dc_damp_rb_b', 'dc_brickpatch_rb_a', 'dc_brickpatch_rb_b', 'dc_brickpatch_rb_c', 'dc_bloodsplat_rb_a', 'dc_bloodsplat_rb_b', 'dc_bloodsplat_rb_c', 'dc_blooddrops_rb_a', 'dc_blooddrops_rb_b', 'dc_pebbles_rb', 'dc_bones_rb_a', 'dc_bones_rb_b', 'dc_strawspill_rb_a', 'dc_strawspill_rb_b', 'dc_cloth_rb_a', 'dc_cloth_rb_b', 'dc_crumbs_rb', 'dc_moss_rb', 'dc_wax_rb', 'dc_shavings_rb'];
  Object.assign(FLOOR_LOOKS, {
    redbrick: fromBiome('redbrick', { biome: 'dungeon', lay: HEWN_LAY, decals: REDBRICK_DECALS, props: Object.keys(REDBRICK_PROP_SIZE), propSize: REDBRICK_PROP_SIZE,
      sheets: { floor: 'floor_rb_tex', floorPath: 'floorpath_rb_tex', wall: 'wall_rb_tex', top: 'walltop_rb_tex', rim: 'rim_rb_tex' }, tile: { floor: 512, floorPath: 256, wall: 256, top: 128, rim: 256 },
      skin: { floorGrade: [1, 1, 0, 1], wallGrade: [1, 1, 0, 1], topGrade: [1, 1, 0, 1], topTint: [1, 1, 1, 0] },
      planWeight: { armory: 0, library: 0, prison: 0, hall: 0, gallery: 0, crypt: 0, sanctum: 0, store: 2, guardroom: 3, winecellar: 3, dininghall: 3, cells: 2, dais: 1 },
      halls: [{ id: 'square', p: 4, round: [2.8, 3.6], rag: 0.5, edge: [-0.2, 0.7] }, { id: 'vault', p: 4, round: [2.2, 2.8], rag: 0.7, edge: [0, 0.9] },
        { id: 'cellar', p: 2, round: [1.8, 2.2], rag: 1, edge: [0.2, 1.2] }],
      relief: { pit: { n: [1, 1] }, water: { goal: [0.07, 0.03], more: 0.08, lakes: [2, 3] } } }),
    glacier: fromBiome('glacier', { biome: 'crypt', lay: HEWN_LAY,
      halls: [{ id: 'block', p: 3, round: [2.8, 3.8], rag: 0.6, edge: [-0.2, 0.8] }, { id: 'vault', p: 4, round: [2.2, 2.8], rag: 0.8, edge: [0, 1] },
        { id: 'grotto', p: 3, round: [1.8, 2.2], rag: 1.1, edge: [0.2, 1.3] }],
      relief: { pit: { n: [0, 1] }, rift: {}, water: { goal: [0.04, 0.03] } } }),
  });
  // a look's relief kind with its knobs over the defaults
  const reliefOf = (look, kind) => (look.relief[kind] ? { ...D.RELIEF[kind], ...look.relief[kind] } : null);

  // what the looks' own props measure, into the tables the generator and the sim read
  for (const look of Object.values(FLOOR_LOOKS)) for (const [name, [w, h, mat]] of Object.entries(look.propSize)) { D.PROP_W[name] = w; D.PROP_H[name] = h; D.PROP_MAT[name] = mat; }

  const floorLookOf = (st) => FLOOR_LOOKS[st.look || st.biome];
  // a floor's biome as the scene draws it: the biome's record with the look's sheets and skin over it (the same object while the look is the same)
  const mapBiomes = new Map();
  const mapBiome = (st) => { const look = floorLookOf(st), key = look.id + '/' + look.biome; if (!mapBiomes.has(key)) mapBiomes.set(key, { ...BIOMES[look.biome], ...Object.fromEntries(['floor', 'wall', 'top'].filter((k) => look.sheets[k]).map((k) => [k, look.sheets[k]])), ...look.skin }); return mapBiomes.get(key); };
  // a run's floor → look: `list` is [{ look, from, to }], the floors a look stands on counted in the run
  const floorLookAt = (list, f) => { const q = list.find((e) => f >= e.from && f <= e.to); if (!q) throw new Error('no floor look is set for floor ' + f); return q.look; };
  const looksBiome = (list) => (f) => FLOOR_LOOKS[floorLookAt(list, f)].biome;

  // what a registry or a map of floors to looks gets wrong, as lines for a check: unknown names, a look without its biome, a floor with none or two
  const LOOK_FIELDS = { biome: 'string', web: 'number', decals: 'array', props: 'array', lay: 'object', zones: 'array', planWeight: 'object', tile: 'object', sheets: 'object', skin: 'object', propSize: 'object', halls: 'array', relief: 'object', light: 'object', bossHalls: 'object' };
  const kindOf = (v) => (Array.isArray(v) ? 'array' : typeof v);
  const isRange = (a, low) => Array.isArray(a) && a.length === 2 && a.every((v) => typeof v === 'number' && v >= low) && a[0] <= a[1];
  const hallIssues = (h) => [typeof h.id === 'string' && h.id ? null : 'has no id', h.p > 0 ? null : 'has no weight', isRange(h.round, 1) ? null : 'has no corner range from 1',
    h.rag >= 0 ? null : 'has no edge waves', Array.isArray(h.edge) && h.edge.length === 2 && h.edge.every((v) => typeof v === 'number') ? null : 'has no edge noise'].filter(Boolean);
  const looksIssues = (looks, runs) => { const out = [];
    for (const [id, L] of Object.entries(looks)) {
      if (L.id !== id) out.push(`look ${id}: its id reads «${L.id}»`);
      for (const [k, kind] of Object.entries(LOOK_FIELDS)) if (kindOf(L[k]) !== kind) out.push(`look ${id}: ${k} is not ${kind}`);
      if (!BIOMES[L.biome]) out.push(`look ${id}: the biome «${L.biome}» is not one of BIOMES`);
      for (const z of L.zones || []) if (!BIOMES[z]) out.push(`look ${id}: the zone «${z}» is not one of BIOMES`);
      for (const k of Object.keys(L.lay || {})) if (!ARCH[k]) out.push(`look ${id}: the layout «${k}» is not one of ARCH`);
      for (const h of Array.isArray(L.halls) ? L.halls : []) hallIssues(h).forEach((s) => out.push(`look ${id}: the hall «${h.id}» ${s}`));
      for (const [k, knobs] of Object.entries(L.relief || {})) { if (!D.RELIEF[k]) { out.push(`look ${id}: the relief «${k}» is not one of RELIEF`); continue; }
        for (const [knob, v] of Object.entries(knobs)) if (kindOf(v) !== kindOf(D.RELIEF[k][knob])) out.push(`look ${id}: the relief «${k}» sets «${knob}», which RELIEF's has not as ${kindOf(v)}`); }
      for (const k of new Set(['floor', 'wall', 'top', ...Object.keys(L.sheets || {})])) if (!Number.isInteger((L.tile || {})[k]) || L.tile[k] < 1) out.push(`look ${id}: the ${k} repeat period is not a whole number of cells`);
      for (const [k, name] of Object.entries(L.sheets || {})) if (typeof name !== 'string' || !name) out.push(`look ${id}: the ${k} sheet has no texture name`);
      for (const [n, v] of Object.entries(L.propSize || {})) if (!(Array.isArray(v) && v.length === 3 && Number.isInteger(v[0]) && Number.isInteger(v[1]) && v[0] > 0 && v[1] > 0 && typeof v[2] === 'string')) out.push(`look ${id}: the prop ${n} has no [width, height, material]`);
      for (const n of L.props || []) if (!D.PROP_W[n] && !BIOMES[L.biome].props.includes(n)) out.push(`look ${id}: the prop ${n} has no width`); }
    for (const [mode, M] of Object.entries(runs)) { if (!M.looks) continue;
      for (let f = 1; f <= M.floors; f++) { const on = M.looks.filter((e) => f >= e.from && f <= e.to);
        if (on.length !== 1) out.push(`run ${mode}: floor ${f} has ${on.length} looks, not one`); }
      for (const e of M.looks) if (!looks[e.look]) out.push(`run ${mode}: the look «${e.look}» is not in the registry`); }
    return out; };

  Object.assign(D, { FLOOR_LOOKS, floorLookOf, mapBiome, floorLookAt, looksBiome, looksIssues, reliefOf, LOOK_DEFAULTS });
})(typeof window !== 'undefined' ? window : globalThis);
