// live/sim_checks_floorlooks.js — selfCheck's part for the floor looks: the registry holds, every floor of a run that maps floors to looks gets one, an empty or doubled map is caught, and a new record is taken without a change of code. Node only, like sim_checks.js.
(function (root) {
  const SIMX = root.SIMX, { D, DG, ENEMIES, K, TILE, boxHit, brinkOf, hasDrops, hitEnemy, move, newRun, spawn, step, steer } = SIMX;
  const FIGHT_DECALS = ['dc_blood', 'dc_blood2', 'dc_coins', 'dc_bones', 'dc_sword'], WEB_DECAL = 'dc_web';
  const SEEDS = [1, 2, 3, 4, 5, 6], runsWithLooks = () => Object.entries(D.RUNS).filter(([, M]) => M.looks);
  const layFloor = (mode, runSeed, f) => DG.genFloor(runSeed * 31 + f * 1013, f, { mode, runSeed, from: 1, town: 0 });

  function registryCheck(out) {
    out.push(...D.looksIssues(D.FLOOR_LOOKS, D.RUNS));
    const LAID_FLOORS = 16;
    for (const [mode, M] of Object.entries(D.RUNS)) for (let f = 1; f <= Math.min(M.floors, LAID_FLOORS); f++) { let st;
      try { st = D.stageOf(mode, f, 1); } catch (e) { out.push(`floor looks: ${mode} floor ${f} has no stage: ${e.message}`); continue; }
      if (!D.floorLookOf(st)) out.push(`floor looks: ${mode} floor ${f} has no look, neither named nor its biome's (${st.biome})`);
      else if (!st.look && D.floorLookOf(st).biome !== st.biome) out.push(`floor looks: the look of biome ${st.biome} stands on ${D.floorLookOf(st).biome}`); }
    if (!runsWithLooks().length) out.push('floor looks: no run maps its floors to looks');
    drawnCheck(out);
  }

  // a look whose sheets have no art yet is drawn on its biome's sheets at their repeat; with its art in, as it is
  function drawnCheck(out) {
    for (const L of Object.values(D.FLOOR_LOOKS)) { if (!Object.keys(L.sheets).length) continue; const st = { look: L.id, biome: L.biome };
      if (D.drawnLook(st, () => true) !== L) out.push(`floor looks: ${L.id} with all its art is not drawn as itself`);
      const bare = D.drawnLook(st, () => false), B = D.mapBiome(st, () => false), own = D.BIOMES[L.biome];
      if (Object.keys(bare.sheets).length || ['floor', 'wall', 'top'].some((k) => bare.tile[k] !== D.LOOK_DEFAULTS.tile[k] || B[k] !== own[k])) out.push(`floor looks: ${L.id} with no art drawn does not fall back on its biome's sheets`); }
  }

  function floorsCheck(out) {
    for (const [mode, M] of runsWithLooks()) for (const runSeed of SEEDS) for (let f = 1; f <= M.floors; f++) {
      const st = D.stageOf(mode, f, runSeed), want = M.looks.find((e) => f >= e.from && f <= e.to), tag = `floor looks: ${mode} ${runSeed}/${f}`;
      if (!want || st.look !== want.look) { out.push(`${tag}: the stage reads look «${st.look}», the run lists «${want && want.look}»`); continue; }
      if (st.biome !== D.FLOOR_LOOKS[st.look].biome) out.push(`${tag}: biome ${st.biome} is not its look's ${D.FLOOR_LOOKS[st.look].biome}`);
      const m = layFloor(mode, runSeed, f), L = D.FLOOR_LOOKS[st.look], allowed = new Set([...D.lookDecals(L), ...FIGHT_DECALS, WEB_DECAL]);
      if (m.look !== st.look) out.push(`${tag}: the map names look «${m.look}»`);
      for (const d of m.decals) if (!allowed.has(d.n)) out.push(`${tag}: decal ${d.n} is not in look ${st.look}'s pool`);
      if (!L.zones.length && m.rooms.some((r) => r.zone)) out.push(`${tag}: a room takes an accent zone, its look has none`);
    }
    for (const id of D.LOOK_RUN_IDS) { const S = spawn(0, {}), R = newRun(S, id, 1);
      if (R.map.look !== D.RUNS[id].looks[0].look) out.push(`floor looks: the run ${id} starts on look «${R.map.look}»`); }
    const RETIRED_MODE = 'looks';
    { const S = spawn(0, {}), R = newRun(S, D.LOOK_RUN_IDS[0], 1); R.mode = RETIRED_MODE;
      try { SIMX.enterFloor(S, R, 2); } catch (e) { out.push(`floor looks: a run saved in the retired mode «${RETIRED_MODE}» does not open its next floor: ${e.message}`); } }
    for (let f = 1; f <= D.RUNS.campaign.floors; f++) if (layFloor('campaign', 1, f).look !== undefined) out.push(`floor looks: campaign floor ${f} names a look`);
  }

  function mappingCheck(out) {
    const floors = (list, n = 4) => ({ run: { floors: n, looks: list } }), L = (look, from, to) => ({ look, from, to });
    const bad = [['an empty list', []], ['a gap', [L('redbrick', 1, 2), L('glacier', 4, 4)]], ['a double floor', [L('redbrick', 1, 3), L('glacier', 3, 4)]], ['an unknown look', [L('redbrick', 1, 2), L('nowhere', 3, 4)]]];
    for (const [what, list] of bad) if (!D.looksIssues(D.FLOOR_LOOKS, floors(list)).length) out.push(`floor looks: the check takes ${what} as a map of floors to looks`);
    const later = [L('redbrick', 1, 2), L('glacier', 3, 4), L('lava', 5, 6), L('arcane', 7, 8)];
    const issues = D.looksIssues(D.FLOOR_LOOKS, floors(later, 8));
    if (issues.length) out.push(`floor looks: records for floors 5–8 are refused: ${issues.join('; ')}`);
    const broken = { ...D.FLOOR_LOOKS, broken: { ...D.FLOOR_LOOKS.redbrick, id: 'broken', biome: 'nowhere', tile: { floor: 288.5, wall: 224, top: 96 }, decals: 'dc_crack' } };
    if (D.looksIssues(broken, {}).length < 3) out.push('floor looks: a record with an unknown biome, a fractional period and a decal string is not caught');
    const BROKEN_BANDS = [{ reach: 0 }, { reach: 1.5 }, { reach: D.WALL_MASS_REACH + 1 }, {}];
    for (const wallBand of BROKEN_BANDS) if (!D.looksIssues({ ...D.FLOOR_LOOKS, banded: { ...D.FLOOR_LOOKS.redbrick, id: 'banded', wallBand } }, {}).some((s) => s.includes('wall band'))) out.push(`floor looks: a wall band reaching ${JSON.stringify(wallBand.reach)} cells is not caught`);
    if (!D.looksIssues({ ...D.FLOOR_LOOKS, banded: { ...D.FLOOR_LOOKS.redbrick, id: 'banded', sheets: {} } }, {}).some((s) => s.includes('wall band'))) out.push('floor looks: a wall band with no wall-top sheet of its own is not caught');
    if (D.looksIssues({ ...D.FLOOR_LOOKS, unframed: { ...D.FLOOR_LOOKS.redbrick, id: 'unframed', doorArt: { frame: 'door_frame_rb', sideOpening: [0.7, 0.2, 0.3, 0.9] } } }, {}).filter((s) => s.includes('no side painting') || s.includes('no box of shares')).length < 2) out.push('floor looks: door stone with no side-wall frame and an opening turned inside out is not caught');
    const dry = { ...D.FLOOR_LOOKS, dry:{ ...D.FLOOR_LOOKS.redbrick, id: 'dry', water: { ...D.FLOOR_LOOKS.redbrick.water, deep: [0.1, 0.1], see: 2, frozen: 'yes', basin: '', lipSides: 'left' } } };
    if (D.looksIssues(dry, {}).filter((s) => s.includes('look dry: its water')).length < 5) out.push('floor looks: water with no deep colour, a share over 1, no frozen flag, no basin and no lip sides is not caught');
    // (small waters wetting more than the floor, a kind no layer lays, a leak out of a hole its dressing hangs nowhere, a stream with no
    // width: each caught)
    const RB = D.FLOOR_LOOKS.redbrick.waters, BROKEN_WATERS = [{ ...RB, share: 1.5 }, { ...RB, kinds: { ...RB.kinds, lake: { n: [1, 1] } } },
      { ...RB, kinds: { ...RB.kinds, leak: { ...RB.kinds.leak, holes: ['wd_nowhere'] } } }, { ...RB, kinds: { ...RB.kinds, stream: { n: [1, 2] } } }];
    for (const waters of BROKEN_WATERS) { const looks = { ...D.FLOOR_LOOKS, rough: { ...D.FLOOR_LOOKS.redbrick, id: 'rough', waters } };
      if (!D.looksIssues(looks, {}).some((s) => s.includes('look rough: its small waters'))) out.push(`floor looks: small waters ${JSON.stringify(waters)} are not caught`); }
    // (a brightness read as no number, one with no tolerance and one bound on neither side: each caught)
    const RBB = D.FLOOR_LOOKS.redbrick.bright, dim = { ...D.FLOOR_LOOKS, dim: { ...D.FLOOR_LOOKS.redbrick, id: 'dim',
      bright: { concept: { ...RBB.concept, floor: 'dark', sheen: 0.5 }, tolerance: { ...RBB.tolerance, face: [null, null] } } } };
    if (D.looksIssues(dim, {}).filter((s) => s.includes('look dim: its brightness')).length < 3) out.push('floor looks: a brightness read as no number, with no tolerance or bound nowhere is not caught');
    let threw = false; try { D.floorLookAt([], 1); } catch (e) { threw = true; }
    if (!threw) out.push('floor looks: a floor with no look is read without a throw');
  }

  // a look's own prop is as wide and tall in the tables the generator reads as sizes.js draws it from the texture's proportions; a prop
  // whose painting has not come in yet is weighed once it does, but its height must be in sizes.js already
  function propSizeCheck(out) {
    const box = require('./sandbox.cjs'), SIZES = box.sizes(), ASSETS = box.assets(), { HEIGHT } = box.sizeTables();
    for (const look of Object.values(D.FLOOR_LOOKS)) for (const [n, [w, h]] of Object.entries(look.propSize)) { const drawn = SIZES[n];
      if (!ASSETS[n]) { if (!HEIGHT[n]) out.push(`floor looks: ${look.id}: the prop ${n} has no height in sizes.js`); }
      else if (!drawn) out.push(`floor looks: ${look.id}: the prop ${n} has no display size in sizes.js`);
      else if (Math.abs(drawn[0] - w) > 1 || drawn[1] !== h) out.push(`floor looks: ${look.id}: the prop ${n} is [${w}, ${h}] in its table and drawn [${drawn}]`); }
  }

  function newRecordCheck(out) {
    const POOL = ['dc_crack'], TILE_PERIOD = { floor: 288, wall: 224, top: 96 }, mode = 'probe_looks';
    D.FLOOR_LOOKS.probe_look = { ...D.FLOOR_LOOKS.redbrick, id: 'probe_look', decals: POOL, webs: [WEB_DECAL], dress: {}, lay: { rooms: 1 }, tile: TILE_PERIOD };
    const base = D.RUNS[D.LOOK_RUN_IDS[0]], probeLooks = [{ look: 'probe_look', from: 1, to: base.floors }];
    D.RUNS[mode] = { ...base, span: undefined, offset: 0, looks: probeLooks, biome: D.looksBiome(probeLooks) };
    try {
      for (let f = 1; f <= base.floors; f++) { const m = layFloor(mode, 1, f), allowed = new Set([...POOL, ...FIGHT_DECALS, WEB_DECAL]);
        if (m.look !== 'probe_look') out.push(`floor looks: a look added as a record is not laid on floor ${f} (map reads «${m.look}»)`);
        else if (m.decals.some((d) => !allowed.has(d.n))) out.push(`floor looks: floor ${f} of an added look takes decals outside its pool`);
        if (m.arch !== 'rooms') out.push(`floor looks: floor ${f} of an added look is laid as ${m.arch}`); }
    } finally { delete D.FLOOR_LOOKS.probe_look; delete D.RUNS[mode]; }
  }

  // a look's breakable props (data_looks.js `breaks`): every one standing on its floors breaks, takes its blows and no fewer, lets its cells go,
  // pays only as its pot does (coins or a potion) and keeps the floor's books; a look without the field (the caves, the magma) breaks none of its props
  const BREAK_SEEDS = [1, 2, 3], BREAK_GAP = 1, OWN_BREAKABLES = ['wreck_cv', 'bookshelf'], POTIONS = ['hp_potion', 'mp_potion'];
  // a breakable that leaves a piece standing (a lamp on a crate): broken, it stands no more in the way, is painted as that piece and,
  // a light before, is lit and burns as it (data_looks.js light.stand, light.flame)
  function leftStandingIssues(out) {
    for (const [mode, f] of D.LOOK_FLOORS) { let found = false, L = null;
      for (const sd of BREAK_SEEDS) { const S = spawn(0, {}); S.run = newRun(S, mode, sd); if (f > 1) SIMX.enterFloor(S, S.run, f); S.screen = 'play'; const R = S.run, m = R.map;
        L = D.floorLookOf(m); if (!Object.values(L.breaks).some((B) => B.leaves)) break;
        for (const d of m.decor.filter((o) => SIMX.breakable(m, o) && D.leftStanding(L, o))) { found = true; const was = d.alt || d.n, left = D.leftStanding(L, d), tag = `breaks: ${mode} ${sd}/${f} ${was}`;
          for (let i = 0; i < L.breaks[d.n].hp; i++) { S.t += BREAK_GAP; SIMX.BREAKABLE[d.n].hit(S, R, d); }
          if (!d.broken || d.solid) out.push(`${tag}: still stands in the way after its blows`);
          if (d.alt !== left) out.push(`${tag}: broken, it is painted as ${d.alt || d.n}, not the ${left} it leaves`);
          for (const k of ['stand', 'flame']) if ((L.light[k] || {})[was] && !(L.light[k] || {})[left]) out.push(`${tag}: its light's ${k} goes out with the crate, the ${left} it leaves has none`); } }
      if (!found && L && Object.values(L.breaks).some((B) => B.leaves)) out.push(`breaks: ${mode} floor ${f} lays no prop that leaves a piece standing on ${BREAK_SEEDS.length} seeds`); }
  }
  function breaksCheck(out) {
    const named = {};
    for (const sd of BREAK_SEEDS) for (const [mode, f] of D.LOOK_FLOORS) { const S = spawn(0, {}); S.run = newRun(S, mode, sd); if (f > 1) SIMX.enterFloor(S, S.run, f); S.screen = 'play';
      const R = S.run, m = R.map, A = SIMX.touchAudit(R), tag = `breaks: ${mode} ${sd}/${f}`; named[m.look] = (named[m.look] || 0) + A.named;
      if (A.whole !== A.named) out.push(`${tag}: ${A.named - A.whole} of the look's ${A.named} breakable props do not break`);
      const d = m.decor.find((o) => SIMX.breakable(m, o) && D.floorLookOf(m).breaks[o.n]); if (!d) continue;
      const B = D.floorLookOf(m).breaks[d.n], blocked0 = m.block.length, drops0 = R.drops.length, hit = () => { S.t += BREAK_GAP; SIMX.BREAKABLE[d.n].hit(S, R, d); };
      for (let i = 1; i < B.hp; i++) { hit(); if (d.broken || !d.solid) out.push(`${tag}: ${d.n} broke on blow ${i} of ${B.hp}`); }
      S.ev = []; hit();
      if (!d.broken || d.solid || SIMX.breakable(m, d)) out.push(`${tag}: ${d.n} still stands after its ${B.hp} blows`);
      if (m.block.length !== blocked0 - (2 * (d.span || 0) + 1)) out.push(`${tag}: broken ${d.n} lets ${blocked0 - m.block.length} cells go, not its ${2 * (d.span || 0) + 1}`);
      if (SIMX.solids(R).some((o) => o.x === d.x && o.y === d.y)) out.push(`${tag}: broken ${d.n} still stands in the way`);
      if (!S.ev.some((e) => e.k === 'break' && e.kind === B.kind)) out.push(`${tag}: ${d.n} broke unheard`);
      for (const o of R.drops.slice(drops0)) if (!(o.kind === 'gold' || (o.kind === 'item' && POTIONS.includes(o.item.b)))) out.push(`${tag}: ${d.n} pays ${o.kind} ${o.item ? o.item.b : ''}, more than a pot`);
      if (SIMX.lootAudit(R).off) out.push(`${tag}: breaking ${d.n} puts the floor's books off by ${SIMX.lootAudit(R).off}`); }
    for (const id of Object.keys(D.FLOOR_LOOKS)) if (Object.keys(D.FLOOR_LOOKS[id].breaks).length && named[id] === 0) out.push(`breaks: no breakable prop of ${id} on ${BREAK_SEEDS.length} seeds`);
    leftStandingIssues(out);
    for (const mode of ['cave', 'magma']) for (const sd of BREAK_SEEDS) { const S = spawn(0, {}), R = newRun(S, mode, sd), m = R.map;
      const odd = m.decor.filter((o) => SIMX.breakable(m, o) && !OWN_BREAKABLES.includes(o.n)); if (odd.length) out.push(`breaks: ${mode} ${sd} breaks ${odd.map((o) => o.n).join(', ')}`); }
    const bad = { ...D.FLOOR_LOOKS, bad_breaks: { ...D.FLOOR_LOOKS.redbrick, id: 'bad_breaks', breaks: { statue: { hp: 0, loot: 'pot', kind: 'crate', debris: ['wood', 1, 1] } } } };
    if (D.looksIssues(bad, {}).filter((s) => s.includes('bad_breaks')).length < 2) out.push('breaks: a breakable that is no prop of its look and takes no blow is not caught');
  }

  // a hero a charge, a dash or a knock-back sets down in a seam between prop bodies, where their shoves cancel, gets out: every seam of
  // the look runs' floors has a spot clear of the props to be set on, and in the play step he stands clear of them after one tick
  const SEAM_PROBE = { step: 4, shoves: 120, lavaOk: true }, QUIET = { px: 960, py: 540, keys: [] };
  function seamsCheck(out) {
    const r = SIMX.K.R; let tried = 0;
    for (const sd of SEEDS) for (const [mode, f] of D.LOOK_FLOORS) { const S = spawn(0, {}); S.run = newRun(S, mode, sd); if (f > 1) SIMX.enterFloor(S, S.run, f); S.screen = 'play';
      const R = S.run, m = R.map, sol = SIMX.solids(R), tag = `seams: ${mode} ${sd}/${f}`;
      for (const seam of SIMX.propSeams(m, sol, r, SEAM_PROBE)) { const o = { ...seam }, fits = (x, y) => !SIMX.boxHit(m, x, y, r, undefined, true) && SIMX.losClear(m, seam.x, seam.y, x, y);
        if (!SIMX.propEscape(o, r, sol, fits)) out.push(`${tag}: no way out of the props at (${(seam.x / SIMX.TILE).toFixed(1)}, ${(seam.y / SIMX.TILE).toFixed(1)})`); }
      const seam = SIMX.propSeams(m, sol, r, SEAM_PROBE)[0]; if (!seam || tried) continue; tried++;
      const h = R.hero; [h.x, h.y] = [seam.x, seam.y]; h.vx = h.vy = 0; h.dashT = -9; R.en = []; SIMX.step(S, QUIET);
      if (SIMX.trappedInProps(h.x, h.y, r, SIMX.solids(R), (x, y) => !SIMX.boxHit(m, x, y, r, undefined, true))) out.push(`${tag}: the hero set in a seam at (${(seam.x / SIMX.TILE).toFixed(1)}, ${(seam.y / SIMX.TILE).toFixed(1)}) is still in the props after a step`); }
    if (!tried) out.push(`seams: no seam between props on ${SEEDS.length} seeds of the looks run, the check proves nothing`);
  }

  // a hall's set-pieces leave it room: a set-piece with `least` stands only in a hall of at least that much dry floor, and in every
  // stretch a plan furnished (dungeon_fill.js partsOf) the hero's body fits on HALL_FREE_SHARE of its dry cells at the least
  const HALL_FREE_SHARE = 0.74;
  function hallRoomCheck(out) {
    const r = SIMX.K.R, T = SIMX.TILE;
    for (const sd of SEEDS) for (const [mode, f] of D.LOOK_FLOORS) { const m = layFloor(mode, sd, f), wet = new Set(m.water || []), tag = `hall room: ${mode} ${sd}/${f}`;
      const sol = SIMX.solids({ chests: [], pots: [], shrines: [], captives: {}, map: m }), fits = (x, y) => !SIMX.boxHit(m, x, y, r, undefined, true) && !sol.some((s) => SIMX.inSolid(x, y, r, s));
      const L = D.floorLookOf(m), setOf = new Map(D.setPiecesOf(L).map((S) => [S.id, S]));
      for (const room of m.rooms) { if (!D.planEntries(L, room.plan).length || room.type === 'boss') continue; let roomDry = 0;
        for (const [x0, y0, w, h] of room.parts || [[room.x, room.y, room.w, room.h]]) { let dry = 0, free = 0;
          for (let y = y0; y < y0 + h; y++) for (let x = x0; x < x0 + w; x++) { const k = y * m.W + x; if (m.cells[k] !== 1 || wet.has(k)) continue; dry++; if (fits((x + 0.5) * T, (y + 0.5) * T)) free++; }
          roomDry += dry;
          if (dry && free / dry < HALL_FREE_SHARE) out.push(`${tag}: a ${room.plan} stretch at (${x0}, ${y0}) leaves the hero ${free} of its ${dry} dry cells, under ${HALL_FREE_SHARE}`); }
        for (const id of room.sets || []) { const least = (setOf.get(id) || {}).least || 0; if (roomDry < least) out.push(`${tag}: the set-piece ${id} stands in a ${room.plan} hall of ${roomDry} dry cells, it needs ${least}`); } } }
  }

  // wading is the floor's own water's (waterFeetOf): ice keeps the pace and kicks up what the floor does, the brick's shallows slow and splash
  function wadeCheck(out) {
    for (const id of D.LOOK_RUN_IDS) for (const sd of SEEDS) {
      const S = spawn(0, {}), R = newRun(S, id, sd), m = R.map, h = R.hero; S.run = R; S.screen = 'play';
      if (!m.water.length) continue;
      // (the hero walks right from a water cell no piece stands on, onto water as free)
      const blocked = new Set(m.block), wetSet = new Set(m.water), clear = m.water.filter((k) => !blocked.has(k) && wetSet.has(k + 1) && !blocked.has(k + 1));
      const feet = D.waterFeetOf(m), wet = clear.length ? clear[Math.floor(clear.length / 2)] : m.water[Math.floor(m.water.length / 2)], tag = `wade ${id} ${sd}`;
      const wetAt = [(wet % m.W + 0.5) * TILE, (Math.floor(wet / m.W) + 0.5) * TILE], dryAt = [m.spawn.x, m.spawn.y];
      const heroPace = ([x, y]) => { R.en = []; h.vx = h.vy = 0; S.ev = []; for (let i = 0; i < stepsOf(PACE_SECONDS); i++) { h.x = x; h.y = y; step(S, { keys: [], right: 1 }); } return h.vx; };
      const foePace = ([x, y]) => { const e = { x, y, vx: 0, vy: 0, type: 'skeleton' }; for (let i = 0; i < stepsOf(PACE_SECONDS); i++) steer(e, ENEMIES.skeleton, m, [], 1, 100, 0, 100); return e.vx; };
      const heroDry = heroPace(dryAt), heroWet = heroPace(wetAt), mats = S.ev.filter((e) => e.k === 'step' && e.wet).map((e) => e.mat);
      if (!(heroDry > 0) || !(foePace(dryAt) > 0)) { out.push(`${tag}: nobody walks on its dry floor`); continue; }
      if (Math.abs(heroWet / heroDry - feet.wade) > 0.01) out.push(`${tag}: the hero wades at ${(heroWet / heroDry).toFixed(3)} of his pace, its water sets ${feet.wade}`);
      if (Math.abs(foePace(wetAt) / foePace(dryAt) - feet.wade) > 0.01) out.push(`${tag}: a monster wades at ${(foePace(wetAt) / foePace(dryAt)).toFixed(3)} of its pace, its water sets ${feet.wade}`);
      if (!mats.length || mats.some((q) => q !== feet.stepMat)) out.push(`${tag}: the steps in its water sound as ${[...new Set(mats)]}, not ${feet.stepMat}`);
    }
    const ice = D.waterFeetOf({ look: 'glacier', biome: D.FLOOR_LOOKS.glacier.biome }), open = D.waterFeetOf({ biome: 'cave' });
    if (ice.wade !== 1 || ice.stepMat === 'water') out.push('wade: the glacier\'s ice slows or splashes');
    if (open.wade >= 1 || open.stepMat !== 'water') out.push('wade: a floor with no water of its own does not wade slower');
  }

  const SETTLE_SECONDS = 0.3, TURN_SECONDS = 0.1, RUN_SECONDS = 1, PACE_SECONDS = 4, SLIDE_TOLERANCE = 1e-6;
  const stepsOf = (seconds) => Math.round(seconds / SIMX.DT);

  // a body's travel after it is let go, its sideways pace after a turn, from where it stands (kept there by the check, its pace kept)
  function stopOf(S, m, at) { const R = S.run, h = R.hero; R.en = []; h.vx = h.vy = 0;
    const heroRun = (keys, seconds, measure) => { let travelled = 0; for (let i = 0; i < stepsOf(seconds); i++) { [h.x, h.y] = at; step(S, { keys: [], ...keys }); if (measure) travelled += Math.hypot(h.vx, h.vy) * SIMX.DT; } return travelled; };
    heroRun({ right: 1 }, RUN_SECONDS); heroRun({ down: 1 }, TURN_SECONDS); const turn = h.vx;
    heroRun({ right: 1 }, RUN_SECONDS); heroRun({}, SETTLE_SECONDS);
    const foe = { x: at[0], y: at[1], vx: 0, vy: 0, type: 'skeleton' }, foeRun = (want, seconds, measure) => { let travelled = 0;
      for (let i = 0; i < stepsOf(seconds); i++) { [foe.x, foe.y] = at; steer(foe, ENEMIES.skeleton, m, [], want, 100, 0, 100); if (measure) travelled += Math.hypot(foe.vx, foe.vy) * SIMX.DT; } return travelled; };
    foeRun(1, RUN_SECONDS); foeRun(0, SETTLE_SECONDS);
    return { turn, hero: heroRun({}, SETTLE_SECONDS, true), foe: foeRun(0, SETTLE_SECONDS, true) }; }

  // a body on its floor's water keeps the pull of its feet the water's grip says (waterFeetOf): with a grip of 1 it stops and turns as on
  // dry floor, its pace only the wade's share of it; below 1 (ice) it travels on past that, the hero and the monsters alike
  function slideCheck(out) {
    const tried = new Set();
    for (const id of D.LOOK_RUN_IDS) for (const sd of SEEDS) {
      const S = spawn(0, {}), R = newRun(S, id, sd), m = R.map; S.run = R; S.screen = 'play';
      if (!m.water.length) continue;
      const feet = D.waterFeetOf(m), wet = m.water[Math.floor(m.water.length / 2)], tag = `slide ${id} ${sd}`; tried.add(id);
      const onWater = stopOf(S, m, [(wet % m.W + 0.5) * TILE, (Math.floor(wet / m.W) + 0.5) * TILE]), onFloor = stopOf(S, m, [m.spawn.x, m.spawn.y]);
      for (const [who, key] of [['the hero', 'hero'], ['a monster', 'foe'], ['the hero\'s sideways pace after a turn', 'turn']]) {
        const extra = onWater[key] - feet.wade * onFloor[key];
        if (feet.grip < 1 ? !(extra > SLIDE_TOLERANCE) : Math.abs(extra) > SLIDE_TOLERANCE) out.push(`${tag}: ${who} keeps ${extra.toFixed(3)} more on water of grip ${feet.grip} than on dry floor`); }
    }
    for (const id of D.LOOK_RUN_IDS) if (!tried.has(id)) out.push(`slide ${id}: no seed laid water to try`);
    const ice = D.waterFeetOf({ look: 'glacier', biome: D.FLOOR_LOOKS.glacier.biome }), open = D.waterFeetOf({ biome: 'cave' }), brick = D.waterFeetOf({ look: 'redbrick', biome: D.FLOOR_LOOKS.redbrick.biome });
    if (!(ice.grip < 1) || open.grip !== 1 || brick.grip !== 1) out.push('slide: only the glacier\'s ice is to slide on');
  }

  const BLOW_REACH = 40, AWAY_CELLS = 2, SETTLE_STEPS = 90, EDGE_OFFSET = 0.25, HERO_PUSH_STEPS = 60, HERO_PUSH_STRIDE = 2, DUMMY_HP = 999;
  const pitMonster = (R, x, y) => ({ id: R.nextId++, type: 'skeleton', x, y, vx: 0, vy: 0, hp: DUMMY_HP, max: DUMMY_HP, dmg: 0, elite: 0, room: -1, st: 'chase', t0: 0, face: 1, aimA: 0, cdT: 99, hitT: -9, deadT: -1, dist: 0, kbx: 0, kby: 0, burn: 0, burnT: 0, seenT: -9 });
  const cellCentre = (m, k) => [(k % m.W + 0.5) * TILE, (Math.floor(k / m.W) + 0.5) * TILE];
  // the first free floor cell of a map (no prop's block on it) with a pit beside it and two floor cells behind, with the unit step toward the pit
  const edgesOf = (m) => { const pits = new Set(m.pits), blocked = new Set(m.block), steps = [[1, 0], [-1, 0], [0, 1], [0, -1]], out = [];
    for (let k = m.W * 3; k < m.W * (m.H - 3); k++) { if (m.cells[k] !== 1 || blocked.has(k)) continue;
      for (const [dx, dy] of steps) { const o = dx + dy * m.W; if (pits.has(k + o) && m.cells[k - o] === 1 && m.cells[k - 2 * o] === 1) out.push({ k, dx, dy }); } }
    return out; };
  const edgeOf = (m) => edgesOf(m)[0] || null;

  // a look that says its pits drop (pitDrop) lets a blow toward one carry a monster in, where it falls; the hero finds a wall there, as ever
  function pitDropCheck(out) {
    for (const [id, L] of Object.entries(D.FLOOR_LOOKS)) if (L.pitDrop && !L.relief.pit && !L.relief.rift) out.push(`pit drop: ${id} drops into pits it never lays`);
    let tried = 0, crowdTried = 0;
    for (const sd of SEEDS) for (const [mode, f] of D.LOOK_FLOORS) { const S = spawn(0, {}); S.run = newRun(S, mode, sd); if (f > 1) SIMX.enterFloor(S, S.run, f); S.screen = 'play';
      const R = S.run, m = R.map, tag = `pit drop ${mode} ${sd}/${f}`, edge = m.pits.length ? edgeOf(m) : null; if (!edge) continue;
      if (hasDrops(m) !== !!D.floorLookOf(m).pitDrop) { out.push(`${tag}: its drops do not follow its look's pitDrop`); continue; } if (!hasDrops(m)) continue;
      tried++; const { k, dx, dy } = edge, [cx, cy] = cellCentre(m, k), x = cx + dx * EDGE_OFFSET * TILE, y = cy + dy * EDGE_OFFSET * TILE;
      // (the other skeleton two cells back, out of the crowd's reach of the first: a crowd steps a monster off the drop's cells it overlaps)
      const ax = x - dx * AWAY_CELLS * TILE, ay = y - dy * AWAY_CELLS * TILE, into = pitMonster(R, x, y), away = pitMonster(R, ax, ay); R.en = [into, away]; R.hero.x = m.spawn.x; R.hero.y = m.spawn.y;
      if (!brinkOf(m, into)) out.push(`${tag}: a skeleton a step off a pit is not marked`);
      hitEnemy(S, R, into, 1, false, x - dx * BLOW_REACH, y - dy * BLOW_REACH); hitEnemy(S, R, away, 1, false, ax + dx * BLOW_REACH, ay + dy * BLOW_REACH);
      const driven = (e) => Math.hypot(e.kbx, e.kby);
      if (!(driven(into) > driven(away) * D.BRINK.kb * 0.95)) out.push(`${tag}: a blow toward the pit drives ${Math.round(driven(into))} against ${Math.round(driven(away))} away from it`);
      for (let i = 0; i < SETTLE_STEPS; i++) step(S, { keys: [] });
      if (into.fallT === undefined) out.push(`${tag}: a skeleton driven at a pit does not fall`);
      if (away.fallT !== undefined) out.push(`${tag}: a skeleton driven away from a pit falls`);
      // at every edge of the floor, a second skeleton standing on the same spot: the crowd's push may not step the flown one back off the brink
      for (const crowdEdge of edgesOf(m)) { const [ex, ey] = cellCentre(m, crowdEdge.k), fx = ex + crowdEdge.dx * EDGE_OFFSET * TILE, fy = ey + crowdEdge.dy * EDGE_OFFSET * TILE;
        const flown = pitMonster(R, fx, fy), crowd = pitMonster(R, fx, fy); R.en = [flown, crowd]; crowdTried++;
        hitEnemy(S, R, flown, 1, false, fx - crowdEdge.dx * BLOW_REACH, fy - crowdEdge.dy * BLOW_REACH);
        for (let i = 0; i < SETTLE_STEPS; i++) step(S, { keys: [] });
        if (flown.fallT === undefined) { out.push(`${tag}: a skeleton driven at a pit at (${crowdEdge.k % m.W}, ${Math.floor(crowdEdge.k / m.W)}) with another on its spot does not fall`); break; } }
      const h = R.hero; [h.x, h.y] = [cx, cy];
      for (let i = 0; i < HERO_PUSH_STEPS; i++) move(m, h, dx * HERO_PUSH_STRIDE, dy * HERO_PUSH_STRIDE, K.R, false);
      if (m.pits.includes(Math.floor(h.y / TILE) * m.W + Math.floor(h.x / TILE))) out.push(`${tag}: the hero walks into a pit`);
    }
    if (!tried) out.push('pit drop: no floor of the looks laid a pit edge to try');
    if (!crowdTried) out.push('pit drop: no pit edge to try a crowd at');
  }

  // a stretch that starts below the campaign's first floor brings the campaign's hero: the levels and arms the floors above give, laid out as
  // the campaign lays them, the same for the same seed; a stretch from the first floor brings the plain hero
  function arrivalCheck(out) {
    for (const id of D.LOOK_RUN_IDS) for (const sd of SEEDS) {
      const M = D.RUNS[id], R = newRun(spawn(0, {}), id, sd), again = newRun(spawn(0, {}), id, sd), h = R.hero, fresh = newRun(spawn(0, {}), 'endless', sd, { bare: true }).hero, tag = `arrival ${id} ${sd}`;
      const owned = [...Object.values(h.eq), ...h.bag].filter(Boolean), ids = owned.map((it) => it.id);
      if (new Set(ids).size !== ids.length) out.push(`${tag}: two things of the hero's carry the same id`);
      if (JSON.stringify([h.lvl, h.xp, h.eq, h.bag]) !== JSON.stringify([again.hero.lvl, again.hero.xp, again.hero.eq, again.hero.bag])) out.push(`${tag}: the same seed brings another hero`);
      if (!M.offset) { if (h.lvl !== fresh.lvl || h.xp !== fresh.xp) out.push(`${tag}: a stretch from the first floor starts above level ${fresh.lvl}`); continue; }
      if (!(h.lvl > fresh.lvl)) out.push(`${tag}: the hero comes below the floors above's worth of levels, at ${h.lvl}`);
      if (h.pts !== fresh.pts + D.clsOf(h).grow.pts * (h.lvl - fresh.lvl)) out.push(`${tag}: the levels brought leave ${h.pts} points to lay out`);
      if (D.stageOf(id, 1, sd).depth !== 1 + M.depth) out.push(`${tag}: its first floor's monsters are not the campaign's floor ${1 + M.offset}'s`);
    }
  }

  // the fog on a ragged look's floor: walked from hall to hall, it is never cut straight through the open floor for more than FOG_RUN cells
  const FOG_SEEDS = SEEDS.slice(0, 3), FOG_HALLS = 4;
  function fogEdgeCheck(out) {
    let tried = 0;
    for (const sd of FOG_SEEDS) for (const [mode, f] of D.LOOK_FLOORS) { const S = spawn(0, {}); S.run = newRun(S, mode, sd); if (f > 1) SIMX.enterFloor(S, S.run, f);
      const R = S.run, m = R.map, h = R.hero, seeThrough = new Set(SIMX.SIGHT_CELLS), opaqueCell = (x, y) => !seeThrough.has(m.cells[y * m.W + x]) || SIMX.secretMask(m).has(y * m.W + x);
      if (!D.floorLookOf(m).raggedFog) continue; tried++;
      for (const r of m.rooms.slice(0, FOG_HALLS)) { const [bx, by, bw, bh] = DG.rectsOf(r)[0], x = bx + (bw >> 1), y = by + (bh >> 1); if (opaqueCell(x, y)) continue;
        h.x = (x + 0.5) * TILE; h.y = (y + 0.5) * TILE; SIMX.reveal(R); }
      const open = (x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && !opaqueCell(x, y), runs = SIMX.fogRuns(m, R.seen, open);
      if (runs.length) out.push(`fog edge ${mode} ${sd}/${f}: ${runs.length} straight run(s) of the fog through the floor past ${SIMX.FOG_RUN} cells, the first at (${runs[0][0]}, ${runs[0][1]}) ${runs[0][4]} long`); }
    if (!tried) out.push('fog edge: no floor of a look with a ragged fog to walk');
  }

  // a look's web traps hang within its webAnchor of the rock, never spun over its open floor
  // an unfound secret is rock up to its last cell: every open cell the mask leaves is one the hero walks to from the start, so no nook
  // behind a secret stands drawn alone in the rock
  function unfoundCheck(out) {
    for (const [mode, M] of runsWithLooks()) for (const runSeed of SEEDS) for (let f = 1; f <= M.floors; f++) {
      const m = layFloor(mode, runSeed, f), W = m.W, hid = SIMX.secretMask(m), start = m.rooms[m.start], seen = new Uint8Array(W * m.H), queue = [];
      const open = (x, y) => x >= 0 && y >= 0 && x < W && y < m.H && m.cells[y * W + x] !== 0 && m.cells[y * W + x] !== 4 && !hid.has(y * W + x);
      const visit = (x, y) => { if (open(x, y) && !seen[y * W + x]) { seen[y * W + x] = 1; queue.push(y * W + x); } };
      for (let y = start.y; y < start.y + start.h; y++) for (let x = start.x; x < start.x + start.w; x++) visit(x, y);
      for (let i = 0; i < queue.length; i++) { const x = queue[i] % W, y = Math.floor(queue[i] / W); visit(x + 1, y); visit(x - 1, y); visit(x, y + 1); visit(x, y - 1); }
      let alone = 0; for (let k = 0; k < W * m.H; k++) if (open(k % W, Math.floor(k / W)) && !seen[k]) alone++;
      if (alone) out.push(`floor looks: ${mode} ${runSeed}/${f}: ${alone} open cells stand cut off from the start outside the unfound secrets`); }
  }

  function webAnchorCheck(out) {
    let webs = 0;
    for (const sd of SEEDS) for (const [mode, f] of D.LOOK_FLOORS) { const m = layFloor(mode, sd, f), reach = D.floorLookOf(m).webAnchor; if (!reach) continue;
      const rockAt = (x, y) => x < 0 || y < 0 || x >= m.W || y >= m.H || m.cells[y * m.W + x] === 0;
      for (const w of m.webs) { webs++; const x = Math.floor(w.x / TILE), y = Math.floor(w.y / TILE); let near = false;
        for (let v = -reach; v <= reach && !near; v++) for (let u = -reach; u <= reach && !near; u++) near = rockAt(x + u, y + v);
        if (!near) out.push(`web anchor ${mode} ${sd}/${f}: a web trap at (${x}, ${y}) hangs over the open floor, past ${reach} cell(s) off the rock`); } }
    if (!webs) out.push('web anchor: no floor of a look with anchored webs laid a web to try');
  }

  // a piece lying flat in the floor (the look's dressing's `flat`) lies at its own size, over no other and under nothing standing
  function flatClearCheck(out) {
    const DGX = root.DGX; let flats = 0;
    for (const sd of SEEDS) for (const [mode, f] of D.LOOK_FLOORS) { const m = layFloor(mode, sd, f), flat = new Set(D.floorLookOf(m).dress.flat || []), tag = `flat pieces ${mode} ${sd}/${f}`;
      const lying = m.decals.filter((d) => flat.has(d.n)), boxes = lying.map((d) => DGX.flatBox(d.n, d.x, d.y));
      const standing = [...m.decor.filter((d) => !d.wall).map((d) => [d.n, DGX.standBox(d.n, d.x, d.y)]), ...(m.chests || []).map((c) => ['a chest', DGX.standBox('chest', c.x, c.y)])];
      lying.forEach((d, i) => { flats++;
        if (d.s !== 1) out.push(`${tag}: ${d.n} at (${d.x}, ${d.y}) shrunk to ${d.s}`);
        for (let j = i + 1; j < lying.length; j++) if (DGX.boxesMeet(boxes[i], boxes[j])) out.push(`${tag}: ${d.n} at (${d.x}, ${d.y}) lies over ${lying[j].n} at (${lying[j].x}, ${lying[j].y})`);
        for (const [n, b] of standing) if (DGX.boxesMeet(boxes[i], b)) out.push(`${tag}: ${d.n} at (${d.x}, ${d.y}) lies under ${n}`); }); }
    if (!flats) out.push('flat pieces: no floor of a look laid a piece flat in the floor to try');
  }

  // a set's row piece marked `backed` (a fence closing a cell) stands with every column under its drawn width shut against the top wall
  function backedRowCheck(out) {
    const depthOf = D.backedRows(), TILE = D.TILE, slack = root.DGX.BACKED_SLACK; let rows = 0;
    if (!depthOf.size) { out.push('backed rows: no set entry is marked backed'); return; }
    for (const sd of SEEDS) for (const [mode, f] of D.LOOK_FLOORS) { const m = layFloor(mode, sd, f), at = (x, y) => m.cells[y * m.W + x];
      for (const d of m.decor.filter((q) => depthOf.has(q.n))) { rows++; const depth = depthOf.get(d.n), y = Math.floor((d.y - 1) / TILE), hw = D.PROP_W[d.n] / 2;
        for (let x = Math.floor((d.x - hw) / TILE); x <= Math.floor((d.x + hw - 1) / TILE); x++) {
          const open = Array.from({ length: depth }, (_, j) => at(x, y - 1 - j)).every((c) => c === 1), shut = Array.from({ length: slack + 1 }, (_, i) => at(x, y - depth - 1 - i)).some((c) => c === 0 || c === undefined);
          if (!open || !shut) { out.push(`backed rows ${mode} ${sd}/${f}: ${d.n} at (${d.x}, ${d.y}) stands loose over column ${x}`); break; } } } }
    if (!rows) out.push('backed rows: no floor of a look laid a backed row piece to try');
  }

  // a dressed look's halls are laid from its set-pieces (data_looks.js dress.sets): every hall of a plan the look dresses names the
  // set-pieces it took, each one of its plan's, none past its most a hall or a floor, and HALLS_SET_LEAST of the halls take one at the
  // least; a set-piece's solid pieces (decor `g`) stand in a hall that took one; the lids (hatches and grates, `lids`) lie only in a
  // hall whose set-pieces lay a lid, all of one painting a hall, no more than the look's most a hall and a floor
  const HALLS_SET_LEAST = 0.9;
  function setPieceCheck(out) { let halls = 0, dressed = 0;
    for (const sd of SEEDS) for (const [mode, f] of D.LOOK_FLOORS) { const m = layFloor(mode, sd, f), L = D.floorLookOf(m), DR = L.dress, tag = `set-pieces ${mode} ${sd}/${f}`;
      if (!DR.sets) continue; const setOf = new Map(D.setPiecesOf(L).map((S) => [S.id, S])), onFloor = new Map(), inBox = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
      const lidNames = new Set(DR.lids.names), lids = m.decals.filter((d) => lidNames.has(d.n)), lidSets = new Set(D.setPiecesOf(L).filter((S) => S.pieces.some((e) => e.lid)).map((S) => S.id));
      for (const r of m.rooms) { if (r.type === 'boss' || r.type === 'shop' || r.type === 'secret' || !D.planEntries(L, r.plan).length) continue; halls++;
        const sets = r.sets || [], inHall = new Map(); if (sets.length) dressed++;
        for (const id of sets) { const S = setOf.get(id); inHall.set(id, (inHall.get(id) || 0) + 1); onFloor.set(id, (onFloor.get(id) || 0) + 1);
          if (!S || !S.plans.includes(r.plan)) out.push(`${tag}: hall ${r.id}, a ${r.plan}, took ${id}, no set-piece of its plan`); }
        for (const [id, n] of inHall) if (setOf.has(id) && n > setOf.get(id).room) out.push(`${tag}: hall ${r.id} took ${id} ${n} times, past its ${setOf.get(id).room}`);
        const mine = lids.filter((d) => inBox(r, Math.floor(d.x / TILE), Math.floor(d.y / TILE)));
        if (new Set(mine.map((d) => d.n)).size > 1) out.push(`${tag}: hall ${r.id} lays lids of ${[...new Set(mine.map((d) => d.n))].join(', ')}, not one painting`);
        if (mine.length > DR.lids.room) out.push(`${tag}: hall ${r.id} lays ${mine.length} lids, past ${DR.lids.room}`);
        if (mine.length && !sets.some((id) => lidSets.has(id))) out.push(`${tag}: hall ${r.id} lays a lid none of its set-pieces lays`); }
      for (const [id, n] of onFloor) if (setOf.has(id) && n > setOf.get(id).floor) out.push(`${tag}: ${id} laid ${n} times, past its ${setOf.get(id).floor} a floor`);
      if (lids.length > DR.lids.floor) out.push(`${tag}: ${lids.length} lids on the floor, past ${DR.lids.floor}`);
      for (const d of m.decor.filter((q) => q.g !== undefined)) if (!((m.rooms[d.r] || {}).sets || []).length) out.push(`${tag}: ${d.n} of a set-piece stands in hall ${d.r}, which took none`); }
    if (!halls) out.push('set-pieces: no floor of a dressed look laid a hall to try');
    else if (dressed / halls < HALLS_SET_LEAST) out.push(`set-pieces: ${dressed} of ${halls} halls took a set-piece, under ${HALLS_SET_LEAST}`);
  }

  // a look that sweeps for its caches lays at least CACHES_LEAST a floor over the seeds (its halls stand a few cells apart, and the
  // random tries alone found room for fewer)
  const CACHES_LEAST = 2.3, CACHE_SEEDS = Array.from({ length: 20 }, (_, i) => i + 1);
  function cacheSweepCheck(out) {
    for (const entry of D.LOOK_ENTRIES.filter((e) => D.FLOOR_LOOKS[e.look].cacheSweep)) { let caches = 0, floors = 0;
      for (const sd of CACHE_SEEDS) for (const [mode, f] of D.LOOK_FLOORS.filter(([mode]) => mode === entry.run)) { caches += layFloor(mode, sd, f).secrets.length; floors++; }
      if (!floors || caches / floors < CACHES_LEAST) out.push(`caches: ${entry.look} lays ${floors ? (caches / floors).toFixed(2) : 'no floor'} a floor, under ${CACHES_LEAST}`); }
  }

  SIMX.checks.add('floorLooksRegistryCheck', registryCheck);
  SIMX.checks.add('floorLooksSetPieceCheck', setPieceCheck, { slow: true });
  SIMX.checks.add('floorLooksCacheSweepCheck', cacheSweepCheck, { slow: true });
  SIMX.checks.add('floorLooksBackedRowCheck', backedRowCheck, { slow: true });
  SIMX.checks.add('floorLooksFlatClearCheck', flatClearCheck, { slow: true });
  SIMX.checks.add('floorLooksWebAnchorCheck', webAnchorCheck, { slow: true });
  SIMX.checks.add('floorLooksFogEdgeCheck', fogEdgeCheck, { slow: true });
  SIMX.checks.add('floorLooksBreaksCheck', breaksCheck, { slow: true });
  SIMX.checks.add('floorLooksFloorsCheck', floorsCheck, { slow: true });
  SIMX.checks.add('floorLooksUnfoundCheck', unfoundCheck, { slow: true });
  SIMX.checks.add('floorLooksMappingCheck', mappingCheck);
  SIMX.checks.add('floorLooksWadeCheck', wadeCheck, { slow: true });
  SIMX.checks.add('floorLooksSlideCheck', slideCheck, { slow: true });
  SIMX.checks.add('floorLooksPitDropCheck', pitDropCheck, { slow: true });
  SIMX.checks.add('floorLooksArrivalCheck', arrivalCheck, { slow: true });
  SIMX.checks.add('floorLooksSeamsCheck', seamsCheck, { slow: true });
  SIMX.checks.add('floorLooksHallRoomCheck', hallRoomCheck, { slow: true });
  SIMX.checks.add('floorLooksPropSizeCheck', propSizeCheck);
  SIMX.checks.add('floorLooksNewRecordCheck', newRecordCheck, { slow: true });
})(typeof window !== 'undefined' ? window : globalThis);
