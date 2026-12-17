// live/sim_world.js — actions on the world: potions, items, abilities, props, secrets, doors, levers, chests, webs, ambushes.
// One of the sim's files (ARCHITECTURE.md §4.2): names from earlier files come from SIMX at load, calls into later ones go through SIMX.
(function (root) {
  const SIMX = root.SIMX;
  const {
    BAL, BASES, CONSUMABLES, D, DG, DROP_REST, ENEMIES, K, LOOT, POT, REWARD, STAGE, TILE, angDiff, behindProp, cell, checkFull,
    dep, dif, doorLock, drop, enterFloor, ev, fstat, gearName, gift, giveShards, hand, heroHit, heroRoll, heroSt, hidden, isCons, losClear, nearOnSegment, pick,
    mapw, potion, propBoxes, ri, rnd, rollItem, secretMask, under } = SIMX;
  // ---------------- actions ----------------
  function usePotion(S, R, b) {
    const h = R.hero, i = h.bag.findIndex((it) => it && it.b === b); if (i < 0) { ev(S, { k: 'nope', x: h.x, y: h.y, s: b === 'hp_potion' ? TXT('sim_world.usePotion.s') : TXT('sim_world.usePotion.s.2') }); return; }
    const st = heroSt(S), it = h.bag[i];
    if (b === 'mp_potion' && D.clsOf(h).res === 'rage') { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_world.usePotion.rage') }); return; }
    // a full pool keeps the potion (TASKS 1881); with a power on the drink a second press within a second drinks it for the power.
    // The first press is marked on the session, not the hero, so a save carries no stale mark of it
    const hp = b === 'hp_potion', full = hp ? h.hp >= st.maxHp : h.mp >= st.maxMp;
    if (full) { const ask = S.potAsk && S.potAsk.b === b && S.t - S.potAsk.t <= 1;
      if (!SIMX.drinkFires(S, R)) { ev(S, { k: 'nope', x: h.x, y: h.y, s: hp ? TXT('sim_world.usePotion.full') : TXT('sim_world.usePotion.full.2') }); return; }
      if (!ask) { S.potAsk = { b, t: S.t }; ev(S, { k: 'nope', x: h.x, y: h.y, s: hp ? TXT('sim_world.usePotion.again') : TXT('sim_world.usePotion.again.2') }); return; } }
    S.potAsk = null;
    const brew = 1 + gift(h, 'thrift') / 100;
    if (b === 'hp_potion') h.hp = Math.min(st.maxHp, h.hp + st.maxHp * CONSUMABLES.hp_potion.heal * brew); else h.mp = Math.min(st.maxMp, h.mp + st.maxMp * CONSUMABLES.mp_potion.mana * brew);
    if (--it.n <= 0) h.bag[i] = null; ev(S, { k: 'drink', x: h.x, y: h.y, b }); SIMX.firePowers(S, R, 'potion', { x: h.x, y: h.y, b });
  }
  // gear for an empty slot goes straight onto the hero instead of into the bag
  function wearIfFree(S, R, it) {
    const h = R.hero, b = BASES[it.b]; if (isCons(it) || !b || !b.slot || h.eq[b.slot] || h.lvl < D.reqLvl(it) || !D.wears(D.clsOf(h).id, it.b)) return false;
    h.eq[b.slot] = it; ev(S, { k: 'equip', x: h.x, y: h.y, slot: b.slot, on: gearName(it) }); return true;
  }
  const READ_T = 1.6, bossFight = (R) => !!(R.map.bossType && R.en.some((e) => D.BOSSES[e.type] && e.deadT < 0 && e.st !== 'idle'));
  // the scroll being read: a step, a dash or a blow breaks it off (the scroll is kept); read through, the portal opens where the hero
  // stands and takes him to the town's ring of stones; its pair in the town brings him back to that spot (and closes)
  // its flash only where he comes out: one where he left lit the new floor at the old one's coordinates (TASKS 1025)
  function readStep(S, R, moved, dashing) { const h = R.hero, q = h.read;
    if (moved || dashing || h.deadT >= 0 || h.atkT > q.t0 || (h.castT ?? -9) > q.t0) { h.read = null; ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_world.readStep.s') }); return; }
    if (S.t - q.t0 < READ_T) return;
    const it = h.bag[q.i]; h.read = null; if (!it || it.b !== 'scroll') return; const n0 = it.n, at = { x: h.x, y: h.y }; if (--it.n <= 0) h.bag[q.i] = null;
    // (a way home that does not open keeps the scroll and gives nothing of its reading, review of PR 69)
    const was = R.portal; R.portal = { f: R.floor, x: h.x, y: h.y, from: 'scroll' }; if (!enterFloor(S, R, 0, undefined, 'portal')) { R.portal = was; R.hero.bag[q.i] = Object.assign(it, { n: n0 }); return; }
    SIMX.firePowers(S, R, 'scroll', at); ev(S, { k: 'teleport', x: h.x, y: h.y, fx: h.x, fy: h.y }); }
  function useItem(S, R, idx) {
    const h = R.hero, it = h.bag[idx]; if (!it) return;
    if (it.b === 'hp_potion' || it.b === 'mp_potion') { usePotion(S, R, it.b); return; }
    // in a run through the town (TASKS 1007) the scroll is read on the spot, READ_T s standing still, and opens a portal home
    if (it.b === 'scroll' && R.viaTown) { S.screen = 'play';
      if (R.town) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_world.useItem.s') }); return; }
      if (bossFight(R)) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_world.useItem.s.2') }); return; }
      h.read = { t0: S.t, i: idx }; h.vx = h.vy = 0; ev(S, { k: 'read', x: h.x, y: h.y }); return; }
    if (it.b === 'scroll') { const m = R.map, fx = h.x, fy = h.y; h.x = m.spawn.x; h.y = m.spawn.y; h.fx = h.fy = null; if (--it.n <= 0) h.bag[idx] = null; ev(S, { k: 'teleport', x: h.x, y: h.y, fx, fy }); return; }
    // gear above the hero's level stays in the bag (TASKS 1028)
    if (h.lvl < D.reqLvl(it)) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_world.useItem.s.3', { p1: D.reqLvl(it) }) }); return; }
    // another class's gear stays in the bag (TASKS 1102): sold, stashed or reforged, never worn
    if (!D.wears(D.clsOf(h).id, it.b)) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_world.useItem.cls', { p1: D.clsNames(it.b) }) }); return; }
    const slot = BASES[it.b].slot, old = h.eq[slot]; h.eq[slot] = it; h.bag[idx] = old || null; ev(S, { k: 'equip', x: h.x, y: h.y, slot, on: gearName(it), off: gearName(old) });
    const st = heroSt(S); h.hp = Math.min(h.hp, st.maxHp); h.mp = Math.min(h.mp, st.maxMp);
  }
  // a hero's single shot (the staff's bolt, a bow's arrow; TASKS 1110, 1120): from the weapon's tip down the aim, it strikes the one
  // it touches (sim_enemies: single)
  // (W: the weapon's base, its own arrow, TASKS 1163)
  function heroShot(R, h, a, dmg, crit, kind = 'bolt', W = {}) { const B = D.SHOTS[kind], [hx0, hy0] = hand(h), hx = hx0 + Math.cos(a) * B.tip, hy = hy0 + Math.sin(a) * B.tip, v = B.spd * (W.shotV || 1);
    const p = { id: R.nextId++, k: B.k, single: 1, x: hx, y: hy, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t0: R.t, life: B.life * (W.shotL || 1), own: 'hero', r: B.r, kb: B.kb * (W.shotKb || 1), crit: crit ? 1 : 0, dmg, gz: 20, pierce: W.pierce || 0 };
    R.proj.push(p); return p; }
  function castAbility(S, R, id, inp) {
    const h = R.hero, A = D.clsOf(h).abs.find((a) => a.id === id), rank = h.ab[id] || 0;
    if (!rank) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_world.castAbility.s', { unlock: A.unlock }) }); return; }
    if (h.cd[id] > S.t) return;
    if (h.mp < A.mp) { ev(S, { k: 'nope', x: h.x, y: h.y, s: D.clsOf(h).res === 'rage' ? TXT('sim_world.castAbility.s.3') : TXT('sim_world.castAbility.s.2') }); return; }
    const AR = D.abRank(id, rank); h.mp -= A.mp; h.cd[id] = S.t + A.cd * AR.cd; h.castT = S.t; h.castK = id;
    const st = heroSt(S), fired = {};
    if (id === 'whirl') { fired.r = AR.r; h.whirlT = S.t; h.whirlA = h.aim; const dmgK = AR.k; R.whirls = (R.whirls || 0) + 1; if (!R.test) S.meta.whirls = (S.meta.whirls || 0) + 1;
      const wr = AR.r; for (const e of R.en) { if (e.deadT >= 0) continue; const d = Math.hypot(e.x - h.x, (e.y - h.y) * 1.3); if (d < wr + ENEMIES[e.type].r && losClear(R.map, h.x, h.y, e.x, e.y)) { const c = rnd(R) * 100 < st.crit; heroHit(S, R, e, Math.round(st.atk * dmgK * (c ? st.critK : 1)), c, h.x, h.y, 1.6); } }
      breakPots(S, R, h.x, h.y, wr); hitProps(S, R, h.x, h.y, wr); hitFolk(S, R, h.x, h.y, wr); hitChests(S, R, h.x, h.y, wr); hitDoors(S, R, h.x, h.y, wr); tearWebs(S, R, h.x, h.y, wr); ev(S, { k: 'whirl', x: h.x, y: h.y, a: h.aim, r: wr, rar: h.eq.weapon ? h.eq.weapon.rar : 0 }); }
    if (id === 'fireball') { const [hx, hy] = hand(h), a = h.aim, c = rnd(R) * 100 < st.crit, dmg = Math.round(D.fireDmg(st.spellBase, AR.k, st.spell) * (c ? st.critK : 1));
      const p = { id: R.nextId++, k: 'fire', x: hx, y: hy, vx: Math.cos(a) * 520, vy: Math.sin(a) * 520, t0: S.t, life: 1.1, dmg, crit: c ? 1 : 0, own: 'hero', r: 8 }; R.proj.push(p); fired.projs = [p]; ev(S, { k: 'cast', x: hx, y: hy, a }); }
    // the ice wave (TASKS 1110): everyone in the cone before the mage, in his sight, is hurt and chilled (sim_enemies: slowK)
    if (id === 'frost') { const F = D.FROST, wr = AR.r, half = F.arc / 2 * Math.PI / 180, dmg = D.frostDmg(st.spellBase, AR.k, st.spell); fired.cold = [];
      for (const e of R.en) { if (e.deadT >= 0 || under(e)) continue; const dx = e.x - h.x, dy = (e.y - h.y) * 1.3, d = Math.hypot(dx, dy);
        if (d > wr + ENEMIES[e.type].r || (d > 14 && Math.abs(angDiff(Math.atan2(dy, dx), h.aim)) > half) || !losClear(R.map, h.x, h.y, e.x, e.y)) continue;
        if (e.chillT > S.t) fired.cold.push(e); SIMX.chill(S, e, F.t, F.slow); const c = rnd(R) * 100 < st.crit; heroHit(S, R, e, c ? Math.round(dmg * st.critK) : dmg, c, h.x, h.y, 0.5, 'frost'); }
      tearWebs(S, R, h.x, h.y, wr, h.aim, F.arc * Math.PI / 180); ev(S, { k: 'frost', x: h.x, y: h.y, a: h.aim, r: wr, arc: F.arc }); }
    // the warrior's (TASKS 1130): the charge (a long dash down the aim, sim_hero strikes and stuns the first monster it meets); the war
    // cry (monsters within reach weakened, the warrior's blows harder, CRY.t s)
    if (id === 'charge') { h.charge = 1; h.chargeK = D.CHARGE.k * AR.k; h.dashT = S.t + D.CHARGE.prep; h.dashX = Math.cos(h.aim); h.dashY = Math.sin(h.aim); fired.dx = h.dashX; fired.dy = h.dashY; fired.len = D.CHARGE.spd * D.CHARGE.t; ev(S, { k: 'charge', x: h.x, y: h.y, dx: h.dashX, dy: h.dashY }); SIMX.firePowers(S, R, 'dash', { x: h.x, y: h.y, dx: h.dashX, dy: h.dashY, len: D.CHARGE.spd * D.CHARGE.t }); }
    if (id === 'cry') { const C = D.CRY; h.cryJolt = S.t + 0.15; h.cryT = S.t + AR.t; for (const e of R.en) if (e.deadT < 0 && !under(e) && Math.hypot(e.x - h.x, (e.y - h.y) * 1.3) < C.r + ENEMIES[e.type].r) e.weakT = S.t + AR.t;
      ev(S, { k: 'cry', x: h.x, y: h.y, r: C.r }); }
    // the archer's (TASKS 1120, 1161): a fan of arrows closing on the cursor; a trap at the cursor (stepTraps springs it); a leap back
    // as a dash with a shot down the aim; each arrow, trap and leap shot may crit
    const shot = () => heroRoll(R, h, st);
    // the fan leaves at the loose, once the bow is up (TASKS 1744: loosed on the key, it flew while the bow still hung at the hip)
    if (id === 'volley') { h.volleyT = S.t + D.VOLLEY.loose; h.volleyK = AR.k; return; }
    if (id === 'trap') { const T = D.TRAP;
      const gx = h.mx ?? h.x, gy = (h.my ?? h.y) + 30, n = Math.min(T.far, Math.hypot(gx - h.x, gy - h.y)), ux = (gx - h.x) / (Math.hypot(gx - h.x, gy - h.y) || 1), uy = (gy - h.y) / (Math.hypot(gx - h.x, gy - h.y) || 1);
      let tx = h.x, ty = h.y + 4; for (let d = n; d > 0; d -= 8) { const x = h.x + ux * d, y = h.y + uy * d; if (cell(R.map, Math.floor(x / TILE), Math.floor(y / TILE)) === 1 && losClear(R.map, h.x, h.y, x, y)) { tx = x; ty = y; break; } }
      const [d, c] = shot(); setTrap(S, R, tx, ty, h.x, h.y + 4, Math.round(d * T.k * AR.k), c); }
    if (id === 'leap') { h.dashT = S.t; h.leapV = [S.t, D.LEAP.spd]; h.dashX = -Math.cos(h.aim); h.dashY = -Math.sin(h.aim); const [d, c] = shot(); fired.projs = [heroShot(R, h, h.aim, Math.round(d * D.LEAP.k * AR.k), c, 'arrow', BASES[st.wtype])];
      ev(S, { k: 'hleap', x: h.x, y: h.y, dx: h.dashX, dy: h.dashY }); SIMX.firePowers(S, R, 'dash', { x: h.x, y: h.y, dx: h.dashX, dy: h.dashY, len: D.LEAP.spd * K.DASH_T }); }
    if (id === 'shield') { h.shield = D.shieldHp(st.int, rank, dep(R)); h.shieldUntil = S.t + D.SHIELD_T; h.shieldT = S.t; ev(S, { k: 'shield', x: h.x, y: h.y }); }
    SIMX.firePowers(S, R, 'cast:' + id, Object.assign({ x: h.x, y: h.y, a: h.aim }, fired));
  }
  function looseVolley(S, R) { const h = R.hero, st = heroSt(S), V = D.VOLLEY, [ox, oy] = hand(h), far = Math.hypot((h.mx ?? ox + Math.cos(h.aim) * 200) - ox, (h.my ?? oy + Math.sin(h.aim) * 200) - oy), k = h.volleyK || 1;
    const arc = Math.max(V.min, Math.min(V.arc, 2 * Math.atan2(V.w / 2, far) * 180 / Math.PI)), projs = []; h.volleyT = null;
    for (let i = 0; i < V.n; i++) { const [d, c] = heroRoll(R, h, st); projs.push(heroShot(R, h, h.aim + (i / (V.n - 1) - 0.5) * arc * Math.PI / 180, Math.round(d * V.k * k), c, 'arrow', BASES[st.wtype])); }
    ev(S, { k: 'volley', x: h.x, y: h.y, a: h.aim }); SIMX.firePowers(S, R, 'cast:volley', { x: h.x, y: h.y, a: h.aim, projs }); }
  function setTrap(S, R, x, y, fx, fy, dmg, crit) { const own = (R.htraps = (R.htraps || []).filter((q) => !q.done)); if (own.length >= D.TRAP.max) own.shift(); own.push({ id: R.nextId++, x, y, fx, fy, t0: S.t, dmg, crit }); ev(S, { k: 'trapset', x, y }); }
  // the archer's traps (TASKS 1120, 1161): armed after TRAP.arm s, the first monster on one is struck and held, its blow put off as
  // the charge's stun (sim_enemies: rootT → slowK 0), a boss briefly; gone after TRAP.life s
  function stepTraps(S, R) { const T = D.TRAP, t = S.t;
    const sprung = (q, e) => { const last = e.trapSeen && t - e.trapSeen.t < T.sweepGap ? e.trapSeen : e, E = ENEMIES[e.type], squeeze = T.squeeze;
      return nearOnSegment(q.x, q.y * squeeze, last.x, last.y * squeeze, e.x, e.y * squeeze).dist < T.r + E.r * T.bodyK; };
    for (const q of R.htraps) { if (q.done) continue; if (t - q.t0 > T.life) { q.done = 1; continue; } if (t - q.t0 < T.arm) continue;
      const e = R.en.find((o) => o.deadT < 0 && !under(o) && !ENEMIES[o.type].ghost && sprung(q, o)); if (!e) continue;
      const hold = D.BOSSES[e.type] ? T.boss : T.root; q.done = 1; e.rootT = Math.max(e.rootT || 0, t + hold); e.slowK = 0; e.cdT = Math.max(e.cdT || 0, t + hold); if (e.st === 'wind') { e.st = 'chase'; e.t0 = t; }
      heroHit(S, R, e, q.dmg, !!q.crit, q.x, q.y, 0); ev(S, { k: 'trapsnap', x: q.x, y: q.y, id: e.id }); SIMX.firePowers(S, R, 'trapsnap', { x: q.x, y: q.y, e, dmg: q.dmg }); }
    for (const e of R.en) e.trapSeen = { x: e.x, y: e.y, t };
    R.htraps = R.htraps.filter((q) => !q.done); }
  // how far past a blow's or a bolt's reach a pot and a big prop are still struck (their bodies' half-width about)
  const POT_REACH = 10, PROP_REACH = 18;
  // the props a blow breaks, each with its test (which of its name breaks at all), whether it still stands, and what a blow does to it;
  // the blows (hitProps) and the bolts (boltPropAt) ask the same registry
  const BREAKABLE = {
    wreck_cv: { of: () => true, whole: () => true, hit: (S, R, d) => hitWreck(S, R, d) },
    bookshelf: { of: (m, d) => d.secret !== undefined, whole: (m, d) => !m.secrets[d.secret].open, hit: (S, R, d) => hitShelf(S, R, R.map.secrets[d.secret]) } };
  // what a broken pot pays, by its kind: a pot of gold its coins, a vase coins and maybe a potion, any other pot (a crate, a barrel)
  // coins or, failing them, maybe a potion. A floor look's breakable prop pays as the pot its record names
  const POTION_TOSS = 0.7, PLAIN_POT_GOLD = 0.6;
  const POT_DROPS = {
    gold: (R, x, y, p) => { for (let k = 0; k < (p.rich ? 6 : p.kind === 'goldpile' ? 2 : 3); k++) drop(R, x, y, { kind: 'gold', n: ri(R, 4, 8) + dep(R) * 2 }); },
    vase: (R, x, y) => { drop(R, x, y, { kind: 'gold', n: ri(R, 4, 9) + dep(R) * 2 }); if (rnd(R) < POT.vase) SIMX.dropPotion(R, x, y, POTION_TOSS); },
    pot: (R, x, y) => { if (rnd(R) < PLAIN_POT_GOLD) drop(R, x, y, { kind: 'gold', n: ri(R, 2, 5) + dep(R) }); else if (rnd(R) < POT.pot) SIMX.dropPotion(R, x, y, POTION_TOSS); } };
  const potDropOf = (kind) => (kind === 'gold' || kind === 'goldpile' ? 'gold' : kind.startsWith('vase') ? 'vase' : 'pot');
  // a floor look's breakable prop (data_looks.js `breaks`): its blows counted, the last one breaks it and it pays as its pot
  const lookBreak = (m, d) => D.floorLookOf(m).breaks[d.n];
  function hitLookProp(S, R, d) { const B = lookBreak(R.map, d); d.hits = (d.hits || 0) + 1; if (d.hits < B.hp) return;
    breakDecor(S, R, d, B.kind); POT_DROPS[B.loot](R, d.x, d.y, d); }
  for (const look of Object.values(D.FLOOR_LOOKS)) for (const n of Object.keys(look.breaks)) BREAKABLE[n] = { of: (m, d) => !!lookBreak(m, d), whole: () => true, hit: hitLookProp };
  const breakKind = (m, d) => { const B = BREAKABLE[d.n]; return B && B.of(m, d) ? B : null; };
  const breakable = (m, d) => { const B = breakKind(m, d); return !!B && !d.broken && B.whole(m, d); };
  function breakPots(S, R, x, y, rad, ax, arc) {
    for (const p of R.pots) { if (p.hp <= 0) continue; const dx = p.x - x, dy = p.y - y, d = Math.hypot(dx, dy);
      if (d > rad + POT_REACH) continue; if (arc !== undefined && Math.abs(angDiff(Math.atan2(dy, dx), ax)) > arc / 2 + 0.3) continue; if (!losClear(R.map, x, y, p.x, p.y)) continue;
      p.hp = 0; p.brokeT = S.t; ev(S, { k: 'break', x: p.x, y: p.y, kind: p.kind }); POT_DROPS[potDropOf(p.kind)](R, p.x, p.y, p); }
  }
  // big props don't break: each blow rocks, rings or chips them (scene.js), with a pause per prop so one swing is one knock
  // the townsfolk and hens in the way of a blow (TASKS 1033): it harms none of them, but each answers it: a townsman flinches and
  // says so (f.hitT, f.ouch), a hen flicks its tail and runs (the hero is close, so it flees him anyway)
  const FOLK_OUCH = [TXT('FOLK_OUCH'), TXT('FOLK_OUCH.2'), TXT('FOLK_OUCH.3'), TXT('FOLK_OUCH.4')];
  function hitFolk(S, R, x, y, rad, ax, arc) { if (!R.town || !R.folk) return;
    for (const f of R.folk) { const dx = f.x - x, dy = f.y - y, d = Math.hypot(dx, dy); if (d > rad + 12) continue;
      if (arc !== undefined && d > 14 && Math.abs(angDiff(Math.atan2(dy, dx), ax)) > arc / 2 + 0.3) continue; if (S.t - (f.hitT ?? -9) < 0.6) continue;
      f.hitT = S.t; if (f.role === 'hen') { f.scareT = S.t; f.goal = null; ev(S, { k: 'hen', x: f.x, y: f.y }); continue; }
      f.ouch = ((f.ouch ?? -1) + 1) % FOLK_OUCH.length; ev(S, { k: 'say', x: f.x, y: f.y, role: f.role, ouch: 1 }); } }
  function hitProps(S, R, x, y, rad, ax, arc, bonesOnly = false) {
    const m = R.map, hit = R.propHit || (R.propHit = {});
    // things on a wall are struck at their foot on the floor (the wall cell blocks the line), the event stays at the thing
    const knock = (id, p, n, mat = D.PROP_MAT[n] || 'stone', foot = p) => { const dx = foot.x - x, dy = foot.y - y, d = Math.hypot(dx, dy);
      if (d > rad + PROP_REACH) return false; if (arc !== undefined && d > 14 && Math.abs(angDiff(Math.atan2(dy, dx), ax)) > arc / 2 + 0.3) return false; if (!losClear(m, x, y, foot.x, foot.y)) return false;
      if (S.t - (hit[id] ?? -9) < 0.2) return false; hit[id] = S.t;
      if (mat === 'stone' || mat === 'metal') R.trauma = Math.min(1, R.trauma + 0.06);
      if (n !== 'merchant') ev(S, { k: 'prop', x: p.x, y: p.y, i: id, n, mat, scale: p.s || 1, s: dx >= 0 ? 1 : -1 }); return true; };
    m.decor.forEach((d, i) => { if (hidden(m, d)) return;
      if (d.n === 'bones' || d.n === 'skel_cv' || d.n === 'skel_mg') knock('d' + i, d, d.n);
      else if (bonesOnly) return;
      // the magma caves' dead things answer a blow too (TASKS 466): a crack spits embers, a chain fence clinks and swings
      else if (d.n === 'vent_mg') knock('d' + i, d, d.n);
      else if (d.n === 'fence_mg') { const f = { x: Math.max(d.x, Math.min(d.x + d.len, x)), y: d.y }; knock('d' + i, f, d.n, 'chain', f); }
      else if (d.n === 'candles' && !d.lift && d.pz === undefined && (d.outUntil || 0) <= S.t) {
        if (knock('d' + i, d, d.n, 'wax')) { d.outUntil = S.t + 3; ev(S, { k: 'snuff', x: d.x, y: d.y }); } }
      else if (/^shroom_[ab]$/.test(d.n)) knock('d' + i, d, d.n, 'fungus');
      else if (d.wall && d.n === 'shop_sign') knock('d' + i, d, d.n, 'wood', { x: d.x, y: d.y + 30 });
      else if (d.n === 'coffin') { if (knock('d' + i, d, d.n)) coffinWakes(S, R, d); }
      else if (breakKind(m, d)) { if (breakable(m, d) && knock('d' + i, d, d.n)) breakKind(m, d).hit(S, R, d); }
      else if (d.solid && !d.wall) knock('d' + i, d, d.n);
      else if (d.wall && d.n === 'banner' && !hidden(m, d) && !(d.secret !== undefined && m.secrets[d.secret].open)) knock('d' + i, d, 'banner', 'cloth', { x: d.x, y: d.y + 30 }); });
    if (bonesOnly) return;
    if (m.shop && R.shop && !SIMX.shopShut(R) && S.t - (R.shop.hitT ?? -9) >= 0.7 && knock('merchant', m.shop, 'merchant', 'cloth')) {
      R.shop.hitT = S.t; R.shop.hitLine = ((R.shop.hitLine ?? -1) + 1) % D.SHOP.hitLines.length;
      ev(S, { k: 'merchantHit', x: m.shop.x, y: m.shop.y }); }
    m.torches.forEach((t2, i) => { if (hidden(m, t2)) return; if (t2.kind !== 'wall') knock('t' + i, t2, 'brazier', D.PROP_MAT[t2.kind] || D.PROP_MAT.brazier);
      else knock('t' + i, t2, 'torch_sconce', 'metal', t2.side ? t2 : { x: t2.x, y: t2.y + 30 }); });
  }
  // what is summoned stays out of the 100 % count, so on a cleared floor (TASKS 1344, 1686) nothing is let out of a coffin, a wreck or a chest
  const cleared = (R) => { const f = fstat(R); return f.kills >= f.foes; };
  // the first blow on a coffin rolls for its tenant; a room lets out one at most (TASKS 1353)
  function coffinWakes(S, R, d) { const m = R.map; if (d.rolled) return; d.rolled = 1; if (cleared(R)) return; m.coffinR = m.coffinR || {}; const room = d.r ?? DG.roomAt(m, d.x, d.y); if (m.coffinR[room] || rnd(R) >= D.COFFIN.p(dep(R))) return;
    const x = d.x, y = [d.y + 30, d.y - 26, d.y + 42].find((v) => !SIMX.solidAt(m, x, v, true)); if (y === undefined) return; m.coffinR[room] = 1; const E = ENEMIES.skeleton, f = dep(R), hp = Math.round(E.hp * BAL.hp * dif(R, 'hp') * D.hpAt(f));
    R.en.push({ id: R.nextId++, type: 'skeleton', x, y, vx: 0, vy: 0, hp, max: hp, dmg: E.dmg * BAL.dmg * 1.35 * D.dmgAt(f) * STAGE(R).mob, elite: 0, room, st: 'rise', t0: S.t, riseD: D.COFFIN.rise, coffinT: S.t, coffX: d.x, coffY: d.y, face: R.hero.x >= x ? 1 : -1, aimA: 0, cdT: S.t + D.COFFIN.rise + 0.3, hitT: -9, deadT: -1, dist: 0, kbx: 0, kby: 0, burn: 0, burnT: 0, summ: 'amb', spawnT: S.t, seenT: S.t, hx: x, hy: y, ft: -9 });
    d.openT = S.t; ev(S, { k: 'summon', x: d.x, y: d.y - 14 }); R.msg = { s: TXT('sim_world.coffin.msg'), t: S.t, d: 2 }; }
  // a prop broken where it stands: drawn no more (or as its wreckage), the cells it held let go, the break heard
  const spanKeys = (m, d) => { const s = d.span || 0, row = Math.floor(d.y / TILE) * m.W; return Array.from({ length: 2 * s + 1 }, (_, i) => row + Math.floor((d.x + (i - s) * TILE) / TILE)); };
  // a prop that leaves a piece of itself standing is painted and lit as that piece from now on (D.leftStanding)
  function breakDecor(S, R, d, kind) { const left = D.leftStanding(D.floorLookOf(R.map), d); if (left) d.alt = left; d.broken = 1; d.brokeT = S.t; d.solid = 0; mapw.blockLift(R.map, ...spanKeys(R.map, d)); ev(S, { k: 'break', x: d.x, y: d.y, kind }); }
  // a wreck gives way to its third blow (TASKS 1361): what was left aboard, or who was
  function hitWreck(S, R, d) { const m = R.map, W0 = D.WRECK; d.hits = (d.hits || 0) + 1; if (d.hits < W0.hp) return;
    breakDecor(S, R, d, 'crate'); R.trauma = Math.min(1, R.trauma + 0.3);
    if (rnd(R) < W0.loot) { drop(R, d.x, d.y + 10, { kind: 'item', item: rollItem(R, dep(R), W0.q, undefined, W0) }); drop(R, d.x, d.y + 10, { kind: 'gold', n: ri(R, 8, 16) + dep(R) * 2 }); return; }
    if (cleared(R)) return;
    const E = ENEMIES.ghost, f = dep(R), n = ri(R, W0.ghosts[0], W0.ghosts[1]), hp = Math.round(E.hp * BAL.hp * dif(R, 'hp') * D.hpAt(f)), room = DG.roomAt(m, d.x, d.y);
    // a ghost is drawn in toward the wreck until it stands on open floor: one born inside the rock behind a wreck by the wall never came out of it, and no blow crossed the wall either way (TASKS 1833)
    for (let i = 0; i < n; i++) { const a = i / n * 6.283 + rnd(R), out = [1, 0.75, 0.5, 0.25, 0].find((k) => !SIMX.boxHit(m, d.x + Math.cos(a) * 56 * k, d.y + 10 + Math.sin(a) * 40 * k, E.r, true)) ?? 0, x = d.x + Math.cos(a) * 56 * out, y = d.y + 10 + Math.sin(a) * 40 * out; R.en.push({ id: R.nextId++, type: 'ghost', x, y, vx: 0, vy: 0, hp, max: hp, dmg: E.dmg * BAL.dmg * 1.35 * D.dmgAt(f) * STAGE(R).mob, elite: 0, room, st: 'chase', t0: S.t, face: R.hero.x >= x ? 1 : -1, aimA: 0, cdT: S.t + 0.9, hitT: -9, deadT: -1, dist: 0, kbx: 0, kby: 0, burn: 0, burnT: 0, summ: 'amb', spawnT: S.t, seenT: S.t, hx: x, hy: y, ft: -9 }); ev(S, { k: 'summon', x, y }); }
    R.msg = { s: TXT('sim_world.wreck.msg'), t: S.t, d: 2 }; }
  function hitChests(S, R, x, y, rad, ax, arc) {
    for (const c of R.chests) { if (c.open || c.sealed) continue; const dx = c.x - x, dy = c.y - y, d = Math.hypot(dx, dy);
      if (d > rad + 16) continue; if (arc !== undefined && d > 14 && Math.abs(angDiff(Math.atan2(dy, dx), ax)) > arc / 2 + 0.3) continue; if (!losClear(R.map, x, y, c.x, c.y)) continue; openChest(S, R, c); } }
  // a false bookcase gives way to its third blow, as it did before 0.3.0 (TASKS 1852): it needs no room along the wall, so every
  // planned one stays a bookcase. A swing, a whirl, a bolt or a blast counts, as for crates and barrels
  function hitShelf(S, R, q) { q.hits = (q.hits || 0) + 1; R.trauma = Math.min(1, R.trauma + 0.12); if (q.hits >= D.SHELF_SECRET.hp) openSecret(S, R, q); }
  // a secret's fake wall: its foot (q.x, q.y) is the middle of the opening on the host side. Blows do nothing to the wall: it opens by
  // its cover or mechanism alone (E at a banner, a statue, a sconce or a lever; a bookcase broken; a flagstone underfoot; a puzzle solved)
  function openSecret(S, R, q, quiet) {
    const m = R.map, i = m.secrets.indexOf(q), kind = q.kind; q.open = 1; q.openT = S.t; mapw.fillCells(m, q.wall, 1);
    if (q.slide) statueOf(m, i, true, !quiet); else if (kind === 'shelf') shelfOf(m, i, false, S.t);
    if (quiet) return;
    if (kind === 'shelf') { const d = m.decor.find((o) => o.secret === i); if (d) ev(S, { k: 'break', x: d.x, y: d.y, kind: 'crate' }); }
    if (kind === 'shelf' || kind === 'statue') R.trauma = Math.min(1, R.trauma + 0.3);
    if (kind === 'lever' || kind === 'puzzle') R.trauma = Math.min(1, R.trauma + 0.3);
    fstat(R).sec++;
    ev(S, { k: 'secret', x: q.x, y: q.y - 20, i, kind }); R.msg = { s: TXT('sim_world.openSecret.msg.s'), t: S.t };
    giveShards(S, R, REWARD.secret, q.x, q.y - 20); checkFull(S, R);
  }
  // a false bookcase broken to planks and books (it stops blocking its cell; t: when, for the pieces' flight) or stood up again
  function shelfOf(m, i, stand, t = -9) { const d = m.decor.find((o) => o.secret === i); if (!d) return; const k = Math.floor(d.y / TILE) * m.W + Math.floor(d.x / TILE);
    d.solid = stand ? 1 : 0; d.broken = stand ? 0 : 1; if (stand) delete d.brokeT; else d.brokeT = t; mapw.blockDrop(m, k); if (stand) mapw.blockPush(m, k); }
  // a statue slid along the wall to its far cell (the drawing follows q.openT), or put back
  // (hold: the stone is still on its way, the cell it leaves is freed by stepStatues once the slide is over)
  function statueOf(m, i, moved, hold) { const d = m.decor.find((o) => o.secret === i), q = m.secrets[i]; if (!d || !q.slide) return; const k0 = Math.floor(d.y / TILE) * m.W + Math.floor(q.x / TILE), k1 = k0 + q.slide.s * q.slide.n, x1 = q.x + q.slide.s * q.slide.n * TILE;
    d.x = moved ? x1 : q.x; q.held = moved && hold ? 1 : 0; mapw.blockDrop(m, k0, k1); mapw.blockPush(m, moved ? k1 : k0); if (q.held) mapw.blockPush(m, k0); }
  function stepStatues(S, R) { const m = R.map;
    (m.secrets || []).forEach((q, i) => { if (!q.held || S.t - q.openT < D.STATUE_SECRET.slide) return; const d = m.decor.find((o) => o.secret === i), k = Math.floor(d.y / TILE) * m.W + Math.floor(q.x / TILE); q.held = 0; mapw.blockDrop(m, k); }); }
  // the cells a statue passes over on its way, so it never closes on the hero
  const slidePath = (q, fy) => Array.from({ length: q.slide.n }, (_, j) => [Math.floor(q.x / TILE) + q.slide.s * (j + 1), fy]);
  const heroOnPath = (R, q) => { const fy = Math.floor((q.y + 22) / TILE), hx = Math.floor(R.hero.x / TILE), hy = Math.floor(R.hero.y / TILE); return slidePath(q, fy).some(([x, y]) => x === hx && y === hy); };
  // debug: open every secret of the floor without counting it; again, seal the ones it opened (a hero inside is put back in front)
  function debugSecrets(S, R) { const m = R.map, h = R.hero;
    if (!R.dbgOpen) { R.dbgOpen = []; m.secrets.forEach((q, i) => { if (!q.open) { openSecret(S, R, q, true); R.dbgOpen.push(i); } }); return; }
    const [htx, hty] = SIMX.footCell(m, h.x, h.y);
    for (const i of R.dbgOpen) { const q = m.secrets[i], r = m.rooms[q.room]; q.open = 0; delete q.openT; delete q.hits; if (q.trig) delete q.trig.downT; if (q.pz) resetPuzzle(m, q);
      mapw.fillCells(m, q.wall, 4); if (q.slide) statueOf(m, i, false); else if (q.kind === 'shelf') shelfOf(m, i, true);
      if (q.hide.includes(hty * m.W + htx) || (htx >= r.x && htx < r.x + r.w && hty >= r.y && hty < r.y + r.h)) { h.x = q.x - q.dx * 40 + (q.dy ? 0 : 0); h.y = q.y - q.dy * 40 + (q.kind === 'shelf' || q.kind === 'statue' ? 40 : 0); h.fx = h.fy = null; h.vx = h.vy = 0; } }
    R.dbgOpen = null; }
  // debug: every item of loot this floor still holds, where it is and whether the hero can get to it, and the books: what the
  // floor counted must equal what was picked up plus what still lies about plus what the closed chests hold
  function lootAudit(R) { const m = R.map, f = fstat(R), hid = secretMask(m), blk = new Set(m.block), h = R.hero;
    const seen = new Uint8Array(m.W * m.H), st = [SIMX.footKey(m, h.x, h.y)]; seen[st[0]] = 1;
    while (st.length) { const k = st.pop(); for (const d of [1, -1, m.W, -m.W]) { const n = k + d, c = m.cells[n]; if (!seen[n] && (c === 1 || c === 4 || c === 5) && !blk.has(n)) { seen[n] = 1; st.push(n); } } }
    const near = (x, y) => { const k = Math.floor(y / TILE) * m.W + Math.floor(x / TILE); return [k, k + 1, k - 1, k + m.W, k - m.W].some((n) => seen[n]); };
    const B = propBoxes(R), where = (x, y, item) => { const k = Math.floor(y / TILE) * m.W + Math.floor(x / TILE); return !near(x, y) || (item && behindProp(B, x, y)) ? 'stuck' : hid.has(k) || m.cells[k] === 4 ? 'secret' : 'open'; };
    const items = R.drops.filter((d) => d.loot && !d.got && d.kind === 'item').map((d) => ({ x: d.x, y: d.y, n: 1, at: where(d.x, d.y, d.rest === DROP_REST && !(d.fly > 0)), chest: 0 }));
    const chests = R.chests.filter((c) => (!c.open || c.woke) && c.loot && c.loot.length).map((c) => ({ x: c.x, y: c.y, n: c.loot.length, at: where(c.x, c.y), chest: 1 }));
    const lying = items.length, boxed = chests.reduce((n, c) => n + c.n, 0);
    // a quest's keepsake (TASKS 1020) must be reachable as any loot, though it is no part of the floor's books
    const keeps = R.drops.filter((d) => d.kind === 'qitem' && !d.got).map((d) => ({ x: d.x, y: d.y, n: 1, at: where(d.x, d.y, d.rest === DROP_REST && !(d.fly > 0)), chest: 0, quest: 1 }))
      .concat(R.chests.filter((c) => !c.open && c.quest).map((c) => ({ x: c.x, y: c.y, n: 1, at: where(c.x, c.y), chest: 1, quest: 1 })));
    return { total: f.lootN, got: f.loot, lying, boxed, list: items.concat(chests, keeps), stuck: items.concat(chests, keeps).filter((o) => o.at === 'stuck').length, off: f.lootN - f.loot - lying - boxed }; }
  // debug: what the floor's standing props answer a blow with: of those its look breaks (`breaks`), how many still stand to be broken,
  // and of all standing props how many break at all
  function touchAudit(R) { const m = R.map, standing = m.decor.filter((d) => d.solid && !d.wall && !hidden(m, d)), named = standing.filter((d) => lookBreak(m, d));
    return { standing: standing.length, breaks: standing.filter((d) => breakable(m, d)).length, named: named.length, whole: named.filter((d) => breakable(m, d)).length }; }
  // a blow tears the webs in its reach (the feet of the hero's own web too), fire burns them
  function tearWebs(S, R, x, y, rad, ax, arc, fire) {
    for (const egg of R.eggs || []) if (egg.hp > 0 && Math.hypot(egg.x - x, egg.y - y) < rad + 15 && (!arc || Math.abs(angDiff(Math.atan2(egg.y - y, egg.x - x), ax)) < arc / 2) && losClear(R.map, x, y, egg.x, egg.y)) {
      egg.hp = 0; ev(S, { k: 'webburn', x: egg.x, y: egg.y });
    }

    (R.map.webs || []).forEach((w, i) => { if (w.torn) return; const dx = w.x - x, dy = w.y - y, d = Math.hypot(dx, dy);
      if (d > rad + 20 * w.s) return; if (arc !== undefined && d > 24 && Math.abs(angDiff(Math.atan2(dy, dx), ax)) > arc / 2 + 0.35) return;
      tearWeb(S, w, i, fire); }); }
  const tearWeb = (S, w, i, fire) => { w.torn = 1; w.tornT = S.t; ev(S, { k: fire ? 'webburn' : 'webtear', x: w.x, y: w.y, i }); };
  // what a hero's shot meets along its path, each kind with its reach test, whether the shot flies through it (shotPasses; the rest stop
  // it, or are broken and left behind by a shot with pierce to spend) and what it does to a thing it passes
  const WEB_SQUEEZE = () => SIMX.WEB.rx / SIMX.WEB.ry;
  const SHOT_TARGETS = {
    pot: { items: (R) => R.pots.filter((p) => p.hp > 0), shotPasses: false, seen: true,
      near: (p, r, x0, y0, x1, y1) => { const near = nearOnSegment(p.x, p.y, x0, y0, x1, y1); return near.dist > r + POT_REACH ? null : near; } },
    prop: { items: (R) => R.map.decor.filter((d) => breakable(R.map, d) && !hidden(R.map, d)), shotPasses: false, seen: true,
      near: (d, r, x0, y0, x1, y1) => { const near = nearOnSegment(d.x, d.y, x0, y0, x1, y1); return near.dist > r + PROP_REACH ? null : near; } },
    web: { items: (R) => (R.map.webs || []).filter((w) => !w.torn), shotPasses: true, seen: false,
      near: (w, r, x0, y0, x1, y1) => { const k = WEB_SQUEEZE(), near = nearOnSegment(w.x, w.y * k, x0, y0 * k, x1, y1 * k); return near.dist < SIMX.WEB.rx * w.s ? near : null; },
      pass: (S, R, w) => tearWeb(S, w, R.map.webs.indexOf(w)) } };
  // every target the segment reaches, nearest the muzzle first
  function shotPathHits(R, x0, y0, x1, y1, r) {
    const hits = [];
    for (const [kind, T] of Object.entries(SHOT_TARGETS)) for (const item of T.items(R)) { const near = T.near(item, r, x0, y0, x1, y1); if (!near) continue;
      const at = { u: near.u, x: x0 + (x1 - x0) * near.u, y: y0 + (y1 - y0) * near.u, kind, item, target: T };
      if (!T.seen || losClear(R.map, at.x, at.y, item.x, item.y)) hits.push(at); }
    return hits.sort((a, b) => a.u - b.u); }
  // a shot's flight over one step: the webs before the first thing that holds it are torn and it flies on; that thing is returned
  // unless the shot has pierce to spend, which breaks it and carries on (the same pierce count the enemies spend)
  function sweepShot(S, R, p, x0, y0, x1, y1) {
    const gone = p.pastProps || (p.pastProps = []), lift = y1 - p.y;
    for (const hit of shotPathHits(R, x0, y0, x1, y1, p.r)) {
      if (hit.target.shotPasses) { hit.target.pass(S, R, hit.item); continue; }
      if (gone.includes(hit.item)) continue;
      if (!(p.pierce > 0)) return hit;
      p.pierce--; gone.push(hit.item); SIMX.breakPots(S, R, hit.x, hit.y, p.r); SIMX.hitProps(S, R, hit.x, hit.y, p.r);
      ev(S, { k: 'pop', x: hit.x, y: hit.y - lift, c: p.k, hit: 1, mine: 1, thru: 1 }); }
    return null; }
  const boltPropHit = (R, x0, y0, x1, y1, r) => shotPathHits(R, x0, y0, x1, y1, r).find((h) => !h.target.shotPasses) || null;
  const boltPropAt = (R, x, y, r) => !!boltPropHit(R, x, y, x, y, r);
  function springAmbush(S, R, P) {
    const m = R.map, h = R.hero;
    if (!m.rooms[P.room] || P.fired) return false;
    P.fired = 1;
    if (!summonPack(S, R, P.room, P.n, 'amb')) return false;
    P.downT = S.t; ev(S, { k: 'ambush', x: h.x, y: h.y });
    R.trauma = Math.min(1, R.trauma + 0.3); R.msg = { s: TXT('sim_world.springAmbush.msg.s'), t: S.t, d: 2, room: P.room }; return true;
  }
  // n of the floor's roster risen in a room round the hero, out of his blade's reach (an ambush; a skull door's wave, TASKS 362):
  // all or none, or with `some` as many as find a place. → how many rose
  // elites: the first that many of it rise elites (a skull door's last wave, TASKS 2132)
  function summonPack(S, R, ri0, n, summ, some, elites = 0) {
    const m = R.map, h = R.hero, f = dep(R), room = m.rooms[ri0];
    const roster = D.oldAt(m.biome, R.floor).filter((t) => !D.BOSSES[t] && !ENEMIES[t].lurk && !ENEMIES[t].deep && ENEMIES[t].kind !== 'salamander');
    if (!roster.length) return 0;
    const group = Array.from({ length: n }, () => pick(R, roster)), radius = Math.max(...group.map((t) => ENEMIES[t].r)), obstacles = SIMX.solids(R), block = new Set(m.block || []);
    const inside = (x, y) => x >= room.x && y >= room.y && x < room.x + room.w && y < room.y + room.h;
    const walk = (x, y) => inside(x, y) && cell(m, x, y) === 1 && !block.has(y * m.W + x);
    const seen = new Set(), queue = [SIMX.footCell(m, h.x, h.y)];
    while (queue.length) {
      const [x, y] = queue.pop(), k = y * m.W + x; if (seen.has(k) || !walk(x, y)) continue;
      seen.add(k); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) queue.push([x + dx, y + dy]);
    }
    const candidates = [];
    for (const k of seen) {
      const x = (k % m.W + 0.5) * TILE, y = (Math.floor(k / m.W) + 0.5) * TILE;
      if (Math.hypot(x - h.x, y - h.y) < 96 || hidden(m, { x, y })) continue;
      if ([-radius, 0, radius].some((dx) => [-radius, 0, radius].some((dy) => !walk(Math.floor((x + dx) / TILE), Math.floor((y + dy) / TILE))))) continue;
      if (obstacles.some((o) => Math.hypot(x - o.x, y - o.y) < radius + o.r + 4) || R.en.some((e) => e.deadT < 0 && Math.hypot(x - e.x, y - e.y) < radius + ENEMIES[e.type].r + 4)) continue;
      candidates.push({ x, y });
    }
    D.shuffleBy(candidates, () => rnd(R));
    const positions = [];
    for (const p of candidates) if (positions.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= 2 * radius + 4)) { positions.push(p); if (positions.length === group.length) break; }
    if (positions.length !== group.length && !some) return 0;
    const sc = BAL.hp * dif(R, 'hp') * D.hpAt(f), dc = BAL.dmg * 1.35 * D.dmgAt(f) * STAGE(R).mob;
    for (let i = 0; i < positions.length; i++) {
      const { x, y } = positions[i], type = group[i], E = ENEMIES[type], hp = Math.round(E.hp * sc);
      R.en.push({ id: R.nextId++, type, x, y, vx: 0, vy: 0, hp, max: hp, dmg: E.dmg * dc, elite: 0, room: ri0, st: 'chase', t0: S.t, face: x < h.x ? 1 : -1, aimA: 0,
        cdT: S.t + 0.8, hitT: -9, deadT: -1, dist: 0, kbx: 0, kby: 0, burn: 0, burnT: 0, summ, spawnT: S.t, seenT: S.t, hx: x, hy: y, ft: -9 });
      if (i < elites) SIMX.makeElite(R, R.en[R.en.length - 1]);
      ev(S, { k: 'summon', x, y });
    }
    return positions.length;
  }
  // a door opens to a press of E or a blow (a kick, it flies open), unless it is locked: a key the hero carries opens the lock for
  // good, a lever opens every door of its lock at once
  const doorAt = (m, tx, ty) => (m.doors || []).find((d) => !d.open && d.cells.some(([x, y]) => x === tx && y === ty));
  const doorNear = (R, reach) => { const h = R.hero; return (R.map.doors || []).find((d) => !d.open && Math.hypot(d.x - h.x, d.y - h.y + 10) < reach); };
  // an open door's leaf stands on its hinge side and keeps the cells it is drawn over: a top or bottom wall's, edge-on, the left one of the two
  // door cells; a side wall's, ajar at ~60° from the gap's upper end, the upper cell of the door and the corridor cell beyond it
  // (the boss arena's doors stand open from the start and have no leaf)
  const leafCells = (d) => { if (d.arena) return []; const [x, y] = d.cells[0]; return d.dir === 'l' ? [[x, y], [x - 1, y]] : d.dir === 'r' ? [[x, y], [x + 1, y]] : [[x, y]]; };
  // (TASKS 1683) a leaf cell the hero stands in when the door opens takes hold only once he has stepped off it, or the leaf
  // would shove him a step through the doorway
  const inLeaf = (h, [x, y]) => Math.hypot(h.x - (x + 0.5) * TILE, (h.y - (y + 0.5) * TILE) * 1.6) < 31;
  const leafHeld = (d) => leafCells(d).filter(([x, y]) => !(d.wait || []).some(([a, b]) => a === x && b === y));
  function stepLeaves(S, R) { const m = R.map, h = R.hero;
    for (const d of m.doors || []) { if (!d.wait || !d.wait.length) continue; for (const [x, y] of d.wait) if (!inLeaf(h, [x, y])) mapw.blockOnce(m, y * m.W + x); d.wait = d.wait.filter((c) => inLeaf(h, c)); } }
  function openDoor(S, R, d, kick) {
    const m = R.map, h = R.hero, L = doorLock(m, d), i = m.doors.indexOf(d);
    if (d.arena && R.arena && R.arena.active) return;
    if (L) { if (L.kind !== 'key' || !(R.keys > 0)) { if (S.t - (d.nopeT ?? -9) > 1) { d.nopeT = S.t; ev(S, { k: 'locked', x: d.x, y: d.y, i });
          ev(S, { k: 'nope', x: h.x, y: h.y, s: L.kind === 'key' ? TXT('sim_world.openDoor.s') : TXT('sim_world.openDoor.s.2') }); } return; }
      R.keys--; mapw.unlatch(m, L, S.t); ev(S, { k: 'unlatch', x: d.x, y: d.y, i }); R.msg = { s: TXT('sim_world.openDoor.msg.s'), t: S.t }; }
    d.open = 1; d.openT = S.t; d.kick = kick ? 1 : 0; mapw.fillCells(m, d.cells, 1);
    d.wait = leafCells(d).filter((c) => inLeaf(h, c)); for (const [x, y] of leafHeld(d)) mapw.blockOnce(m, y * m.W + x);
    if (kick) R.trauma = Math.min(1, R.trauma + 0.15);
    ev(S, { k: 'door', x: d.x, y: d.y, i, kick: d.kick });
  }
  function hitDoors(S, R, x, y, rad, ax, arc) {
    for (const d of R.map.doors || []) { if (d.open) continue; const dx = d.x - x, dy = d.y - (y - 10), dd = Math.hypot(dx, dy);
      if (dd > rad + 24) continue; if (arc !== undefined && dd > 20 && Math.abs(angDiff(Math.atan2(dy, dx), ax)) > arc / 2 + 0.35) continue; openDoor(S, R, d, 1); } }
  // a lever on a top wall, worked from in front of it like a sconce
  const leverNear = (R) => { const h = R.hero; return (R.map.locks || []).find((L) => L.kind === 'lever' && !L.open && Math.abs(h.x - L.lever.x) < 36 && h.y > L.lever.y && h.y - L.lever.y < 90); };
  function pullLever(S, R, L) {
    const m = R.map, li = m.locks.indexOf(L); mapw.unlatch(m, L, S.t); R.trauma = Math.min(1, R.trauma + 0.25);
    ev(S, { k: 'lever', x: L.lever.x, y: L.lever.y, i: li });
    for (const d of m.doors) if (d.lock === li && !d.open) openDoor(S, R, d, 0);
    R.msg = { s: TXT('sim_world.pullLever.msg.s'), t: S.t };
  }
  // the secret the hero stands at: a banner to tear down, a statue to move, a sconce or a lever to pull with E; a false bookcase to break
  // (nothing of a cache still shut behind another: its cover is in a room he cannot be in)
  function secretUnder(R) { const h = R.hero, m = R.map, shut = (q) => q.parent !== undefined && !m.secrets[q.parent].open;
    return (m.secrets || []).find((q) => { if (q.open || shut(q)) return false;
      if (q.kind === 'banner') return Math.abs(h.x - q.x) < 40 && h.y > q.y && h.y - q.y < 64;
      if (q.kind === 'shelf' || q.kind === 'statue') return Math.abs(h.x - q.x) < 56 && h.y > q.y && h.y - q.y < 100;
      if (q.trig && q.trig.k === 'sconce') { const t = DG.byId(m.torches, q.trig.t); return t && Math.abs(h.x - t.x) < 36 && h.y > t.y && h.y - t.y < 90; }
      if (q.trig && q.trig.k === 'lever') return Math.abs(h.x - q.trig.x) < 36 && h.y > q.trig.y && h.y - q.trig.y < 90; return false; }); }
  const secretHow = (q) => (q.kind === 'puzzle' ? q.pz.k : q.kind === 'lever' ? q.trig.k : q.kind);
  // a puzzle (TASKS 1692): the piece the hero stands at, three levers on a wall or three candles on the floor worked in the order their scratches count
  function puzzleNear(R) { const h = R.hero, m = R.map; let best = null, bd = 1e9; for (const q of m.secrets || []) { if (q.open || !q.pz) continue; q.pz.items.forEach((it, i) => { if (it.on) return; const lev = q.pz.k === 'levers', d = lev ? Math.abs(h.x - it.x) : Math.hypot(h.x - it.x, h.y - it.y); if ((lev ? d < 36 && h.y > it.y && h.y - it.y < 90 : d < 46) && d < bd) { bd = d; best = { q, i }; } }); } return best; }
  function resetPuzzle(m, q) { q.pz.step = 0; q.pz.items.forEach((it, j) => { it.on = 0; delete it.at; if (q.pz.k === 'candles') { const d = m.decor.find((o) => o.pz === m.secrets.indexOf(q) && o.pzI === j); if (d) d.outUntil = 1e9; } }); }
  // the order is judged at a point set by difficulty (TASKS 1989): easy at every piece, normal from the second, hard once all are worked;
  // until then any piece takes, so a wrong order cannot be found piece by piece
  function usePuzzle(S, R, q, i) { const m = R.map, it = q.pz.items[i], n = q.pz.items.length, at = R.diff === 'hard' ? n : R.diff === 'easy' ? 1 : 2;
    it.on = 1; it.at = ++q.pz.step; ev(S, { k: 'click', x: it.x, y: it.y });
    if (q.pz.step >= at && q.pz.items.some((o) => o.on && o.n !== (o.at ?? o.n))) { resetPuzzle(m, q); ev(S, { k: 'nope', x: R.hero.x, y: R.hero.y, s: TXT('sim_world.pz.nope') }); return; }
    if (q.pz.k === 'candles') { const d = m.decor.find((o) => o.pz === m.secrets.indexOf(q) && o.pzI === i); if (d) d.outUntil = 0; }
    if (q.pz.step === n) openSecret(S, R, q); }
  function openChest(S, R, c) {
    if (c.open) return;
    if (c.hex !== undefined && !c.hexOk) { const E = SIMX.eventsOf(R).find((q) => q.id === 'hex' && q.room === c.hex); if (E && E.st === 'idle') SIMX.eventUse(S, R, E); return; }
    if (c.mimic) { wakeMimic(S, R, c); return; }
    if (c.sealed) { if (S.t - (c.nopeT ?? -9) > 1) { c.nopeT = S.t; ev(S, { k: 'nope', x: R.hero.x, y: R.hero.y, s: TXT('sim_world.openChest.sealed') }); } return; }
    const room = DG.roomAt(R.map, c.x, c.y), role = R.map.rooms[room];
    c.open = 1; c.openT = S.t; ev(S, { k: 'chest', x: c.x, y: c.y, tier: c.tier, boss: c.boss ? 1 : 0 }); R.trauma = Math.min(1, R.trauma + (c.boss ? 0.3 : c.tier >= 3 ? 0.12 : 0));
    if (c.trap) { c.fuseT = S.t + D.CHEST_TRAP.fuse; ev(S, { k: 'trapfuse', x: c.x, y: c.y, d: D.CHEST_TRAP.fuse }); }
    // its items were rolled on entering the floor (they count toward the floor's loot from the start); a chest from an older save rolls now
    const pre = !!c.loot; for (const it of c.loot || chestLoot(R, c)) drop(R, c.x, c.y + 10, { kind: 'item', item: it, pre });
    c.loot = [];
    if (!c.ambushRolled) {
      c.ambushRolled = 1;
      if (role && role.type === 'secret' && !cleared(R) && rnd(R) < 0.05 * ((D.FLOOR_MODS[R.map.mod] || {}).ambush || 1)) springAmbush(S, R, { room, n: ri(R, 2, 4), x: c.x, y: c.y });
    }
    if (c.key !== undefined) drop(R, c.x, c.y + 10, { kind: 'key', lock: c.key });
    if (c.quest && (R.quests || []).some((q) => q.id === c.quest)) drop(R, c.x, c.y + 10, { kind: 'qitem', quest: c.quest, ic: c.qic });
    const pay = c.boss ? c.pay || 0 : c.tier; if (pay) drop(R, c.x, c.y + 10, { kind: 'gold', n: Math.round((10 + dep(R) * 6 + ri(R, 0, 10)) * pay) });
  }
  // a mimic gets up off its chest's place; the chest stays in the list, loot and all, until the mimic dies
  function wakeMimic(S, R, c) { const E = ENEMIES.mimic, f = dep(R), h = R.hero, hp = Math.round(E.hp * BAL.hp * dif(R, 'hp') * D.hpAt(f)), id = R.nextId++;
    c.open = 1; c.openT = S.t; c.woke = id; c.ambushRolled = 1;
    R.en.push({ id, type: 'mimic', tier: c.tier, x: c.x, y: c.y, vx: 0, vy: 0, hp, max: hp, dmg: E.dmg * BAL.dmg * 1.35 * D.dmgAt(f) * STAGE(R).mob, elite: 0, room: DG.roomAt(R.map, c.x, c.y), st: 'rise', t0: S.t, face: h.x >= c.x ? 1 : -1, aimA: 0, cdT: S.t + E.rise + 0.25, hitT: -9, deadT: -1, dist: 0, kbx: 0, kby: 0, burn: 0, burnT: 0, summ: 'mimic', spawnT: S.t, seenT: S.t, hx: c.x, hy: c.y, ft: -9 });
    ev(S, { k: 'mimicwake', x: c.x, y: c.y, id }); R.trauma = Math.min(1, R.trauma + 0.3); R.msg = { s: TXT('sim_world.mimic.msg'), t: S.t, d: 2 }; }
  function mimicLoot(S, R, e) { const c = R.chests.find((o) => o.woke === e.id); if (!c) return;
    for (const it of c.loot || []) drop(R, e.x, e.y, { kind: 'item', item: it, pre: true }); c.loot = [];
    drop(R, e.x, e.y, { kind: 'gold', n: Math.round((10 + dep(R) * 6 + ri(R, 0, 10)) * 4) }); }
  // a trapped chest's blast, its fuse lit by the opening: it hurts, but it does not end a run on its own
  function stepChestTraps(S, R) { const h = R.hero, T = D.CHEST_TRAP;
    for (const c of R.chests) { if (!c.fuseT || S.t < c.fuseT) continue; c.fuseT = 0; c.bangT = S.t; ev(S, { k: 'trapbang', x: c.x, y: c.y, r: T.r }); ev(S, { k: 'boom', x: c.x, y: c.y - 20, big: 1, r: T.r }); R.trauma = Math.min(1, R.trauma + 0.5);
      if (Math.hypot(h.x - c.x, h.y - c.y) < T.r && h.hp > 1) { SIMX.hurtHero(S, R, Math.min(SIMX.heroSt(S).maxHp * T.hp, h.hp - 1), c.x, c.y - 10, 'spike'); if (S.t === h.hurtT) R.msg = { s: TXT('sim_world.chestTrap.msg'), t: S.t }; } } }
  // a boss's own chest holds what the boss used to drop (TASKS 1356): the same items in a better place, no new loot
  // rolled at the win, when the boss's own drop used to be, so the run's random stream keeps its order
  function bossLoot(R, b) { const its = SIMX.chapterEnd(R, b) ? LOOT.boss.map((o) => rollItem(R, dep(R), o.q, undefined, o)) : LOOT.mini.items.map((o) => rollItem(R, dep(R), o.q, undefined, o)); its[0] = SIMX.bossPrize(R, b, its[0]); for (const it of its) it.id = R.nextId++; return its; }
  function chestLoot(R, c) { if (c.boss) return [];
    const LT = c.mimic ? Object.assign({}, LOOT.chest[3], { n: LOOT.chest[c.tier].n }) : LOOT.chest[c.tier], out = [], Y = c.hall && D.MAGMA_HALLS.kinds[c.hall] ? D.MAGMA_HALLS.kinds[c.hall].pay : {};
    // (a magma hall's own pay, TASKS 1054: the forge's arms, the prison's stash)
    if (Y.forge) for (let i = 0; i < Y.forge.n; i++) out.push(rollItem(R, dep(R), LT.q, Y.forge.slots[Math.floor(rnd(R) * Y.forge.slots.length)], Object.assign({}, LT, { min: Y.forge.min })));
    else if (LT.p === undefined || rnd(R) < LT.p) for (let i = 0; i < LT.n; i++) out.push(rollItem(R, dep(R) + (c.up || 0), i ? LT.q * 0.8 : LT.q, undefined, LT));
    if (Y.stash) for (const [b, n] of Object.entries(Y.stash)) if (!SIMX.useless(R, b)) out.push(potion(b, n));
    if (rnd(R) < POT.chest) out.push(potion('hp_potion')); if (rnd(R) < (R.viaTown ? POT.scrollTown : POT.scroll)) out.push(potion('scroll'));
    for (const it of out) it.id = R.nextId++; return out; }

  Object.assign(SIMX, { looseVolley, setTrap,
    usePotion, wearIfFree, bossFight, readStep, useItem, castAbility, heroShot, stepTraps, breakPots, FOLK_OUCH, hitFolk, hitProps, hitChests,
    openSecret, shelfOf, heroOnPath, secretHow, puzzleNear, usePuzzle, debugSecrets, lootAudit, touchAudit, POT_DROPS, tearWebs, sweepShot, boltPropHit, boltPropAt, BREAKABLE, breakable, springAmbush, summonPack, doorAt, doorNear, openDoor, hitDoors, leafCells, leafHeld, stepLeaves,
    leverNear, pullLever, secretUnder, openChest, chestLoot, bossLoot, stepChestTraps, stepStatues, mimicLoot, hitWreck, coffinWakes });
})(typeof window !== 'undefined' ? window : globalThis);
