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
  // tile: the whole cells after which a texture sheet repeats; halls, relief, light, bossHalls: kept for the stages that lay them
  const LOOK_DEFAULTS = { web: 0.3, decals: [], props: [], lay: { rooms: 1 }, zones: [], planWeight: {}, tile: { floor: 288, wall: 224, top: 96 }, halls: [], relief: {}, light: {}, bossHalls: {} };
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
  // the two looks of the floors laid anew: their tables are their biomes' until their own art and tables come in
  const fromBiome = (id, rec) => define(id, { ...FLOOR_LOOKS[rec.biome], zones: [], ...rec });
  Object.assign(FLOOR_LOOKS, { redbrick: fromBiome('redbrick', { biome: 'dungeon' }), glacier: fromBiome('glacier', { biome: 'crypt' }) });

  const floorLookOf = (st) => FLOOR_LOOKS[st.look || st.biome];
  // a run's floor → look: `list` is [{ look, from, to }], the floors a look stands on counted in the run
  const floorLookAt = (list, f) => { const q = list.find((e) => f >= e.from && f <= e.to); if (!q) throw new Error('no floor look is set for floor ' + f); return q.look; };
  const looksBiome = (list) => (f) => FLOOR_LOOKS[floorLookAt(list, f)].biome;

  // what a registry or a map of floors to looks gets wrong, as lines for a check: unknown names, a look without its biome, a floor with none or two
  const LOOK_FIELDS = { biome: 'string', web: 'number', decals: 'array', props: 'array', lay: 'object', zones: 'array', planWeight: 'object', tile: 'object', halls: 'array', relief: 'object', light: 'object', bossHalls: 'object' };
  const kindOf = (v) => (Array.isArray(v) ? 'array' : typeof v);
  const looksIssues = (looks, runs) => { const out = [];
    for (const [id, L] of Object.entries(looks)) {
      if (L.id !== id) out.push(`look ${id}: its id reads «${L.id}»`);
      for (const [k, kind] of Object.entries(LOOK_FIELDS)) if (kindOf(L[k]) !== kind) out.push(`look ${id}: ${k} is not ${kind}`);
      if (!BIOMES[L.biome]) out.push(`look ${id}: the biome «${L.biome}» is not one of BIOMES`);
      for (const z of L.zones || []) if (!BIOMES[z]) out.push(`look ${id}: the zone «${z}» is not one of BIOMES`);
      for (const k of Object.keys(L.lay || {})) if (!ARCH[k]) out.push(`look ${id}: the layout «${k}» is not one of ARCH`);
      for (const k of ['floor', 'wall', 'top']) if (!Number.isInteger((L.tile || {})[k]) || L.tile[k] < 1) out.push(`look ${id}: the ${k} repeat period is not a whole number of cells`); }
    for (const [mode, M] of Object.entries(runs)) { if (!M.looks) continue;
      for (let f = 1; f <= M.floors; f++) { const on = M.looks.filter((e) => f >= e.from && f <= e.to);
        if (on.length !== 1) out.push(`run ${mode}: floor ${f} has ${on.length} looks, not one`); }
      for (const e of M.looks) if (!looks[e.look]) out.push(`run ${mode}: the look «${e.look}» is not in the registry`); }
    return out; };

  Object.assign(D, { FLOOR_LOOKS, floorLookOf, floorLookAt, looksBiome, looksIssues, LOOK_DEFAULTS });
})(typeof window !== 'undefined' ? window : globalThis);
