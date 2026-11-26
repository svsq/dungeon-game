// live/sim_town.js — the town: townsfolk, workshops, quests, talk, the storage chest, altars, the merchant.
// One of the sim's files (ARCHITECTURE.md §4.2): names from earlier files come from SIMX at load, calls into later ones go through SIMX.
(function (root) {
  const SIMX = root.SIMX;
  const {
    AFFIXES, BASES, D, DG, DT, ENEMIES, K, MOD, RARITY, RUN, STAGE, TILE, arenaSealed, bagAdd, bossFight, counted, dep, doorNear, drop,
    eliteK, enterFloor, ev, gainXp, gateNear, giveShards, has, heroSt, hidden, isCons, itemIcon, itemName, itemPower, exitKind, campaignDone, leverNear,
    mapw, msgChain, openChest, openDoor, openSecret, pick, potion, pullLever, queueMsg, rnd, rollAffixes, rollItem, rollMods, sealOf, secretUnder, standNear } = SIMX;
  // ---------------- the townsfolk (R-17, TASKS 1015) ----------------
  // each townsperson's state: where it stands, its round (the walkers), the crate the porter carries, what it says. Walkers ease
  // in and out of their pace, step round each other and the hero (or wait), and stop to talk; a stop that stays blocked is skipped
  const FOLK_R = { child: 9, hen: 8 }, folkR = (f) => FOLK_R[f.role] || 12;
  // hens keep a sprite's width apart (about 25 px) in plain distance: by the bodies' gap alone they met 13.6 px apart, one over the other
  const HEN_APART = 26;
  // the ring round the grain the hens peck on, each at its own angle: wide enough that three hens keep HEN_APART there
  const HEN_GRAIN_RING = [22, 16];
  const folkOf = (R) => R.folk || (R.folk = folkHere(R, D.folkInit(R.map.town.npcs)));
  const townOk = (m) => m.town.walkOk || Object.defineProperty(m.town, 'walkOk', { value: DG.townWalk(m), enumerable: false }).walkOk;
  const folkFree = (m, x, y, r) => { const ok = townOk(m); return [[0, 0], [-r, 0], [r, 0], [0, -0.6 * r], [0, 0.5 * r]].every(([dx, dy]) => ok[Math.floor((y + dy) / TILE) * m.W + Math.floor((x + dx) / TILE)]); };
  // a talk lasts FOLK_SAY s from its start, or ends when the hero walks off
  const folkTalk = (f, t) => f.near && t - f.sayT < D.FOLK_SAY;
  const HOLD_SIDE = 6, GAIT_TURN = 0.08, GAIT_SNAP = 2;
  function folkHeld(R, f, t) { const H = D.FOLK_HOLD, h = R.hero, dx = f.x - h.x, dy = f.y - h.y, d = Math.hypot(dx, dy), v = Math.hypot(h.vx, h.vy);
    if (f.holdA != null) { if (h.deadT < 0 && d <= H.keep && t >= f.holdA && t - f.holdA < H.max && questMark(R, f.role)) return true; if (t - f.holdA >= H.max) f.holdC = t + H.cool; f.holdA = null; return false; }
    // not by the way down: E there takes the way before the talk (TASKS 1600), a giver held at the stairs sent the hero down instead
    const m = R.map, byWay = [m.down, exitKind(R) && m.exit].some((q) => q && Math.hypot(q.x - f.x, q.y - f.y) < H.way);
    if (h.deadT >= 0 || d > H.near || byWay || t < (f.holdC ?? -9) || v < H.heroV || h.vx * dx + h.vy * dy < H.toward * v * d || !questMark(R, f.role)) return false;
    f.holdA = t; return true; }
  const folkPause = (f, stop) => (f.role === 'porter' || f.role === 'mason' ? (stop && stop.act ? 1.8 : 0) : D.FOLK[f.role].pause || 0);
  // a hen (TASKS 1032): scatters from the hero who comes close (and from a walker's feet), runs to the child's grain and pecks there, else wanders about its
  // place a few steps at a time. f.goal { x, y, v, k: the grain it came for }; f.next: when it may pick its next spot
  const henRnd = (a, b) => { const x = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return x - Math.floor(x); };
  function henGoal(R, f, n, t) {
    const h = R.hero, dh = Math.hypot(h.x - f.x, (h.y - f.y) * 1.25), w = R.folk.find((q) => q.go && q.spd > 4 && Math.hypot(q.x - f.x, (q.y - f.y) * 1.25) < 34), sc = h.deadT < 0 && dh < 58 ? h : w;
    if (sc) { const a = Math.atan2(f.y - sc.y, f.x - sc.x) + 0.6 * (henRnd(f.i, Math.floor(t)) - 0.5); f.next = t + 1 + henRnd(f.i, t); if (t - (f.scareL ?? -9) > 0.6) f.scareT = t; f.scareL = t;
      return (f.goal = { x: f.x + Math.cos(a) * 44, y: f.y + Math.sin(a) * 30, v: 80 }); }
    const gr = R.grain; if (gr && t - gr.t < 7 && Math.hypot(gr.x - f.x, gr.y - f.y) < 190 && (!f.goal || f.goal.k !== gr.t))
      f.goal = { x: gr.x + HEN_GRAIN_RING[0] * Math.cos(f.i * 2.1), y: gr.y + HEN_GRAIN_RING[1] * Math.sin(f.i * 2.1), v: 42, k: gr.t };
    if (f.goal && f.goal.k && t - f.goal.k > 7) f.goal = null;
    if (!f.goal && t >= (f.next || 0)) { const a = 2 * Math.PI * henRnd(f.i, t), r = 10 + 26 * henRnd(t, f.i);
      f.goal = { x: n.x + Math.cos(a) * r, y: n.y + Math.sin(a) * r * 0.6, v: 22 }; f.next = t + 2 + 3 * henRnd(f.i + 7, t); }
    return f.goal; }
  // the mine's cart comes down the rails on the winch's rope to the mason and is hauled back once he has emptied it
  const CART_V = 52, CART_LOAD = 3, railLen = (m) => { const T = m.town; if (T.railLen) return T.railLen; let d = 0; T.rails.forEach((k, i) => { if (i) { const p = T.rails[i - 1]; d += Math.hypot(k % m.W - p % m.W, Math.floor(k / m.W) - Math.floor(p / m.W)) * TILE; } });
    Object.defineProperty(T, 'railLen', { value: d, enumerable: false }); return d; };
  const railAt = (m, s) => { const T = m.town, c = (k) => [(k % m.W + 0.5) * TILE, (Math.floor(k / m.W) + 0.5) * TILE]; let d = s; for (let i = 1; i < T.rails.length; i++) { const [ax, ay] = c(T.rails[i - 1]), [bx, by] = c(T.rails[i]), l = Math.hypot(bx - ax, by - ay); if (d <= l) return [ax + (bx - ax) * d / l, ay + (by - ay) * d / l]; d -= l; } return c(T.rails[T.rails.length - 1]); };
  const cartOf = (R) => R.cart || (R.cart = { s: railLen(R.map), st: 'at', load: CART_LOAD, t: 0 });
  function stepCart(S, R, C, t) {
    const m = R.map, L = railLen(m), h = R.hero, down = C.st === 'down';
    C.s = Math.max(0, Math.min(L, C.s));
    const remaining = down ? L - C.s : C.s, [cx, cy] = railAt(m, C.s);
    const [nx, ny] = railAt(m, C.s + (down ? 1 : -1) * Math.min(4, remaining));
    const dl = Math.hypot(nx - cx, ny - cy), dx = (nx - cx) / (dl || 1), dy = (ny - cy) / (dl || 1);
    const ahead = (h.x - cx) * dx + (h.y - cy) * dy, off = (h.y - cy) * dx - (h.x - cx) * dy;
    const near = dl > 0 && (down || C.st === 'up') && h.deadT < 0 && ahead >= 0 && ahead <= Math.min(48, remaining) && Math.abs(off) < 18;
    const rolling = t < (C.pushT || 0), block = near && !rolling;
    // it waits for a hero on the rails, but no longer than a moment: he must not be able to hold up the yard, and once it has made up its mind it rolls on
    if (near && rolling) { const side = off >= 0 ? 1 : -1; SIMX.move(R.map, h, -dy * side * 120 * DT, dx * side * 120 * DT, K.R); }
    if (block && !C.held) ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.cart') });
    C.held = block ? (C.held || 0) + DT : 0; if (C.held >= 3) { C.held = 0; C.pushT = t + 5; }
    const v = block ? 0 : CART_V * Math.min(1, 0.2 + Math.min(C.s, L - C.s) / 44);
    if (C.st === 'down') { C.s = Math.min(L, C.s + v * DT); if (C.s >= L) { C.st = 'at'; C.atT = t; } }
    else if (C.st === 'at') { if (C.load <= 0 && t >= C.t) C.st = 'up'; }
    else if (C.st === 'up') { C.s = Math.max(0, C.s - v * DT); if (C.s <= 0) { C.st = 'in'; C.t = t + 6; C.load = CART_LOAD; } }
    else if (t >= C.t) C.st = 'down'; }
  // ---------------- the Keeper's welcome (TASKS 1849) ----------------
  // a new game's first steps in the town: after a breath he leaves the fire, comes over to the hero (held meanwhile) with a word on
  // the way and opens the first talk, then goes back to the fire. R.greet: 1 armed by startRun, { st } while it plays, 'done' after;
  // a run saved before it (or past it) has none and is never greeted
  const GREET = { wait: 0.9, gap: 64, meet: 0.45, stuck: 3, give: 14, late: 1.5 }, GREET_V = 40;
  const greetHold = (R) => !!(R.town && R.greet && R.greet.st && R.greet.st !== 'home' && R.greet.st !== 'back');
  const workFace = (R, f) => (R.map.town.svc.fire.x >= R.map.town.npcs[f.i].x ? 1 : -1);
  // the way there on the town's walkable cells, benches kept out, cut to the corners a body clears in a straight line
  // (open: the goal's cell is let in, his own place by the fire; a meeting spot must be free and reached, else there is no way)
  function greetPath(R, f, x1, y1, open = true) { const m = R.map, W = m.W, ok = townOk(m).slice(), r = folkR(f), cell = (x, y) => Math.floor(y / TILE) * W + Math.floor(x / TILE);
    for (const d of m.decor) if (d.role === 'bench') ok[cell(d.x, d.y)] = false;
    const pit = m.torches.filter((q) => q.kind === 'fire'), offPit = (x, y) => pit.every((q) => Math.hypot(x - q.x, (y - q.y) * 1.3) > 46);
    ok.forEach((v, k) => { if (v && !offPit((k % W + 0.5) * TILE, (Math.floor(k / W) + 0.5) * TILE)) ok[k] = false; });
    const free = (x, y) => offPit(x, y) && [[0, 0], [-r, 0], [r, 0], [0, -0.6 * r], [0, 0.5 * r]].every(([dx, dy]) => ok[cell(x + dx, y + dy)]);
    if (!open && !free(x1, y1)) return null;
    const s = cell(f.x, f.y), g = cell(x1, y1), from = new Int32Array(ok.length).fill(-1), q = [s]; ok[s] = ok[g] = true; from[s] = s;
    while (q.length && from[g] < 0) { const k = q.shift(), x = k % W;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const n = k + dy * W + dx;
        if ((x === 0 && dx < 0) || (x === W - 1 && dx > 0) || n < 0 || n >= ok.length || !ok[n] || from[n] >= 0 || (dx && dy && (!ok[k + dx] || !ok[k + dy * W]))) continue; from[n] = k; q.push(n); } }
    if (g === s || (from[g] < 0 && open)) return [{ x: x1, y: y1 }]; if (from[g] < 0) return null;
    const cs = []; for (let k = g; k !== s; k = from[k]) cs.unshift({ x: (k % W + 0.5) * TILE, y: (Math.floor(k / W) + 0.5) * TILE }); cs[cs.length - 1] = { x: x1, y: y1 };
    const line = (a, b) => { const n = Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 6); for (let i = 1; i < n; i++) if (!free(a.x + (b.x - a.x) * i / n, a.y + (b.y - a.y) * i / n)) return false; return true; };
    const out = []; let at = { x: f.x, y: f.y }, i = 0;
    while (i < cs.length) { let j = cs.length - 1; while (j > i && !line(at, cs[j])) j--; out.push(cs[j]); at = cs[j]; i = j + 1; }
    return out; }
  // where he stops: beside the hero on his own side of him, else the other side, else a step off, a little farther out if need be;
  // only a free spot (no bench, the fire or a wall) he can walk to. { x, y, path }, or null: nowhere near the hero to stand
  function greetSpot(R, f) { const h = R.hero, sd = f.x >= h.x ? 1 : -1;
    for (const g of [GREET.gap, GREET.gap * 1.15]) for (const [dx, dy] of [[sd, 0], [-sd, 0], [sd, 0.6], [sd, -0.6], [-sd, 0.6], [-sd, -0.6], [0, 1], [0, -1]]) { const x = h.x + dx * g, y = h.y + dy * g + 2;
      if (!folkFree(R.map, x, y, folkR(f))) continue; const path = greetPath(R, f, x, y, false); if (path) return { x, y, path }; }
    return null; }
  function stepGreet(S, R, F) { const G = R.greet, t = S.t, h = R.hero, k = F.find((q) => q.role === 'keeper');
    if (!G || G === 'done') return; if (!k) delete R.meetKeeper; if (!k || h.deadT >= 0) { R.greet = 'done'; return; }
    if (G === 1) { R.greet = { st: 'wait', t0: t }; return; }
    const heroFace = () => { const hf = k.x >= h.x ? 1 : -1; if (hf !== h.face) { h.face = hf; h.faceT = t; } }, faceHero = () => { const nf = h.x >= k.x ? 1 : -1; if (nf !== k.face) { k.turnT = t; k.face = nf; } heroFace(); };
    // (a run loaded with his walk under way but the townsfolk made anew has him at the fire again: the walk starts over from there)
    if ((G.st === 'walk' || G.st === 'meet') && !k.greet) { G.st = 'wait'; G.t0 = t - GREET.wait; }
    if (G.st === 'wait') { if (t - G.t0 < GREET.wait) return; const sp = greetSpot(R, k);
      k.home = k.home || { x: k.x, y: k.y }; k.path = sp && sp.path; k.greet = 1; G.sp = sp && { x: sp.x, y: sp.y };
      // the hero is held no longer than the walk takes, and a little more
      G.give = Math.min(GREET.give, (sp ? sp.path.reduce((d, p, j) => d + Math.hypot(p.x - (j ? sp.path[j - 1].x : k.x), p.y - (j ? sp.path[j - 1].y : k.y)), 0) / GREET_V : 0) + GREET.late); k.face = k.face || workFace(R, k); k.walked = 1; k.walkA = t; k.walkB = undefined; k.stuck = 0;
      k.near = 1; k.sayT = t; k.sayS = D.KEEPER.greet; G.st = 'walk'; G.t1 = t; ev(S, { k: 'say', x: k.x, y: k.y, role: 'keeper' }); R.msg = { s: TXT('sim_town.greet.msg.s'), t: S.t, d: 4 }; return; }
    // a spot he has not reached in time (a hen on it, the hero in the way) he is put on, so he never talks from across the square
    if (G.st === 'walk') { if (k.path && t - G.t1 < (G.give ?? GREET.give)) { if (t - (h.faceT ?? -9) > 0.6 && Math.abs(k.x - h.x) > 8) heroFace(); return; }
      if (k.path && G.sp) { k.x = G.sp.x; k.y = G.sp.y; } k.path = null; k.spd = 0; k.vx = k.vy = 0; G.st = 'meet'; G.t2 = t; faceHero(); return; }
    if (G.st === 'meet') { faceHero(); if (t - G.t2 < GREET.meet || S.screen !== 'play') return; const s0 = k.sayT; G.st = 'home'; k.sayS = null; openTalk(S, R, k); k.sayT = s0; k.byeT = t; k.near = 0; return; }
    // the talk over (taken, or left with Esc: the offer stays his), back to the fire
    if (G.st === 'home') { if (S.screen !== 'play') return; if (k.home) k.path = greetPath(R, k, k.home.x, k.home.y); k.stuck = 0; G.st = 'back'; G.t3 = t; return; }
    // a way back still blocked after a while (a hen on his place, a corner) ends with him at the fire, not with 'back' for the rest of the run; never onto the hero
    if (G.st === 'back') G.t3 ??= t;
    if (G.st === 'back' && k.path && k.home && t - G.t3 > GREET.give && Math.hypot(h.x - k.home.x, h.y - k.home.y) > folkR(k) + K.R + 4) { k.x = k.home.x; k.y = k.home.y; k.path = null; k.spd = 0; k.vx = k.vy = 0; }
    if (G.st === 'back' && !k.path) { const wf = workFace(R, k); if (wf !== k.face) { k.turnT = t; k.face = wf; } k.walkB = t + 0.2; k.greet = 0; k.near = 1; k.home = null; R.greet = 'done'; } }
  function stepFolk(S, R) {
    const m = R.map, h = R.hero, t = S.t, F = folkOf(R), alive = h.deadT < 0, C = cartOf(R);
    stepCart(S, R, C, t); stepGreet(S, R, F);
    for (const f of F) { const n = m.town.npcs[f.i], FD = D.FOLK[f.role], r = folkR(f);
      if (FD.lines && !f.greet) { const d = Math.hypot(h.x - f.x, (h.y - f.y) * 1.25);
        if (!f.near && alive && d < 72) { f.near = 1; f.sayT = t; f.sayN = (f.sayN + 1) % FD.lines.length; ev(S, { k: 'say', x: f.x, y: f.y, role: f.role }); }
        else if (f.near && (d > 130 || !alive)) { f.near = 0; f.byeT = t; } }
      // the loop's impact: the anvil rings on the smith's blow (not on his breather, not while he talks)
      if (f.role === 'smith' && !folkTalk(f, t)) { const a = D.folkClock('smith', f.i, t - DT), b = D.folkClock('smith', f.i, t);
        if ((a.n === b.n ? a.u < FD.hit && b.u >= FD.hit : b.u >= FD.hit) && b.n % FD.rest !== FD.rest - 1) ev(S, { k: 'anvil', x: f.x, y: f.y }); }
      const route = n.route;
      if (folkTalk(f, t) && !f.greet) { const nf = h.x >= f.x ? 1 : -1; if (route && f.face && nf !== f.face) f.turnT = t; f.face = nf; }
      if (f.role === 'child' && route && !f.go && !folkTalk(f, t)) { const hn = F.filter((q) => q.role === 'hen').sort((p, q) => Math.hypot(p.x - f.x, p.y - f.y) - Math.hypot(q.x - f.x, q.y - f.y))[0], nf = hn && Math.abs(hn.x - f.x) > 6 ? (hn.x > f.x ? 1 : -1) : f.face; if (nf !== f.face) { f.turnT = t; f.face = nf; } }
      // the child's handful of grain lands ahead of him, toward the nearest hen: the hens come for it (TASKS 1032)
      if (f.role === 'child' && route && !f.go && f.way >= 0 && !folkTalk(f, t)) { const a = D.folkClock('child', f.i, t - DT), b = D.folkClock('child', f.i, t);
        if (a.n === b.n && a.u < 0.47 && b.u >= 0.47) { const hn = F.filter((q) => q.role === 'hen').sort((p, q) => Math.hypot(p.x - f.x, p.y - f.y) - Math.hypot(q.x - f.x, q.y - f.y))[0], dir = hn && hn.x < f.x ? -1 : 1;
          R.grain = { x: f.x + dir * 55, y: f.y + 4, t }; } }
      // the block he dresses uses up the bin one stone at a time: nothing else ever empties it (town_motion_r6 2)
      if (f.role === 'mason' && route && !f.go && !f.load && f.lift !== 'take' && C.bin > 0 && t - f.t0 >= 1.7 && !folkTalk(f, t)) { const a = D.folkClock('mason', f.i, t - DT), b = D.folkClock('mason', f.i, t); if (a.n !== b.n && b.n % 5 === 0) { C.bin--; C.binT = t; } }
      let want = 0, ux = 0, uy = 0;
      if (f.role === 'hen') { const g = henGoal(R, f, n, t);
        if (g) { const dx = g.x - f.x, dy = g.y - f.y, d = Math.hypot(dx, dy); if (d > 2.5) { want = Math.min(g.v, d * 4 + 6); ux = dx / d; uy = dy / d; } else if (!g.k) f.goal = null; } }
      else if (f.path) { const tg = f.path[0], dx = tg.x - f.x, dy = tg.y - f.y, d = Math.hypot(dx, dy), last = f.path.length === 1;
        if (!last && d < 4) { f.path.shift(); f.stuck = 0; const t2 = f.path[0], d2 = Math.hypot(t2.x - f.x, t2.y - f.y) || 1; want = GREET_V; ux = (t2.x - f.x) / d2; uy = (t2.y - f.y) / d2; }
        else if (last && d < 1.5) { f.x = tg.x; f.y = tg.y; f.path = null; f.spd = 0; f.vx = f.vy = 0; continue; }
        else { want = last ? Math.min(GREET_V, d * 3 + 3) : GREET_V; ux = dx / d; uy = dy / d; } }
      else if (!route) { f.spd = 0; continue; }
      const held = route && folkHeld(R, f, t);
      if (route && !held && !folkTalk(f, t) && !f.go && t >= f.t0 + folkPause(f, route[f.way]) && !(f.role === 'mason' && route[(f.way + 1) % route.length].act === 'take' && !(C.st === 'at' && C.load > 0 && t >= (C.atT ?? -9) + 0.6))) { f.go = 1; f.goT = t; f.way = (f.way + 1) % route.length; f.stuck = 0; f.lift = 0; }
      if (route && f.go && !held && !folkTalk(f, t)) { const tg = route[f.way], dx = tg.x - f.x, dy = tg.y - f.y, d = Math.hypot(dx, dy);
        const pass = f.role === 'porter' && !tg.act;
        if (pass && d < 3) { f.way = (f.way + 1) % route.length; f.stuck = 0; const t2 = route[f.way], d2 = Math.hypot(t2.x - f.x, t2.y - f.y) || 1; want = FD.v; ux = (t2.x - f.x) / d2; uy = (t2.y - f.y) / d2; }
        // the speed it came in at, for the render to ease the stride out (biped's spd0): zeroed here, the legs snapped to standing in a frame (TASKS 2124)
        else if (d < 1.5) { const v0 = Math.hypot(f.vx, f.vy); Object.assign(f, { spd0: v0, vxn0: v0 ? f.vx / v0 : 0, vyn0: v0 ? f.vy / v0 : 0 }); f.go = 0; f.t0 = t; f.x = tg.x; f.y = tg.y; f.spd = 0;
          // f.lift: what he did at this stop, for the render's bend; a pick-up with the crate in hand (a stop skipped) is no lift
          f.lift = tg.act === 'take' && !f.load || tg.act === 'drop' && f.load ? tg.act : 0; if (f.lift) { f.load = f.lift === 'take' ? 1 : 0; ev(S, { k: 'toss', x: f.x, y: f.y }); if (f.role === 'mason' && f.lift === 'take') { C.takeT = t; if (--C.load <= 0) C.t = t + 2.5; } if (f.role === 'mason' && f.lift === 'drop') C.bin = (C.bin || 0) + 1; } }
        else { want = pass ? FD.v : Math.min(FD.v, d * 3 + 3); ux = dx / d; uy = dy / d; } }
      if (held && !want) f.spd = Math.max(0, f.spd - FD.v * DT / D.FOLK_HOLD.stop); else f.spd += (want - f.spd) * Math.min(1, 7 * DT);
      // a giver held for the hero turns to him once stopped, the walkers' turn (D.FOLK_TURN): caught up with from behind, all four stood
      // with their backs to him for up to 6 s, the «!» over the back of the head (town_motion_r10 1); turned at speed he would moonwalk
      if (held && f.spd < 0.5 && Math.abs(h.x - f.x) > HOLD_SIDE) { const nf = h.x > f.x ? 1 : -1; if (nf !== f.face) { f.turnT = t; f.face = nf; } }
      if (f.spd < 0.5 && !want) { f.spd = 0; f.vx = f.vy = 0; continue; }
      if (!want) { ux = f.vx / (Math.hypot(f.vx, f.vy) || 1); uy = f.vy / (Math.hypot(f.vx, f.vy) || 1); }
      // round the others and the hero: try straight on, then wider and wider turns; nothing clear, it waits
      const hens = (o) => f.role === 'hen' && o.role === 'hen', apart = (o, x, y) => (hens(o) ? Math.hypot(o.x - x, o.y - y) - HEN_APART : Math.hypot(o.x - x, (o.y - y) * 1.4) - r - folkR(o) - 3);
      const step = f.spd * DT, near = (x, y) => F.some((o) => o !== f && apart(o, x, y) < 0 && apart(o, x, y) < apart(o, f.x, f.y))
        || (Math.hypot(h.x - x, (h.y - y) * 1.4) < r + K.R + 4 && Math.hypot(h.x - x, (h.y - y) * 1.4) < Math.hypot(h.x - f.x, (h.y - f.y) * 1.4));
      let moved = false;
      for (const a of [0, 0.6, -0.6, 1.2, -1.2]) { const c = Math.cos(a), sn = Math.sin(a), vx = ux * c - uy * sn, vy = ux * sn + uy * c, x = f.x + vx * step, y = f.y + vy * step;
        if (!folkFree(m, x, y, r) || near(x, y)) continue;
        f.x = x; f.y = y; f.vx = vx * f.spd; f.vy = vy * f.spd; f.dist += step;
        // the gait's heading (f.hx, f.hy) eases round a corner of the round over GAIT_TURN, and the phase runs on f.pace, the stride
        // shortened in depth (TASKS 2136): set by the way he goes, the feet swung over to the new heading in a frame (the porter 6.6 px)
        // (a turn back on itself is snapped: eased, the heading never left the old way, and the feet turn with the figure's own turn then)
        { const a0 = Math.atan2(f.hy ?? vy, f.hx ?? vx), da = Math.atan2(vy, vx) - a0, dw = da - 2 * Math.PI * Math.round(da / (2 * Math.PI)), a = Math.abs(dw) > GAIT_SNAP ? a0 + dw : a0 + dw * Math.min(1, DT / GAIT_TURN); f.hx = Math.cos(a); f.hy = Math.sin(a); }
        f.pace = (f.pace ?? f.dist - step) + step / D.stepPace(f.hy); moved = true; break; }
      if (!moved) { f.vx = f.vy = 0; f.spd = 0; if (f.path) { if ((f.stuck += DT) > GREET.stuck && f.path.length > 1) { f.path.shift(); f.stuck = 0; } continue; } if (!route) { f.goal = null; continue; } if ((f.stuck += DT) > 4) { f.way = (f.way + 1) % route.length; f.stuck = 0; } } else f.stuck = 0;
      if (Math.abs(f.vx) > (f.role === 'hen' ? 12 : 3)) { const nf = f.vx > 0 ? 1 : -1; if (f.role !== 'hen' || nf === f.face || t - (f.turnT ?? -9) > 1.1) { if (nf !== f.face && f.walked) f.turnT = t; f.face = nf; f.walked = 1; } } }
    // the merchant calls the hero over from across the yard, every so often
    if (m.shop && R.shop && !shopShut(R)) { const d = Math.hypot(h.x - m.shop.x, h.y - m.shop.y);
      if (alive && h.gold > 0 && d > 240 && d < 560 && t - (R.shop.callT ?? -99) > 30 && !(R.msg && t < R.msg.t + (R.msg.d || 3.5))) { R.shop.callT = t; R.shop.callN = ((R.shop.callN ?? -1) + 1) % D.SHOP.calls.length; ev(S, { k: 'say', x: m.shop.x, y: m.shop.y, role: 'merchant' }); } }
  }
  const solids = (R) => { const out = []; for (const c of R.chests) if (!c.woke) out.push({ x: c.x, y: c.y, r: 16 }); for (const p of R.pots) if (p.hp > 0) out.push({ x: p.x, y: p.y, r: 11 });
    for (const t2 of R.map.torches) if (t2.kind !== 'wall') out.push({ x: t2.x, y: t2.y, r: t2.kind === 'fire' ? 20 : 12, tight: 1 }); for (const s of R.shrines) out.push({ x: s.x, y: s.y, r: 18 }); for (const d of R.map.decor) if (d.solid || d.role === 'bench') out.push({ x: d.x, y: d.y, r: 18, tight: 1 });
    for (const C of Object.values(R.captives || {})) if (C.x !== undefined && !R.town && D.CAPTIVES[C.who].f === R.floor) for (const dx of [-34, 0, 34]) out.push({ x: C.x + dx, y: C.y - 8, r: 20 });
    if (R.map.town) for (const p of R.map.town.yardSolid || []) out.push({ x: p.x, y: p.y, r: 18 });
    if (R.map.town && R.cart && R.cart.st !== 'in') { const [x, y] = railAt(R.map, R.cart.s); out.push({ x, y, r: 16 }); }
    for (const d of R.map.doors || []) if (d.open) for (const [x, y] of SIMX.leafHeld(d)) out.push({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, r: 18, jamb: d.dir === 'u' || d.dir === 'd' ? x * TILE : undefined });
    if (R.map.way) out.push({ x: R.map.way.x, y: R.map.way.y, r: 16 });
    for (const E of R.events || []) { const P = D.EVENTS.pool[E.id]; if (P && P.solid) out.push({ x: E.x, y: E.y, r: P.solid }); if (P && P.cage) for (const dx of [-34, 0, 34]) out.push({ x: E.x + dx, y: E.y + 6, r: 20 }); }
    for (const q of R.map.waterFeatures || []) if (q.kind === 'fountain') out.push({ x: q.x, y: q.y - 2, r: 34 });
    if (R.map.shop) for (const [x, y] of R.map.shop.solid) out.push({ x, y, r: 18 });
    for (const f of R.folk || []) out.push({ x: f.x, y: f.y, r: folkR(f) }); return out; };
  // a first visit with empty pockets: the service says what it wants, instead of a page of prices the hero cannot pay (TASKS 1613)
  const broke = (S, R) => { const h = R.hero; if (!h.gold) ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.broke') }); };
  function interact(S, R) {
    const h = R.hero, m = R.map;
    const capN = captiveNear(R); if (capN) { freeCaptive(S, R, capN); return; }
    const nt = noteNear(R); if (nt) { openNote(S, R, nt); return; }
    const sq0 = secretUnder(R), c = R.chests.find((c2) => !c2.open && Math.hypot(c2.x - h.x, c2.y - h.y) < (sq0 ? 30 : 56) && !SIMX.overLava(m, h.x, h.y, c2.x, c2.y)); if (c) { openChest(S, R, c); return; }
    if (atCounter(R)) { if (shopShut(R)) ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.shopShut') }); else openShop(S, R); return; }
    const evN = SIMX.eventNear(R); if (evN) { SIMX.eventUse(S, R, evN); return; }
    const sh = R.shrines.find((s) => !s.used && Math.hypot(s.x - h.x, s.y - h.y) < 60);
    if (sh && !arenaSealed(R)) { openAltar(S, R, sh); return; }
    const sq = sq0 && sq0.kind !== 'shelf' ? sq0 : null; if (sq) { if (sq.slide && SIMX.heroOnPath(R, sq)) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.statueBlocked') }); return; } if (sq.trig) ev(S, { k: 'click', x: h.x, y: h.y }); openSecret(S, R, sq); return; }
    const pz = SIMX.puzzleNear(R); if (pz) { SIMX.usePuzzle(S, R, pz.q, pz.i); return; }
    const lv = leverNear(R); if (lv) { pullLever(S, R, lv); return; }
    const dr = doorNear(R, 64); if (dr) { openDoor(S, R, dr, 0); return; }
    const dUp = m.up ? Math.hypot(m.up.x - h.x, m.up.y - h.y) : 1e9;
    const fresh = S.t - (R.enteredT ?? -9) < 0.3;
    if (dUp < 56 && !fresh && dUp <= Math.hypot(m.exit.x - h.x, m.exit.y - h.y) && (!m.down || dUp <= Math.hypot(m.down.x - h.x, m.down.y - h.y))) { if (bossFight(R)) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.interact.s') }); return; }
      const e = { k: 'stairs', x: h.x, y: h.y, floor: R.floor, up: 1 }; if (enterFloor(S, R, R.floor - 1, undefined, 'up')) ev(S, e); return; }
    const gt = gateNear(R); if (gt) { const was = R.portal; R.portal = { f: R.floor, x: gt.x, y: gt.y + 40, from: 'gate' }; if (!enterFloor(S, R, 0, undefined, 'portal')) { R.portal = was; return; } ev(S, { k: 'teleport', x: h.x, y: h.y, fx: h.x, fy: h.y }); return; }
    // the town's ring of stones: the end of a portal (TASKS 1007), taken at once
    const gf = giverFirst(S, R); if (gf) { openTalk(S, R, gf); return; }
    const cs = craftShut(R); if (cs) { ev(S, { k: 'nope', x: h.x, y: h.y, s: D.CAPTIVES[cs].shut }); return; }
    // the workshop's master answers first, his talk has the button into the workshop (PR 49 review: the enchanter could not be talked to at all)
    const cw = atCraft(R), master = cw && folkOf(R).find((f) => f.role === CRAFT_OF[cw]);
    if (master) { openTalk(S, R, master); return; }
    if (cw) { openCraft(S, R, cw); return; }
    if (atStash(R)) { S.screen = 'stash'; S.hover = ''; S.drag = null; ev(S, { k: 'ui', x: R.map.town.svc.stash.x, y: R.map.town.svc.stash.y }); return; }
    if (atSoulAltar(R)) { S.screen = 'meta'; S.metaRun = 1; S.hover = ''; if (!S.meta.shards) ev(S, { k: 'nope', x: R.hero.x, y: R.hero.y, s: TXT('sim_town.noShards') }); ev(S, { k: 'altar', x: R.map.town.svc.altar.x, y: R.map.town.svc.altar.y }); return; }
    if (atExitGate(R)) { S.screen = 'leave'; S.hover = ''; S.focus = 'stay'; ev(S, { k: 'ui', x: h.x, y: h.y }); return; }
    if (atGate(R, S)) { const o = gateWays(R, S); if (o.length === 1) gateGo(S, R, o[0]); else { S.screen = 'gate'; S.hover = ''; ev(S, { k: 'ui', x: h.x, y: h.y }); } return; }
    if (atBoard(R)) { S.screen = 'board'; S.hover = ''; ev(S, { k: 'ui', x: h.x, y: h.y }); return; }
    // a townsman with something to say, once no service of the town is in reach (TASKS 1016, 1023)
    // the prompt shows the way out when one is in reach, so E takes it (TASKS 1600)
    const fk = folkNear(R); if (fk && !wayNear(R)) { openTalk(S, R, fk); return; }
    // the stairs on past the serpent (TASKS 354): shut till it falls; taking them wins the campaign there and then and the run goes on
    if (m.down && Math.hypot(m.down.x - h.x, m.down.y - h.y) < 60) { if (R.campaignWon) { const e = { k: 'stairs', x: h.x, y: h.y, floor: R.floor }; if (enterFloor(S, R, R.floor + 1)) ev(S, e); } else if (R.bossDead) SIMX.descend(S, R); else ev(S, { k: 'nope', x: h.x, y: h.y, s: sealOf(R) }); return; }
    if (exitKind(R) && Math.hypot(m.exit.x - h.x, m.exit.y - h.y) < 60) {
      if (arenaSealed(R)) { const bz = R.en.find((e) => D.BOSSES[e.type] && e.deadT < 0); ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.interact.s.2', { name: D.ENEMIES[bz.type].name }) }); return; }
      if (exitKind(R) === 'portal') { if (R.campaignWon) return; if (R.bossDead) { SIMX.endRun(S, 'win'); } else ev(S, { k: 'nope', x: h.x, y: h.y, s: sealOf(R) }); return; }
      const e = { k: 'stairs', x: h.x, y: h.y, floor: R.floor }; if ((RUN(R).chapters || []).some((c) => c.from === R.floor + 1) && !(R.chapSeen || {})[R.floor + 1]) { ev(S, e); R.leaving = 0.45; } else if (enterFloor(S, R, R.floor + 1)) ev(S, e); return; }
    const used = R.shrines.find((s) => s.used && Math.hypot(s.x - h.x, s.y - h.y) < 60);
    if (used && canDonate(R)) { openAltar(S, R, used); return; }
    const tz = SIMX.tossedNear(R); if (tz && !SIMX.takeItem(S, R, tz)) ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_items.stepDrops.s') });
  }
  // the Altar of Souls on the town's square (TASKS 1011): the meta upgrades, paid from the same bank as everywhere
  const near = (R, k, r) => !!(R.town && R.map.town && Math.hypot(R.map.town.svc[k].x - R.hero.x, R.map.town.svc[k].y - R.hero.y) < r);
  const nearer = (R, a, b) => Math.hypot(R.map.town.svc[a].x - R.hero.x, R.map.town.svc[a].y - R.hero.y) <= Math.hypot(R.map.town.svc[b].x - R.hero.x, R.map.town.svc[b].y - R.hero.y);
  // the storage chest stands three cells right of the altar: between them the nearer one answers
  const atSoulAltar = (R) => near(R, 'altar', 70) && (!near(R, 'stash', 64) || nearer(R, 'altar', 'stash'));
  const atStash = (R) => near(R, 'stash', 64) && !atSoulAltar(R);
  // ---------------- the town's workshops (R-32, TASKS 1013) ----------------
  // the smith at his anvil reforges, the enchanter at her lectern enchants; the piece is chosen from the worn gear or the bag
  const CRAFT_OF = { forge: 'smith', enchant: 'enchanter' }, CRAFT_AT = { smith: 'forge', enchanter: 'enchant' };
  function openCraft(S, R, kind) { S.screen = 'craft'; S.talk = null; S.craft = { kind, sel: S.craft && S.craft.kind === kind ? S.craft.sel : null }; S.hover = ''; broke(S, R); ev(S, { k: 'ui', x: R.hero.x, y: R.hero.y }); }
  const atCraft = (R) => (craftShut(R) ? null : near(R, 'anvil', 80) ? 'forge' : near(R, 'lectern', 80) ? 'enchant' : null);
  // the notice board (TASKS 1033): what every townsman has on offer, in one list; a quest is taken from it as from its giver
  const atBoard = (R) => near(R, 'board', 64);
  const boardOffers = (R) => D.QUEST_GIVE.from.map((role) => ({ role, of: offerOf(R, role) })).filter((o) => o.of);
  const craftItem = (S, R) => { const c = S.craft, h = R.hero; if (!c || !c.sel) return null; const [k, v] = c.sel.split(':'); const it = k === 'eq' ? h.eq[v] : h.bag[+v]; return it && BASES[it.b] ? it : null; };
  // what the work costs on this piece now: gold (and shards for an enchantment), the chance it fails
  function craftCost(S, R, it) { const C = D.CRAFT, p = D.itemPrice(it, tradeDepth(R));
    if (S.craft.kind === 'forge') return { gold: Math.max(10, Math.round(p * C.reforge)), shards: 0, fail: 0, can: RARITY[it.rar].affixes > 0, why: TXT('sim_town.craftCost.why') };
    const n = (it.ench || []).length, E = C.ench; return n >= E.max ? { gold: 0, shards: 0, fail: 0, can: false, why: TXT('sim_town.craftCost.why.2') } : { gold: Math.max(10, Math.round(p * E.gold[n])), shards: E.shards[n], fail: E.fail[n], can: true }; }
  function craft(S, R) { const h = R.hero, it = craftItem(S, R), at = R.map.town.svc[S.craft.kind === 'forge' ? 'anvil' : 'lectern'];
    if (!it) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.craft.s') }); return; }
    const c = craftCost(S, R, it); if (!c.can) { ev(S, { k: 'nope', x: h.x, y: h.y, s: c.why }); return; }
    if (h.gold < c.gold) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.craft.s.2') }); return; }
    if (S.meta.shards < c.shards) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.craft.s.3') }); return; }
    h.gold -= c.gold; S.meta.shards -= c.shards; let res, ok = 1;
    if (S.craft.kind === 'forge') { it.mods = {}; rollAffixes(R, it); res = TXT('sim_town.craft'); }
    else if (rnd(R) < c.fail) { ok = 0;
      it.ench = []; it.mods = {}; res = TXT('sim_town.craft.2'); }
    else { const used = new Set((it.ench || []).map((e) => e.k)), pool = D.liveFor(h, 'mods', AFFIXES, (q) => q.k).filter((a) => !used.has(a.k)), a = pool[Math.floor(rnd(R) * pool.length)];
      const v = Math.max(1, Math.round((a.a + a.b * it.lvl) * (0.7 + 0.6 * rnd(R)) * (1 + 0.15 * it.rar)));
      it.ench = (it.ench || []).concat({ k: a.k, v }); res = TXT('sim_town.craft.4', { p1: a.label.replace('{v}', v) }); }
    const st = heroSt(S); h.hp = Math.min(h.hp, st.maxHp); h.mp = Math.min(h.mp, st.maxMp);
    S.craft.res = { s: res, ok, t: S.t }; S.saveN++; ev(S, { k: 'craft', x: at.x, y: at.y, kind: S.craft.kind, ok }); }
  // ---------------- quests (R-17, TASKS 1017–1022) ----------------
  // a quest of the run: R.quests [{ id, key, f, need, n, st: taken | done | turned, from, rw, ... }]; its progress comes off the event
  // bus (ev → questOn), it is done when n reaches need, turned in in the town for its reward; it goes with the hero
  const QUEST_EV = new Set(['kill', 'clear', 'floor', 'qitem', 'qevent']);
  function newQuest(R, key, f, from) { const Q = D.QUESTS[key]; return { id: R.nextId++, key, f, need: Q.need(f), n: 0, st: 'taken', from: from || null, rw: D.questReward(Q.rw, f, R.hero && R.hero.lvl) }; }
  function takeQuest(S, R, q) { (R.quests = R.quests || []).push(q); ev(S, { k: 'quest', x: R.hero.x, y: R.hero.y, s: 'take', id: q.id }); R.msg = { s: TXT('sim_town.takeQuest.msg.s', { name: D.questName(q) }), t: S.t }; if (q.from === 'keeper') delete R.meetKeeper; S.saveN++; questOn(S, R, { k: 'floor', f: R.floor }); return q; }
  // how much one event moves a quest on
  function questStep(R, q, e) { const Q = D.QUESTS[q.key], deep = R.floor >= q.f && !R.town;
    if (Q.type === 'kill') return e.k === 'kill' && deep && !e.boss && (!Q.elite || e.elite) ? 1 : 0;
    if (Q.type === 'clear') return e.k === 'clear' && deep ? 1 : 0;
    if (Q.type === 'reach') return e.k === 'floor' && (R.deepest || 0) >= q.f ? q.need : 0;
    if (Q.type === 'boss') return e.k === 'kill' && e.boss && R.floor === q.f ? 1 : 0;
    if (Q.type === 'named') return e.k === 'kill' && e.quest === q.id ? 1 : 0;
    if (Q.type === 'free') return e.k === 'qevent' && e.free === Q.who ? 1 : 0;
    if (Q.type === 'fetch') return e.k === 'qitem' && e.quest === q.id ? 1 : 0;
    // the marked room cleared, or (362, 363, 366, when they come) the room's event done: an event of the bus `qevent` with the room
    if (Q.type === 'room') return (e.k === 'clear' || e.k === 'qevent') && R.floor === q.f && !R.town && e.room === q.room ? 1 : 0;
    return 0; }
  function questOn(S, R, e) { for (const q of R.quests) { if (q.st !== 'taken') continue; const d = questStep(R, q, e); if (!d) continue;
      q.n = Math.min(q.need, q.n + d); if (q.n >= q.need) { q.st = 'done'; const M = { s: TXT('sim_town.questOn.msg.s', { name: D.questName(q) }), t: S.t, d: 4 }; if (R.msg && R.msg.chapter && S.t < R.msg.t + R.msg.d) M.t = R.msg.t + R.msg.d, queueMsg(R, M); else R.msg = M; S.ev.push({ k: 'quest', x: R.hero.x, y: R.hero.y, s: 'done', id: q.id, t: S.t }); } } }
  const unmarkFoe = (e) => { delete e.quest; if (!e.was) return; const k = e.max ? e.hp / e.max : 1, w = e.was; delete e.mods; delete e.ward; Object.assign(e, w); for (const q of ['mods', 'ward']) if (w[q] === undefined) delete e[q]; e.hp = Math.max(1, Math.round(e.max * k)); delete e.was; delete e.title; delete e.elite; };
  // a kept floor's diff patches its foes by index, and the dead shift them: a mark is taken off on the way back in, on the live foe
  const dropMarks = (R, M) => { for (const id of M.dropQ || []) { for (const c of R.chests) if (c.quest === id) { delete c.quest; delete c.qic; } for (const e of R.en) if (e.quest === id) unmarkFoe(e); } delete M.dropQ; };
  // a quest given up in the journal (TASKS 1633): its offer waits on the board again, its keepsake is gone from wherever it lay
  function abandonQuest(S, R, q) { if (!q || q.st !== 'taken') return; R.quests.splice(R.quests.indexOf(q), 1); const o = (R.offers || []).find((v) => v.q === q.id); if (o) o.q = 0;
    const left = (d) => !(d.kind === 'qitem' && d.quest === q.id); for (const c of R.chests) if (c.quest === q.id) { delete c.quest; delete c.qic; } for (const e of R.en) if (e.quest === q.id) unmarkFoe(e);
    for (const M of Object.values(R.memo || {})) if (M.d) (M.dropQ = M.dropQ || []).push(q.id);
    R.drops = R.drops.filter(left); for (const M of Object.values(R.memo || {})) if (M.drops) M.drops = M.drops.filter(left);
    R.msg = { s: TXT('sim_town.abandon.msg.s', { name: D.questName(q) }), t: S.t }; ev(S, { k: 'ui', x: R.hero.x, y: R.hero.y }); S.saveN++; }
  // the turn-in, in the town: gold, experience and the item go to the hero, the shards to the bank
  function turnIn(S, R, q) { if (!q || q.st !== 'done' || !R.town) return false; const h = R.hero, W = q.rw;
    if (W.xp) W.xp = D.questReward(['xp'], q.f, h.lvl).xp;
    if (W.scroll) { const sc = potion('scroll', W.scroll); if (!bagAdd(R, sc)) drop(R, h.x, h.y + 20, { kind: 'item', item: sc }); }
    if (W.gold) h.gold += W.gold; if (W.xp) gainXp(S, R, W.xp); if (W.shards) giveShards(S, R, W.shards, h.x, h.y, TXT('sim_town.turnIn'));
    if (W.item) { const it = rollItem(R, Math.max(1, q.f), 2, undefined, { min: D.QUESTS[q.key].item || 2, own: 1 }); it.id = R.nextId++; if (!bagAdd(R, it)) drop(R, h.x, h.y + 20, { kind: 'item', item: it }); W.got = itemName(it); W.rar = it.rar; W.ic = itemIcon(it); }
    q.st = 'turned'; ev(S, { k: 'quest', x: h.x, y: h.y, s: 'turn', id: q.id }); R.msg = { s: TXT('sim_town.turnIn.msg.s', { name: D.questName(q) }), t: S.t }; S.saveN++; return true; }
  // ---- giving (TASKS 1018): the run's offers, drawn by its seed (not its RNG: looking does not change the run) ----
  // the first offer is one of the goals put on a floor (named, fetch, room), the rest from the whole pool, each from its own townsman
  // a batch more after each boss slain, as the merchant's shelf is stocked anew (TASKS 1026: 2–3 a run were all taken in the first
  // minute); a batch's givers are those with no offer still waiting, free and not the Keeper (his offers are the story chain's: a deal
  // to him or to a caged smith would show nothing on the first board)
  // dealing is a step of its own, made on arrival in the town (enterFloor); the render and the talks only read (TASKS 2064)
  function dealOffers(R) { const G = D.QUEST_GIVE; R.offers = R.offers || []; if (R.offerB === undefined) R.offerB = R.offers.length ? 1 : 0;
    while (R.offerB < 1 + (R.bossN || 0)) { const b = R.offerB++; let a = D.mix32((R.seed >>> 0) + 0x51ed27 + b * 7919);
      const r = () => (a = D.mix32(a + 0x9e3779b9)) / 4294967296, pool = G.pool.slice(), from = G.from.filter((w) => offerGiver(R, w) && !R.offers.some((o) => o.from === w && !o.q)), n = Math.min(from.length, G.n[0] + Math.floor(r() * (G.n[1] - G.n[0] + 1)));
      for (let i = 0; i < n; i++) { const key = pool.splice(Math.floor(r() * (i ? pool.length : 3)), 1)[0], who = from.splice(Math.floor(r() * from.length), 1)[0]; R.offers.push({ key, from: who, q: 0 }); } }
  }
  // who may hold a side offer: a free townsman, never the Keeper (his are the story chain's) nor one still caged
  const offerGiver = (R, w) => w !== 'keeper' && !(capOf(R, w) && !isFree(R, w));
  // a save made before dealOffers kept to offerGiver may hold an untaken offer of the Keeper's or a caged townsman's: no board or
  // talk would ever show it, and its giver would never be dealt another; dropped on load, the giver is free for the next deal
  function dropStaleOffers(R) { if (R && R.offers) R.offers = R.offers.filter((o) => o.q || offerGiver(R, o.from)); }
  const offersOf = (R) => R.offers || [];
  // the floor a quest taken now points at: past the deepest reached; a goal put on a floor wants one not yet built and no boss's
  function questFloor(R, key) { const Q = D.QUESTS[key], top = RUN(R).floors, d = R.deepest || 0;
    for (let f = Math.max(Q.from || 1, d + (Q.ahead || 1)); f <= top; f++) { if (Q.noBoss && STAGE(R, f).boss) continue; if (Q.fresh && R.memo && R.memo[f]) continue; return f; } return 0; }
  // the Keeper's chain (1022): its first step not yet behind the hero, while none of the chain is in hand
  // a note's series is told in the order the player reads it, across runs (S.meta.notes): only the first part not yet read is ever
  // put down, again on each later floor of its era until it is read, and a series begun goes before fresh notes (PR 49 review: the
  // part was counted as told when it was put down, one part a floor and the count lost with the run, so 26 series never ended);
  // a one-off note comes once a run; a boss's notes only on its floors; picked by the run's seed so the sim's own random is untouched
  function notePlace(S, R) { const f = R.floor, m = R.map, done = R.notesDone || (R.notesDone = {}), era = D.NOTES.era[m.biome]; if (!R.viaTown || R.mode !== 'campaign' || R.town || done[f] || !era) return; done[f] = 1;
    let a = D.mix32((R.seed >>> 0) * 131 + f * 7877); const r = () => (a = D.mix32(a + 0x9e3779b9)) / 4294967296, shuffle = (L) => D.shuffleBy(L.slice(), r);
    const read = new Set(S.meta.notes || []), next = (n) => noteNext(read, n), here = new Set();
    const used = R.notesUsed || (R.notesUsed = []), fits = (n) => !here.has(n.id) && (n.chain ? n.part === next(n) : !used.includes(n.id)), begun = (n) => !!n.chain && n.part > 1, ofEra = (n) => noteOfEra(n, era);
    const put = (n, rm, sec) => { here.add(n.id); if (!n.chain) used.push(n.id); const clear = (x, y) => !R.drops.some((p) => p.kind === 'note' && Math.hypot(p.x - x, p.y - y) < 90), inRm = (d) => d.x >= rm.x * TILE && d.x < (rm.x + rm.w) * TILE && d.y >= rm.y * TILE && d.y < (rm.y + rm.h + 1) * TILE;
      const seat = m.decor.filter((d) => D.NOTES.lift[d.n] && d.secret === undefined && d.sec === sec && inRm(d) && clear(d.x, d.y + 1)); let x, y, lift = 0;
      if (seat.length && r() < 0.6) { const d = seat[Math.floor(r() * seat.length)]; x = d.x; y = d.y + 1; lift = D.NOTES.lift[d.n]; }
      else for (let k = 0; k < 10 && (x === undefined || !clear(x, y)); k++) [x, y] = standNear(R, rm.cx * TILE + TILE / 2 + (sec === undefined ? Math.floor(r() * 150) - 75 : 22 + Math.floor(r() * 50) - 25), rm.cy * TILE + TILE / 2 + (sec === undefined ? Math.floor(r() * 110) - 40 : 26 + Math.floor(r() * 30) - 15));
      R.drops.push(Object.assign({ id: R.nextId++, kind: 'note', note: n.id, x, y, lift, vx: 0, vy: 0, z: 0, vz: 0, t0: -9, rest: 4 }, sec === undefined ? {} : { sec })); };
    // one place a floor stays for a fresh note, so a player deep in many series still meets new ones
    const L = shuffle(D.NOTES.list), first = (q) => L.filter((o) => q(o) && fits(o)).sort((p, o) => begun(o) - begun(p))[0], rooms = shuffle(questRooms(R)), n = Math.max(D.NOTES.n[0], Math.min(D.NOTES.n[1], Math.round(rooms.length / 3)));
    const boss = first((o) => o.kind === 'boss' && f >= o.floors[0] && f <= o.floors[1]), out = boss ? [boss] : [], plain = L.filter((o) => o.kind === 'note' && ofEra(o) && fits(o));
    for (const o of plain.filter(begun).slice(0, n - 1 - out.length).concat(plain.filter((o) => !begun(o)))) { if (out.length >= n) break; out.push(o); }
    out.forEach((o, i) => { if (rooms.length) put(o, rooms[i % rooms.length]); });
    (m.secrets || []).forEach((q, i) => { const o = first((v) => v.kind === 'secret' && ofEra(v)); if (o && r() < 0.6) put(o, m.rooms[q.room], i); });
    const hosted = (m.secrets || []).filter((q) => m.rooms[q.host]), hq = hosted.length && r() < 0.7 ? hosted[Math.floor(r() * hosted.length)] : null, hn = hq && first((v) => v.kind === 'hint' && v.how === SIMX.secretHow(hq)); if (hn) put(hn, m.rooms[hq.host], hq.parent); }
  const noteNext = (read, n) => D.NOTES.chains[D.NOTES.chainOf(n)].findIndex((id) => !read.has(id)) + 1;
  const noteOfEra = (n, era) => n.id.split('_')[0] === era || (n.id.startsWith('pilot') && era === 'cellar');
  // the library's book (TASKS 368), by the notes' own rules: a plain note of the floor's era, the next part of a series or a one-off
  // not met in this run, and none lying unread on the floor. A series begun goes first, then what the player has never read; once
  // the era holds nothing unread, a one-off read in an earlier run comes again, as a book is read twice; with nothing left at all,
  // none (the library still teaches). Picked by the run's seed, the floor and the room, so the sim's own random is untouched
  function libraryNote(S, R, E) { const era = D.NOTES.era[R.map.biome]; if (!era) return null;
    const read = new Set(S.meta.notes || []), used = R.notesUsed || [], lying = new Set(R.drops.filter((p) => p.kind === 'note' && !p.got).map((p) => p.note));
    const L = D.NOTES.list.filter((n) => n.kind === 'note' && noteOfEra(n, era) && !lying.has(n.id) && (n.chain ? n.part === noteNext(read, n) : !used.includes(n.id)));
    const pick = (G) => G.length ? G[D.mix32((R.seed >>> 0) * 131 + R.floor * 7877 + E.room * 389 + 0x368) % G.length] : null;
    return pick(L.filter((n) => n.chain && n.part > 1)) || pick(L.filter((n) => !read.has(n.id))) || pick(L); }
  const nickOf = (type, a) => { const G = D.ELITE_NAMES[D.ELITE_GROUP[type]]; if (!G) return null; const n = G.names[a % G.names.length]; a = D.mix32(a + 0x9e3779b9); return n[0] + ' ' + G.adj[a % G.adj.length][n[1] === 'f' ? 1 : 0]; };
  const nickHash = (R, e) => D.mix32((R.seed >>> 0) * 257 + (e.id || 0) * 2654435 + R.floor * 811);
  function nameElites(R) { for (const e of R.en) { if (!e.elite || e.title || e.nm || D.BOSSES[e.type]) continue; const s = nickOf(e.type, nickHash(R, e)); if (s) e.nm = s; } }
  // the named quest's foe is drawn off its floor's roster when offered, so the townsman can name it before the floor exists
  // (none tied to the lava: no foe can be made one, and on near a third of the magma floors none stands where a quest may name it)
  const namedPool = (R, f) => D.oldAt(STAGE(R, f).biome, f).filter((t) => D.ELITE_GROUP[t] && !D.BOSSES[t] && !ENEMIES[t].lurk && !ENEMIES[t].deep && !ENEMIES[t].lake && !ENEMIES[t].tether);
  const noteNear = (R) => (R.town ? null : R.drops.find((p) => p.kind === 'note' && !p.got && !hidden(R.map, p) && Math.hypot(p.x - R.hero.x, p.y - R.hero.y) < 56) || null);
  function openNote(S, R, p) { p.got = 1; const M = S.meta.notes || (S.meta.notes = []); if (!M.includes(p.note)) M.push(p.note); S.note = { id: p.note }; S.screen = 'note'; S.hover = ''; S.saveN++; ev(S, { k: 'ui', x: p.x, y: p.y }); }
  const isFree = (R, w) => !!(R.freed && R.freed[w]), capOf = (R, w) => (R.captives || {})[w];
  const townShut = (R, w) => !!R.town && !!capOf(R, w) && !isFree(R, w), shopShut = (R) => townShut(R, 'merchant');
  const folkHere = (R, list) => list.filter((f) => !capOf(R, f.role) || isFree(R, f.role));
  const craftShut = (R) => (!R.town ? null : near(R, 'anvil', 80) && townShut(R, 'smith') ? 'smith' : near(R, 'lectern', 80) && townShut(R, 'enchanter') ? 'enchanter' : null);
  const captiveNear = (R) => { if (R.town) return null; for (const C of Object.values(R.captives || {})) if (C.x !== undefined && D.CAPTIVES[C.who].f === R.floor && !isFree(R, C.who) && Math.hypot(C.x - R.hero.x, C.y - R.hero.y) < 100) return C; return null; };
  const cageCells = (m, C) => { const tx = Math.floor(C.x / TILE), ty = Math.floor(C.y / TILE), out = []; for (let y = ty - 1; y <= ty; y++) for (let x = tx - 1; x <= tx + 1; x++) out.push(y * m.W + x); return out; };
  // the cage is three cells wide: a spot with a clear cell all round it, so it stands on open floor and never shuts a way through
  function cageSpot(R, rooms0) { const m = R.map, blk = new Set(m.block), wet = new Set(m.water || []), bad = [...m.decor, ...R.chests, ...R.shrines, ...R.pots, ...R.drops].map((d) => [Math.floor(d.x / TILE), Math.floor(d.y / TILE)]);
    // the strictest test that any room passes: clear of traps too, then a clear cell round it, then just its own cells
    const clear = (tx, ty, lv) => { if (lv < 1 && (m.traps || []).some((t) => Math.abs(t.x / TILE - tx) < 5 && Math.abs(t.y / TILE - ty) < 5)) return false; const a = lv < 2 ? 2 : 1, b = lv < 2 ? 1 : 0; for (let y = ty - a; y <= ty + b; y++) for (let x = tx - a; x <= tx + a; x++) { const k = y * m.W + x; if (x < 0 || y < 0 || x >= m.W || y >= m.H || m.cells[k] !== 1 || blk.has(k) || wet.has(k) || bad.some(([bx, by]) => bx === x && by === y)) return false; } return true; };
    for (let lv = 0; lv < 3; lv++) for (const r of rooms0 || questRooms(R)) { const spots = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (clear(x, y, lv)) spots.push([x, y, Math.hypot(x - r.cx, y - r.cy)]);
      if (spots.length) { spots.sort((a, b) => a[2] - b[2] || a[1] - b[1] || a[0] - b[0]); const [x, y] = spots[0]; return { x: x * TILE + TILE / 2, y: y * TILE + TILE - 2, room: r.id, lv }; } }
    return null; }
  // no room for the cage must not leave the shop shut for the whole run; the captive goes home free, and a rescue quest in hand is
  // done as by the cage (PR 49 review: it stayed taken, and the Keeper's chain never went on)
  function captivePut(S, R, C, rooms) { const at = cageSpot(R, rooms); if (!at) { R.freed = Object.assign(R.freed || {}, { [C.who]: 1 }); ev(S, { k: 'qevent', free: C.who, x: R.hero.x, y: R.hero.y }); return; } Object.assign(C, at); }
  function captivePlace(S, R) { const m = R.map; for (const C of Object.values(R.captives || {})) { const D0 = D.CAPTIVES[C.who]; if (D0.f !== R.floor || isFree(R, C.who)) continue; if (C.x === undefined && !D0.boss) captivePut(S, R, C); if (C.x !== undefined) for (const k of cageCells(m, C)) mapw.blockOnce(m, k); } }
  function captiveBoss(S, R, e) { for (const C of Object.values(R.captives || {})) if (D.CAPTIVES[C.who].boss && D.CAPTIVES[C.who].f === R.floor && C.x === undefined && !isFree(R, C.who)) { captivePut(S, R, C, [R.map.rooms[e.room]]); captivePlace(S, R); } }
  // freed, the captive says his thanks in the talk window and stays by his cage while it is up (C.talk); stepCaptives sends him off
  // once it is closed. The message box shows only in play, so a quest done by the freeing waits in R.msgNext behind the window
  function freeCaptive(S, R, C) { R.freed = Object.assign(R.freed || {}, { [C.who]: 1 }); ev(S, { k: 'click', x: C.x, y: C.y });
    const shown = R.msg, waiting = new Set(msgChain(R)); ev(S, { k: 'qevent', free: C.who, x: C.x, y: C.y });
    if (R.msg !== shown) { queueMsg(R, R.msg); R.msg = shown; } for (const M of msgChain(R)) if (!waiting.has(M)) M.afterTalk = 1;
    C.talk = 1; S.talk = { role: C.who, i: 0, pages: [D.CAPTIVES[C.who].free], p: 0, act: null }; S.screen = 'talk'; S.hover = ''; S.saveN++; ev(S, { k: 'say', x: C.x, y: C.y, role: C.who }); }
  // the way off: from the open side of the cage, down the floor's field toward its start (the way up, through its shut doors too), CAPTIVE_FLEE.cells of it
  function fleePath(R, C) { const m = R.map, F = SIMX.flow(m, Math.floor(m.spawn.x / TILE), Math.floor(m.spawn.y / TILE), true), cell = (k) => [(k % m.W + 0.5) * TILE, (Math.floor(k / m.W) + 0.5) * TILE];
    const cage = new Set(cageCells(m, C)), near = []; for (const k of cage) for (const d of [1, -1, m.W, -m.W]) if (!cage.has(k + d) && F[k + d] >= 0) near.push(k + d);
    if (!near.length) return [[C.x, C.y]]; let k = near.sort((a, b) => F[a] - F[b] || a - b)[0]; const path = [[C.x, C.y], cell(k)];
    for (let i = 0; i < D.CAPTIVE_FLEE.cells && F[k] > 0; i++) { k = [k + 1, k - 1, k + m.W, k - m.W].filter((j) => F[j] >= 0 && F[j] < F[k]).sort((a, b) => F[a] - F[b] || a - b)[0]; if (k === undefined) break; path.push(cell(k)); }
    return D.smoothWay(path, D.CAPTIVE_FLEE.smooth); }
  // the talk closed: what waited behind it takes its turn in the queue, shown by the play step once due
  const releaseAfterTalk = (R) => { for (const M of msgChain(R)) delete M.afterTalk; };
  function stepCaptives(S, R) { if (S.screen === 'talk') return; for (const C of Object.values(R.captives || {})) if (C.talk) { delete C.talk; C.flee = { t: S.t, path: fleePath(R, C), face0: R.hero.x < C.x ? -1 : 1 }; releaseAfterTalk(R); S.saveN++; } }
  function storyStep(R) { if (!R.viaTown || (R.quests || []).some((q) => D.QUESTS[q.key].kind === 'story' && q.st !== 'turned')) return null;
    return D.storyChain(R.mode).find((s) => (D.QUESTS[s.key].type === 'free' ? !!capOf(R, D.QUESTS[s.key].who) && !isFree(R, D.QUESTS[s.key].who) : s.key === 'chapter' ? !(R.slain || []).includes(s.f) : (R.deepest || 0) < s.f)) || null; }
  // what a townsman offers now: the quest as it would be taken (its floor set, its foe's name or its keepsake drawn), or null
  function offerOf(R, role) { if (!R.viaTown || (capOf(R, role) && !isFree(R, role))) return null; let o = null, key, f, story = 0;
    const st = role === 'keeper' && storyStep(R); if (st) { key = st.key; f = st.f; story = 1; }
    else { o = offersOf(R).find((q) => q.from === role && !q.q && questFloor(R, q.key)); if (!o) return null; key = o.key; f = questFloor(R, key); }
    const Q = D.QUESTS[key], q = { id: 0, key, f, need: Q.need(f), n: 0, st: 'taken', from: role, rw: D.questReward(Q.rw, f, R.hero.lvl), story },
      k = D.mix32((R.seed >>> 0) * 31 + f * 977 + key.length * 131 + role.length);
    if (Q.type === 'named') { const P = namedPool(R, f); if (P.length) { q.foe = P[k % P.length]; q.title = nickOf(q.foe, k); } }
    if (Q.type === 'fetch') { q.thing = D.QUEST_SAY[role].thing; q.ic = D.QUEST_SAY[role].ic; }
    return { o, q }; }
  const questDone = (R, role) => (R.quests || []).find((q) => q.st === 'done' && q.from === role);
  // the mark over a townsman's head: ? a quest to turn in, ! one to take
  // (past the campaign's last boss the Keeper's own offers wait behind the end of the run, PR 29 review: no «!» over him for them)
  // a new hero's first visit has one goal, the talk with the Keeper: until his first quest is taken the others' offers keep their «!»
  // (R.meetKeeper, armed with the welcome by startRun; a run saved without it has met him)
  const meetKeeperFirst = (R) => !!(R.town && R.meetKeeper);
  const firstGoal = (R) => (meetKeeperFirst(R) ? { name: TXT('sim_town.firstGoal'), line: TXT('sim_town.firstGoal.line', { p1: D.FOLK.keeper.name }) } : null);
  const questMark = (R, role) => (!R.town ? '' : questDone(R, role) ? '?' : offerOf(R, role) && !(role === 'keeper' && campaignDone(R)) && !(role !== 'keeper' && meetKeeperFirst(R)) ? '!' : '');
  function giveQuest(S, R, role) { const of = offerOf(R, role); if (!of) return null; const q = Object.assign(of.q, { id: R.nextId++ }); delete q.story; if (of.o) of.o.q = q.id; return takeQuest(S, R, q); }
  // the words of a quest's business with a townsman: the turn-in first, then the offer; the last page carries its button
  const RW_ORDER = ['scroll', 'gold', 'xp', 'item', 'shards'];
  const RW_TEXT = { scroll: (W) => W.scroll + ' ' + TXT.n('sim_town.rwLine', W.scroll), gold: (W) => TXT('sim_town.rwLine.2', { gold: W.gold }), xp: (W) => TXT('sim_town.rwLine.3', { xp: W.xp }),
    item: (W) => (W.got ? '«' + W.got + '»' : TXT('sim_town.rwLine.4')), shards: (W) => W.shards + ' ' + TXT.n('sim_town.rwLine.5', W.shards) };
  const rwLine = (W) => RW_ORDER.filter((k) => W[k]).map((k) => RW_TEXT[k](W)).join(' · ');
  // the reward as the talk window draws it: what is a thing of the bag is an icon with its count and its name beside it (the icon alone
  // in its cell did not read on a small screen), a currency its icon and count, the rest (experience) a text part; the same icon of
  // several things of one name is one part with the count of them
  const RW_CURRENCIES = ['gold', 'shards'];
  const RW_ICONS = { scroll: (W) => [[D.CONSUMABLES.scroll.icon, W.scroll, RW_TEXT.scroll(W)]],
    item: (W) => (W.ics && W.ics.length === W.item ? W.ics.map((ic, i) => [ic, 1, W.names ? '«' + W.names[i] + '»' : RW_TEXT.item({})]) : null) };
  const RW_PARTS_ORDER = ['scroll', 'item', 'gold', 'xp', 'shards'];
  const rwParts = (W) => RW_PARTS_ORDER.filter((k) => W[k]).flatMap((k) => { const pics = RW_ICONS[k] && RW_ICONS[k](W);
    if (RW_CURRENCIES.includes(k)) return [{ cur: k, n: W[k] }];
    if (!pics) return [{ text: RW_TEXT[k](W) }]; const sum = new Map();
    for (const [ic, n, name] of pics) { const key = ic + '\n' + name, was = sum.get(key); sum.set(key, { ic, n: (was ? was.n : 0) + n, name }); }
    return [...sum.values()]; });
  // a talk card holds about four lines of sixty letters (tools/measure/game/talk_stats.cjs)
  const TALK_PAGE = 260;
  // the rewards of several quests as one line: the counts summed, the items got by name
  const rwTotal = (L) => { const W = {}; for (const q of L) for (const k of ['scroll', 'gold', 'xp', 'shards']) if (q.rw[k]) W[k] = (W[k] || 0) + q.rw[k];
    const got = L.filter((q) => q.rw.item); if (got.length) { W.item = got.length; if (got.every((q) => q.rw.got)) { W.names = got.map((q) => q.rw.got); W.got = W.names.join('», «'); } if (got.every((q) => q.rw.ic)) W.ics = got.map((q) => q.rw.ic); } return W; };
  const rwSum = (L) => rwLine(rwTotal(L));
  // the count of this giver's turned quests of the kind steps the pick, so the same words never come twice in a row (TASKS 1985)
  function turnSay(R, role, q) { const ty = D.QUESTS[q.key].type, L = D.QUEST_SAY[role].turnin[ty], n = (R.quests || []).filter((o) => o.st === 'turned' && o.from === role && D.QUESTS[o.key].type === ty).length;
    return D.turnFill(L[(D.mix32((R.seed >>> 0) + [...role + ty].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)) + n) % L.length], q); }
  // an offer's townsfolk names are its key words (TASKS 1995), bold in the window; whole words only, so a short name never marks a longer word it starts
  const NAMES_RX = new RegExp('(?<!\\p{L})(' + [...new Set(Object.values(D.FOLK).map((f) => f.name).filter(Boolean))].join('|') + ')(?!\\p{L})', 'gu');
  const keyNames = (s) => s.replace(NAMES_RX, '**$1**');
  function questTalk(R, role) { const SAY = D.QUEST_SAY[role]; if (!SAY) return null;
    // a quest to turn in waits behind its giver's words on what was done: the thanks and reward come with the press (TASKS 1850, 1985)
    // every quest ready for this giver goes in with the one press (town_game_r10 1: a batch cost two pages and a press a quest)
    const dl = (R.quests || []).filter((q) => q.st === 'done' && q.from === role); if (dl.length) return { pages: [turnSay(R, role, dl[0])], act: { k: 'turn', id: dl[0].id, ids: dl.map((q) => q.id), rw: rwSum(dl) } };
    const of = offerOf(R, role); if (!of) return null;
    const q = of.q, Q = D.QUESTS[q.key], pick = (L) => L[(q.f * 7 + q.key.length) % L.length], story = q.story && (Q.type === 'free' ? [Q.ask] : q.key === 'chapter' ? D.STORY.boss[D.stageOf('campaign', q.f).boss] : D.STORY.depths[q.f]);
    const say = story || [R.bossN && R.lastBoss && q.f % 2 === 0 ? pick(SAY.boss).replace('{boss}', ENEMIES[R.lastBoss].name) : pick(SAY.asks[Q.type] || SAY.asks.kill)];
    const first = q.story && !(R.quests || []).some((o) => D.QUESTS[o.key].kind === 'story') ? 1 : 0;
    return { pages: [...say, TXT('sim_town.questTalk.offer', { name: D.questName(q), text: Q.text(q) })].map(keyNames), act: { k: 'take', key: q.key, rw: q.rw, name: D.questName(q), first } }; }
  // the keepsake's icon a talk's quest is about (TASKS 1030): the one offered (its giver's keepsake), or the one being turned in
  function questIcon(R, role, a) { if (!a) return null; if (a.k === 'turn') { const q = (R.quests || []).find((o) => o.id === a.id); return (q && q.ic) || null; }
    return D.QUESTS[a.key] && D.QUESTS[a.key].type === 'fetch' && D.QUEST_SAY[role] ? D.QUEST_SAY[role].ic || null : null; }
  // past the campaign's last boss the Keeper asks, after any quest's business, whether the run ends here, won, or goes on down (TASKS 1148)
  const keeperEnd = (R) => ({ pages: R.campaignWon ? D.KEEPER.endDeep.slice() : D.KEEPER.end.slice(), act: { k: 'finish', rw: { shards: SIMX.runReward(R, 'win').base } } });
  // a quest to turn in comes first; a new offer does not hide the choice (PR 29 review: a side quest offered after the descent took
  // its place on every talk until it was taken): the Keeper's offers wait, the notice board has them too
  const talkOf = (R, role) => { const qt = questTalk(R, role); return role === 'keeper' && campaignDone(R) && (!qt || qt.act.k !== 'turn') ? keeperEnd(R) : qt; };
  // the talk's button: take the quest (the talk closes), or turn it in (its words, the thanks, then whatever else the townsman has)
  function talkAct(S, R, T) { const a = T.act; if (!a) return;
    if (a.k === 'finish') { SIMX.finishRun(S); return; }
    if (a.k === 'take') { giveQuest(S, R, T.role); S.screen = 'play'; S.talk = null; return; }
    const L = (a.ids || [a.id]).map((id) => (R.quests || []).find((o) => o.id === id)).filter((q) => turnIn(S, R, q)); if (!L.length) return;
    const nx = talkOf(R, T.role), pages = turnPages(T.role, L); T.pages = pages.concat(nx ? nx.pages : []); T.p = 0; T.act = nx ? nx.act : null;
    const W = rwTotal(L); T.got = { firstPage: T.pages[0], pages: pages.length, rw: rwLine(W), parts: rwParts(W) }; }
  // the turn-in's reward block stands on its own pages while the talk still shows them; compared by the words, as a talk restored
  // from a save or a hot reload holds copies of its pages
  const talkGotShown = (T) => !!(T && T.got && T.got.rw && T.pages[0] === T.got.firstPage && T.p < T.got.pages);
  // the turn-in told once pressed: the thanks and the quests by name, on one page while it fits the window; a quest's own thanks (the
  // story's) goes before the plain ones, and a long one keeps a page of its own. What they paid together is the talk's `got`, shown on
  // these pages in a block of its own under the words
  function turnPages(role, L) { const SAY = D.QUEST_SAY[role], own = L.find((q) => q.key === 'rescue' || D.QUESTS[q.key].thanks), q0 = own || L[0];
    const thanks = own ? (own.key === 'rescue' ? D.STORY.rescueThanks.join(' ') : D.QUESTS[own.key].thanks) : SAY.thanks[(q0.id || 0) % SAY.thanks.length];
    const sum = TXT('sim_town.turnAll', { names: L.map((q) => '«' + D.questName(q) + '»').join(', ') }), one = thanks + ' ' + sum;
    return one.length <= TALK_PAGE ? [one] : [thanks, sum]; }
  // ---- the goals put on a floor when it is first built (1019–1021) ----
  // rooms a goal may take: fighting rooms off the start, the boss's and the merchant's, farthest from the spawn first
  function questRooms(R) { const m = R.map, sp = m.spawn;
    return m.rooms.filter((r) => r.type === 'combat' && !r.pocket && !r.isle && !(m.shop && m.shop.room === r.id)).sort((a, b) => Math.hypot(b.cx * TILE - sp.x, b.cy * TILE - sp.y) - Math.hypot(a.cx * TILE - sp.x, a.cy * TILE - sp.y)); }
  const retype = (e, type) => { const A = ENEMIES[e.type], B = ENEMIES[type]; e.hp = e.max = Math.max(1, Math.round(e.max * B.hp / A.hp)); e.dmg = e.dmg * B.dmg / A.dmg; e.type = type; delete e.fa; };
  const plainFoe = (e) => e.deadT < 0 && counted(e) && !D.BOSSES[e.type] && !e.elite && !e.guard && !e.exit && !ENEMIES[e.type].lurk && !ENEMIES[e.type].deep && !ENEMIES[e.type].lake && e.room >= 0;
  function questPlace(S, R) { const f = R.floor, m = R.map;
    for (const q of R.quests || []) { const Q = D.QUESTS[q.key]; if (q.st !== 'taken' || q.f !== f || !Q.fresh || q.placed) continue; q.placed = 1; const rooms = questRooms(R);
      if (Q.type === 'named') { const pickIn = (ok) => { const r = rooms.find((r2) => R.en.some((e) => plainFoe(e) && ok(e) && e.room === r2.id)); return r && R.en.find((o) => plainFoe(o) && ok(o) && o.room === r.id); };
        // the townsman has already said the name, so a floor without the family gets one of it in place of a plain foe (TASKS 1998)
        const foe = q.foe && ENEMIES[q.foe] && D.ELITE_GROUP[q.foe] && !ENEMIES[q.foe].tether ? q.foe : null;
        let e = foe ? pickIn((o) => D.ELITE_GROUP[o.type] === D.ELITE_GROUP[foe]) : null;
        if (!e && foe && (e = pickIn((o) => !ENEMIES[o.type].tether))) { retype(e, foe); SIMX.seatFoe(R, e, undefined, e.room); }
        // an old save's family may be unknown, or tied to the lava where no foe on stone can be made one (review of PR 75)
        if (!foe) { e = pickIn((o) => !!D.ELITE_GROUP[o.type] && !ENEMIES[o.type].tether); if (e) q.foe = e.type; }
        if (!e) { q.lost = 1; continue; } if (!q.title) q.title = nickOf(e.type, nickHash(R, e));
        e.was = { hp: e.hp, max: e.max, dmg: e.dmg, mods: e.mods, ward: e.ward }; SIMX.makeElite(R, e, D.NAMED.hp); e.quest = q.id; e.title = q.title; q.room = e.room; }
      // (TASKS 362) half the lairs are an event's room whose entry is a `goal` (the skull door): its waves are the lair's, done by its `qevent`
      else if (Q.type === 'room' && SIMX.eventsOf(R).some((E) => E.st === 'idle' && D.EVENTS.pool[E.id].goal) && D.mix32((R.seed >>> 0) * 7919 + f * 104729 + q.id + 362) / 4294967296 < 0.5) q.room = SIMX.eventsOf(R).find((E) => E.st === 'idle' && D.EVENTS.pool[E.id].goal).room;
      else if (Q.type === 'room') { const r = rooms.find((r2) => R.en.filter((e) => e.deadT < 0 && counted(e) && e.room === r2.id).length >= 3) || rooms.find((r2) => R.en.some((e) => e.deadT < 0 && counted(e) && e.room === r2.id));
        if (!r) { q.lost = 1; continue; } q.room = r.id; }
      else if (Q.type === 'fetch') { const roomOf = (c) => m.rooms[DG.roomAt(m, c.x, c.y)] || {}, free = R.chests.filter((c) => !c.open && !c.quest && !c.mimic);
        const secret = free.filter((c) => roomOf(c).type === 'secret'), plain = free.filter((c) => roomOf(c).type !== 'secret'), u = D.mix32((R.seed >>> 0) * 7919 + f * 104729 + q.id) / 4294967296;
        const c = u < 0.35 && secret.length ? pick(R, secret) : u < 0.7 && plain.length ? pick(R, plain) : null;
        if (c) { c.quest = q.id; c.qic = q.ic; q.where = roomOf(c).type === 'secret' ? 'secret' : 'chest'; continue; }
        const r = rooms[Math.min(rooms.length - 1, Math.floor(rnd(R) * Math.min(3, rooms.length)))]; if (!r) { q.lost = 1; continue; }
        const [x, y] = standNear(R, r.cx * TILE + TILE / 2, r.cy * TILE + TILE / 2 + 20);
        R.drops.push({ id: R.nextId++, kind: 'qitem', quest: q.id, ic: q.ic, x, y, vx: 0, vy: 0, z: 0, vz: 0, t0: R.t }); q.where = 'floor'; } } }
  // the journal's order (TASKS 1023): done (to turn in) first, then those in hand, the story before the side, then the turned in
  const journalOf = (R) => (R.quests || []).filter((q) => q.id > 0).map((q, i) => [q, i]).sort(([a, i], [b, j]) => ({ done: 0, taken: 1, turned: 2 })[a.st] - ({ done: 0, taken: 1, turned: 2 })[b.st]
    || (D.QUESTS[a.key].kind === 'story' ? 0 : 1) - (D.QUESTS[b.key].kind === 'story' ? 0 : 1) || i - j).map(([q]) => q);
  // where a quest's goal is on this floor, for the map: the named foe (alive), the room to clear, the keepsake once seen
  function questMarks(R) { const out = []; if (R.town) return out;
    for (const q of R.quests || []) { if (q.st !== 'taken' || q.f !== R.floor) continue; const Q = D.QUESTS[q.key];
      if (Q.type === 'named') { const e = R.en.find((o) => o.quest === q.id && o.deadT < 0); if (e) out.push({ kind: 'named', x: e.x, y: e.y, q }); }
      if (Q.type === 'free' && capOf(R, Q.who) && capOf(R, Q.who).room !== undefined && R.floor === q.f) { const r = R.map.rooms[capOf(R, Q.who).room]; out.push({ kind: 'room', x: r.cx * TILE + TILE / 2, y: r.cy * TILE + TILE / 2, r, q }); }
      if (Q.type === 'room' && q.room !== undefined) { const r = R.map.rooms[q.room]; out.push({ kind: 'room', x: r.cx * TILE + TILE / 2, y: r.cy * TILE + TILE / 2, r, q }); }
      if (Q.type === 'fetch') { const seenAt = (o) => !hidden(R.map, o) && R.seen[Math.floor(o.y / TILE) * R.map.W + Math.floor(o.x / TILE)], d = R.drops.find((o) => o.kind === 'qitem' && o.quest === q.id && !o.got), c = R.chests.find((o) => o.quest === q.id && !o.open);
        if (d && seenAt(d)) out.push({ kind: 'fetch', x: d.x, y: d.y, q }); else if (c && seenAt(c)) out.push({ kind: 'fetch', x: c.x, y: c.y, q }); } }
    return out; }
  // a quest's state in a few words, for the HUD's tracker
  function questLine(q, R) { const Q = D.QUESTS[q.key];
    if (q.st === 'done') return D.FOLK[q.from] ? TXT('sim_town.questLine.who', { p1: D.FOLK[q.from].name }) : TXT('sim_town.questLine');
    if (Q.type === 'kill' || Q.type === 'clear') return TXT('sim_town.questLine.2', { n: q.n, need: q.need, f: q.f });
    if (Q.type === 'named') return TXT('sim_town.questLine.3', { title: q.title, f: q.f });
    if (Q.type === 'fetch') return TXT('sim_town.questLine.4', { thing: q.thing, f: q.f }) + (q.where === 'chest' ? TXT('sim_town.questLine.chest') : q.where === 'secret' ? TXT('sim_town.questLine.secret') : q.where === 'floor' ? TXT('sim_town.questLine.floor') : '');
    if (Q.type === 'free') return TXT('sim_town.questLine.free', { f: q.f });
    if (Q.type === 'room') { const n = R && R.floor === q.f && q.room !== undefined ? R.en.filter((e) => e.room === q.room && e.deadT < 0 && counted(e)).length : 0; return TXT('sim_town.questLine.5', { p1: n ? TXT('sim_town.questLine.6', { n }) : TXT('sim_town.questLine.7'), f: q.f }); }
    if (Q.type === 'boss') return TXT('sim_town.questLine.8', { f: q.f, boss: ENEMIES[D.stageOf('campaign', q.f).boss].name });
    return TXT('sim_town.questLine.9', { f: q.f }); }
  // ---------------- a word with the townsfolk (TASKS 1016, 1023) ----------------
  // E by a townsman with something to say opens the dialogue window
  const folkNear = (R) => { if (!R.town || !R.map.town) return null; let best = null, bd = 76;
    for (const f of folkOf(R)) { const FD = D.FOLK[f.role]; if (!FD.lines) continue; const d = Math.hypot(f.x - R.hero.x, f.y - R.hero.y); if (d < bd) { bd = d; best = f; } }
    return best; };
  const wayNear = (R) => { const m = R.map, h = R.hero; return !!((m.down && Math.hypot(m.down.x - h.x, m.down.y - h.y) < 60) || (exitKind(R) && Math.hypot(m.exit.x - h.x, m.exit.y - h.y) < 60)); };
  // where the town service E would open stands, in interact's order
  const svcAt = (S, R) => { const t = R.map.town.svc;
    if (craftShut(R) || atCraft(R)) return near(R, 'anvil', 80) ? t.anvil : t.lectern;
    if (atStash(R)) return t.stash; if (atSoulAltar(R)) return t.altar; if (atExitGate(R)) return t.exitGate; if (atGate(R, S)) return t.portal; if (atBoard(R)) return t.board;
    return null; };
  const giverFirst = (S, R) => { if (!R.town || !R.map.town) return null; const f = folkNear(R); if (!f || !questMark(R, f.role) || wayNear(R)) return null;
    const p = svcAt(S, R); if (!p) return null; const h = R.hero, df = Math.hypot(f.x - h.x, f.y - h.y), ds = Math.hypot(p.x - h.x, p.y - h.y);
    return df <= ds || Math.max(df, ds) < D.FOLK_FIRST.both ? f : null; };
  // the Keeper's pages: the end of the last hero (a first death, a death, a win), a chapter's boss slain, a legendary found, the run's
  // first fall, a long time below; each told once; nothing new, his idle pair
  function keeperPages(S, R) { const K = D.KEEPER, T = R.keeperT || (R.keeperT = {}), M = S.meta, out = []; let hush = 0;
    if (!M.keeperMet) { M.keeperMet = 1; out.push(...K.first); }
    if (!M.endTold && M.lastEnd) { M.endTold = 1; if (M.lastEnd === 'dead') out.push(...(SIMX.runEndDeaths(M) === 1 ? K.death1 : K.death)); if (M.lastCls && D.CLASSES[M.lastCls] && (M.lastEnd === 'win' || M.lastEnd === 'dead')) out.push(K.cls(D.CLASSES[M.lastCls].name.toLowerCase())); }
    if (R.campaignWon && !T.won) { T.won = 1; out.push(...K.win); }
    // the campaign's last boss is told by the end of the run, whose words his generic «someone must go down again» would contradict
    if ((R.bossN || 0) > (T.boss || 0) && R.lastBoss) { T.boss = R.bossN; if (R.lastBoss !== D.stageOf('campaign', D.RUNS.campaign.floors).boss) { hush = 1; out.push(...K.boss(ENEMIES[R.lastBoss].name)); } }
    if (R.legend && T.legend !== R.legend) { T.legend = R.legend; out.push(...K.rare(R.legend)); }
    // the first fall of a run in the normal mode is told once (town_game_r10 5: he greeted the hero woken by his fire as long away)
    if (R.fellN && !T.fell) { T.fell = 1; hush = 1; out.push(...TXT.talk('keeper').events.fell); }
    // a long time below greets a hero back with nothing else to tell: after a boss's or a fall's words it only cost two presses more
    if ((R.away || 0) >= 4 && T.away !== R.townDeep) { T.away = R.townDeep; if (!hush) out.push(...K.away); }
    return out; }
  // a quest's business (TASKS 1018) comes after the Keeper's news and instead of the idle lines; a master's talk keeps a button
  // into his workshop; past the campaign's end a townsman with words for it says them once a run; the topics wait for an idle talk
  // (TASKS 1848: «Поговорить» beside a quest's offer or the Keeper's story was out of place)
  function openTalk(S, R, f) { const FD = D.FOLK[f.role], qt = talkOf(R, f.role), told = R.wonTold || (R.wonTold = {}); let pages = f.role === 'keeper' ? keeperPages(S, R) : [], act = qt ? qt.act : null;
    if (FD.won && campaignDone(R) && !told[f.role]) { told[f.role] = 1; pages = pages.concat(FD.won); }
    const idle = !qt && !pages.length;
    if (qt) pages = qt.act.k === 'turn' && pages.length ? pages : pages.concat(qt.pages);
    else if (idle) { f.sayN = ((f.sayN ?? -1) + 1) % FD.lines.length; pages = FD.lines[f.sayN].slice(); }
    S.talk = Object.assign({ role: f.role, i: f.i, pages, p: 0, act }, idle && FD.topics ? { topics: FD.topics } : {}, CRAFT_AT[f.role] ? { craft: CRAFT_AT[f.role] } : {}); S.screen = 'talk'; S.hover = ''; f.near = 1; f.sayT = -99; S.saveN++; ev(S, { k: 'say', x: f.x, y: f.y, role: f.role }); }
  // ---------------- the storage chest (R-33, TASKS 1012) ----------------
  // anything left in the town for the heroes to come: S.meta.stash, D.STASH.cells of it, its items under the item balance
  // they were made with (re-powered like a saved run's when that changes)
  // the «Сундук предков» upgrade is gone (TASKS 1617): what was paid for each of its ranks comes back
  const VAULT_PAID = [0, 40, 100];
  // the chest is made and an old save settled once, as the game loads (spawn), so that a read of it (the render's) changes nothing
  function settleStash(S) { const T = S.meta.stash || (S.meta.stash = { v: D.ITEM_BAL.version, items: [] });
    if (S.meta.up && S.meta.up.vault) { S.meta.shards += VAULT_PAID[S.meta.up.vault] || 0; delete S.meta.up.vault; }
    if (T.v !== D.ITEM_BAL.version) { for (const it of T.items) if (it && BASES[it.b]) itemPower(it); T.v = D.ITEM_BAL.version; } }
  const stashOf = (S) => S.meta.stash;
  const mergeStack = (a, b) => { if (!b || !isCons(a) || b.b !== a.b) return 0; const m1 = Math.min(a.n, D.CONSUMABLES[a.b].stack - b.n); if (m1 <= 0) return 0; b.n += m1; a.n -= m1; return m1; };
  function stashPut(S, R, i, j) { const T = stashOf(S), h = R.hero, it = h.bag[i], n = D.STASH.cells;
    if (!it) return;
    if (j !== undefined && mergeStack(it, T.items[j])) { if (!it.n) h.bag[i] = null; S.saveN++; ev(S, { k: 'equip', x: h.x, y: h.y }); return; }
    // a stack joins the stacks already in the chest (TASKS 1423)
    let joined = 0; if (j === undefined) for (const q of T.items) { if (!mergeStack(it, q)) continue; joined = 1; if (!it.n) { h.bag[i] = null; S.saveN++; ev(S, { k: 'equip', x: h.x, y: h.y }); return; } }
    if (j === undefined) { j = 0; while (j < n && T.items[j]) j++; }
    if (j >= n) { if (joined) { S.saveN++; ev(S, { k: 'equip', x: h.x, y: h.y }); } else ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.stashPut.s.3') }); return; }
    const was = T.items[j]; T.items[j] = it; h.bag[i] = was ? Object.assign(was, { id: R.nextId++ }) : null; S.saveN++; ev(S, { k: 'equip', x: h.x, y: h.y }); }
  function stashTake(S, R, j, i) { const T = stashOf(S), h = R.hero, it = T.items[j]; if (!it) return;
    if (i !== undefined && mergeStack(it, h.bag[i])) { if (!it.n) T.items[j] = null; S.saveN++; ev(S, { k: 'equip', x: h.x, y: h.y }); return; }
    if (i !== undefined && h.bag[i]) { const was = h.bag[i]; h.bag[i] = Object.assign(it, { id: R.nextId++ }); T.items[j] = was; S.saveN++; ev(S, { k: 'equip', x: h.x, y: h.y }); return; }
    if (i !== undefined) h.bag[i] = it; else if (!bagAdd(R, it)) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.stashTake.s.2') }); return; }
    it.id = R.nextId++; T.items[j] = null; S.saveN++; ev(S, { k: 'equip', x: h.x, y: h.y }); }
  // a part of a stack moved (TASKS 1988): the source keeps the rest until the drop, so a save while it is held loses nothing. Into cell j
  // it lands in an empty cell or joins a stack of its kind; with no j it joins the stacks among the first lim cells, then takes a free one
  function movePart(R, A, k, B, j, n, lim = B.length) { const it = A[k]; if (!it || !isCons(it) || !(n >= 1) || n > (it.n || 1)) return 0;
    const cap = D.CONSUMABLES[it.b].stack, into = (q, m) => { const o = B[q]; if (!o) { B[q] = Object.assign({}, it, { id: R.nextId++, n: m }); return m; }
      return o === it || o.b !== it.b ? 0 : (m = Math.max(0, Math.min(m, cap - o.n)), o.n += m, m); };
    let moved = 0;
    if (j !== undefined) moved = into(j, n);
    else { for (let q = 0; q < lim && moved < n; q++) if (B[q] && B[q] !== it && B[q].b === it.b) moved += into(q, n - moved);
      for (let q = 0; q < lim && moved < n; q++) if (!B[q]) { moved += into(q, n - moved); break; } }
    it.n -= moved; if (it.n <= 0) A[k] = null; return moved; }
  // how many of a consumable the bag still takes: the room on its stacks and a full stack per free cell
  const roomFor = (h, b) => { const cap = D.CONSUMABLES[b].stack; return h.bag.reduce((a, q) => a + (!q ? cap : q.b === b ? Math.max(0, cap - q.n) : 0), 0); };
  // the town's gate out (TASKS 1149): the run given up there, or ended won past the campaign's last boss
  const atExitGate = (R) => !!(R.town && R.map.town && R.map.town.svc.exitGate && Math.hypot(R.map.town.svc.exitGate.x - R.hero.x, R.map.town.svc.exitGate.y - R.hero.y) < 60);
  // the ring's ways: the portal in hand, and with S given the halls of the bosses this hero has slain (R.slain, kept
  // with the run: a new hero has none); a hardcore run starts from the first floor, so it gets no hall. A portal left by a hall's gate leads where that
  // hall's own way does, so it is shown only while the hall is not open (TASKS 2111)
  const atGate = (R, S) => !!(R.town && R.map.town && gateWays(R, S).length && Math.hypot(R.map.town.svc.portal.x - R.hero.x, R.map.town.svc.portal.y - R.hero.y) < 64);
  const hallsOf = (S, R) => (!S || SIMX.hardcore(R) || RUN(R) !== D.RUNS.campaign ? [] : [...new Set(R.slain || [])].filter((f) => f >= 1 && f <= RUN(R).floors).sort((a, b) => a - b));
  const gateWays = (R, S) => { const H = hallsOf(S, R), P = R.portal, from = P && P.from === 'gate' ? 'gate' : 'scroll';
    return (P && !(from === 'gate' && H.includes(P.f)) ? [{ k: 'portal', f: P.f, from }] : []).concat(H.map((f) => ({ k: 'boss', f }))); };
  function gateGo(S, R, o) { const h = R.hero; S.screen = 'play';
    if (!enterFloor(S, R, o.f, undefined, o.k)) return; if (o.k === 'portal' || (R.portal && R.portal.from === 'gate' && R.portal.f === o.f)) R.portal = null; ev(S, { k: 'teleport', x: h.x, y: h.y, fx: h.x, fy: h.y }); }
  // ---------------- dungeon altars: one gift of each tier, paid from the meta bank; one gift per altar ----------------
  // the offer is rolled when the altar is first opened, so a run saved before altars had gifts still gets one
  // a line (TASKS 391): half the time the tier's offer continues the ability a power already taken belongs to
  function rollGifts(S, R) { const held = new Set(Object.keys(R.hero.powers || {}).map((id) => (D.POWERS[id] || {}).ab || (D.POWERS[id] || {}).cls).filter(Boolean));
    return [1, 2, 3].concat(D.relicsOf(R.hero) < D.RELIC_MAX && D.giftPool(R.hero, 4, S.meta).length ? [4] : []).map((tier) => { const evo = tier === 3 ? D.evosReady(R.hero) : [], pool = D.giftPool(R.hero, tier, S.meta), line = pool.filter((g) => g.power && held.has(g.ab || g.cls)); return { id: pick(R, evo.length ? evo : line.length && rnd(R) < 0.5 ? line : pool).id, cost: D.giftCost(tier, dep(R)) }; }); }
  function openAltar(S, R, sh) {
    if (!sh.gifts) sh.gifts = rollGifts(S, R);
    for (const g of sh.gifts) if (g.id === 'greed') g.id = 'alert';
    R.altar = R.shrines.indexOf(sh); S.screen = 'altar'; S.hover = ''; ev(S, { k: 'altar', x: sh.x, y: sh.y });
  }
  function takeGift(S, R, sh, i, x, y) {
    if (sh.used) return;
    const o = sh.gifts[i], G = D.GIFTS.find((q) => q.id === o.id), h = R.hero;
    { const no = D.giftBlocked(h, G); if (no) { ev(S, { k: 'nope', x, y, s: no === 'relics' ? TXT('sim_town.takeGift.relics') : TXT('sim_town.takeGift.held') }); return; } }
    if (S.meta.shards < o.cost) { ev(S, { k: 'nope', x, y, s: TXT('sim_town.takeGift.s') }); return; }
    S.meta.shards -= o.cost; sh.used = 1; sh.took = o.id;
    if (G.power) (h.powers = h.powers || {})[o.id] = 1; else if (o.id === 'bless') { if (!h.bless) h.blessTo = 0; h.bless = 1; } else { h.perks = h.perks || {}; h.perks[o.id] = (h.perks[o.id] || 0) + 1; }
    const st = heroSt(S); h.hp = st.maxHp; h.mp = st.maxMp;
    ev(S, { k: 'bless', x: sh.x, y: sh.y, id: o.id, s: G.name, cost: o.cost }); R.msg = { s: o.id === 'bless' ? TXT('sim_town.takeGift.msg.floor', { name: G.name, desc: G.desc }) : TXT('sim_town.takeGift.msg', { name: G.name, desc: G.desc }), t: S.t };
    S.screen = 'play'; S.saveN++;
  }
  // a spent altar only answers while a donation can go through (TASKS 242)
  function rerollAltar(S, R, sh, x, y) { if (sh.used || !sh.gifts) return; const n = sh.rolls || 0, cost = D.rerollCost(n, dep(R));
    if (S.meta.shards < cost) { ev(S, { k: 'nope', x, y, s: TXT('sim_town.takeGift.s') }); return; }
    S.meta.shards -= cost; sh.rolls = n + 1; sh.gifts = rollGifts(S, R); ev(S, { k: 'ui', x, y }); S.saveN++; }
  const canDonate = (R) => (R.donations || 0) < D.DONATE.max && R.hero.gold >= D.DONATE.gold;
  function donate(S, R, x, y) {
    if ((R.donations || 0) >= D.DONATE.max) { ev(S, { k: 'nope', x, y, s: TXT('sim_town.donate.s') }); return; }
    if (R.hero.gold < D.DONATE.gold) { ev(S, { k: 'nope', x, y, s: TXT('sim_town.donate.s.2') }); return; }
    R.hero.gold -= D.DONATE.gold; R.donations = (R.donations || 0) + 1;
    giveShards(S, R, D.DONATE.shards, R.hero.x, R.hero.y, TXT('sim_town.donate')); S.saveN++;
  }
  // ---------------- the merchant ----------------
  // his shelf for this floor: the gear first (the showpiece at least SHOP.best rarity), then potions and scrolls in stacks
  // kind: 'town' — the town's shelf, more potions and scrolls; 'wander' — the wandering merchant of a floor, his gear from deeper down
  // a deeper floor reached tops the town shelf's potions and scrolls up to its count there, its gear kept (TASKS 513: on the 10th–12th
  // the player drank a stock a trip)
  function restock(R, sh, f) { for (const [b, n] of D.SHOP.townCons(f)) { if (SIMX.useless(R, b)) continue; const g = sh.goods.find((q) => q.n && q.it.b === b), price = D.itemPrice({ b }, f);
    if (g) { g.n = Math.max(g.n, n); g.price = price; } else sh.goods.push({ it: Object.assign(potion(b, 1), { id: R.nextId++ }), price, n }); } }
  function stockShop(R, f, kind) {
    const goods = [], SH = D.SHOP, WD = SH.wander, g = kind === 'wander' ? f + WD.depth : f, q = SH.q(g) + (kind === 'wander' ? WD.q : 0), best = Math.min(4, SH.best(g) + (kind === 'wander' ? WD.best : 0));
    for (let i = 0; i < SH.gear(g); i++) { let it = rollItem(R, g, q, i === 0 ? 'weapon' : undefined, { own: 1 });
      for (let k = 0; i === 0 && it.rar < best && k < 60; k++) it = rollItem(R, g, q + 1, 'weapon', { own: 1 });
      it.id = R.nextId++; goods.push({ it, price: D.itemPrice(it, g) }); }
    for (const [b, n] of (kind === 'town' ? SH.townCons : SH.cons)(f)) if (!SIMX.useless(R, b)) goods.push({ it: Object.assign(potion(b, 1), { id: R.nextId++ }), price: D.itemPrice({ b }, f), n });
    return Object.assign({ goods, back: [], greetT: -9, tradeT: -9, away: 1, line: 0 }, kind === 'wander' ? { wander: 1 } : {});
  }
  // what the merchant pays and asks by: the floor's depth, in the town the deepest floor reached
  const tradeDepth = (R) => (R.town ? dep(R, Math.max(1, R.deepest || 0)) : dep(R));
  const atCounter = (R) => { const s = R.map.shop, h = R.hero; return !!s && Math.abs(h.x - s.front.x) < 64 && h.y > s.counter.y - 4 && h.y - s.front.y < 40; };
  function openShop(S, R) { S.screen = 'shop'; S.sellAsk = null; S.split = null; if (R.town) broke(S, R); R.shop.line = Math.floor(rnd(R) * (R.shop.wander ? D.SHOP.wander.lines : D.SHOP.lines).length); R.shop.tradeT = S.t; S.hover = ''; ev(S, { k: 'shop', x: R.map.shop.x, y: R.map.shop.y }); }
  // n: how many of a shelf's stack (TASKS 1988), held to his stock, the gold and the bag's room; gear and the buy-back row go one piece at a time
  function buy(S, R, g, back, n = 1) {
    const h = R.hero, sh = R.shop; n = g.n ? Math.max(1, Math.min(n, g.n)) : 1;
    if (h.gold < g.price * n) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.buy.s') }); return; }
    if (g.n && roomFor(h, g.it.b) < n) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.buy.s.2') }); return; }
    const it = g.n ? Object.assign(potion(g.it.b, n), { id: R.nextId++ }) : g.it;
    if (!bagAdd(R, it)) { ev(S, { k: 'nope', x: h.x, y: h.y, s: TXT('sim_town.buy.s.2') }); return; }
    h.gold -= g.price * n; sh.tradeT = S.t;
    if (g.n) { if ((g.n -= n) <= 0) sh.goods.splice(sh.goods.indexOf(g), 1); } else (back ? sh.back : sh.goods).splice((back ? sh.back : sh.goods).indexOf(g), 1);
    ev(S, { k: 'trade', x: R.map.shop.x, y: R.map.shop.y, n: -g.price * n, s: TXT('sim_town.buy.s.3', { p1: itemName(it) }), rar: it.rar });
  }
  // a sale goes onto the buy-back row at the price paid for it, so a slip of the mouse costs nothing; n of a stack go as one lot (TASKS 1988)
  function sell(S, R, i, n = 1) {
    const h = R.hero, sh = R.shop, it = h.bag[i]; if (!it) return;
    const k = isCons(it) ? Math.max(1, Math.min(n, it.n || 1)) : 1, price = D.sellPrice(it, tradeDepth(R)) * k, one = isCons(it) && it.n > k ? Object.assign({}, it, { id: R.nextId++, n: k }) : it;
    if (one !== it) it.n -= k; else h.bag[i] = null;
    h.gold += price; sh.tradeT = S.t; sh.back.push({ it: one, price }); if (sh.back.length > D.SHOP.buyback) sh.back.shift();
    ev(S, { k: 'trade', x: R.map.shop.x, y: R.map.shop.y, n: price, s: TXT('sim_town.sell.s', { p1: itemName(one) }), rar: one.rar });
  }

  Object.assign(SIMX, {
    folkR, HEN_APART, folkOf, folkFree, stepFolk, greetHold, meetKeeperFirst, firstGoal, solids, interact, openCraft, CRAFT_OF, atExitGate, atSoulAltar, atStash, atCraft, atBoard, boardOffers, craftItem, craftCost,
    craft, QUEST_EV, dropMarks, newQuest, takeQuest, questOn, turnIn, abandonQuest, dealOffers, offersOf, questFloor, storyStep, offerOf, questMark, giveQuest, rwLine, rwParts,
    nameElites, nickOf, namedPool, notePlace, noteNear, openNote, libraryNote, captivePut, captivePlace, captiveBoss, captiveNear, stepCaptives, fleePath, dropStaleOffers, shopShut, craftShut, folkHere, questTalk, talkGotShown, keyNames, questIcon, talkAct, openTalk, questRooms, plainFoe, questPlace, journalOf, questMarks, questLine, folkNear, giverFirst, svcAt, wayNear, keeperPages, stashOf, settleStash,
    stashPut, stashTake, movePart, roomFor, atGate, gateWays, gateGo, openAltar, takeGift, rerollAltar, canDonate, donate, restock, stockShop, tradeDepth, atCounter, buy,
    sell, CART_V, railLen, folkPause });
})(typeof window !== 'undefined' ? window : globalThis);
