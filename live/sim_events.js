// live/sim_events.js — the event rooms (R-12, TASKS 361): a floor's events (R.events, from map.events), E at an event's spot, its
// yes/no question, its rule every step and its end. One of the sim's files (ARCHITECTURE.md §4.2).
(function (root) {
  const SIMX = root.SIMX, { D, DG, TILE, ev, mapw } = SIMX;
  // a rule per entry of data.js EVENTS.pool, every part optional: setup(R, E) as its floor is built; start(S, R, E) on «yes» (on E with
  // no question); step(S, R, E) every step while it runs; reward(S, R, E) as it ends. With no step it ends as it starts; a rule with a
  // step ends it by eventDone. The probe is the checks' and the QA's: never drawn (w 0), it ends at once
  // (`leave(S, R, E)`, optional too: the floor is left while it runs; it puts the event back as it was before «yes»)
  // a skull door's grates (TASKS 362): shut, each cell of them is a shut door's cell (5) for walking, sight and the minimap; the room's box holds the hero off its lava while they are down, as a sealed arena's does
  function grates(R, E, down) { const m = R.map, r = m.rooms[E.room];
    for (const g of E.gates || []) mapw.fillCells(m, g.cells, down ? 5 : 1);
    m.arenaBox = down ? [r.x, r.y, r.x + r.w, r.y + r.h] : null; }
  // (TASKS 2132) a floor kept or saved before its waves were rolled has the three it was laid with
  const trialN = (E) => E.waves || D.EVENTS.pool.trial.waves[0], trialPay = (E) => D.EVENTS.pool.trial.pay[trialN(E)];
  const trialFoes = (R, E) => R.en.filter((e) => e.summ === 'trial' && e.room === E.room && e.deadT < 0);
  function trialOff(S, R, E) { grates(R, E, 0); for (const e of trialFoes(R, E)) { e.deadT = S.t; e.hp = 0; } R.en = R.en.filter((e) => !(e.summ === 'trial' && e.room === E.room)); E.st = 'idle'; E.wave = 0; E.waveT = 0; E.tries = 0; S.saveN++; }
  const TRIAL = {
    start(S, R, E) { const P = D.EVENTS.pool.trial, h = R.hero; grates(R, E, 1); E.wave = 0; E.waveT = S.t + P.gap / 2;
      ev(S, { k: 'ambush', x: h.x, y: h.y }); ev(S, { k: 'grates', room: E.room, x: E.x, y: E.y }); R.trauma = Math.min(1, R.trauma + 0.3); R.msg = { s: TXT('EVENTS.trial.start'), t: S.t, d: 3 }; },
    // a wave rises at its moment, as many as find room; the next one a gap after the last of it falls, the chest after the last.
    // The hero out of the room's box some other way than through a grate (a leap, a blink) ends it as if he had never said «yes»
    step(S, R, E) { const P = D.EVENTS.pool.trial, h = R.hero, r = R.map.rooms[E.room], N = trialN(E); if (h.deadT >= 0) return;
      if (!(h.x >= r.x * TILE && h.y >= r.y * TILE && h.x < (r.x + r.w) * TILE && h.y < (r.y + r.h) * TILE)) { trialOff(S, R, E); R.msg = { s: TXT('EVENTS.trial.fail'), t: S.t }; return; }
      if (E.waveT > 0) { if (S.t < E.waveT) return;
        const last = E.wave === N - 1, n = SIMX.summonPack(S, R, E.room, D.EVENTS.trialWave(E.wave, N, SIMX.dep(R)), 'trial', 1, last ? P.elites : 0);
        // a room with no free spot for it (the hero's foot, a crowd) gets another try; past the cap the wave is let go, so it never hangs
        if (!n && (E.tries = (E.tries || 0) + 1) < P.tries) { E.waveT = S.t + P.retry; return; }
        E.waveT = 0; E.tries = 0; if (n) R.msg = { s: (last ? TXT('EVENTS.trial.last', { n: E.wave + 1, of: N }) : TXT('EVENTS.trial.wave', { n: E.wave + 1, of: N })), t: S.t, d: 2 }; S.saveN++; return; }
      if (trialFoes(R, E).length) return;
      if (++E.wave >= N) eventDone(S, R, E); else E.waveT = S.t + P.gap; },
    reward(S, R, E) { const Y = trialPay(E); grates(R, E, 0);
      const c = { x: E.x, y: E.y, tier: Y.chest, up: Y.up || 0, open: 0, trial: 1 }, f = SIMX.fstat(R); c.loot = SIMX.chestLoot(R, c); R.chests.push(c); f.lootN += c.loot.length;
      ev(S, { k: 'grates', room: E.room, x: E.x, y: E.y, up: 1 }); ev(S, { k: 'summon', x: E.x, y: E.y }); },
    sayN: trialN, leave: trialOff };
  // the blood altar (TASKS 363): the cut is a wound like any other (its flash, its number), but no armour, dodge or shield takes it
  const BLOOD = {
    start(S, R, E) { const P = D.EVENTS.pool.blood, h = R.hero, n = Math.max(0, Math.min(h.hp - 1, Math.round(h.hp * P.cost)));
      h.hp -= n; h.hurtT = S.t; R.trauma = Math.min(1, R.trauma + 0.25); ev(S, { k: 'hurt', x: h.x, y: h.y - 40, n, blow: n, side: h.x > E.x ? 1 : -1, src: 'blood', actor: null }); },
    reward(S, R, E) { const P = D.EVENTS.pool.blood, it = SIMX.rollItem(R, SIMX.dep(R), P.item.q, undefined, P.item);
      SIMX.drop(R, E.x, E.y + 18, { kind: 'item', item: it }); ev(S, { k: 'summon', x: E.x, y: E.y }); } };
  // the cursed chest (TASKS 364): a chest of the floor's from its first moment (its finds count in the floor's loot), but E or a blow at
  // it opens its question, never the lid; «yes» opens it and the floor's curse falls
  const hexChest = (R, E) => R.chests.find((c) => c.hex === E.room);
  const HEX = {
    setup(R, E) { const P = D.EVENTS.pool.hex, c = { x: E.x, y: E.y, tier: P.chest, up: P.up, open: 0, hex: E.room }; c.loot = SIMX.chestLoot(R, c); R.chests.push(c); },
    reward(S, R, E) { const c = hexChest(R, E); E.hex = 1; if (c) { c.hexOk = 1; SIMX.openChest(S, R, c); } ev(S, { k: 'curse', x: E.x, y: E.y - 40 }); } };
  // the fountain (TASKS 364): its fate thrown at the drink, by the run's dice (a save holds them, so a reload throws the same)
  const FOUNTAIN = {
    reward(S, R, E) { const P = D.EVENTS.pool.fountain, h = R.hero;
      if (!E.fate) E.fate = SIMX.rnd(R) >= P.odd ? 'heal' : SIMX.rnd(R) < 0.5 ? 'bless' : 'hex';
      if (E.fate === 'heal') { h.hp = SIMX.heroSt(S).maxHp; ev(S, { k: 'spring', x: E.x, y: E.y }); }
      else if (E.fate === 'bless') { h.bless = 1; h.blessTo = Math.max(h.blessTo || 0, R.floor); ev(S, { k: 'bless', x: h.x, y: h.y, id: 'bless', s: D.GIFTS.find((g) => g.id === 'bless').name, cost: 0 }); }
      else { E.hex = 1; ev(S, { k: 'curse', x: h.x, y: h.y - 40 }); }
      R.msg = { s: E.fate === 'heal' ? TXT('EVENTS.fountain.heal') : E.fate === 'bless' ? TXT('EVENTS.fountain.bless') : TXT('EVENTS.fountain.hex'), t: S.t, d: 4 }; } };
  // the goblin's table (TASKS 365): the least stake is set as the floor is built, so the question can name it; with less gold than that
  // the goblin asks nothing. The player raises it in the window by steps of that least stake, up to bet.most of them and the gold he
  // holds. At «yes» each die falls on the run's dice (a save holds them, so a reload throws the same) and the faces alone decide
  const DICE_FATES = ['lose', 'win', 'jack'];
  // the throw's lines name two faces, so the table throws two dice
  const DIE_COUNT = 2;
  const DICE_LINE = { lose: (p) => TXT('EVENTS.dice.lose', p), win: (p) => TXT('EVENTS.dice.win', p), jack: (p) => TXT('EVENTS.dice.jack', p) };
  const diceFate = (faces) => { const P = D.EVENTS.pool.dice, sum = faces.reduce((a, b) => a + b, 0);
    return faces.every((f) => f === faces[0]) ? 'jack' : sum >= P.winSum ? 'win' : 'lose'; };
  // a pair of faces that throws the fate, by the table's own rule (the highest such pair, so its line names faces apart from small sums)
  const diceFacesOf = (fate) => { const F = D.EVENTS.pool.dice.faces; let got = null; for (let a = 1; a <= F; a++) for (let b = a; b <= F; b++) if (diceFate([a, b]) === fate) got = [a, b]; return got; };
  const diceThrow = (R) => Array.from({ length: DIE_COUNT }, () => 1 + Math.floor(SIMX.rnd(R) * D.EVENTS.pool.dice.faces));
  const diceBetTop = (R, E) => Math.max(1, Math.min(D.EVENTS.pool.dice.bet.most, Math.floor(R.hero.gold / E.stake)));
  // (never over the gold held: a window opened before a reload or a load may face a hero with less than the least stake)
  const diceBet = (R, E) => Math.min(R.hero.gold, E.stake * Math.min(E.betK || 1, diceBetTop(R, E)));
  const DICE = {
    sayN: (E) => E.stake,
    setup(R, E) { const P = D.EVENTS.pool.dice; E.stake = Math.round(P.stake[0] + P.stake[1] * SIMX.dep(R)); },
    can(S, R, E) { if (R.hero.gold >= E.stake) return true; R.msg = { s: TXT('EVENTS.dice.broke', { n: E.stake }), t: S.t, d: 3 }; ev(S, { k: 'nope', x: R.hero.x, y: R.hero.y }); return false; },
    open(S, R, E) { E.betK = 1; },
    bet: (R, E) => ({ n: diceBet(R, E), k: Math.min(E.betK || 1, diceBetTop(R, E)), top: diceBetTop(R, E), topN: E.stake * diceBetTop(R, E) }),
    betStep(S, R, E, d) { const k = Math.min(E.betK || 1, diceBetTop(R, E)), next = Math.max(1, Math.min(diceBetTop(R, E), k + d));
      if (next === k) { ev(S, { k: 'nope', x: R.hero.x, y: R.hero.y }); return; } E.betK = next; ev(S, { k: 'ui', x: E.x, y: E.y }); },
    reward(S, R, E) { const P = D.EVENTS.pool.dice, h = R.hero, n = diceBet(R, E);
      if (!E.faces) E.faces = diceThrow(R); E.fate = diceFate(E.faces); E.bet = n;
      const back = n * P.pay[DICE_FATES.indexOf(E.fate)]; h.gold += back - n; R.goldTot += Math.max(0, back - n);
      ev(S, { k: 'dice', x: E.x, y: E.y, fate: E.fate }); if (back) ev(S, { k: 'gold', x: h.x, y: h.y, n: back });
      const [a, b] = E.faces; R.msg = { s: DICE_LINE[E.fate]({ a, b, n: back, bet: n }), t: S.t, d: 4 }; } };
  // the dark room (TASKS 365): it starts as the hero steps in (stepEvents) and ends as the last of its pack falls; the pack's loot
  // falls twice (lootK, in killEnemy)
  const darkFoes = (R, E) => R.en.filter((e) => e.room === E.room && e.deadT < 0 && !e.summ);
  const DARK = {
    start(S, R, E) { R.msg = { s: TXT('EVENTS.dark.enter'), t: S.t, d: 4 }; ev(S, { k: 'dark', x: E.x, y: E.y }); },
    step(S, R, E) { if (!darkFoes(R, E).length) eventDone(S, R, E); } };
  // the captive's ways out: the floor's merchant, if it has one, and the stairs up (where the hero stands at them); on a floor laid
  // with no stairs up, the merchant or else the start room. Read from the map each step, so a save made on his way, older ones too,
  // keeps leading him right
  const captiveGoals = (R) => { const m = R.map, shop = m.shop && R.shop ? [{ k: 'shop', x: m.shop.front.x, y: m.shop.front.y }] : [];
    if (m.up) { const [x, y] = DG.arrivalAt(m.up, m.biome); return [...shop, { k: 'up', x, y }]; }
    return shop.length ? shop : [{ k: 'up', x: m.spawn.x, y: m.spawn.y }]; };
  // his thanks as he walks out name the ways out he has on this floor
  const captiveGoLine = (goals) => { const has = (k) => goals.some((g) => g.k === k);
    return !has('shop') ? TXT('EVENTS.captive.go.up') : has('up') ? TXT('EVENTS.captive.go.both') : TXT('EVENTS.captive.go.shop'); };
  const captiveGoalReached = (R, x, y) => captiveGoals(R).find((g) => Math.hypot(g.x - x, g.y - y) < D.EVENTS.pool.captive.reach);
  // the captive: he walks out after the hero and is home at whichever of his goals he is brought to first.
  // He paths by the monsters' way field to the hero's cell, never straight at him (a straight line takes no account of his cage), so he walks only where a monster could (never lava, a shut door or a
  // grate); out of its reach he waits. The floor left, he stays where he stood (no leave rule) and goes on when the hero is back
  const awake = (e) => e.deadT < 0 && e.st !== 'idle' && e.st !== 'home';
  const CAPTIVE = {
    // the cage's cells are blocked as a story captive's are (1328): the way fields then lead round it, not into its bars
    setup(R, E) { const m = R.map, tx = Math.floor(E.x / TILE), ty = Math.floor(E.y / TILE); for (let y = ty - 1; y <= ty; y++) for (let x = tx - 1; x <= tx + 1; x++) mapw.blockOnce(m, y * m.W + x); },
    can(S, R, E) { if (R.keys > 0) return true; R.msg = { s: TXT('EVENTS.captive.nokey'), t: S.t, d: 3 }; ev(S, { k: 'nope', x: R.hero.x, y: R.hero.y }); return false; },
    start(S, R, E) { const P = D.EVENTS.pool.captive; R.keys--;
      delete E.goal; Object.assign(E, { px: E.x, py: E.y + 40, vx: 0, vy: 0, dist: 0, hits: P.hits, hurtT: -9 });
      ev(S, { k: 'unlatch', x: E.x, y: E.y }); R.msg = { s: captiveGoLine(captiveGoals(R)), t: S.t, d: 4 }; },
    step(S, R, E) { const P = D.EVENTS.pool.captive, m = R.map, h = R.hero, o = { x: E.px, y: E.py, vx: E.vx, vy: E.vy };
      if (h.deadT >= 0) return;
      const foes = R.en.filter((e) => awake(e) && Math.hypot(e.x - o.x, e.y - o.y) < P.fear);
      if (S.t - E.hurtT >= P.cd && foes.some((e) => Math.hypot(e.x - o.x, e.y - o.y) < (D.ENEMIES[e.type].r || 14) + P.r + 8)) {
        E.hurtT = S.t; E.hits--; ev(S, { k: 'captive', x: o.x, y: o.y - 40, hurt: 1 });
        if (E.hits <= 0) { E.st = 'done'; E.lost = 1; E.t1 = S.t; R.msg = { s: TXT('EVENTS.captive.lost'), t: S.t, d: 4 }; ev(S, { k: 'captive', x: o.x, y: o.y, gone: 1 }); S.saveN++; return; } }
      const home = captiveGoalReached(R, o.x, o.y); if (home) { E.goal = home; eventDone(S, R, E); return; }
      const dx = h.x - o.x, dy = h.y - o.y, d = Math.hypot(dx, dy), F = SIMX.flow(m, Math.floor(h.x / TILE), Math.floor(h.y / TILE)), here = F[Math.floor(o.y / TILE) * m.W + Math.floor(o.x / TILE)];
      const go = !foes.length && d > P.gap && here >= 0 ? 1 : 0;
      SIMX.steer(o, P, m, F, go, dx, dy, 1e9); if (!go) { const k = Math.exp(-14 * SIMX.DT); o.vx *= k; o.vy *= k; }
      SIMX.move(m, o, o.vx * SIMX.DT, o.vy * SIMX.DT, P.r, true); SIMX.shove(m, o, P.r, true, SIMX.solids(R));
      E.dist += Math.hypot(o.x - E.px, o.y - E.py); E.px = o.x; E.py = o.y; E.vx = o.vx; E.vy = o.vy; },
    reward(S, R, E) { const P = D.EVENTS.pool.captive;
      if (E.goal.k === 'shop' && R.shop) { for (const g of R.shop.goods) g.price = Math.max(1, Math.round(g.price * (1 - P.off))); R.shop.off = P.off; R.msg = { s: TXT('EVENTS.captive.shop'), t: S.t, d: 5 }; ev(S, { k: 'captive', x: E.px, y: E.py, gone: 1, home: 1 }); return; }
      const n = Math.round(P.shards[0] + P.shards[1] * SIMX.dep(R)); SIMX.giveShards(S, R, n, E.px, E.py - 40, ''); R.msg = { s: TXT('EVENTS.captive.up', { n }), t: S.t, d: 5 };
      ev(S, { k: 'captive', x: E.px, y: E.py, gone: 1, home: 1 }); } };
  // the library (TASKS 368): its book is chosen as it is opened, by what the player has read by then, and kept on the event, so the
  // journal and a reload agree; a one-off read here is the run's, as one picked up off the floor is
  const LIBRARY = {
    start(S, R, E) { const n = SIMX.libraryNote(S, R, E); if (!n) return; E.note = n.id; if (!n.chain) (R.notesUsed || (R.notesUsed = [])).push(n.id); SIMX.openNote(S, R, { note: n.id, x: E.x, y: E.y }); },
    reward(S, R, E) { const n0 = Math.round(D.xpNeed(R.hero.lvl) * D.EVENTS.pool.library.xp), n = Math.round(n0 * SIMX.dif(R, 'xp')); SIMX.gainXp(S, R, n0);
      R.msg = { s: E.note ? TXT('EVENTS.library.done', { n }) : TXT('EVENTS.library.empty', { n }), t: S.t, d: 5 }; } };
  const EVENT_RULES = { probe: {}, trial: TRIAL, blood: BLOOD, hex: HEX, fountain: FOUNTAIN, dice: DICE, dark: DARK, captive: CAPTIVE, library: LIBRARY };
  const lootK = (R, e) => { const E = e.room !== undefined && e.room >= 0 && eventsOf(R).find((q) => q.id === 'dark' && q.room === e.room); return E ? D.EVENTS.pool.dark.loot : 1; };
  // the cells the minimap leaves out: the dark rooms' (TASKS 365), their wings too
  function darkMask(R) { const m = R.map, out = new Set();
    for (const E of eventsOf(R)) { if (!D.EVENTS.pool[E.id] || !D.EVENTS.pool[E.id].hide) continue; const r = m.rooms[E.room];
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) out.add(y * m.W + x);
      for (const [a, b, c, d] of r.wings || []) for (let y = b; y < b + d; y++) for (let x = a; x < a + c; x++) out.add(y * m.W + x); }
    return out; }
  // the cells a dark room puts out: its own open floor as its form cut it (never a neighbour's floor its box reaches over) and the rock
  // touching that floor, so its walls stand dark over it and the dark ends along the room's own edge
  function darkRoomCells(m, r) { const W = m.W, H = m.H, out = new Set(), floor = [];
    for (const [bx, by, bw, bh] of DG.rectsOf(r)) for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) {
      const k = y * W + x; if (!DG.isRockCell(m.cells[k]) && DG.roomAt(m, (x + 0.5) * TILE, (y + 0.5) * TILE) === r.id) floor.push(k); }
    for (const k of floor) { const x = k % W, y = (k - x) / W; out.add(k);
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && X < W && Y >= 0 && Y < H && DG.isRockCell(m.cells[Y * W + X])) out.add(Y * W + X); } }
    return out; }
  // the floor's curses (TASKS 364): each the cursed chest's or a bitter fountain's, kept with the floor in its events
  const hexN = (R) => (R.events || []).filter((E) => E.hex).length;
  // a floor's blessing from its fountain comes back with the floor: arrive() clears the hero's, then this gives it again
  function eventsArrive(R) { const h = R.hero; if ((R.events || []).some((E) => E.fate === 'bless')) { h.bless = 1; h.blessTo = Math.max(h.blessTo || 0, R.floor); } }
  const eventsOf = (R) => R.events || [];
  // an event's question, its {n} the rule's own number (sayN: the goblin's stake, the skull door's waves)
  // an event's stake in its window, { n, k, top, topN } (n gold, k steps of top, topN gold at most), or null for an event with none
  const eventBet = (R, E) => { const F = EVENT_RULES[E.id]; return F && F.bet ? F.bet(R, E) : null; };
  const eventSay = (E) => { const P = D.EVENTS.pool[E.id], F = EVENT_RULES[E.id] || {}; return F.sayN ? P.say.replace('{n}', F.sayN(E)) : P.say; };
  // the skull door's fight for the HUD (TASKS 2132): its wave, the one up or the next to rise, of how many
  const trialWaveOf = (R) => { const E = eventsOf(R).find((q) => q.id === 'trial' && q.st === 'on'); return E ? { n: Math.min(E.wave + 1, trialN(E)), of: trialN(E) } : null; };
  function eventsBuild(R) {
    R.events = (R.map.events || []).map((e) => Object.assign({ st: 'idle' }, e));
    for (const E of R.events) { const F = EVENT_RULES[E.id]; if (F && F.setup) F.setup(R, E); } }
  const eventNear = (R) => { const h = R.hero; return eventsOf(R).find((E) => E.st === 'idle' && !D.EVENTS.pool[E.id].walk && Math.hypot(E.x - h.x, E.y - h.y) < (D.EVENTS.pool[E.id].near || D.EVENTS.near)) || null; };
  // «Нет» in focus, so Enter alone never takes a risk
  function eventUse(S, R, E) {
    const F = EVENT_RULES[E.id]; if (F && F.can && !F.can(S, R, E)) return;
    if (!D.EVENTS.pool[E.id].ask) { eventStart(S, R, E); return; }
    if (F && F.open) F.open(S, R, E);
    R.evAsk = R.events.indexOf(E); S.screen = 'event'; S.focus = 'evNo'; S.hover = ''; ev(S, { k: 'ui', x: E.x, y: E.y }); }
  function eventStart(S, R, E) {
    if (E.st !== 'idle') return; const F = EVENT_RULES[E.id] || {}; E.st = 'on'; E.t0 = S.t; if (F.start) F.start(S, R, E);
    if (E.st === 'on' && !F.step) eventDone(S, R, E); S.saveN++; }
  // the end: its reward, its line, and `qevent` with its room, the lair quest's word (1021)
  function eventDone(S, R, E) {
    if (E.st === 'done') return; const F = EVENT_RULES[E.id] || {}, P = D.EVENTS.pool[E.id]; E.st = 'done'; E.t1 = S.t;
    if (F.reward) F.reward(S, R, E); if (P.done) R.msg = { s: P.done, t: S.t };
    ev(S, { k: 'qevent', room: E.room, event: E.id, x: E.x, y: E.y }); S.saveN++; }
  // the floor left with an event running: back to how it stood before «yes», so the floor kept (or saved) never holds a half-fought one
  function eventsLeave(S, R) { for (const E of eventsOf(R)) if (E.st === 'on') { const F = EVENT_RULES[E.id]; if (F && F.leave) F.leave(S, R, E); } }
  function stepEvents(S, R) { const h = R.hero;
    for (const E of eventsOf(R)) if (E.st === 'idle' && D.EVENTS.pool[E.id].walk && h.deadT < 0 && DG.roomAt(R.map, h.x, h.y) === E.room) eventStart(S, R, E);
    for (const E of eventsOf(R)) if (E.st === 'on') { const F = EVENT_RULES[E.id]; if (F && F.step) F.step(S, R, E); } }
  Object.assign(SIMX, { EVENT_RULES, captiveGoals, captiveGoalReached, DICE_FATES, DICE_LINE, diceFate, diceFacesOf, eventBet, trialN, trialPay, eventSay, trialWaveOf, lootK, darkMask, darkRoomCells, hexN, eventsArrive, eventsOf, eventsBuild, eventNear, eventUse, eventStart, eventsLeave, stepEvents });
})(typeof window !== 'undefined' ? window : globalThis);
