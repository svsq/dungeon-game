// live/sim_floor.js — a new run and floor: building, floors kept as they were left, arrival, completion, hazards and pyres, rewards and secrets.
// One of the sim's files (ARCHITECTURE.md §4.2): names from earlier files come from SIMX at load, calls into later ones go through SIMX.
(function (root) {
  const SIMX = root.SIMX;
  const {
    BAL, BASES, D, DG, DT, ENEMIES, FROM, K, RUN, STAGE, boxHit, snapCam, dep, dif, eliteK, ev, gearName, itemPower,
    keyOf, mapw, potCount, potion, reveal, rev, rnd, rollAffixes, rollItem, shove, stats, tally, who } = SIMX;
  // ---------------- run & floor ----------------
  function newHero(meta, cls = 'warrior') {
    const up = meta.up || {}, C = D.CLASSES[cls], ab = {}, cd = {};
    for (const a of C.abs) { ab[a.id] = a.unlock <= 1 ? 1 : 0; cd[a.id] = 0; }
    const h = { cls, x: 0, y: 0, vx: 0, vy: 0, face: 1, faceT: -9, back: 0, backT: -9, aim: 0, hp: 1, mp: 1, lvl: 1, xp: 0, pts: 2 * (up.stat || 0), sp: up.skill || 0, perks: {},
      base: Object.assign({}, C.base), gold: 0, eq: {}, bag: new Array(D.bagLen(up)).fill(null), ab,
      cd: Object.assign(cd, { dash: 0, atk: 0 }), atkT: -9, atkA: 0, patkT: -9, patkA: 0, atkClub: null, patkClub: null, atkHit: 0, atkN: 0, castT: -9, castK: '', whirlT: -9, dashT: -9, dashX: 0, dashY: 0,
      hurtT: -9, ifr: 0, shield: 0, shieldT: -9, shieldUntil: 0, poison: 0, burn: 0, burnT: -9, spikeT: -9, dist: 0, gp: 0, deadT: -1, regen: 0, bless: 0 };
    for (const k of D.SLOTS) h.eq[k] = null;
    return h;
  }
  // how a run's hero comes to its first floor, by the `start.kind` of its record (data_runs.js): the campaign's hero has taken every foe,
  // chest and boss of the floors above, in order, so the level and the arms he brings are what the campaign gives
  const gearStrength = (it) => (it.atk || 0) + (it.def || 0);
  // a find goes on the hero when its slot is free or it beats what the slot holds (the worn piece goes to the bag), else to the bag
  function keepOrWear(S, R, it) {
    const h = R.hero, slot = !SIMX.isCons(it) && BASES[it.b] && BASES[it.b].slot, worn = slot && h.eq[slot];
    if (worn && gearStrength(it) > gearStrength(worn)) { h.eq[slot] = null; if (SIMX.wearIfFree(S, R, it)) { SIMX.bagAdd(R, worn); return; } h.eq[slot] = worn; }
    if (!SIMX.wearIfFree(S, R, it)) SIMX.bagAdd(R, it);
  }
  const ARRIVALS = {
    campaign(S, R, N) {
      const above = { ...R, mode: 'campaign' };
      for (let f = 1; f <= (N.offset || 0); f++) {
        const seed = (R.seed * 31 + f * 1013) >>> 0, m = genKept('f', seed, f, { mode: 'campaign', runSeed: R.seed, from: FROM(R), town: 0 });
        above.floor = f; above.rs = seed | 0;
        const depth = STAGE(above, f).depth, takes = [];
        for (const e of m.enemies) { SIMX.gainXp(S, R, SIMX.killXp(e, depth, e.elite ? D.eliteMods(depth)[0] : 0)); if (D.BOSSES[e.type]) takes.push(...SIMX.bossLoot(above, e)); }
        for (const c of m.chests) takes.push(...SIMX.chestLoot(above, c));
        for (const it of takes) { it.id = R.nextId++; keepOrWear(S, R, it); }
      }
    } };
  function newRun(S, mode, seed, o = {}) {
    const R = { mode, seed, diff: S.meta.diff || 'normal', itemBalance: D.ITEM_BAL.version, rs: seed | 0, floor: 1, t: 0, nextId: 1, kills: 0, goldTot: 0, shards: 0, hero: newHero(S.meta, o.cls || S.meta.cls || 'warrior'), cam: [0, 0], camV: [0, 0],
      freeze: 0, trauma: 0, map: null, en: [], proj: [], drops: [], chests: [], pots: [], shrines: [], seen: [], rseen: [], bossDead: 0, won: 0, saveT: 0, msg: null };
    R.log = { v: 1, diff: R.diff, seed, meta: Object.assign({}, S.meta.up), runs: S.meta.runs || 0, fl: [] };
    if (o.name) { R.hero.name = o.name; if (R.log) R.log.name = o.name; }
    if (o.deathMode) { R.deathMode = o.deathMode; if (R.log) R.log.deathMode = o.deathMode; }
    const h = R.hero, C = D.clsOf(h), G = C.grow, KT = D.kitOf(S.meta, C.id), W = KT.weapon, A = C.start.armor; h.kit = KT.id; h.look = D.LOOK_IDS.includes(o.look) ? o.look : D.lookPick(S.meta, C.id); if (KT.power) h.powers = { [KT.power]: 1 }; if (D.STAT_POWER[C.id]) (h.powers = h.powers || {})[D.STAT_POWER[C.id]] = 1;
    const give = (it) => { it.id = R.nextId++; return it; };
    h.eq.weapon = give(Object.assign(rollItem(R, 1, 0, 'weapon'), { b: W, rar: 0, mods: {}, atk: BASES[W].atk }));
    h.eq.armor = give({ b: A, rar: 0, lvl: 1, mods: {}, def: BASES[A].def });
    const gr = (S.meta.up || {}).gear || 0; if (gr) for (const it of [h.eq.weapon, h.eq.armor]) { it.rar = gr; rollAffixes(R, itemPower(it)); }
    h.bag[0] = give(potion('hp_potion', BAL.startHpPot + ((S.meta.up || {}).potion || 0))); if (!C.dead.cons.includes('mp_potion')) h.bag[1] = give(potion('mp_potion', 1));
    // a run that starts deeper hands the hero its levels as points to lay out and its kit (data.js RUNS)
    const N = RUN(R); if (N.lvl > 1) { h.lvl = N.lvl; h.pts += G.pts * (N.lvl - 1); h.sp += G.sp * (N.lvl - 1); for (const a of C.abs) if (a.unlock <= h.lvl) h.ab[a.id] = Math.max(1, h.ab[a.id] || 0); }
    if (N.kit) { const K = N.kit; for (const [b0, rar] of K.gear) { const b = (C.kit || {})[b0] || b0; h.eq[BASES[b].slot] = give(rollAffixes(R, itemPower({ id: 0, b, rar: Math.max(rar, gr), lvl: K.lvl, mods: {} }))); }
      h.bag[0].n += K.hp - BAL.startHpPot; if (h.bag[1]) h.bag[1].n = K.mp; h.gold = K.gold; }
    const arrive = ARRIVALS[N.start && N.start.kind]; if (arrive) arrive(S, R, N);
    const st = stats(h, S.meta); h.hp = st.maxHp; h.mp = C.res === 'rage' ? 0 : st.maxMp;
    if (o.town && mode === 'campaign' && !o.allFree) R.captives = { merchant: { who: 'merchant' }, smith: { who: 'smith' }, enchanter: { who: 'enchanter' } };
    if (o.town) { R.viaTown = 1; h.bag[2] = give(potion('scroll', D.SHOP.townStart.scroll)); }
    if (!o.bare) enterFloor(S, R, o.town ? 0 : 1);   // bare: the hero alone, no floor made (the menu's arch)
    return R;
  }

  // a floor as it is first entered: the map from its seed, its monsters, chests, pots, altars and merchant rolled off the run's
  // RNG; deterministic from R.rs and R.nextId, so a floor kept as a diff (TASKS 1008) is rebuilt and patched, not stored whole
  // a floor is generated anew on each trip home and back (stash and restore, TASKS 1008): the generator is a pure function of its
  // arguments, so a few of its maps are kept and handed out as copies (TASKS 467)
  let GEN = new Map(), genMax = 8;
  // SCENE.QA() lays a few dozen floors over and over for its hundreds of states: it keeps them all while it builds (TASKS 1697), in a
  // cache of its own, so a QA pass mid-game neither evicts the run's floors nor leaves its hundreds behind (PR 56 review)
  let apart = 0; const genApart = (f) => { if (apart) return f(); const g = GEN, n = genMax; GEN = new Map(); genMax = Infinity; apart++; try { return f(); } finally { apart--; GEN = g; genMax = n; } };
  function genKept(kind, seed, f, opts) {
    const key = keyOf(kind, seed, f, JSON.stringify(opts || null)); let m = GEN.get(key);
    if (!m) { m = kind === 't' ? DG.genTown(seed) : DG.genFloor(seed, f, opts); if (GEN.size >= genMax) GEN.delete(GEN.keys().next().value); GEN.set(key, m = structuredClone(m)); }
    return structuredClone(m);
  }
  // a run saved in the town before the mason's yard (TASKS 1151): its map is rebuilt from the run's seed; the townsfolk and the cart start over on it
  function migrateTown(R) { if (!R.map || !R.map.town || R.map.town.yardSolid) return;
    const m = genKept('t', (R.seed * 31) >>> 0), h = R.hero, ok = DG.townWalk(m); m.goo = []; R.map = m; R.folk = null; R.cart = null; R.seen = new Array(m.W * m.H).fill(1);
    if (h && !ok[Math.floor(h.y / D.TILE) * m.W + Math.floor(h.x / D.TILE)]) { h.x = m.spawn.x; h.y = m.spawn.y; h.fx = h.fy = null; } }
  function buildFloor(R, f, gen) {
    R.bossDead = 0;
    const m = f === 0 ? genKept('t', (R.seed * 31) >>> 0) : genKept('f', (R.seed * 31 + f * 1013) >>> 0, f, Object.assign({ mode: R.mode, runSeed: R.seed, from: FROM(R), town: R.viaTown ? 1 : 0 }, gen)); R.town = f === 0 ? 1 : 0; R.folk = f === 0 ? SIMX.folkHere(R, D.folkInit(m.town.npcs)) : null;
    R.map = m; R.arena = null; m.arenaBox = null; R.eggs = []; R.lavaPending = []; R.rocks = []; R.cracks = []; R.en = []; R.proj = []; R.pyres = []; R.fires = []; R.drops = []; R.scorches = []; m.goo = [];
    const stg = STAGE(R, f), d = stg.depth, sc = BAL.hp * dif(R, 'hp') * D.hpAt(d), dc = BAL.dmg * 1.35 * D.dmgAt(d);
    for (const e of m.enemies) { const E = ENEMIES[e.type], guard = e.guard ? stg.guard : e.exit && e.elite ? stg.exit : undefined, gk = (typeof guard === 'object' ? guard.hp : guard) || 1, gd = (typeof guard === 'object' ? guard.dmg : guard) || 1, el = (e.elite && !D.BOSSES[e.type] ? eliteK(e, 'hp') : 1) * gk, bk = (D.BOSSES[e.type] && stg.bossK) || { hp: 1, dmg: 1 };
      R.en.push({ id: R.nextId++, type: e.type, x: e.x, y: e.y, vx: 0, vy: 0, hp: Math.round(E.hp * sc * el * bk.hp), max: Math.round(E.hp * sc * el * bk.hp), dmg: E.dmg * dc * (D.BOSSES[e.type] ? D.dmgAt(d, 1) / D.dmgAt(d) : 1) * (!e.elite ? stg.mob : D.BOSSES[e.type] ? 1.35 : eliteK(e, 'dmg')) * gd * bk.dmg,
        elite: e.elite, guard: e.guard || 0, room: e.room, st: D.BOSSES[e.type] ? 'idle' : E.lurk ? 'lurk' : E.deep ? 'deep' : 'idle', t0: -9, face: rnd(R) < 0.5 ? -1 : 1, aimA: 0, cdT: 0, hitT: -9, deadT: -1, dist: rnd(R) * 50, kbx: 0, kby: 0, burn: 0, burnT: 0, tx: 0, ty: 0, phase: 0, bossVersion: 1, summ: 0, hx: e.x, hy: e.y, seenT: 0, ft: -9 }); }
    for (const e of R.en) if (e.type === 'crab') e.fa = SIMX.faOf(e);
    m.enemies.forEach((e, i) => { if (e.key !== undefined) R.en[i].key = e.key; });
    for (const e of R.en) if (e.elite && !D.BOSSES[e.type]) { e.mods = SIMX.rollMods(R, d, e); if (SIMX.has(e, 'ward')) e.ward = Math.round(e.max * SIMX.MOD.ward.share); }
    // a closed door is a solid cell (5) that blocks sight like rock until it opens
    for (const d of m.doors || []) if (!d.open) mapw.fillCells(m, d.cells, 5);
    R.keys = 0;
    R.shop = !m.shop ? null : SIMX.stockShop(R, d, m.wander ? 'wander' : undefined);
    R.chests = m.chests.map((c) => Object.assign({}, c)); for (const c of R.chests) c.loot = SIMX.chestLoot(R, c); R.pots = m.pots.map((p) => Object.assign({}, p)); R.shrines = m.shrines.map((s) => Object.assign({}, s)); SIMX.eventsBuild(R);
    // a big monster's post can graze a prop: the post is where it can actually stand
    { const sol = SIMX.solids(R); for (const e of R.en) seatFoe(R, e, sol); }
    R.seen = new Array(m.W * m.H).fill(R.town); R.rseen = m.rooms.map(() => R.town);
  }
  // ---------------- floors kept as they were left (TASKS 1008, 1027; R-19) ----------------
  // a run through the town can go back up the stairs or home through a portal and come back: each floor it leaves is kept as the
  // diff of its changing parts against the same floor rebuilt fresh (the RNG and ids it was first built with are in R.memo[f]),
  // the loot on its floor and its explored cells run-length coded; nothing comes back to life
  const FLOOR_KEYS = ['map', 'en', 'chests', 'pots', 'shrines', 'events', 'shop', 'keys', 'bossDead', 'arena', 'eggs'];
  const jclone = (o) => JSON.parse(JSON.stringify(o === undefined ? null : o));
  function fdiff(a, b) {
    if (a === b) return undefined;
    if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
      const p = {}; let n = 0; for (const k of Object.keys(b)) { const d = fdiff(a[k], b[k]); if (d !== undefined) { p[k] = d; n++; } }
      const del = Array.isArray(a) ? [] : Object.keys(a).filter((k) => !(k in b)), len = Array.isArray(a) && a.length !== b.length ? b.length : undefined;
      return n || del.length || len !== undefined ? Object.assign({ p }, del.length ? { d: del } : {}, len !== undefined ? { n: len } : {}) : undefined; }
    return { v: b === undefined ? null : b }; }
  function fpatch(a, d) {
    if ('v' in d) return jclone(d.v);
    for (const [k, q] of Object.entries(d.p)) a[k] = fpatch(a[k], q); for (const k of d.d || []) delete a[k]; if (d.n !== undefined) a.length = d.n; return a; }
  const rle = (a) => { const o = []; for (let i = 0; i < a.length;) { let j = i; while (j < a.length && a[j] === a[i]) j++; o.push(a[i], j - i); i = j; } return o; };
  const unrle = (o) => { const a = []; for (let i = 0; i < o.length; i += 2) for (let k = 0; k < o[i + 1]; k++) a.push(o[i]); return a; };
  function freshFloor(R, f, M, gen = M.gen || undefined) { const keep = Object.assign({}, R), mode = R.mode; R.rs = M.rs; R.nextId = M.id; R.mode = M.mode; R.floor = f;
    try { buildFloor(R, f, gen); return Object.fromEntries(FLOOR_KEYS.map((k) => [k, R[k]])); }
    finally { for (const k of Object.keys(R)) if (!(k in keep)) delete R[k]; Object.assign(R, keep); R.mode = mode; } }
  // the baseline as JSON, taken when a floor is first built or first restored, so that leaving it again does not generate it a third time
  const BASE = new WeakMap(), snapFloor = (o) => JSON.stringify(Object.fromEntries(FLOOR_KEYS.map((k) => [k, o[k]])));
  // the print of a floor's layout as built (review of PR 69): a diff laid without an error over a floor built otherwise would still
  // put its stairs and monsters wrong, so a kept floor whose rebuild has another print is built anew; a floor kept before the print
  // takes the rebuild's
  const mapPrint = (m) => { const s = JSON.stringify(m); let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193); return (h >>> 0).toString(36); };
  // the generator options that lay a floor kept under an older D.GEN_VERSION as it was laid, so its diff still fits; its print (M.mp)
  // tells which. 38: before the dead-end lava bridges went back to lava and the room floors took their own packs, some of its floors
  // laid before the library's shelves kept off the passages too; 39: before the library's shelves stood only against the back wall
  const GEN_LEGACY = { 38: [{ legacyBridges: true, legacyRosters: true, legacyFreeStandingShelves: true }, { legacyBridges: true, legacyRosters: true, legacyLibraryPlacement: true, legacyFreeStandingShelves: true }],
    39: [{ legacyFreeStandingShelves: true }] };
  // the generator's options with the legacy ones taken off, so a floor is laid by this version
  const LEGACY_KEYS = new Set(Object.values(GEN_LEGACY).flat().flatMap(Object.keys));
  const currentGen = (gen) => (gen ? Object.fromEntries(Object.entries(gen).filter(([k]) => !LEGACY_KEYS.has(k))) : gen);
  // a kept floor built as it was laid: by this generator, or by its legacy options for an older one, which the memo then keeps (with the
  // version), so its next build (stashFloor, the next visit) is the old one at once and is never generated twice; null when none fits
  function matchingFloor(R, f, M) {
    if ((M.gv || 1) === D.GEN_VERSION) { const floor = freshFloor(R, f, M); return { floor, print: mapPrint(floor.map) }; }
    for (const o of (M.mp && GEN_LEGACY[M.gv]) || []) { const gen = { ...M.gen, ...o }, floor = freshFloor(R, f, M, gen);
      if (mapPrint(floor.map) === M.mp) { M.gen = gen; M.gv = D.GEN_VERSION; return { floor, print: M.mp }; } }
    return null;
  }
  function stashFloor(R) { const f = R.floor, M = R.memo && R.memo[f]; if (!M || f < 1 || (R.map && R.map.town)) return;
    const fresh = BASE.has(M) ? JSON.parse(BASE.get(M)) : jclone((matchingFloor(R, f, M) || { floor: freshFloor(R, f, M) }).floor), cur = jclone(Object.fromEntries(FLOOR_KEYS.map((k) => [k, R[k]])));
    M.d = fdiff(fresh, cur) || null; M.drops = jclone(R.drops); M.seen = rle(R.seen); M.rseen = R.rseen.slice(); }
  // a floor kept by another generator (an old save): its diff fits a map no longer built, so the floor is built anew and only what
  // can't come back carries over: as many of its monsters stay dead as died there, the nearest the way in first, and a slain
  // boss stays slain with its hall's portal home; the goals of its quests in hand are placed anew; its loot on the floor and what
  // was explored are lost
  function migrateFloor(R, f, M) { const B = freshFloor(R, f, M), P = (M.d && M.d.p) || {}; BASE.set(M, snapFloor(B)); M.mp = mapPrint(B.map);
    const slain = !!(P.bossDead && P.bossDead.v) || (R.slain || []).includes(f), up = B.map.up || B.map.spawn;
    const far = (a, b) => Math.hypot(a.x - up.x, a.y - up.y) - Math.hypot(b.x - up.x, b.y - up.y), spare = new Set();
    // a hunt or a lair in hand keeps a quarry alive, the farthest that fits, however few were left there
    const qr = new Set(SIMX.questRooms({ map: B.map }).map((r) => r.id));
    for (const q of R.quests || []) { const T = q.st === 'taken' && q.f === f && D.QUESTS[q.key].type; if (T !== 'named' && T !== 'room') continue;
      const e = B.en.filter((o) => !spare.has(o) && qr.has(o.room) && (T === 'named' ? SIMX.plainFoe(o) : o.deadT < 0 && counted(o) && !D.BOSSES[o.type])).sort(far).pop(); if (e) spare.add(e); }
    const mobs = B.en.filter((e) => !D.BOSSES[e.type] && !spare.has(e)).sort(far);
    for (const e of mobs.slice(0, oldDead(R, f, M, P.en))) { e.hp = 0; e.deadT = 0; }
    for (const k of FLOOR_KEYS) R[k] = B[k];
    const boss = slain && R.en.find((e) => D.BOSSES[e.type]);
    if (boss) { boss.hp = 0; boss.deadT = 0; R.bossDead = 1; for (const c of R.chests) if (c.sealed) { c.sealed = 0; c.open = 1; c.openT = -9; } R.arena = { active: 0, room: boss.room, t0: 0 }; if (R.viaTown) R.arena.gate = SIMX.bossGate(R, boss); }
    for (const q of R.quests || []) if (q.st === 'taken' && q.f === f && D.QUESTS[q.key].fresh) { q.placed = 0; delete q.lost; delete q.room; delete q.where; }
    M.gv = D.GEN_VERSION; M.d = null; M.drops = []; M.seen = null; M.rseen = null; }
  // how many of an old floor's own monsters died there, from its diff: a floor built with ids from M.id on gives its i-th monster
  // the id M.id + i, so an id skipped among the survivors is a body already cleared away (6 s after death); the summoned (summ) are
  // not its own. Bodies cleared after the last survivor leave no gap: the floor's own kill count and the run's log count them
  function oldDead(R, f, M, d) { if (!d || 'v' in d) return 0; const at = (i, k, z) => { const q = d.p[i]; if (!q) return z; if ('v' in q) return q.v ? q.v[k] : z; return q.p[k] ? q.p[k].v : z; };
    let n = d.n; if (n === undefined) n = Math.max(0, ...Object.keys(d.p).map((i) => +i + 1));
    let own = 0, deadNow = 0, last = -1;
    for (let i = 0; i < n; i++) { if (at(i, 'summ', 0)) continue; own++; if (at(i, 'deadT', -1) >= 0) deadNow++; last = Math.max(last, at(i, 'id', M.id + i) - M.id); }
    const gone = d.n === undefined ? 0 : Math.max(0, last + 1 - own);
    const st = R.stats && R.stats[f], counted = st ? st.kills - ((R.slain || []).includes(f) ? 1 : 0) : 0;
    const logged = ((R.log && R.log.fl) || []).filter((v) => v.f === f).reduce((s, v) => s + Object.entries(v.kills || {}).filter(([k]) => !D.BOSSES[k.split(' ')[0]]).reduce((a, [, c]) => a + c, 0), 0);
    return Math.max(deadNow + gone, counted, logged); }
  function restoreFloor(R, f, M) { const kept = matchingFloor(R, f, M); let old = !kept; if (old) migrateFloor(R, f, M);
    else { const { floor: B, print: mp } = kept, same = !M.mp || M.mp === mp; if (!M.mp) M.mp = mp;
      // a diff that no longer fits the floor built now (TASKS 1917): the floor is built anew as an old generator's is, so the way on is
      // never shut; the explored map stays only on the same layout
      try { if (!same) throw new Error('the floor is built otherwise than it was kept'); if (!BASE.has(M)) BASE.set(M, snapFloor(B)); if (M.d) fpatch(B, M.d); relinkSconces(B.map); for (const k of FLOOR_KEYS) R[k] = B[k]; }
      catch (err) { console.error('restoreFloor', f, 'diff does not fit, floor built anew', err); const seen = M.seen, rseen = M.rseen; BASE.delete(M); migrateFloor(R, f, M);
        if (same) { M.seen = seen; M.rseen = rseen; } old = true; } }
    R.arena = R.arena || null; R.eggs = R.eggs || []; R.lavaPending = []; R.rocks = []; R.cracks = []; R.proj = []; R.pyres = []; R.fires = []; R.scorches = [];
    R.drops = jclone(M.drops || []); R.seen = M.seen ? unrle(M.seen) : new Array(R.map.W * R.map.H).fill(0); R.rseen = M.rseen ? M.rseen.slice() : R.map.rooms.map(() => 0); migrateKept(R, 'restoreFloor'); mapw.touch(R.map); return old; }
  function seatFoe(R, e, sol = SIMX.solids(R), room) { const m = R.map, E = ENEMIES[e.type], r = E.r, x0 = e.x, y0 = e.y, fits = (x, y) => !boxHit(m, x, y, r, true, false) && !sol.some((o) => Math.hypot(x - o.x, (y - o.y) * 1.6) < o.r + r),
      clear = (x, y) => (room === undefined || DG.inRm(m.rooms[room], Math.floor(x / D.TILE), Math.floor(y / D.TILE))) && fits(x, y);
    if (E.ghost || E.deep || E.lake) return; if (E.kind === 'salamander') { e.hx = e.x; e.hy = e.y; return; } shove(m, e, r, true, sol);
    // squeezed between two props, the push only rocks it back and forth: take the nearest spot where it fits
    let ok = clear(e.x, e.y); if (!ok) find: for (let d = 4; d <= 96; d += 4) for (let a = 0; a < 16; a++) { const x = e.x + Math.cos(a * Math.PI / 8) * d, y = e.y + Math.sin(a * Math.PI / 8) * d;
      if (clear(x, y)) { e.x = x; e.y = y; ok = true; break find; } }
    // a quest's foe is pointed at by its room: past the ring its spot is still sought there, never beyond the doorway
    if (!ok && room !== undefined) { const T = D.TILE, rm = m.rooms[room], cells = [];
      for (const [rx, ry, rw, rh] of [[rm.x, rm.y, rm.w, rm.h], ...(rm.wings || [])]) for (let ty = ry; ty < ry + rh; ty++) for (let tx = rx; tx < rx + rw; tx++) cells.push([(tx + 0.5) * T, (ty + 0.5) * T]);
      const far = ([x, y]) => Math.hypot(x - x0, (y - y0) * 1.6);
      [e.x, e.y] = cells.sort((a, b) => far(a) - far(b)).find(([x, y]) => fits(x, y)) || [x0, y0]; }
    e.hx = e.x; e.hy = e.y; }
  function standNear(R, x, y) { const m = R.map, sol = SIMX.solids(R), ok = (px, py) => !boxHit(m, px, py, K.R, false, false) && !sol.some((o) => Math.hypot(px - o.x, (py - o.y) * 1.6) < o.r + K.R);
    if (ok(x, y)) return [x, y]; for (let d = 6; d <= 160; d += 6) for (let a = 0; a < 16; a++) { const px = x + Math.cos(a * Math.PI / 8 + Math.PI / 2) * d, py = y + Math.sin(a * Math.PI / 8 + Math.PI / 2) * d; if (ok(px, py)) return [px, py]; }
    return [x, y]; }
  // a floor that fails to build or restore (TASKS 1993) leaves the run as it was before the step: a half-made one, floor N over the
  // town's map, was saved and loaded back as the town under the floor's name, and the next stash wrote the town into floor N.
  // The run's top-level objects are refilled in place, so a caller's R.hero or R.map in hand stays the run's own. A run with no floor
  // yet (newRun) has nothing to go back to, and its failure is thrown on. Only the packed build (pack.py sets __STATIC__) goes back and
  // tells the player it failed; in the sources, in the checks and in the bots the error goes up with its trace, as a code error must
  // not become a message that a golden run or a bot walks past (TASKS 2066), and nothing is cloned for a step that cannot be undone
  function enterFloor(S, R, f, gen, how = 'down') {
    if (!R.map || !SIMX.release) { goFloor(S, R, f, gen, how); return true; }
    const { memo, ...rest } = R, was = structuredClone(rest), refs = Object.assign({}, rest), kept = memo && Object.entries(memo).map(([k, M]) => [k, M, Object.assign({}, M)]);
    try { goFloor(S, R, f, gen, how); return true; }
    catch (err) { console.error('enterFloor', f, err);
      for (const k of Object.keys(R)) if (k !== 'memo') delete R[k];
      for (const [k, v] of Object.entries(was)) { const o = refs[k];
        if (Array.isArray(o) && Array.isArray(v)) { o.length = 0; o.push(...v); R[k] = o; }
        else if (o && v && typeof o === 'object' && typeof v === 'object' && !Array.isArray(o) && !Array.isArray(v)) { for (const q of Object.keys(o)) delete o[q]; R[k] = Object.assign(o, v); }
        else R[k] = v; }
      if (memo) { for (const k of Object.keys(memo)) if (!kept.some(([q]) => q === k)) delete memo[k];
        for (const [k, M, o] of kept) { for (const q of Object.keys(M)) delete M[q]; memo[k] = Object.assign(M, o); } R.memo = memo; } else delete R.memo;
      S.floorFails = (S.floorFails || 0) + 1; R.msg = { s: f ? TXT('sim_floor.enterFail', { floor: f }) : TXT('sim_floor.enterFail.town'), t: S.t, d: 4 };
      return false; } }
  // a save made in that half-made state (TASKS 1993): back to the town with its portal to the floor, and every kept floor whose diff
  // holds the town's map built anew, with its dead as an old generator's floor keeps them. The map in hand is already the town's, so
  // the portal is put back even if the town's own arrival fails; it has no spot on the floor, and the hero comes out by the stairs up
  function mendRun(S, R) { if (!R || !R.viaTown || !(R.floor > 0) || !R.map || !R.map.town) return false; const f = R.floor, from = R.portal && R.portal.from;
    for (const M of Object.values(R.memo || {})) { const p = M.d && M.d.p && M.d.p.map && M.d.p.map.p; if (!p || !p.town) continue; M.gv = -1; M.d = { p: { en: { p: {}, n: 0 } } }; M.drops = []; M.seen = null; M.rseen = null; }
    R.floor = 0; R.town = 1; R.portal = null;
    const ok = enterFloor(S, R, 0, undefined, 'portal'); R.portal = from ? { f, from } : { f };
    if (ok) R.msg = { s: TXT('sim_floor.mended', { floor: f }), t: S.t, d: 5 }; return ok; }
  function goFloor(S, R, f, gen, how) {
    if (R.map && R.events) SIMX.eventsLeave(S, R);
    if (R.map && R.viaTown) stashFloor(R);
    if (R.map && R.town && R.shop) R.townShop = R.shop;
    R.htraps = [];   // (a set trap stays where it was set: kept, it sprang on the new floor at the old floor's spot, PR 36 review)
    R.floor = f; if (f > 0) R.deepest = Math.max(R.deepest || 0, f); R.propHit = {};   // only the last floor's boss opens the way out: a save from when the 8th was the last carries the lord's
    if (R.log) R.log.fl.push({ f, bag: potCount(R.hero), eq: Object.fromEntries(Object.entries(R.hero.eq).filter(([, it]) => it).map(([k, it]) => [k, gearName(it)])), perks: Object.assign({}, R.hero.perks), time: 0, lvlIn: R.hero.lvl, lvl: R.hero.lvl, xp: 0, minHp: 1, minMp: 1, kills: {}, dmg: {}, hits: {}, pot: {}, ab: {}, gold: 0, buy: 0, sell: 0, buys: [] });
    const M = f > 0 && R.memo && R.memo[f];
    if (M) { const mig = restoreFloor(R, f, M); SIMX.dropMarks(R, M); R.town = 0; R.folk = null; SIMX.regate(R); if (mig) SIMX.questPlace(S, R); }
    else { if (f > 0 && R.viaTown) (R.memo = R.memo || {})[f] = { rs: R.rs, id: R.nextId, mode: R.mode, gen: gen || null, gv: D.GEN_VERSION }; buildFloor(R, f, gen); if (f > 0 && R.viaTown) { BASE.set(R.memo[f], snapFloor(R)); R.memo[f].mp = mapPrint(R.map); SIMX.questPlace(S, R); } }
    if (f > 0) SIMX.captivePlace(S, R);
    if (f > 0) SIMX.notePlace(S, R);
    if (f > 0) SIMX.nameElites(R);
    // the town's shelf (TASKS 1010) is stocked once a run and again after each boss slain, for the deepest floor reached by then, so
    // going back and forth is no free re-roll; the buy-back row goes on across a restock
    // the offers (and in buildFloor the townsfolk) are made on arrival, not on first ask: the HUD asks too, and a render must not
    // write the state (TASKS 1025)
    if (f === 0) { const asked = R.offerB !== undefined, o0 = (R.offers || []).length; SIMX.dealOffers(R); R.newOffers = asked && R.offers.length > o0 ? 1 : 0; R.away = (R.deepest || 0) - (R.townDeep || 0); R.townDeep = R.deepest || 0;
      const bn = R.bossN || 0, old = R.townShop; R.townShop = null;
      if (old && (old.boss || 0) === bn) { R.shop = old; if ((old.at || 0) < (R.deepest || 0)) { SIMX.restock(R, R.shop, SIMX.tradeDepth(R)); R.shop.at = R.deepest; } }
      else { R.shop = SIMX.stockShop(R, SIMX.tradeDepth(R), 'town'); R.shop.at = R.deepest || 0; R.shop.boss = bn; if (old) R.shop.back = old.back; } }
    const m = R.map;
    R.stats = R.stats || {}; if (!M || !R.stats[f]) R.stats[f] = floorStat(R);
    arrive(S, R, how); R.arrived = M ? '' : how; R.enteredT = S.t;
    // the map's legend opens by itself once a run for the town's and once for a floor's, not on every floor (TASKS 1887 и)
    { const lk = R.town ? 't' : 'f'; R.legAuto = !(R.legKnown || '').includes(lk) ? 1 : 0; if (R.legAuto) R.legKnown = (R.legKnown || '') + lk; }
    ev(S, { k: 'floor', x: R.hero.x, y: R.hero.y, f });
    S.saveN++;
  }
  function arrive(S, R, how) { const m = R.map, h = R.hero; let [hx, hy] = [m.spawn.x, m.spawn.y];
    // up from below the campaign's last floor: by its own stairs on (TASKS 514), not its portal out
    if (how === 'up') { const st = m.down || m.exit; [hx, hy] = standNear(R, st.x, st.y + 46); }
    // (in the magma wall he steps out a cell lower and aside, TASKS 1930: straight below the opening he hid its steps)
    else if (how === 'down' && m.up) [hx, hy] = standNear(R, ...DG.arrivalAt(m.up, m.biome));
    // through the town's ring to a boss's hall (TASKS 2104): out by the hall's portal home, whether its boss is slain yet or not
    else if (how === 'boss') { const g = SIMX.hallGate(R) || m.up || m.spawn; [hx, hy] = standNear(R, g.x, g.y + 40); }
    else if (how === 'portal') { const P = m.town ? m.town.svc.portal : R.portal && R.portal.x !== undefined ? R.portal : m.up || m.spawn; [hx, hy] = standNear(R, P.x, P.y + (m.town || P !== R.portal ? 40 : 0)); }
    h.x = hx; h.y = hy; h.fx = h.fy = null; h.vx = h.vy = 0; if (!(h.blessTo >= R.floor)) h.bless = h.blessTo = 0; SIMX.eventsArrive(R); h.pull = null; h.read = null; h.volleyT = null;
    // up the stairs or through a portal he may come out by a floor's guard: a second to see where he is
    if (how !== 'down') h.ifr = Math.max(h.ifr || 0, S.t + 1);
    R.zoom = S.meta.zoom; snapCam(R);
    // (the floor's name gone by 2 s, TASKS 1054: at 3.5 s its ghost still lay over the way ahead)
    reveal(R, 1); R.msg = R.town && R.newOffers ? { s: TXT('sim_floor.newOffers'), t: S.t, d: 3.5 } : { s: D.placeName(R.floor, R.mode, R.seed, FROM(R), m), t: S.t, d: 2 }; R.newOffers = 0;
    const ch = how !== 'up' && (D.runOf(R.mode).chapters || []).find((c) => c.from === R.floor);
    if (ch && !(R.chapSeen || {})[R.floor]) { (R.chapSeen ||= {})[R.floor] = 1; const chapter = D.RUNS[ch.run].name; Object.assign(R.msg, { s: R.msg.s.replace(' — ' + chapter, ''), chapter, d: 4.5 }); }
  }
  // a run picked up on its arrival at a floor first built there (the bot's checkpoints, TASKS 467): the floor is built again by this
  // version of the game from the RNG and ids it was first built with, so a change to the deep floors is measured without playing
  // the floors before them again
  function rebuildArrival(S) { const R = S.run, f = R.floor, M = R.memo && R.memo[f]; if (!M || !R.arrived) return false;
    R.rs = M.rs; R.nextId = M.id; M.gv = D.GEN_VERSION; M.gen = currentGen(M.gen); buildFloor(R, f, M.gen || undefined); BASE.set(M, snapFloor(R)); M.mp = mapPrint(R.map);
    for (const q of R.quests || []) if (q.st === 'taken' && q.f === f && D.QUESTS[q.key].fresh) { q.placed = 0; delete q.lost; delete q.room; delete q.where; }
    SIMX.questPlace(S, R); R.stats[f] = floorStat(R); arrive(S, R, R.arrived); return true; }

  // ---------------- completion: per floor, monsters (not summoned ones), loot, secrets ----------------
  // loot is items picked up out of all the items the floor has put out (its chests' contents from the start, then every drop as
  // it falls); a drop counts when first picked up, and an item thrown away or sold stays counted, while picking it up again
  // never counts twice (a thrown item is not a loot drop)
  // the eel (TASKS 310) is no part of the count either: it comes up when it pleases, and a hall would wait on it
  const counted = (e) => !e.summ && (!ENEMIES[e.type].deep || !!D.BOSSES[e.type]);
  function floorStat(R) { const m = R.map;
    return { foes: R.en.filter(counted).length, kills: R.en.filter((e) => counted(e) && e.deadT >= 0).length,
      lootN: R.chests.reduce((n, c) => n + (c.loot ? c.loot.length : 0), 0) + R.drops.filter((d) => d.loot).length, loot: 0,
      secN: (m.secrets || []).length, sec: (m.secrets || []).filter((q) => q.open).length }; }
  const fstat = (R) => R.stats[R.floor];
  // a run saved before its floor's count was kept gets it here, in a step, never in a read
  const fillStats = (R) => { R.stats = R.stats || {}; return R.stats[R.floor] || (R.stats[R.floor] = floorStat(R)); };
  const mendCounts = (R) => { if (!R.map) return; fillStats(R); if (R.floor === 0) SIMX.dealOffers(R); };
  // totals over the given floors' stats; a category with nothing in it is left out of the average, never counted as 0%
  function completion(list) {
    const T = { floors: list.length, foes: 0, kills: 0, lootN: 0, loot: 0, secN: 0, sec: 0 };
    for (const f of list) for (const k in T) if (k !== 'floors') T[k] += f[k] || 0;
    const parts = [[T.kills, T.foes], [T.loot, T.lootN], [T.sec, T.secN]].filter(([, n]) => n > 0);
    T.pct = parts.length ? parts.reduce((a, [k, n]) => a + Math.min(1, k / n), 0) / parts.length : 0;
    return T;
  }
  // passed (TASKS 1863 и): the floors left behind on the way down, the deepest one only with the run won; a death on the 1st is 0
  const runCompletion = (R, how) => { const E = Object.entries(R.stats || {}).filter(([f]) => f !== '0'), top = Math.max(0, ...E.map(([f]) => +f)), T = completion(E.map(([, v]) => v));
    T.passed = E.filter(([f]) => +f < top || how === 'win').length; return T; };
  function completionHints(R) {
    const f = (R.stats || {})[R.floor]; if (!f) return [];
    const near = (k, n) => f[n] > 0 && f[k] < f[n] && f[k] / f[n] >= 0.85, out = [];
    const put = (o, kind) => { if (!hidden(R.map, o)) out.push({ x: o.x, y: o.y, kind }); };
    // a quest's named foe and marked room have their own mark on the map (TASKS 1021): no second one
    const qr = new Set((R.quests || []).filter((q) => q.st === 'taken' && q.f === R.floor && q.room !== undefined).map((q) => q.room));
    if (near('kills', 'foes')) for (const e of R.en) if (counted(e) && e.deadT < 0 && !e.quest && !qr.has(e.room)) put(e, 'foe');
    if (near('loot', 'lootN')) {
      for (const c of R.chests) if (!c.open && c.loot && c.loot.length) put(c, 'loot');
      for (const d of R.drops) if (d.loot && !d.got && d.kind === 'item') put(d, 'loot');
    }
    return out;
  }
  // the magma caves' hazards (TASKS 406, data.js HAZ): each on its own clock; the warning and the burst are events (the scene's
  // ring, glow and shadow are drawn from the clock itself), the burst hurts everyone in its ring once a cycle, monsters too: lure
  // them onto a vent. The hero's hit is a share of his health past armour, as spikes, and a dash leaps it
  // a gate saved before its axis was kept (a run continued from dev's save, its live map never rebuilt): the row's vents lie across
  // the passage, so the way through runs across the row; a lone vent takes the axis the hero comes along
  function gateAxis(m, z, h) {
    const row = m.hazards.filter((o) => o.gate && o.ph === z.ph && o !== z), dx = row.length ? Math.abs(row[0].x - z.x) : Math.abs(h.vx) || Math.abs(h.x - z.x), dy = row.length ? Math.abs(row[0].y - z.y) : Math.abs(h.vy) || Math.abs(h.y - z.y);
    for (const o of [z, ...row]) { o.ax = row.length ? +(dx < dy) : +(dx >= dy); o.ay = 1 - o.ax; } }
  function stepHazards(S, R) {
    const m = R.map, h = R.hero, t = S.t, dashing = t - h.dashT < BAL.dodge.t;
    m.hazards.forEach((z, i) => { const H = D.HAZ[z.k], c = D.hazClock(z, t), c0 = D.hazClock(z, t - DT), n = Math.floor(D.hazCycle(z, t)), tag = R.floor + ':' + (z.gate ? 'g' + z.ph : i);
      if (c0 < z.per - H.warn && c >= z.per - H.warn) ev(S, { k: 'hazwarn', x: z.x, y: z.y, h: z.k, i });
      if (c < c0) { ev(S, { k: z.k === 'vent' ? 'erupt' : z.k === 'surge' ? 'surge' : 'rockfall', x: z.x, y: z.y, i }); if (Math.hypot(h.x - z.x, h.y - z.y) < 420 || (z.k === 'surge' && D.hazIn(z, h.x, h.y))) R.trauma = Math.min(1, R.trauma + (z.k === 'vent' ? 0.25 : z.k === 'surge' ? 0.2 : 0.15)); }
      if (c >= H.burst) return;
      if (h.hp > 0 && D.hazIn(z, h.x, h.y) && !dashing && (h.haz || (h.haz = {}))[tag] !== n) { h.haz[tag] = n;
        // a gate costs time, not health (TASKS 1710, the player's decision on 1645): thrown back the way he came and stunned a moment
        if (z.gate && z.ax === undefined) gateAxis(m, z, h);
        if (z.gate) { const G = H.gate, along = h.vx * z.ax + h.vy * z.ay, s = Math.abs(along) > 20 ? -Math.sign(along) : Math.sign((h.x - z.x) * z.ax + (h.y - z.y) * z.ay) || -1;
          h.stag = { t0: t, t: t + G.stun, vx: s * z.ax * 2 * G.kb / G.stun, vy: s * z.ay * 2 * G.kb / G.stun }; }
        SIMX.hurtHero(S, R, SIMX.heroSt(S).maxHp * H.hp * (z.gate ? H.gate.hp : 1), z.k === 'surge' ? h.x : z.x, (z.k === 'surge' ? h.y : z.y) - 10, 'spike', z.k === 'vent' ? 'vent' : z.k === 'surge' ? 'surge' : 'rock');
        if (H.burn && h.hp > 0) { if (h.burn <= t) { h.burnT = t - 0.5; ev(S, { k: 'ignite', x: h.x, y: h.y }); } h.burn = Math.max(h.burn, t + H.burn); } }
      for (const e of R.en) if (e.deadT < 0 && !ENEMIES[e.type].ghost && !D.BOSSES[e.type] && D.hazIn(z, e.x, e.y) && (e.haz || (e.haz = {}))[tag] !== n) { e.haz[tag] = n;
        SIMX.hitEnemy(S, R, e, Math.round(H.mon * (1 + 0.2 * (dep(R) - 1))), false, z.x, z.y, H.kb, H.burn ? 'fire' : undefined); } });
  }
  // a fire priest's ring (TASKS 410): it glows over its warning, then the pillar of fire stands for its burst and hurts a hero within
  // it once; it cares for no one else
  function stepPyres(S, R) { const h = R.hero, t = S.t, P = ENEMIES.fire_priest.pyre;
    for (const p of R.pyres) { const u = t - p.t0; if (u < P.warn) continue;
      if (!p.lit) { p.lit = 1; ev(S, { k: 'pillar', x: p.x, y: p.y, r: P.r, id: p.id }); R.trauma = Math.min(1, R.trauma + 0.15); }
      if (!p.hit && h.deadT < 0 && Math.hypot(h.x - p.x, (h.y - p.y) / P.ry) < P.r) { p.hit = 1; SIMX.hurtHero(S, R, p.dmg, p.x, p.y - 10, 'fire', p.who + ' pillar', R.en.find((o) => o.id === p.src)); } }
    R.pyres = R.pyres.filter((p) => t - p.t0 < P.warn + P.burst); }
  // a fire priest's cast: a ring under the hero, or (kin) fire on the weapons of the allies nearest it
  function pyre(S, R, e, E) { e.kinS = 0; const h = R.hero, p = { id: R.nextId++, src: e.id, who: who(e), x: h.x, y: h.y, t0: S.t, dmg: e.dmg * E.pyre.dmg * eliteK(e, 'bolt') };
    (R.pyres = R.pyres || []).push(p); ev(S, { k: 'pyre', x: p.x, y: p.y, r: E.pyre.r, d: E.pyre.warn, id: p.id, src: e.id }); }
  const kinOf = (R, e, E) => R.en.filter((o) => o !== e && o.deadT < 0 && !o.summ && !D.BOSSES[o.type] && E.kindle.kinds.includes(ENEMIES[o.type].kind) && o.st !== 'idle' && o.st !== 'lurk'
    && Math.hypot(o.x - e.x, o.y - e.y) < E.kindle.r).sort((a, b) => Math.hypot(a.x - e.x, a.y - e.y) - Math.hypot(b.x - e.x, b.y - e.y)).slice(0, E.kindle.n);
  function kindle(S, R, e, E) { const K = E.kindle, to = kinOf(R, e, E); e.kin = 0; e.kinS = 1; e.kinT = S.t + K.every;
    for (const o of to) o.fireT = S.t + K.t; ev(S, { k: 'kindle', x: e.x, y: e.y - 44, id: e.id, to: to.map((o) => o.id) }); }

  // ---------------- the magma golem (TASKS 409) ----------------
  const crustOf = (e, E) => e.crust ?? E.crust.n;
  function golemCrust(S, R, e, E, d) { const C = E.crust, t = S.t, n = crustOf(e, E);
    if (n >= C.n || t - (e.blowT ?? -9) < C.calm || d < C.far) { e.growT = t; return; }
    if (t - (e.growT ?? t) >= C.regrow) { e.crust = n + 1; e.growT = t; (e.plateG = e.plateG || {})[e.crust] = t; ev(S, { k: 'regrow', x: e.x, y: e.y - E.h * 0.55, id: e.id, n: e.crust }); } }
  // a save or a journal from before TASKS 1145 still holds the Russian words: the oldSrc texts must stay as they are in every language
  const srcIs = (src, code, old) => src.endsWith(' ' + code) || src.endsWith(' ' + old);
  function damageName(src) {
    const type = String(src || '').split(' ')[0], E = ENEMIES[type];
    if (E) return E.name + (src.includes(' elite') || src.includes(TXT('sim_floor.oldSrc.elite')) ? TXT('sim_floor.damageName.2') : '') + (srcIs(src, 'bolt', TXT('sim_floor.oldSrc.bolt')) ? TXT('sim_floor.damageName.4') : srcIs(src, 'blast', TXT('sim_floor.oldSrc.blast')) ? TXT('sim_floor.damageName.6') : srcIs(src, 'pillar', TXT('sim_floor.oldSrc.pillar')) ? TXT('sim_floor.damageName.8') : '');
    return ({ spike: TXT('sim_floor.damageName.spike'), lava: TXT('sim_floor.damageName.lava'), burn: TXT('sim_floor.damageName.burn'), poison: TXT('sim_floor.damageName.poison'), fire: TXT('sim_floor.damageName.fire'), vent: TXT('sim_floor.damageName.vent'), rock: TXT('sim_floor.damageName.rock'), surge: TXT('sim_floor.damageName.surge') })[src] || TXT('sim_floor.damageName.9');
  }
  // the end-of-run reward: gold brought back and a win. Thoroughness is paid on the floor itself, 10 shards for each of its kills,
  // loot and secrets at 100 % and 1 per secret found (TASKS 175); with the elites and the boss a thorough win brings ~120 shards,
  // so the altar's 1395 take some 20 runs
  const REWARD = { goldPer: 500, win: 30, full: 10, secret: 1 };
  function runReward(R, how) {
    // the gold of a campaign won on the way down was paid at the stairs (descend): only the gold since counts at the end, and its
    // win is not paid again when the run is ended alive later (TASKS 1148)
    const C = runCompletion(R, how), base = Math.floor((R.goldTot - (R.goldBanked || 0)) / REWARD.goldPer) + (how === 'win' && !R.campaignWon ? REWARD.win : 0);
    return { base, bonus: 0, cap: 0, C };
  }
  const FULL = [['kills', 'foes', TXT('FULL')], ['loot', 'lootN', TXT('FULL.2')], ['sec', 'secN', TXT('FULL.3')]];
  function giveShards(S, R, n, x, y, s) { R.shards += n; S.meta.shards += n; tally(S, R, 'shards', n); ev(S, { k: 'shard', x, y, n, floor: R.floor, s }); }
  // a floor's kills, loot or secrets brought to 100 % pay once, on the spot
  function checkFull(S, R) { const f = fstat(R), h = R.hero; f.full = f.full || {};
    if (!R.town) for (const [k, n, s] of FULL) if (!f.full[k] && f[n] > 0 && f[k] >= f[n]) { f.full[k] = 1; giveShards(S, R, REWARD.full, h.x, h.y, TXT('sim_floor.checkFull', { s, full: REWARD.full })); }
    markStairs(R, f); }
  // half the floor's foes slain shows the way on (TASKS 1808, 388): a patch of the fog round the stairs lifts, so the minimap's
  // stairs and the stairs themselves show through the dark; done in the fog, not the HUD, so it reads on the map and in the world alike
  const STAIRS = { share: 0.5, r: 2 };
  function markStairs(R, f) { const m = R.map, q = m.exit; if (f.stairs || R.town || !q || !(f.foes > 0) || f.kills < f.foes * STAIRS.share) return; f.stairs = 1;
    const hid = secretMask(m); for (let y = q.ty - STAIRS.r; y <= q.ty + STAIRS.r; y++) for (let x = q.tx - STAIRS.r; x <= q.tx + STAIRS.r; x++) if (x >= 0 && y >= 0 && x < m.W && y < m.H && !hid.has(y * m.W + x)) R.seen[y * m.W + x] = 1; }

  // cells of the secret rooms not found yet (the room, its passage and the fake wall): render and minimap show them as rock
  const MASK = { rev: 0, set: null };
  // a cache saved before the walls stopped breaking (TASKS 1691): a flagstone in front of it, so it stays openable; a statue saved
  // with its slide as a distance in px takes this branch's side and cell count
  // a false bookcase is broken now, not moved (TASKS 1852): one saved open, on its hinge (0.3.0) or slid along the wall (a build of
  // 1851), lies in planks at its own place, its cell free; a shut one stands there whole, to be broken
  function shelfLoad(R, q) { const TILE = D.TILE, m = R.map, i = m.secrets.indexOf(q), d = m.decor.find((o) => o.secret === i && o.n === 'bookshelf'); delete q.hinge; delete q.held; if (!d) { delete q.slide; return; }
    const k0 = Math.floor(d.y / TILE) * m.W + Math.floor(q.x / TILE), k1 = q.slide ? k0 + q.slide.s * q.slide.n : k0; delete q.slide; d.x = q.x;
    mapw.blockDrop(m, k0, k1); if (q.open) { d.solid = 0; d.broken = 1; d.brokeT = -9; } else { d.solid = 1; delete d.broken; delete d.brokeT; mapw.blockPush(m, k0); } }
  // (TASKS 1944) a floor laid before GEN_VERSION 24 may hold a lava arch with no legs on the crust, which the scene drew as an arch
  // over dry floor: the floor in play lies in the save, not in the memo the version rebuilds, so it is turned to slabs as the
  // generator turns it now (dungeon_fill.js, PR 64 review)
  function mendArches(R) { const m = R && R.map; if (!m || !m.crossings || !m.cells) return; for (const c of m.crossings) if (c.kind === 'arch' && c.lava && !DG.archLegs(m, c)) c.kind = 'slabs'; }
  // (TASKS 2063) a floor in play saved before its torches had ids holds its sconce by place in the list, which a cut had moved: the sconce is the torch that
  // carries the secret's own number, as the generator laid it
  const relinkSconce = (m, q, i) => { if (!q.trig || q.trig.k !== 'sconce') return; const t = m.torches.find((o) => o.lever === i); if (!t) throw new Error(`secret ${i} holds a sconce that no torch carries`); q.trig.t = DG.linkId(m.torches, t); };
  const relinkSconces = (m) => (m.secrets || []).forEach((q, i) => relinkSconce(m, q, i));
  function migrateSecrets(R) { const m = R && R.map; if (!m) return; for (const q of m.secrets || []) { delete q.hp; if (typeof q.slide === 'number') q.slide = { s: Math.sign(q.slide), n: Math.round(Math.abs(q.slide) / D.TILE) }; if (q.kind === 'shelf') shelfLoad(R, q); if (q.kind && q.kind !== 'crack') continue; const [x, y] = q.front[1]; q.kind = 'lever'; q.trig = { k: 'plate', x: (x + 0.5) * D.TILE, y: (y + 0.5) * D.TILE, cx: x, cy: y }; } relinkSconces(m); }
  const migrateKept = (R, where) => { try { migrateSecrets(R); } catch (err) { console.error(`${where}: a run keeps a secret it cannot link`, err); } };
  // a shut secret's cells, its room and its way, and the open nooks only its cells lead to: unfound, all of it is rock
  function secretMask(m) { const key = rev(m);
    if (MASK.rev === key) return MASK.set; const set = new Set();
    for (const q of m.secrets || []) { if (q.open) continue; const r = m.rooms[q.room];
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) set.add(y * m.W + x);
      for (const k of q.hide) set.add(k); }
    for (const k of nooksBehind(m, set)) set.add(k);
    MASK.rev = key; MASK.set = set; return set; }
  const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // the cells `open` reaches from `seeds` over its sides, each marked in `reached` (the seeds by the caller)
  const spread = (W, seeds, open, reached) => { for (let i = 0; i < seeds.length; i++) { const x = seeds[i] % W, y = Math.floor(seeds[i] / W);
    for (const [dx, dy] of NEIGHBOURS) { const n = (y + dy) * W + x + dx; if (open(x + dx, y + dy) && !reached[n]) { reached[n] = 1; seeds.push(n); } } } return seeds; };
  // the open cells cut off from the floor's start by `shut` that touch it
  function nooksBehind(m, shut) { const W = m.W, start = m.rooms && m.rooms[m.start]; if (!shut.size || !start) return [];
    const open = (x, y) => x >= 0 && y >= 0 && x < W && y < m.H && m.cells[y * W + x] !== 0 && m.cells[y * W + x] !== 4 && !shut.has(y * W + x);
    const reached = new Uint8Array(W * m.H), from = [];
    for (let y = start.y; y < start.y + start.h; y++) for (let x = start.x; x < start.x + start.w; x++) if (open(x, y)) { reached[y * W + x] = 1; from.push(y * W + x); }
    spread(W, from, open, reached); const nooks = [];
    for (const k of shut) for (const [dx, dy] of NEIGHBOURS) { const x = k % W + dx, y = Math.floor(k / W) + dy, n = y * W + x;
      if (open(x, y) && !reached[n]) { reached[n] = 1; nooks.push(...spread(W, [n], open, reached)); } }
    return nooks; }
  // the minimap's sheet: the floor's open cells and a wall round them, so it holds no band of blank rock (TASKS 1759); an unfound
  // secret room is rock here too, or the cut's edge would give it away. Only the cells seen so far count (review of PR 57): a sheet
  // cut to the whole floor told its size before a step was taken. It grows by whole blocks of cells from a smallest size round the
  // floor's start, so it keeps still while the hero walks and changes only as he goes past its edge. The town is seen whole
  const CUT = { key: '', r: null }, CUT_Q = 4, CUT_MIN = [30, 20];
  function mapCut(R) { const m = R.map, n = R.seen.reduce((a, b) => a + (b ? 1 : 0), 0), key = rev(m) + ':' + n;
    if (CUT.key === key) return CUT.r;
    const hid = secretMask(m), st = !m.town && m.rooms && m.rooms[m.start]; let x0 = m.W, y0 = m.H, x1 = -1, y1 = -1;
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { const i = y * m.W + x, c = hid.has(i) ? 0 : SIMX.cell(m, x, y);
      if ((c === 1 || c === 3 || c === 5 || c === 6) && (R.seen[i] || !st)) { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } }
    if (st) { const q = (v) => Math.floor(v / CUT_Q) * CUT_Q, lo = (a, n0, len) => Math.max(0, Math.min(len - n0, a - n0 / 2)), mx0 = lo(st.cx, CUT_MIN[0], m.W), my0 = lo(st.cy, CUT_MIN[1], m.H);
      x0 = q(Math.min(x0 - 1, mx0)); y0 = q(Math.min(y0 - 1, my0)); x1 = q(Math.max(x1 + 1, mx0 + CUT_MIN[0] - 1)) + CUT_Q - 1; y1 = q(Math.max(y1 + 1, my0 + CUT_MIN[1] - 1)) + CUT_Q - 1; }
    else if (x1 < 0) { x0 = y0 = 0; x1 = m.W - 1; y1 = m.H - 1; }
    else { x0--; y0--; x1++; y1++; }
    x0 = Math.max(0, x0); y0 = Math.max(0, y0); x1 = Math.min(m.W - 1, x1); y1 = Math.min(m.H - 1, y1);
    CUT.key = key; CUT.r = { x: x0, y: y0, w: x1 - x0 + 1, h: y1 - y0 + 1 }; return CUT.r; }
  const hidden = (m, o) => o.sec !== undefined && !!m.secrets && !m.secrets[o.sec].open;

  Object.assign(SIMX, {
    release: false, migrateTown, newRun, genApart, standNear, seatFoe, enterFloor, mendRun, rebuildArrival, counted, floorStat, fstat, fillStats, mendCounts, completion, runCompletion, completionHints, stepHazards,
    stepPyres, pyre, kinOf, kindle, crustOf, golemCrust, damageName, REWARD, runReward, giveShards, checkFull, markStairs, secretMask, mapCut, hidden, migrateSecrets, migrateKept, mendArches });
})(typeof window !== 'undefined' ? window : globalThis);
