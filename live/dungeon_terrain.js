// live/dungeon_terrain.js — roles (start, exit, merchant), lava pools, rivers and plateaus, the caves' water, secret rooms and doors.
// A stage of tryGen (ARCHITECTURE.md §4.2): it reads the floor's shared values from GF and leaves there what later stages use; null rerolls.
(function (root) {
  const DGX = root.DGX, {
    D, NO_SHOP, TILE, WALK_FAR, crossCuts, inRm, lakeOk, lakeWays, mul32, narrowTo, noise2, onRim, riverAt, riverOk, riverWays, straightRuns,
    wayRooms, shuffleBy, wideReach, roomGoal } = DGX;
  // how far past a bridge's end its landing is looked for, as DUNGEON.bridgeLands does
  const LANDING_REACH = 4;
  const walkCell = (c) => c === 1 || c === 4 || c === 5;
  // an end of a bridge lands when either of its two lanes meets floor or another crossing past it, over lava only, within LANDING_REACH
  function bridgeEndLands(cells, W, c, end, dir, others) { const [, , v0] = c.span, hor = c.axis === 'x';
    return [v0, v0 + 1].some((v) => { for (let n = 1; n <= LANDING_REACH; n++) { const u = end + n * dir, k = hor ? v * W + u : u * W + v;
      if (others.has(k) || walkCell(cells[k])) return true; if (cells[k] !== 3) return false; } return false; }); }
  // the walkable cells reached from `from`, the cells `ban` left out
  function reachCount(cells, W, H, from, ban) { const seen = new Uint8Array(W * H), q = [from]; seen[from] = 1;
    for (let i = 0; i < q.length; i++) for (const o of [1, -1, W, -W]) { const n = q[i] + o; if (n >= 0 && n < W * H && !seen[n] && !ban.has(n) && walkCell(cells[n])) { seen[n] = 1; q.push(n); } }
    return q.length; }
  function dropDeadEndBridges(GF, crossings, lavaUnder, lava, start) { const { cells, W, H } = GF, s0 = start.cy * W + start.cx;
    for (let i = crossings.length - 1; i >= 0; i--) { const c = crossings[i]; if (c.kind !== 'bridge' || !c.lava || !c.span) continue;
      const own = new Set(c.cells), others = new Set(crossings.filter((o) => o !== c).flatMap((o) => o.cells)), [u0, u1] = c.span;
      if (bridgeEndLands(cells, W, c, u0, -1, others) && bridgeEndLands(cells, W, c, u1, 1, others)) continue;
      if (reachCount(cells, W, H, s0, own) !== reachCount(cells, W, H, s0, new Set()) - c.cells.filter((k) => walkCell(cells[k])).length) continue;
      for (const k of c.cells) { cells[k] = 3; lava.push([k % W, Math.floor(k / W)]); const j = lavaUnder.indexOf(k); if (j >= 0) lavaUnder.splice(j, 1); }
      crossings.splice(i, 1); } }
  // a laid floor's lava bridge lands at both its ends (the self-check's question)
  DGX.lavaBridgeLands = (m, c) => { const others = new Set((m.crossings || []).filter((o) => o !== c).flatMap((o) => o.cells));
    return bridgeEndLands(m.cells, m.W, c, c.span[0], -1, others) && bridgeEndLands(m.cells, m.W, c, c.span[1], 1, others); };
  // a laid floor's chasm bridge lands at both its ends: past the deck's farthest cells along its axis lies a cell walked off it
  // (the floor of a plateau, a pad of rock, another deck)
  DGX.chasmBridgeLands = (m, c) => { const W = m.W, own = new Set(c.cells), hor = c.axis === 'x', u = (k) => (hor ? k % W : Math.floor(k / W)), step = hor ? 1 : W;
    const us = c.cells.map(u), lo = Math.min(...us), hi = Math.max(...us), lands = (end, dir) => c.cells.some((k) => u(k) === end && !own.has(k + dir * step) && walkCell(m.cells[k + dir * step]));
    return lands(lo, -1) && lands(hi, 1); };
  DGX.terrain = (GF) => {
    const {
      AR, FM, H, LY, MIX, MX, R, ST, TY, W, adj, at, biome, boss, bossType, breakRuns, cave, cells, court, depth, dist, edges, fig, figAt,
      figHit, floor, ftype, hewn, keep, lakeEnds, last, lastTry, lc, look, main, opts, pick, pl, plat, ri, riverY, rooms, runFloor, seed, set, side,
      altTry, strict, terr, tidy } = GF;
    // ---- roles: start at a leaf on the rim, exit farthest by hops then distance ----
    const hops = (from) => { const h = rooms.map(() => 99), q = [from.id]; h[from.id] = 0;
      while (q.length) { const a = q.shift(); for (const b of adj[a]) if (h[b] > h[a] + 1) { h[b] = h[a] + 1; q.push(b); } } return h; };
    // (a ledge or a ridge, TASKS 432, is no start nor stairs: too small for the stairs' guard and its pack, too narrow for the camp,
    // whose hero came down past a ridge's edge into the lava; nor a cave's chamber, a side room off its halls)
    const narrow = (r) => r.kind === 'ledge' || r.kind === 'ridge' || r.shape === 'closet' || !!r.chamber;
    // (a hewn floor's pit halls keep their chasm: a role that would take one goes to another room, `roomsOf` the rooms a choice takes)
    const pitsAside = (choices, roomsOf) => { if (!hewn) return choices; const kept = choices.filter((c) => roomsOf(c).every((r) => r.shape !== 'pit')); return kept.length ? kept : choices; };
    let leaves = pitsAside(rooms.filter((r) => adj[r.id].length === 1 && !(boss && r.id === 0) && !r.pocket && !r.isle && !narrow(r) && !r.court), (r) => [r]);
    // the boss hall is fixed (the biggest room), so the start is among the rooms farthest from it on foot (rim leaves first), or the
    // boss was a room away; the walk is counted on the carved cells, not by room hops: corridors cut through rooms and merge
    if (boss) { const d = new Array(W * H).fill(-1), q = [rooms[0].cy * W + rooms[0].cx], at0 = (r) => d[r.cy * W + r.cx]; d[q[0]] = 0;
      for (let i = 0; i < q.length; i++) { const c = q[i]; for (const n of [c - 1, c + 1, c - W, c + W]) if (cells[n] && d[n] < 0) { d[n] = d[c] + 1; q.push(n); } }
      const farAll = Math.max(...rooms.map(at0)); if (!leaves.some((r) => at0(r) >= farAll * 0.6)) leaves = pitsAside(rooms.slice(1, main).filter((r) => !narrow(r)), (r) => [r]);
      const far = Math.max(...leaves.map(at0)); leaves = leaves.filter((r) => at0(r) >= far * WALK_FAR); }
    // the plateaus (TASKS 400) put their start and stairs as far apart on foot as the floor has them: a pair of plateaus, the start a
    // leaf, drawn from those within a tenth of the longest walk
    // (a terrace floor's start and stairs are the serpentine's two ends: its first row's free end and its last row's)
    if (terr) { const free = (row, next) => { const tied = edges.find((e) => next && ((row.includes(e[0]) && next.includes(e[1])) || (row.includes(e[1]) && next.includes(e[0])))), t = tied ? (row.includes(tied[0]) ? tied[0] : tied[1]) : -1;
        return rooms[t === row[0] ? row[row.length - 1] : row[0]]; };
      leaves = [free(terr.rows[0], terr.rows[1]), free(terr.rows[terr.rows.length - 1], terr.rows[terr.rows.length - 2])]; }
    // (a lake's start and stairs are its chain's two ends, TASKS 472: the way over the islands must save AR.lake.save of the walk
    // round, [least, most], or the islands are no choice)
    if (ftype === 'lake' && !lakeEnds && !lastTry) return null;
    let lakeWay = null;
    if (lakeEnds) {
      const mid = (AR.lake.save[0] + AR.lake.save[1]) / 2, isl = rooms.filter((r) => r.isle); let best = null;
      for (const ai of lakeEnds[0]) { const A = rooms[ai];
        for (const bi of lakeEnds[1]) { const B = rooms[bi], q = Object.assign(lakeWays(cells, W, H, fig, A.cy * W + A.cx, B.cy * W + B.cx, isl, (c) => !!c), { a: ai, b: bi }); if (q.isle < 0) continue;
          const sv = q.round > 0 ? 1 - q.isle / q.round : -1; if (!best || Math.abs(sv - mid) < Math.abs(best.sv - mid)) best = Object.assign(q, { sv }); } }
      if (!best) return null; lakeWay = { isle: best.isle, round: best.round, ends: [best.a, best.b] }; if (!lakeOk(lakeWay, strict, lastTry)) return null; }
    // (a river's start and stairs, TASKS 473: a plateau on each bank, the pair whose two shortest ways over the river are within
    // AR.river.choice of each other, the longest such walk; no pair, no floor)
    let riverWay = null;
    if (riverY.length && pl) { const RV = AR.river, cand = (sd) => rooms.filter((r, i) => i < main && !r.isle && !r.pocket && !narrow(r) && side(r) === sd); let best = null;
      for (const A of cand(-1)) { const Rw = riverWays(cells, W, H, fig, A.cy * W + A.cx, (c) => !!c);
        for (const B of cand(1)) { const ws = riverAt(Rw, B.cy * W + B.cx); if (!riverOk(Rw, B.cy * W + B.cx, RV.choice)) continue;
          if (!best || ws[0][0] > best.w) best = { a: A, b: B, w: ws[0][0], ws: ws.map((q) => q[0]) }; } }
      if (!best && !lastTry) return null; if (best) riverWay = { ways: best.ws, ends: [best.a.id, best.b.id] }; }
    const far = riverWay ? (R() < 0.5 ? [rooms[riverWay.ends[0]], rooms[riverWay.ends[1]], riverWay.ways[0]] : [rooms[riverWay.ends[1]], rooms[riverWay.ends[0]], riverWay.ways[0]]) : lakeWay ? (R() < 0.5 ? [rooms[lakeWay.ends[0]], rooms[lakeWay.ends[1]], lakeWay.isle] : [rooms[lakeWay.ends[1]], rooms[lakeWay.ends[0]], lakeWay.isle]) : pl && !boss ? (() => { const main = terr ? leaves.slice() : rooms.filter((r) => !r.pocket && !r.isle && !narrow(r)), walk = (r) => { const d = new Int32Array(W * H).fill(-1), q = [r.cy * W + r.cx]; d[q[0]] = 0;
        for (let i = 0; i < q.length; i++) for (const o of [1, -1, W, -W]) { const n = q[i] + o; if (d[n] < 0 && cells[n]) { d[n] = d[q[i]] + 1; q.push(n); } } return d; };
      const pairs = []; for (const a of leaves.length ? leaves : main) { const d = walk(a); for (const b of main) if (b !== a) pairs.push([a, b, d[b.cy * W + b.cx]]); }
      const top = Math.max(...pairs.map((p) => p[2])), good = pairs.filter((p) => p[2] >= top * 0.9); return pick(good); })() : null;
    // (the last few tries take nine tenths of it: the close-set plateaus, TASKS 422, leave a rare seed no floor that walks the whole)
    // the merchant's room, on every floor: the counter and his back wall need a solid top wall and no corridor mouth near them
    const isDoor = (x, y) => { for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const nx = x + i, ny = y + j;
      if (at(nx, ny) === 1 && !rooms.some((q) => nx >= q.x && nx < q.x + q.w && ny >= q.y && ny < q.y + q.h)) return true; } return false; };
    // (a cave's wide hall keeps its ragged rock: the merchant's built room is one of its chambers)
    const shopFits = (r) => { if (r.w < 8 || r.h < 6 || (r.shape && r.shape !== 'rect') || r.court || r.wide) return false;
      for (let x = r.cx - 3; x <= r.cx + 3; x++) { if (Math.abs(x - r.cx) <= 2 && at(x, r.y - 1) !== 0) return false; for (let y = r.y; y <= r.y + 3; y++) if (isDoor(x, y)) return false; }
      return true; };
    // a rooms floor's start and stairs (TASKS 506): a leaf and a room at least WALK_FAR of the longest walk any leaf has to a room, not
    // the hops' farthest from any leaf: a leaf beside the room many hops off left one floor in four a short walk to the stairs; with no
    // leaf but nooks (a small map), any room starts
    const pairFar = !pl && !boss && !cave ? (() => { const main = rooms.filter((r) => !r.pocket && !r.isle && !narrow(r) && !r.court), pairs = [];
      for (const a of leaves.length ? leaves : main) { const d = new Int32Array(W * H).fill(-1), q = [a.cy * W + a.cx]; d[q[0]] = 0;
        for (let i = 0; i < q.length; i++) for (const o of [1, -1, W, -W]) { const n = q[i] + o; if (d[n] < 0 && cells[n]) { d[n] = d[q[i]] + 1; q.push(n); } }
        for (const b of main) if (b !== a && d[b.cy * W + b.cx] > 0) pairs.push([a, b, d[b.cy * W + b.cx]]); }
      // (a pair that takes the only room the merchant fits leaves the floor no shop: another pair, if any is far enough)
      if (!pairs.length) return null; const top = Math.max(...pairs.map((p) => p[2])), good = pairs.filter((p) => p[2] >= top * WALK_FAR), shop = (p) => main.some((r) => r !== p[0] && r !== p[1] && shopFits(r));
      return pick(pitsAside(good.some(shop) ? good.filter(shop) : good, (p) => [p[0], p[1]])); })() : null;
    const pathMin = pl ? TY.path[floor - 1] * (MIX ? AR.blend.pathKeep : 1) * (strict ? 1 : 0.9) : 0;
    if (far && far[2] < pathMin) return null;
    // (a rooms floor's last room may be a nook, TASKS 376: no start; a cave keeps its pocket start, TASKS 335)
    const start = far ? far[0] : pairFar ? pairFar[0] : (leaves.length ? pick(leaves) : rooms[cave ? rooms.length - 1 : main - 1]);
    const hop = hops(start);
    const exitR = far ? far[1] : boss ? rooms[0] : pairFar ? pairFar[1] : rooms.filter((r) => r !== start && !r.pocket && !narrow(r) && !r.court).sort((p, q2) => (hop[q2.id] - hop[p.id]) || (dist(q2, start) - dist(p, start)))[0];
    start.type = 'start'; exitR.type = boss ? 'boss' : 'exit';
    // the magma caves' way (TASKS 433): the plateaus and halls the walk from the start to the stairs crosses. The rewards go off it, to
    // the dead ends first (a ledge, a pocket, a leaf of the tree), so no more than a third of a floor's lies on the way
    let way = plat ? wayRooms(cells, W, H, rooms, start.cy * W + start.cx, exitR.cy * W + exitR.cx) : new Set(), deadEnd = (r) => (adj[r.id] || []).length === 1;
    // a Fisher–Yates shuffle: a random sort comparator gives each JS engine its own order, so node checks would see other maps than the browser
    const others = rooms.filter((r) => r.type === 'combat'); shuffleBy(others, R);
    R();
    if (!cave) others.sort((a, b) => (a.shape === 'closet') - (b.shape === 'closet'));
    // (the order of `others` and the roll below stay as they were when hoards took the first of them, so floors keep their layout)
    if (cave) others.sort((a, b) => (b.pocket || 0) - (a.pocket || 0)); else others.sort((a, b) => (a.pocket || 0) + (a.court || 0) - (b.pocket || 0) - (b.court || 0));
    if (MX) others.sort((a, b) => (b.kind === 'ledge') - (a.kind === 'ledge'));
    // (a cave's chambers come first: the merchant's and the altar's built rooms, so its halls keep their ragged rock; those open to
    // their hall before those off a passage, which keep their doors)
    if (hewn) others.sort((a, b) => (a.shape === 'pit') - (b.shape === 'pit') || (b.chamber || 0) - (a.chamber || 0) || (a.passage || 0) - (b.passage || 0));
    if (plat) { const rank = (r) => (way.has(r.id) ? 2 : 0) + (deadEnd(r) ? 0 : 1); others.sort((a, b) => rank(a) - rank(b)); }
    // (a lake's islands first, TASKS 427)
    { const i = others.findIndex((r) => r.isle === 2) >= 0 ? others.findIndex((r) => r.isle === 2) : others.findIndex((r) => r.isle); if (i > 0) others.unshift(others.splice(i, 1)[0]); }
    // an altar on every second floor (TASKS 137), the last one on the floor before the boss's: past him a gift buys nothing
    // (TASKS 183); the roll stays so the rest of the floor is laid out as before
    // (a plateau floor's altar comes after its merchant: a plateau with room for his corner is rare enough without the altar taking it)
    R(); const altar = () => { if (!boss && (ST.altar ?? (floor % 2 === 0 || floor === ST.n - 1))) ((cave ? others.find((r) => r.type === 'combat' && !r.pocket) : others.find((r) => !r.pocket)) || others[0] || {}).type = 'shrine'; };
    if (!pl) altar();
    // the court's (TASKS 380): the floor's altar, moved there, or a pack round an elite
    if (court) { if (R() < LY.court.altar) { const o = rooms.find((r) => r.type === 'shrine'); if (o) o.type = 'combat'; court.type = 'shrine'; } else court.courtElite = 1; }
    // in a cave the merchant's corner is squared off under a straight back wall, two cells of rock thick (the only straight wall
    // the cave keeps); the rest of his room stays a blob
    const caveShopAt = (r, cx) => !r.pocket && r.w >= 9 && r.y >= 6 && [-1, -2].every((d) => Array.from({ length: 9 }, (_, i) => cx - 4 + i).every((x) => at(x, r.y + d) === 0))
      && Array.from({ length: 9 }, (_, i) => cx - 4 + i).every((x) => [0, 1, 2, 3].every((j) => !isDoor(x, r.y + j)));
    // a plateau's ridges come in anywhere along its top edge now the plateaus stand close (TASKS 422): the corner slides along the
    // edge to where the rock above is whole, the room's middle moved under it
    const caveShop = (r) => { if (!pl) return caveShopAt(r, r.cx);
      for (let s = 0; s <= (r.w >> 1) - 5; s++) for (const cx of s ? [r.cx - s, r.cx + s] : [r.cx]) if (caveShopAt(r, cx)) { r.cx = cx; r.cy = r.y + 2; return true; } return false; };   // its middle on the corner's floor, which no lava takes
    // (the merchant keeps to the way: the rooms off it are the rewards')
    // in a run through the town (TASKS 1010) the merchant lives in the town and is met on a floor only by chance: then no room is
    // his, and the code that keeps clear of his corner keeps clear of a spot off the map
    const wander = !!opts.town && D.wanderAt(opts.runSeed || 0, runFloor), merchant = !opts.town || wander;
    const shopR = !merchant ? NO_SHOP : (plat ? [...others.filter((r) => way.has(r.id)), ...others.filter((r) => !way.has(r.id))] : others).find((r) => r.type === 'combat' && !r.isle && (cave ? caveShop(r) : shopFits(r)));
    if (!shopR) return null;
    if (merchant) shopR.type = 'shop'; if (pl) altar();
    const shopCorner = (x, y) => Math.abs(x - shopR.cx) <= 5 && y >= shopR.y - 2 && y <= shopR.y + 5;
    if (cave && merchant) { for (let y = shopR.y; y <= shopR.y + 4; y++) for (let x = shopR.cx - 4; x <= shopR.cx + 4; x++) set(x, y, 1); tidy(); breakRuns(shopCorner); }
    // a biome with no spiders has no webs, so plates make up for them: the traps grow towards the end, not thin out
    const webless = !D.BIOMES[biome].roster.includes('spider');
    for (const r of others) if (r.type === 'combat' && R() < (webless ? 0.55 : 0.35) && r.w >= 8) r.trap = 1;
    // accent zones: one or two rooms per floor in another biome's look (the reference shows a green crypt and a blue hall
    // beside the torch-lit dungeon in one view)
    const zones = look.zones;
    if (!cave && zones.length) others.filter((r) => r.type === 'combat').slice(0, (R() < 0.6 && LY.room >= 1 ? 2 : 1)).forEach((r, i) => (r.zone = zones[(i + Math.floor(R() * 2)) % zones.length]));
    // a pit room's chasm (TASKS 374): the middle of a fight's room, two cells of floor round it (the top three, where the back wall's
    // props stand), deep water's cell (no walking, sight and blows pass over); any other role keeps its floor whole
    const pits = [];
    // (a room cut to a form too small for a chasm keeps its floor; one that keeps it whole keeps its middle open as every cut room)
    if (!cave) for (const r of rooms) if (r.shape === 'pit') { const chasm = r.type === 'combat' && !r.zone ? DGX.pitCells(r, at) : [];
      if (!chasm.length) { r.shape = 'rect'; if (r.form) for (const [x, y] of DGX.keptCells(r)) set(x, y, 1); continue; }
      for (const [x, y] of chasm) { set(x, y, 6); pits.push(y * W + x); } r.pit = 1; }
    // a two-level hall (TASKS 375): the gallery its top rows (4–5), then a drop two cells high (deep water's cell: no walking, sight and
    // blows pass), the floor below; the steps down a gap two cells wide in the drop; the drop's rows are ones no corridor comes in
    // at from the side (it would end at the drop); a room with none, or another role, keeps its floor whole
    const ledges = [], tierDecor = [];
    if (!cave) for (const r of rooms) if (r.shape === 'tier') { const side = (y) => [r.x - 1, r.x + r.w].some((x) => at(x, y) === 1);
      const rows = [4, 5, 6].filter((t) => r.h - t - 2 >= 5 && !side(r.y + t) && !side(r.y + t + 1)), t = rows.length ? rows[Math.floor(R() * rows.length)] : 0;
      const mouthAt = (x) => [r.y - 1, r.y + r.h].some((y) => at(x, y) === 1 || at(x + 1, y) === 1);
      const gaps = []; for (let x = r.x + 2; x <= r.x + r.w - 4; x++) if (!mouthAt(x)) gaps.push(x);
      if (r.type !== 'combat' || r.zone || !t || !gaps.length) { r.shape = 'rect'; continue; }
      const sx = gaps[Math.floor(R() * gaps.length)], ly = r.y + t; r.tier = { y: ly, sx };
      for (let y = ly; y <= ly + 1; y++) for (let x = r.x; x < r.x + r.w; x++) if (x !== sx && x !== sx + 1) { set(x, y, 6); ledges.push(y * W + x); }
      // the railing: sections along the drop's top, the gap at the steps left open
      // (a section is three cells wide: a run shorter than one keeps its end flush with the steps and runs on into the side wall)
      for (const [a, b, toGap] of [[r.x, sx, 1], [sx + 2, r.x + r.w, 0]]) { const n = b - a, k = Math.max(1, Math.round(n / 3));
        for (let i = 0; i < k; i++) { const c = n < 3 ? (toGap ? b - 1.5 : a + 1.5) : a + (i + 0.5) * n / k; tierDecor.push({ x: Math.round(c * TILE), y: ly * TILE + 10, n: 'balustrade', r: r.id, rail: 1 }); } }
      tierDecor.push({ x: (sx + 1) * TILE, y: (ly + 2) * TILE + 2, n: 'stairs_tier', r: r.id, steps: 1 }); }
    // a staged view (the QA match) sets its zones after the draw above, so the layout stays the seed's
    if (opts.zones) for (const r of rooms) if (r.id in opts.zones) { if (opts.zones[r.id]) r.zone = opts.zones[r.id]; else delete r.zone; }
    // ---- lava pools (lava biome / arcane boss): blobs in a room's side bays, off the 2-wide corridor lanes through its centre
    // and clear of every corridor mouth; a pool is kept only if every floor cell stays reachable ----
    const lava = [];
    const lane = (r, x, y) => (x >= r.cx - 1 && x <= r.cx + 2) || (y >= r.cy - 1 && y <= r.cy + 2);
    const pool = (r) => { for (let k = 0; k < 6; k++) { const pw = ri(2, Math.min(5, r.w - 5)), ph = ri(2, Math.min(4, r.h - 4)), px = ri(r.x + 1, r.x + r.w - 1 - pw), py = ri(r.y + 1, r.y + r.h - 1 - ph);
        const saved = []; for (let y = py; y < py + ph; y++) for (let x = px; x < px + pw; x++) {
          if ((x === px || x === px + pw - 1) && (y === py || y === py + ph - 1) && pw > 2 && ph > 2 && R() < 0.6) continue;
          if (at(x, y) === 1 && !lane(r, x, y) && !isDoor(x, y) && !isDoor(x - 1, y) && !isDoor(x + 1, y) && !isDoor(x, y - 1) && !isDoor(x, y + 1)) { saved.push([x, y]); set(x, y, 3); } }
        if (saved.length < 3 || !connected()) { for (const [x, y] of saved) set(x, y, 1); continue; }
        lava.push(...saved); return; } };
    // ---- the fire depths (TASKS 186): blobs in side bays never read as a lava floor. Rivers 2–5 cells wide run across rooms from
    // under one wall to under the other, a lava hall is mostly lava with stone paths from its ways in to an island, and every
    // river is crossed by a two-cell stone causeway where the corridors' lanes run through the room. A river or hall that would
    // cut any floor off is undone. flow: lava cell → the way its crust drifts (0 right, 1 down, 2 left, 3 up); pools lie still ----
    const flow = {}, streams = [];
    const lavaRoom = (r) => r.type === 'combat' && !r.zone && !r.pit && !r.tier && !r.court && !streams.some((q) => q.room === r.id);
    // a river is a channel walked from a spring under the rock, across a room (and any corridor or room on its way) to a dead end,
    // 2–4 cells wide and wandering: through rock it is a trench between masonry banks, as in the concept; a corridor it crosses stays
    // floor (a causeway over it), a room it crosses gets a two-cell causeway where its ways in need one
    // scraps the causeways, paths and corridor mouths cut off (fewer than four cells) are dropped: a lone cell of lava reads as a
    // blot. Next to floor a scrap becomes floor, else rock (floor too where rock would hang one cell thick)
    const scraps = (cut) => { const comp = new Set(); for (const [x0, y0] of cut) { if (at(x0, y0) !== 3 || comp.has(y0 * W + x0)) continue; const part = [[x0, y0]]; comp.add(y0 * W + x0);
        for (let i = 0; i < part.length; i++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = part[i][0] + dx, y = part[i][1] + dy; if (at(x, y) === 3 && !comp.has(y * W + x)) { comp.add(y * W + x); part.push([x, y]); } }
        if (part.length < 4) for (const [x, y] of part) { const nf = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => at(x + dx, y + dy) === 1);
          set(x, y, nf || (at(x, y - 1) && at(x, y + 1)) ? 1 : 0); } } };
    const CROSS = ['combat'], roomOf = (x, y) => rooms.find((q) => inRm(q, x, y));
    // the boss hall's wall stays rock two cells thick (TASKS 505): a river by it turned the one-cell wall to lava, a way out past its
    // sealed doors, and a river kept off the wall alone left a strip of masonry one cell thick
    // (and the start's and the shop's, TASKS 1867: a river ending at the shop's wall stood a cell from its shelves)
    const walled = rooms.filter((q) => ['boss', 'start', 'shop'].includes(q.type)), arenaWall = (x, y) => walled.some((q) => inRm(q, x, y, 2) && !inRm(q, x, y));
    const river = (r, dir) => { const [dx, dy] = [[1, 0], [0, 1], [-1, 0], [0, -1]][dir], vert = dir % 2 === 1, px = vert ? 1 : 0, py = vert ? 0 : 1;
      if ((vert ? r.w : r.h) < 8) return false;
      // the spring lies 4–9 cells before the room's near wall, level with a spot inside it
      const lat = vert ? ri(r.x + 2, r.x + r.w - 5) : ri(r.y + 2, r.y + r.h - 5), back = ri(4, 9);
      const sx = vert ? lat : dx > 0 ? r.x - back : r.x + r.w - 1 + back, sy = vert ? (dy > 0 ? r.y - back : r.y + r.h - 1 + back) : lat;
      const len = back + (vert ? r.h : r.w) + ri(4, 12); let c = 0, wd = ri(2, 3); const cut = [], crossed = new Set();
      const undo = () => { for (const [x, y] of cut) set(x, y, at(x, y) === 3 ? 0 : at(x, y)); for (const [x, y, v] of was) set(x, y, v); return false; }, was = [];
      walk: for (let i = 0; i < len; i++) {
        if (i && R() < 0.3) c += R() < 0.5 ? -1 : 1;
        if (i && R() < 0.25) wd = Math.max(2, Math.min(4, wd + (R() < 0.5 ? -1 : 1)));
        for (let k = 0; k < wd; k++) { const x = sx + dx * i + px * (c + k), y = sy + dy * i + py * (c + k);
          if (x < 3 || y < 4 || x > W - 4 || y > H - 4) break walk;
          const v = at(x, y), q = roomOf(x, y);
          if (v === 4) return undo();
          if (arenaWall(x, y)) { if (i < back) return undo(); break walk; }
          if (v === 3) continue;
          if (v === 1 || v === 6) { if (!q) continue; if (!CROSS.includes(q.type) || q.zone || q.pit || q.tier) { if (i < back) return undo(); break walk; } if (isDoor(x, y)) continue; crossed.add(q); was.push([x, y, 1]); }
          set(x, y, 3); cut.push([x, y]); } }
      if (!crossed.has(r)) return undo();
      // rock one cell thick between the stream and a floor would hang as a strip of masonry, and a floor and the stream meeting at a
      // cell's corner would pass blows: both become stream
      for (let pass = 0, n = 1; n && pass < 4; pass++) { n = 0;
        for (const [x0, y0] of cut.slice()) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const x = x0 + i, y = y0 + j;
          if (x < 2 || y < 3 || x > W - 3 || y > H - 3 || at(x, y) !== 0 || arenaWall(x, y)) continue;
          const up = at(x, y - 1), dn = at(x, y + 1);
          if (up && dn && (up === 3 || dn === 3) && up !== 4 && dn !== 4) { set(x, y, 3); cut.push([x, y]); n++; continue; }
          // a 2×2 of open and rock on the diagonals, either way round
          for (const [ox, oy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const a = at(x + ox, y + oy), b = at(x + ox + 1, y + oy), c2 = at(x + ox, y + oy + 1), d = at(x + ox + 1, y + oy + 1);
            if (!a === !d && !b === !c2 && !a !== !b && [a, b, c2, d].includes(3) && ![a, b, c2, d].includes(4)) { set(x, y, 3); cut.push([x, y]); n++; break; } } } }
      // the crossings: in every room the stream cuts, a two-cell causeway along its middle lanes until nothing is cut off
      const along = ([x, y]) => (vert ? y : x);
      for (const q of crossed) { if (connected()) break; const mid = vert ? q.cy : q.cx;
        for (const m0 of [mid, mid - 2, mid + 2, mid - 3, mid + 3]) { const ford = cut.filter(([x, y]) => roomOf(x, y) === q && at(x, y) === 3 && (along([x, y]) === m0 || along([x, y]) === m0 + 1));
          for (const [x, y] of ford) set(x, y, 1); if (connected()) break; for (const [x, y] of ford) set(x, y, 3); } }
      scraps(cut);
      const live = cut.filter(([x, y]) => at(x, y) === 3);
      if (live.length < 12 || !connected()) return undo();
      for (const [x, y] of live) { lava.push([x, y]); flow[y * W + x] = dir; }
      streams.push({ room: r.id, kind: 'river', n: live.length }); return true; };
    const hall = (r, dir) => { if (r.w < 10 || r.h < 8) return false;
      const inR = (x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h, keep = new Set(), k2 = (x, y) => y * W + x;
      for (let y = r.cy - 1; y <= r.cy + 1; y++) for (let x = r.cx - 1; x <= r.cx + 1; x++) keep.add(k2(x, y));
      const mouths = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (at(x, y) === 1 && [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => { const c = at(x + dx, y + dy); return (c === 1 || c === 4) && !inR(x + dx, y + dy); })) mouths.push([x, y]);
      // a two-cell path from each way in to the island, the shortest through the room
      for (const [mx, my] of mouths) { const prev = new Map([[k2(mx, my), -1]]), q = [[mx, my]]; let end = null;
        for (let i = 0; i < q.length && !end; i++) { const [x, y] = q[i]; if (keep.has(k2(x, y))) { end = [x, y]; break; }
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy; if (inR(nx, ny) && at(nx, ny) === 1 && !prev.has(k2(nx, ny))) { prev.set(k2(nx, ny), k2(x, y)); q.push([nx, ny]); } } }
        for (let k = end ? k2(...end) : -1, last = null; k >= 0; last = k, k = prev.get(k)) { keep.add(k);
          if (last !== null) { const sx = Math.abs(last - k) === 1 ? 0 : 1, x = k % W + sx, y = Math.floor(k / W) + (1 - sx); if (inR(x, y)) keep.add(k2(x, y)); } } }
      const cut = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (at(x, y) === 1 && !keep.has(k2(x, y)) && !isDoor(x, y)) { cut.push([x, y]); set(x, y, 3); }
      scraps(cut);
      if (cut.length * 2 < r.w * r.h || !connected()) { for (const [x, y] of cut) set(x, y, 1); return false; }
      for (const [x, y] of cut) if (at(x, y) === 3) { lava.push([x, y]); flow[y * W + x] = dir; } streams.push({ room: r.id, kind: 'hall', n: cut.length }); return true; };
    if (D.BIOMES[biome].lava && !(last && boss)) {
      // the first river a room or two from the start, so the floor reads as the fire depths from its first fight
      const near = rooms.filter((r) => lavaRoom(r) && hop[r.id] >= 1 && hop[r.id] <= 2), rest = rooms.filter((r) => lavaRoom(r) && !near.includes(r));
      shuffleBy(near, R);
      shuffleBy(rest, R);
      const tryRiver = (r) => { const dirs = [1, 3, 0, 2].filter((d) => (d % 2 ? r.w : r.h) >= 8); for (let k = 0; k < 3 && dirs.length; k++) if (river(r, dirs[Math.floor(R() * dirs.length)])) return true; return false; };
      for (const r of near) if (tryRiver(r)) break;
      const wantR = 2 + (R() < 0.5 ? 1 : 0), big = rest.filter((r) => r.w >= 10 && r.h >= 8);
      // (a hall floor's few rooms, TASKS 379, go to the rivers first: its halls are lava enough)
      if (big.length && R() < 0.75 && LY.room >= 1) for (const r of big) if (lavaRoom(r) && hall(r, Math.floor(R() * 4))) break;
      for (const r of rest) { if (streams.filter((q) => q.kind === 'river').length >= wantR) break; if (lavaRoom(r)) tryRiver(r); } }
    // (a fire floor of few rooms or small ones, TASKS 379's halls and maze, or now and then a plain one, may find no room for its second
    // river: laid anew)
    if (D.BIOMES[biome].lava && !(last && boss) && strict && LY && streams.filter((q) => q.kind === 'river' && q.n >= 8).length < 2) return null;
    // a fire floor without a river, and the boss's hall, get pools: a second pass that skips the roll
    if ((D.BIOMES[biome].lava && !lava.length) || bossType === 'boss') for (let pass = 0; pass < 2 && !lava.length; pass++) for (const r of rooms) {
      if (r.type !== 'start' && r.type !== 'shop' && r.type !== 'boss' && !r.pit && !r.tier && r.w >= 8 && r.h >= 6 && (pass || R() < (boss ? 1 : 0.75))) pool(r); }
    function connected() { const seen = new Uint8Array(W * H), st = [[start.cx, start.cy]]; seen[start.cy * W + start.cx] = 1;
      while (st.length) { const [x, y] = st.pop(); for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy;
        if ((at(nx, ny) === 1 || at(nx, ny) === 4) && !seen[ny * W + nx]) { seen[ny * W + nx] = 1; st.push([nx, ny]); } } }
      for (let i = 0; i < W * H; i++) if (cells[i] === 1 && !seen[i]) return false; return true; }
    if (!connected()) return null;
    // ---- the plateaus' lava and wall (TASKS 400), laid once the secrets are dug (below), so the wall comes down over their caches. The
    // rock wall stands along the map's top only: in each column, down to the first open cell if that is within AR.cliff rows (a
    // plateau backs onto the wall), else 3–4 rows (cliff: the wall's rows per column). Below it the rock is the chasm, and the rock by
    // the floor turns to lava: a ragged band 0–3 cells wide along every edge (by a noise of a few cells' grain, so a ridge runs between
    // lava here and over the dark there) and every gap narrower than AR.channel cells between two floors, a lava bed, with rock left
    // standing in it as islands. Kept off the wall, the merchant's back wall and two cells round a secret (lava hugging it would give
    // it away); the start's core keeps it two cells off the fire. Rock one cell thick between lava and anything open, or meeting it at
    // a cell's corner, goes to lava too, or (rock kept) the lava by it goes back to rock. Its own random stream, so the rest of the floor is laid out as without it ----
    const stepHold = new Set(), thin = [], cliff = plat ? new Array(W).fill(0) : null, crust = [], lavaUnder = [], chasmUnder = new Set(), lavaFeatures = [], lavaBodies = [], dryPay = [];
    // ---- the plateaus' lava as the reference has it (TASKS 401): it comes from a source — a fall down the top wall, a breach at its
    // foot, a vent in the open — runs in rivers 2–4 cells wide between the plateaus and gathers in lakes with basalt islands; a river
    // that cuts a ridge is crossed where it does (a stone arch, basalt slabs, a chain bridge: crossCuts, shared with the cave's water).
    // Cooled crust lies along the banks: walkable, but it breaks under whoever stands on it (sim.js). Lakes and rivers keep to the rock
    // (only a ridge may be cut, never a plateau) and run near the plateaus, where the camera sees them, rather than out in the dark
    const bridgePosts = (hor, u0, u1, v0, lit) => { const out = [];
      for (const e of [0, 1]) for (const side of [0, 1]) { const a = e ? (u1 + 1) * TILE - 6 : u0 * TILE + 6, b = side ? (v0 + 2) * TILE + 2 : v0 * TILE + 4;
        out.push({ x: hor ? a : side ? (v0 + 2) * TILE + 4 : v0 * TILE - 4, y: hor ? b : a + (e ? 8 : 2), fire: lit.includes(e) ? 1 : 0, near: side }); }
      return out; };
    const platLava = () => {
      // a lava cave (TASKS 431) has its lava laid with its water (above): its rock is all wall, no chasm under it
      if (lc) { cliff.fill(H); for (let k = 0; k < W * H; k++) if (cells[k] === 3) lava.push([k % W, Math.floor(k / W)]); return true; }
      const Q = mul32(seed ^ 0x400a7a), nz = noise2(Q, 3.5), nzI = noise2(Q, 2), D8 = [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1], D4 = [1, -1, W, -W];
      const P = mul32(seed ^ 0x401a7a), pi = (a, b) => a + Math.floor(P() * (b - a + 1)), nzR = noise2(P, 2.5), nzC = noise2(P, 5), LV = AR.lava;
      const hidden = new Set(); for (const q of secrets) { const r = rooms[q.room]; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) hidden.add(y * W + x); for (const k of q.hide) hidden.add(k); }
      const ring = new Set(); for (const k of hidden) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) ring.add(k + j * W + i);
      const open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && cells[y * W + x] !== 0 && !hidden.has(y * W + x);
      for (let x = 0; x < W; x++) { let f = 0; while (f < H && !open(x, f)) f++; cliff[x] = f <= AR.cliff ? f : 3 + Math.floor(2 * nz(x, -7)); }
      // the wall stands high where a terrace floor's lavafall pours down it (TASKS 430)
      if (terr) for (let x = terr.fx - Math.ceil(terr.fw / 2) - 2; x <= terr.fx + Math.ceil(terr.fw / 2) + 2; x++) if (x >= 0 && x < W) cliff[x] = AR.terrace.wall;
      // over a cache the wall comes down to the plateau it is dug from, two columns past it each side (TASKS 425)
      for (const q of secrets) { const r = rooms[q.room], hy = Math.max(...q.wall.map(([, y]) => y)) + 1, x0 = Math.min(r.x, ...q.wall.map(([x]) => x)) - 2, x1 = Math.max(r.x + r.w - 1, ...q.wall.map(([x]) => x)) + 2;
        for (let x = Math.max(0, x0); x <= Math.min(W - 1, x1); x++) { let f = 0; while (f < H && !open(x, f)) f++; cliff[x] = Math.max(cliff[x], Math.min(f, hy)); } }
      // a cut one to three columns wide down the wall's face between two deeper stretches is filled: a black slot in the wall read as a
      // way in (the rock under it stays rock: the neighbours' depth is within AR.cliff, where nothing is open)
      for (const n of [1, 2, 3]) for (let x = 1; x + n < W; x++) { const lo = Math.min(cliff[x - 1], cliff[x + n]); let deep = true; for (let i = 0; i < n; i++) if (cliff[x + i] + 2 >= lo) deep = false;
        if (deep) for (let i = 0; i < n; i++) { let f = 0; while (f < H && !open(x + i, f)) f++; cliff[x + i] = Math.min(lo, f); } }
      const d = new Int8Array(W * H).fill(99), q = []; for (let k = 0; k < W * H; k++) if (open(k % W, Math.floor(k / W))) { d[k] = 0; q.push(k); }
      for (let i = 0; i < q.length; i++) { const k = q[i]; if (d[k] >= 30) continue; for (const o of D8) { const n = k + o; if (n >= 0 && n < W * H && Math.abs((n % W) - (k % W)) <= 1 && d[n] > d[k] + 1) { d[n] = d[k] + 1; q.push(n); } } }
      // a terrace floor's steps (TASKS 475): between two rows, over the columns where the upper one's floor, two to six cells of rock
      // and the lower one's floor follow down, the middle of the longest such stretch (TY.stepKeep of it, off a ridge's columns)
      // stays rock: there the upper row's face (scene.js) drops straight onto the lower row, a step rather than a strip over lava
      stepHold.clear();
      if (terr && !MIX) for (let i = 1; i < terr.rows.length; i++) { const up = terr.rows[i - 1].map((id) => rooms[id]), dn = terr.rows[i].map((id) => rooms[id]), g = 3;
        const near = (rs, x, y) => rs.some((r) => x >= r.x - g && x < r.x + r.w + g && y >= r.y - g && y < r.y + r.h + g), cols = [];
        for (let x = 2; x < W - 2; x++) { let yb = -1;
          for (let y = 3; y < H - 3; y++) { const f = cells[y * W + x] !== 0;
            if (f && near(up, x, y)) { yb = y; continue; }
            if (yb >= 0 && f) { const gap = y - yb - 1; if (gap >= 2 && gap <= 6 && near(dn, x, y)) cols.push([x, yb, y]); break; } } }
        let best = null, run = []; const flush = () => { if (run.length > (best ? best.length : 0)) best = run; run = []; };
        for (const c of cols) { if (run.length && c[0] !== run[run.length - 1][0] + 1) flush(); run.push(c); } flush();
        if (!best || best.length < 8) continue; const keep = Math.max(5, Math.round(best.length * TY.stepKeep)), s0 = (best.length - keep) >> 1;
        for (const [x, yb, yt] of best.slice(s0, s0 + keep)) for (let y = yb + 1; y < yt; y++) stepHold.add(y * W + x); }
      const held = (x, y) => y < cliff[x] + 1 || x < 2 || y < 3 || x > W - 3 || y > H - 3 || ring.has(y * W + x) || stepHold.has(y * W + x) || (Math.abs(x - shopR.cx) <= 5 && y >= shopR.y - 3 && y < shopR.y);
      const gap = (x, y) => [[1, 0], [0, 1]].some(([dx, dy]) => [1, -1].every((s) => { for (let i = 1; i < AR.channel; i++) if (at(x + dx * s * i, y + dy * s * i) === 1 && open(x + dx * s * i, y + dy * s * i)) return true; return false; }));
      const band = (x, y) => { const v = nz(x, y), t = AR.band; return v < t[0] ? 0 : v < t[1] ? 1 : v < t[2] ? 2 : 3; };
      // a plateau's floor (inside a room's box) is never lava; a ridge's or a ledge's spur may be, and is then crossed
      const boxed = new Uint8Array(W * H); for (const r of rooms) for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) if (x >= 0 && y >= 0 && x < W && y < H) boxed[y * W + x] = 1;
      // a boss's hall keeps the rock round it as the plateau archetype laid it: its doors and the trigger of its fight stand on that shape
      const arena = new Uint8Array(W * H); for (const r of rooms) if (r.type === 'boss') for (let y = r.y - 3; y <= r.y + r.h + 2; y++) for (let x = r.x - 3; x <= r.x + r.w + 2; x++) if (x >= 0 && y >= 0 && x < W && y < H) arena[y * W + x] = 1;
      const rock = (k) => cells[k] === 0 && !arena[k] && !held(k % W, Math.floor(k / W));
      const ridgeCell = (k) => cells[k] === 1 && !boxed[k] && !held(k % W, Math.floor(k / W)) && !hidden.has(k);
      // lakes: ragged blobs in the rock a few cells off the plateaus, spaced apart, basalt left standing in their middles
      const chasmF = ftype === 'chasm' || !!MIX, lakes = [], nLake = chasmF ? TY.lakes : Math.round(W * H / LV.lakeCells);
      if (fig) { const got = []; for (let k = 0; k < W * H; k++) if (fig[k] && rock(k)) { cells[k] = 3; got.push(k); } lakes.push({ cx: figAt[0], cy: figAt[1], cells: got, big: 1 });
        // the river runs along its length (the island splits it, a crossing spans it)
        if (riverY.length) for (const k of got) { const x = k % W, dy = riverY[Math.min(W - 1, x + 1)] - riverY[Math.max(0, x - 1)]; flow[k] = Math.abs(dy) > 2.2 ? (dy > 0 ? 1 : 3) : 0; }
        // a terrace floor's river runs down from its fall at the wall's foot
        if (terr) { for (const k of got) flow[k] = 1; const x = terr.fx - (terr.fw >> 1), y = cliff[terr.fx] + 1;
          if (cells[y * W + x] === 3) lavaFeatures.push({ kind: 'fall', cell: y * W + x, x: (x + 0.5) * TILE, y: y * TILE, w: terr.fw, wallY: y - 1 }); } }
      if (arenaLake.size) { const cols = [...arenaLake].filter((k) => !arenaSlabs.includes(k) && [-3, -2, 3, 4].includes(k % W - rooms[0].cx) && [0, 1].includes(Math.floor(k / W) - rooms[0].cy));
        for (const k of arenaLake) cells[k] = cols.includes(k) ? 0 : 3; for (const k of arenaSlabs) { cells[k] = 1; flow[k] = 0; }
        crossings.push({ kind: 'slabs', cells: arenaSlabs.slice(), axis: 'y', clean: 1 }); lavaBodies.push({ kind: 'lake', n: arenaLake.size }); }
      const lakeAt = (cx, cy) => { const rx = LV.lake[0][0] + P() * (LV.lake[0][1] - LV.lake[0][0]), ry = LV.lake[1][0] + P() * (LV.lake[1][1] - LV.lake[1][0]), ph = [0, 1, 2, 3].map(() => P() * 6.283), am = [0, 1, 2, 3].map((k) => (0.05 + 0.12 * P()) / (1 + 0.5 * k));
        const got = []; for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) { const k = y * W + x; if (x < 0 || y < 0 || x >= W || y >= H || !rock(k)) continue;
          const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, an = Math.atan2(v, u); let lim = 1.05; for (let i = 0; i < 4; i++) lim -= am[i] * (1 + Math.cos((i + 2) * an + ph[i])); if (Math.hypot(u, v) < lim) got.push(k); }
        return got; };
      const lakeSpots = []; for (let k = 0; k < W * H; k++) { const x = k % W, y = Math.floor(k / W); if (rock(k) && d[k] >= LV.lakeOff[0] && d[k] <= LV.lakeOff[1] && x > 6 && x < W - 7 && y > cliff[x] + 5 && y < H - 6) lakeSpots.push(k); }
      for (let i = 0; i < 60 && lakes.length < nLake && lakeSpots.length; i++) { const c = lakeSpots[Math.floor(P() * lakeSpots.length)], cx = c % W + 0.5, cy = Math.floor(c / W) + 0.5;
        if (lakes.some((L) => Math.hypot(L.cx - cx, L.cy - cy) < LV.lakeApart)) continue;
        const got = lakeAt(cx, cy); if (got.length < LV.lakeMin) continue;
        for (const k of got) cells[k] = 3; lakes.push({ cx, cy, cells: got }); }
      // a river walks the cheapest way from its source to a lake (or, with none to reach, out into the dark): rock near the plateaus
      // costs least, the far dark more, a ridge a lot (it will need a crossing), a plateau and the held rock can't be crossed
      const cost = (k) => { if (cells[k] === 3) return 0.4; if (ridgeCell(k)) return LV.ridgeCost; if (!rock(k)) return Infinity;
        return 1 + Math.max(0, d[k] - LV.near) * 0.35 + 4 * nzR(k % W, Math.floor(k / W)); };
      const route = (from, goal) => { const dist = new Float64Array(W * H).fill(Infinity), prev = new Int32Array(W * H).fill(-1), heap = [[0, from]]; dist[from] = 0;
        const push = (e) => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
        const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i;
          if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
        while (heap.length) { const [c, k] = pop(); if (c > dist[k]) continue; if (k !== from && goal(k)) { const path = []; for (let j = k; j >= 0; j = prev[j]) path.push(j); return path.reverse(); }
          for (const o of D4) { const n = k + o; if (n < 0 || n >= W * H || Math.abs((n % W) - (k % W)) > 1) continue; const w = cost(n); if (w === Infinity || c + w >= dist[n]) continue; dist[n] = c + w; prev[n] = k; push([c + w, n]); } }
        return null; };
      // its bed: a square brush 2–4 cells wide wandering along the way; the lava runs the way it walks
      const DIR = { 1: 0, [W]: 1, [-1]: 2, [-W]: 3 }, cut = new Set();
      const river = (path, kind) => { let wd = pi(...LV.river), n = 0; const got = new Set();
        for (let i = 0; i < path.length; i++) { if (P() < 0.12) wd = Math.max(LV.river[0], Math.min(LV.river[1], wd + (P() < 0.5 ? -1 : 1)));
          const k = path[i], dir = DIR[(path[Math.min(i + 1, path.length - 1)] - path[Math.max(0, i - 1)]) / (i && i < path.length - 1 ? 2 : 1)] ?? DIR[path[i + 1] - k], x0 = k % W - (wd >> 1), y0 = Math.floor(k / W) - (wd >> 1);
          for (let j = 0; j < wd; j++) for (let ii = 0; ii < wd; ii++) { const c = (y0 + j) * W + x0 + ii; if (x0 + ii < 0 || x0 + ii >= W || y0 + j < 0 || y0 + j >= H) continue;
            if (ridgeCell(c)) { cut.add(c); if (dir !== undefined) flow[c] = dir; continue; }
            if (cells[c] !== 3 && !rock(c)) continue; if (cells[c] !== 3) n++; cells[c] = 3; got.add(c); if (dir !== undefined && !lakes.some((L) => L.set.has(c))) flow[c] = dir; } }
        lavaBodies.push({ kind, n }); return got; };
      for (const L of lakes) L.set = new Set(L.cells);
      const inLake = (k) => cells[k] === 3 && lakes.some((L) => L.set.has(k)), dark = (k) => rock(k) && d[k] >= LV.dark;
      // falls and breaches down the top wall, over rock clear of the plateaus a few rows down, spaced apart
      const tops = []; for (let x = 4; x < W - 6; x++) { const w0 = cliff[x], ok = [0, 1, 2].every((i) => cliff[x + i] === w0 && [1, 2, 3].every((j) => rock((w0 + j) * W + x + i) && d[(w0 + j) * W + x + i] >= 2)); if (ok) tops.push(x); }
      shuffleBy(tops, P);
      const nFall = pi(...LV.falls), heads = [];
      for (const x of tops) { if (heads.length >= nFall) break; if (heads.some((h) => Math.abs(h.x - x) < LV.fallApart)) continue;
        const w = pi(2, 3), kind = cliff[x] >= 4 && P() < 0.7 ? 'fall' : 'breach';
        // a fall's wall stands LV.fallDeep rows deeper, two columns past it each side where the rock allows (TASKS 452): the
        // reference's fall drops ≈ 178 px from a pool on the rock's top, and the plain wall left room for half of that
        if (kind === 'fall') { const w0 = cliff[x]; for (let i = x - 2; i <= x + w + 1; i++) if (i > 0 && i < W - 1 && cliff[i] <= w0 && Array.from({ length: LV.fallDeep }, (_, j) => w0 + 1 + j).every((y) => rock(y * W + i))) cliff[i] = w0 + LV.fallDeep; }
        heads.push({ x, y: cliff[x] + 1, w, kind }); }
      // a vent: a hot mouth in the open rock a few cells off a plateau, at the head of a river of its own
      const vents = lakeSpots.filter((k) => rock(k) && d[k] >= 3 && d[k] <= 5);
      for (let n = pi(...LV.vents), i = 0; n > 0 && i < 40 && vents.length; i++) { const k = vents[Math.floor(P() * vents.length)], x = k % W, y = Math.floor(k / W);
        if (heads.some((h) => Math.hypot(h.x - x, h.y - y) < 14) || lakes.some((L) => Math.hypot(L.cx - x, L.cy - y) < 10)) continue; heads.push({ x, y, w: 2, kind: 'vent' }); n--; }
      for (const h of heads) { const from = h.y * W + h.x; if (!rock(from)) continue;
        const path = route(from, lakes.length ? inLake : dark) || route(from, dark); if (!path || path.length < 6) continue;
        const got = river(path, 'river'); if (got.size < 8) continue;
        lavaFeatures.push({ kind: h.kind, cell: from, x: (h.x + 0.5) * TILE, y: h.kind === 'vent' ? (h.y + 0.5) * TILE : h.y * TILE, w: h.w, wallY: h.kind === 'vent' ? undefined : h.y - 1 });
        if (h.kind !== 'vent') for (let i = 1; i < h.w; i++) if (rock(from + i)) { cells[from + i] = 3; flow[from + i] = 1; } }
      // lakes join one another down rivers, each to its nearest that is not yet joined to it; a lake no river feeds wells from a vent
      if (lakes.length > 1) { const inT = new Set([0]); while (inT.size < lakes.length) { let best = null;
          for (const a of inT) for (let b = 0; b < lakes.length; b++) if (!inT.has(b)) { const dd = Math.hypot(lakes[a].cx - lakes[b].cx, lakes[a].cy - lakes[b].cy); if (!best || dd < best[2]) best = [a, b, dd]; }
          inT.add(best[1]); if (best[2] > LV.joinMax || P() > LV.join) continue;
          const A = lakes[best[0]], B = lakes[best[1]], path = route(A.cells[Math.floor(A.cells.length / 2)], (k) => B.set.has(k)); if (path) river(path, 'join'); } }
      for (const L of lakes) { const fed = lavaFeatures.some((f) => f.kind !== 'vent' && L.set.has(f.cell)) || [...L.set].some((k) => flow[k] !== undefined && D4.some((o) => flow[k + o] !== undefined && !L.set.has(k + o)));
        let c = null, best = -1; for (const k of L.cells) { const v = D8.filter((o) => L.set.has(k + o)).length + P(); if (v > best) { best = v; c = k; } }
        lavaBodies.push({ kind: 'lake', n: L.cells.length }); if (!fed && c !== null) lavaFeatures.push({ kind: 'vent', cell: c, x: (c % W + 0.5) * TILE, y: (Math.floor(c / W) + 0.5) * TILE, w: 2, lake: 1 }); }
      // basalt islands stand in the lakes' middles, two cells off their shore
      const isles = []; for (const L of lakes) for (const k of L.cells) { const x = k % W, y = Math.floor(k / W); let inner = true;
        for (let j = -2; j <= 2 && inner; j++) for (let i = -2; i <= 2; i++) if (cells[k + j * W + i] !== 3 || flow[k + j * W + i] !== undefined) { inner = false; break; }
        if (inner && nzI(x, y) > (fig && fig[k] ? AR.lake.islet : LV.isle) && !lavaFeatures.some((f) => Math.abs(f.cell % W - x) + Math.abs(Math.floor(f.cell / W) - y) < 3)) isles.push(k); }
      for (const k of isles) for (const o of [0, 1, W, W + 1]) if (cells[k + o] === 3 && flow[k + o] === undefined) cells[k + o] = 0;
      // (a boss's arena keeps two cells of dark round its box, TASKS 422: the hero may walk his tongues of lava, and from lava by its
      // edge he waded over to the next plateau, out of the sealed fight; past the first cell only a one-cell wall goes to lava)
      const bossR = rooms.find((r) => r.type === 'boss'), rim = (x, y, n) => !!bossR && x >= bossR.x - n && x < bossR.x + bossR.w + n && y >= bossR.y - n && y < bossR.y + bossR.h + n;
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const k = y * W + x; if (cells[k] || held(x, y) || rim(x, y, 2)) continue;
        if (!chasmF && (d[k] <= band(x, y) || gap(x, y)) && !(d[k] >= 2 && nzI(x, y) > AR.isle)) cells[k] = 3; }
      for (let pass = 0, n = 1; n && pass < 6; pass++) { n = 0;
        for (let y = 3; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { if (at(x, y) !== 0 || held(x, y) || rim(x, y, 1)) continue; const up = at(x, y - 1), dn = at(x, y + 1), lf = at(x - 1, y), rt = at(x + 1, y);
          if ((up && dn && (up === 3 || dn === 3)) || (lf && rt && (lf === 3 || rt === 3))) { cells[y * W + x] = 3; n++; continue; }
          for (const [ox, oy] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) { const a = at(x + ox, y + oy), b = at(x + ox + 1, y + oy), c2 = at(x + ox, y + oy + 1), e = at(x + ox + 1, y + oy + 1);
            if (!a === !e && !b === !c2 && !a !== !b && [a, b, c2, e].includes(3)) { cells[y * W + x] = 3; n++; break; } } } }
      // where the rock kept is one cell thick over or under lava, that lava goes back to rock: the wall is two cells thick
      for (let y = 3; y < H - 2; y++) for (let x = 2; x < W - 2; x++) if (at(x, y) === 0 && held(x, y) && at(x, y - 1) && at(x, y + 1)) for (const yy of [y - 1, y + 1]) if (at(x, yy) === 3) cells[yy * W + x] = 0;
      // where a river cut a ridge, the shortest way over it is crossed: up to two cells a stone arch, to five basalt slabs or a chain
      // bridge, longer a bridge; a bridge that can't run straight onto both banks becomes slabs. The lava runs on under it
      // a ridge a river runs across stays as it was, a crossing over the river: its cells there, as many along the ridge as the river is
      // wide (the ridge's shape kept, so a body two cells wide still walks it)
      // the plateaus stand close (TASKS 422): a ridge's run over the lava channel between two of them (lava on both its flanks) is a crossing too, as the
      // reference has them (a bare strip of ground two cells long over the channel read as one plateau with a crack in it). The
      // lava under it runs along the channel
      const inBox = (k) => rooms.some((r) => k % W >= r.x && k % W < r.x + r.w && Math.floor(k / W) >= r.y && Math.floor(k / W) < r.y + r.h);
      const span = new Map();
      for (const k of keep) { if (cells[k] !== 1 || cut.has(k) || inBox(k) || hidden.has(k) || held(k % W, Math.floor(k / W))) continue;
        const past = (o) => { for (let i = 1, n = k + o; i <= 3; i++, n += o) if (cells[n] !== 1) return cells[n]; return 1; };
        const across = past(W) === 3 && past(-W) === 3, along = past(1) === 3 && past(-1) === 3; if (across || along) span.set(k, across ? 1 : 0); }
      // (a run that meets the lava only past a plateau's edge cells is no crossing)
      for (const k0 of span.keys()) { if (cut.has(k0)) continue; const cs = [k0], got = new Set(cs);
        for (let i = 0; i < cs.length; i++) for (const o of [1, -1, W, -W]) { const n = cs[i] + o; if (span.has(n) && !got.has(n)) { got.add(n); cs.push(n); } }
        if (cs.some((k) => [1, -1, W, -W].some((o) => cells[k + o] === 3))) for (const k of cs) { cut.add(k); if (flow[k] === undefined) flow[k] = span.get(k); } }
      const under = new Set([...cut, ...arenaSlabs]), seenC = new Set(), decked = new Set();
      for (const k0 of cut) { if (seenC.has(k0)) continue; let cs = [k0]; seenC.add(k0);
        for (let i = 0; i < cs.length; i++) for (const o of D4) { const n = cs[i] + o; if (cut.has(n) && !seenC.has(n)) { seenC.add(n); cs.push(n); } }
        // (a bridge laid before may have run its deck over this cut: those cells are its)
        cs = cs.filter((k) => !decked.has(k)); if (!cs.length) continue;
        const f = cs.map((k) => flow[k]).filter((v) => v !== undefined), hor = f.filter((v) => v % 2 === 1).length >= f.length / 2;
        const us = cs.map((k) => (hor ? k % W : Math.floor(k / W))), vs = cs.map((k) => (hor ? Math.floor(k / W) : k % W)), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs), len = u1 - u0 + 1;
        const at2 = (u, v) => (hor ? v * W + u : u * W + v);
        // a chain bridge (TASKS 401) is a straight deck two cells wide landing on floor at both ends: the two rows of the cut that
        // land soonest, the deck run on over the river to the floor; what the cut had off those rows goes back to lava. Kept only if
        // a body two cells wide still walks the floor
        let kind = len <= 2 ? (P() < 0.4 ? 'slabs' : 'arch') : 'slabs', deck = null;
        if (len >= 3 && P() < LV.bridge) for (let v = v0; v < v1 && !deck; v++) { let a = u0, b = u1;
          while (a > u0 - 4 && !(cells[at2(a - 1, v)] === 1 && cells[at2(a - 1, v + 1)] === 1 && !cut.has(at2(a - 1, v)) && !cut.has(at2(a - 1, v + 1)))) a--;
          while (b < u1 + 4 && !(cells[at2(b + 1, v)] === 1 && cells[at2(b + 1, v + 1)] === 1 && !cut.has(at2(b + 1, v)) && !cut.has(at2(b + 1, v + 1)))) b++;
          if (a <= u0 - 4 || b >= u1 + 4) continue; const ks = [];
          for (let u = a; u <= b; u++) for (const vv of [v, v + 1]) { const k = at2(u, vv); if (cells[k] === 1 && !cut.has(k)) continue; if (cells[k] !== 3 && !cut.has(k)) { ks.length = 0; break; } ks.push(k); }
          if (ks.length) deck = ks; }
        if (deck) { const c0 = cells.slice(), keepD = new Set(deck); for (const k of cs) if (!keepD.has(k)) cells[k] = 3; for (const k of deck) cells[k] = 1;
          if (narrowTo(cells, W, H, start.cy * W + start.cx, rooms.filter((r) => r.type !== 'secret').map((r) => r.cy * W + r.cx)).length) { for (let k = 0; k < W * H; k++) cells[k] = c0[k]; deck = null; }
          else { for (const k of cs) if (!keepD.has(k)) under.delete(k); for (const k of deck) { under.add(k); decked.add(k); } kind = 'bridge'; } }
        crossings.push({ kind, cells: deck || cs, axis: hor ? 'x' : 'y', clean: deck ? 1 : 0 }); }
      if (!crossCuts(W, H, cells, start.cy * W + start.cx, (k) => cells[k] === 1 || cells[k] === 4, (k) => cells[k] === 3, (k) => { cells[k] = 1; under.add(k); },
        (n) => (n <= 2 ? 'arch' : n <= 5 && P() < 0.5 ? 'slabs' : 'bridge'), 'slabs', 'arch', crossings)) return false;
      // the crossings laid last may take all the lava round an earlier one: it joins the crossing beside it (a bridge keeps its deck,
      // so by a bridge it is plain ridge again); a vent a crossing was laid over moves to the lava next to it, or goes
      const loneCross = () => { for (let i = crossings.length - 1; i >= 0; i--) { const c = crossings[i]; if (c.chasm || c.cells.some((k) => D4.some((o) => cells[k + o] === 3))) continue;
        const own = new Set(c.cells), to = crossings.find((e) => e !== c && e.kind !== 'bridge' && e.cells.some((k) => D4.some((o) => own.has(k + o))));
        if (to) to.cells.push(...c.cells); else for (const k of c.cells) if (!crossings.some((e) => e !== c && e.cells.includes(k))) under.delete(k); crossings.splice(i, 1); } };
      loneCross();
      if (riverY.length) for (const c of crossings) if (c.cells.some((k) => fig[k])) c.river = 1;
      // (two to four places to cross the river, as selfCheck counts them: the ways laid over it may merge into one, 1 river floor in 13)
      if (riverY.length) { const xs = crossings.filter((c) => c.river).map((c) => c.cells.reduce((a, k) => a + (k % W), 0) / c.cells.length).sort((a, b) => a - b); let n = 0, last = -99;
        for (const x of xs) { if (x - last > 8) n++; last = x; } if (n < 2 || n > 4) return false; }
      for (let i = lavaFeatures.length - 1; i >= 0; i--) { const f = lavaFeatures[i]; if (cells[f.cell] === 3) continue;
        const k = (f.kind === 'vent' ? [1, -1, W, -W, 2, -2, 2 * W, -2 * W] : [1, -1, 2, -2]).map((o) => f.cell + o).find((n) => cells[n] === 3 && !under.has(n));
        if (k === undefined) { lavaFeatures.splice(i, 1); continue; } Object.assign(f, { cell: k, x: (k % W + 0.5) * TILE }); if (f.kind === 'vent') f.y = (Math.floor(k / W) + 0.5) * TILE; }
      // over the chasm (TASKS 429) a ridge is a narrow neck of rock with the dark on both sides; where a run of it four cells and more
      // is straight enough for a deck two cells wide landing on floor at both ends, it is a chain bridge instead, the rock under it gone
      // to the chasm (chasmUnder: walked, drawn as the dark under the planks); kept only if a body two cells wide still walks the floor
      if (chasmF) { const lowC = (k) => cells[k] === 0 && Math.floor(k / W) >= cliff[k % W] && !held(k % W, Math.floor(k / W)) && !hidden.has(k);
        // (a ridge here is all the floor off the plateaus' boxes, its ragged brush included)
        const sp = new Map(); for (let k = 0; k < W * H; k++) { if (cells[k] !== 1 || inBox(k) || under.has(k) || hidden.has(k) || held(k % W, Math.floor(k / W))) continue;
          sp.set(k, lowC(k - W) || lowC(k + W) ? 1 : 0); }
        const seen = new Set();
        for (const k0 of sp.keys()) { if (seen.has(k0)) continue; const cs = [k0]; seen.add(k0);
          for (let i = 0; i < cs.length; i++) for (const o of D4) { const n = cs[i] + o; if (sp.has(n) && !seen.has(n)) { seen.add(n); cs.push(n); } }
          const grp = new Set(cs), bx = cs.map((k) => k % W), by = cs.map((k) => Math.floor(k / W)), hor = Math.max(...bx) - Math.min(...bx) >= Math.max(...by) - Math.min(...by), at2 = (u, v) => (hor ? v * W + u : u * W + v);
          const us = cs.map((k) => (hor ? k % W : Math.floor(k / W))), vs = cs.map((k) => (hor ? Math.floor(k / W) : k % W)), u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), v1 = Math.max(...vs);
          if (u1 - u0 + 1 < 4) continue; let deck = null;
          for (let v = v0; v < v1 && !deck; v++) { let a = u0, b = u1; const land = (u) => cells[at2(u, v)] === 1 && cells[at2(u, v + 1)] === 1 && !grp.has(at2(u, v)) && !grp.has(at2(u, v + 1));
            while (a > u0 - 4 && !land(a - 1)) a--; while (b < u1 + 4 && !land(b + 1)) b++; if (a <= u0 - 4 || b >= u1 + 4) continue; const ks = [];
            // (over its span only the dark or the ridge, and two cells of it either side, or a strip of rock a cell thick is left by it)
            const dark = (k) => lowC(k) || grp.has(k); let ok = true;
            for (let u = u0; u <= u1 && ok; u++) for (const vv of [v - 2, v - 1, v, v + 1, v + 2, v + 3]) if (!dark(at2(u, vv)) && !(vv >= v && vv <= v + 1 && cells[at2(u, vv)] === 1)) { ok = false; break; }
            // (nor, by its landings, a strip of rock a cell thick between it and a plateau's edge)
            for (let u = a; u <= b && ok; u++) for (const [s1, s2] of [[v - 1, v - 2], [v + 2, v + 3]]) if (dark(at2(u, s1)) && cells[at2(u, s2)] === 1 && !grp.has(at2(u, s2))) { ok = false; break; }
            if (!ok) continue;
            for (let u = a; u <= b; u++) for (const vv of [v, v + 1]) { const k = at2(u, vv); if (cells[k] === 1 && !grp.has(k)) continue; ks.push(k); }
            if (ks.length >= 8) deck = ks; }
          if (!deck || P() < TY.neck) continue; const c0 = cells.slice(), keepD = new Set(deck); for (const k of cs) if (!keepD.has(k)) cells[k] = 0; for (const k of deck) cells[k] = 1;
          if (narrowTo(cells, W, H, start.cy * W + start.cx, rooms.filter((r) => r.type !== 'secret').map((r) => r.cy * W + r.cx)).length) { for (let k = 0; k < W * H; k++) cells[k] = c0[k]; continue; }
          for (const k of deck) chasmUnder.add(k); crossings.push({ kind: 'bridge', cells: deck, axis: hor ? 'x' : 'y', clean: 1, chasm: 1 }); }
        if (crossings.filter((c) => c.chasm).length < (MIX && ftype === 'river' ? AR.blend.riverBridges : 2)) return false;
        // a chasm floor's way over has another (TASKS 1054: its bridges stood in series on 8 floors of 10, the one choice "wait or run"
        // under the rocks): the walk's longest bridge with no way round it gets a second straight deck over the dark from the
        // plateaus on its near side to those on its far side, at least `alt.off` cells off it, `alt.len` cells long
        if ((ftype === 'chasm' || MIX === AR.chasm) && TY.alt) { const A = TY.alt, s0 = start.cy * W + start.cx, e0 = exitR.cy * W + exitR.cx;
          const walk = (ban) => { const from = new Int32Array(W * H).fill(-2), q = [s0]; from[s0] = -1;
            for (let i = 0; i < q.length && from[e0] === -2; i++) for (const o of D4) { const n = q[i] + o; if (from[n] === -2 && cells[n] === 1 && !ban.has(n)) { from[n] = q[i]; q.push(n); } }
            const out = []; if (from[e0] !== -2) for (let k = e0; k >= 0; k = from[k]) out.push(k); return out; };
          const way = new Set(walk(new Set())), lone = crossings.filter((c) => c.chasm && c.cells.some((k) => way.has(k)) && !walk(new Set(c.cells)).length).sort((a, b) => b.cells.length - a.cells.length);
          // (each lone bridge of the walk gets its way round, up to alt.max, TASKS 1644: one deck a floor left 7 of 21 walks with a lone bridge)
          let alts = 0; for (const B of lone) { if (alts >= (A.max || 1)) break; const ban = new Set(B.cells); if (walk(ban).length) continue; const near = new Uint8Array(W * H), q = [s0]; near[s0] = 1;
            for (let i = 0; i < q.length; i++) for (const o of D4) { const n = q[i] + o; if (!near[n] && cells[n] === 1 && !ban.has(n)) { near[n] = 1; q.push(n); } }
            const dark = (x, y) => x > 1 && y > 1 && x < W - 2 && y < H - 2 && lowC(y * W + x), off = (x, y) => B.cells.every((k) => Math.max(Math.abs(k % W - x), Math.abs(Math.floor(k / W) - y)) >= A.off);
            // (a deck a row off a floor leaves the dark between them a strip one cell thick that hangs as a bare face: a deck clear of
            // that is taken first if the walk to the stairs stays long enough with it, else the deck chosen as before)
            const keeps = (list) => { if (!far) return true; const L = new Set(list), dd = new Int32Array(W * H).fill(-1), qq = [start.cy * W + start.cx]; dd[qq[0]] = 0;
              for (let i = 0; i < qq.length; i++) for (const o of D4) { const n = qq[i] + o; if (dd[n] < 0 && (cells[n] === 1 || cells[n] === 4 || L.has(n))) { dd[n] = dd[qq[i]] + 1; qq.push(n); } }
              return dd[exitR.cy * W + exitR.cx] >= pathMin; };
            const hangs = (list) => { const L = new Set(list), fl = (k) => cells[k] !== 0 || L.has(k); return list.some((k) => [W, -W].some((o) => cells[k + o] === 0 && !L.has(k + o) && fl(k + 2 * o))); };
            let best = null, bestH = null;
            for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const hor = dx !== 0, px = hor ? 0 : 1, py = hor ? 1 : 0;
              if (!near[y * W + x] || !near[(y + py) * W + x + px] || hidden.has(y * W + x)) continue; const deck = []; let u = 1, ok = true;
              for (; u <= A.len[1]; u++) { const ax = x + dx * u, ay = y + dy * u, bx = ax + px, by = ay + py;
                if (cells[ay * W + ax] === 1 && cells[by * W + bx] === 1) break;
                if (!dark(ax, ay) || !dark(bx, by) || !dark(ax - px, ay - py) || !dark(bx + px, by + py) || !off(ax, ay) || !off(bx, by)) { ok = false; break; } deck.push(ay * W + ax, by * W + bx); }
              const ex = x + dx * u, ey = y + dy * u;
              if (!ok || u > A.len[1] || u - 1 < A.len[0] || near[ey * W + ex] || cells[ey * W + ex] !== 1 || cells[(ey + py) * W + ex + px] !== 1 || ban.has(ey * W + ex)) continue;
              if (hangs(deck)) { if (!bestH || deck.length < bestH.deck.length) bestH = { deck, hor }; continue; }
              if (!best || deck.length < best.deck.length) best = { deck, hor }; }
            // (TASKS 1158: 12 cells off the first, a straight shot exists on one floor in three; failing it two decks meet on a pad of rock out in the dark)
            let bent = null, bentH = null; const open = (x, y) => dark(x, y) && off(x, y);
            const bestAll = !bestH || (best && best.deck.length <= bestH.deck.length) ? best : bestH; if (best && !keeps(best.deck)) best = null;
            if (!best) for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) { const px = dx ? 0 : 1, py = dx ? 1 : 0;
              if (!near[y * W + x] || !near[(y + py) * W + x + px] || hidden.has(y * W + x)) continue; const leg = [];
              for (let u = 1; u <= A.len[1]; u++) { const ax = x + dx * u, ay = y + dy * u, side = (j) => open(ax + px * j, ay + py * j); if (!side(-1) || !side(0) || !side(1) || !side(2)) break; leg.push(ay * W + ax, (ay + py) * W + ax + px);
                if (u < 2) continue; const pad = []; let fit = true; for (let i = 1; i <= 4 && fit; i++) for (let j = -1; j <= 2; j++) { const qx = x + dx * (u + i) + px * j, qy = y + dy * (u + i) + py * j; if (!open(qx, qy)) { fit = false; break; } pad.push(qy * W + qx); }
                if (!fit) continue;
                for (const s of [1, -1]) { const leg2 = []; let v = 0, done = false; for (; v <= A.len[1]; v++) { const j = (s > 0 ? 3 : -2) + s * v, cx = x + dx * (u + 2) + px * j, cy = y + dy * (u + 2) + py * j, c2 = cy * W + cx, c3 = c2 + dy * W + dx;
                    if (cells[c2] === 1 && cells[c3] === 1) { done = v >= 2 && !near[c2] && !ban.has(c2); break; }
                    if (![-1, 0, 1, 2].every((w) => open(cx + dx * w, cy + dy * w))) break; leg2.push(c2, c3); }
                  if (!done) continue; const cand = { size: leg.length + leg2.length, leg: leg.slice(), pad, leg2, hor: dx !== 0 };
                  if (hangs([...leg, ...pad, ...leg2])) { if (!bentH || cand.size < bentH.size) bentH = cand; } else if (!bent || cand.size < bent.size) bent = cand; } } }
            const bentAll = !bentH || (bent && bent.size <= bentH.size) ? bent : bentH; if (bent && !keeps([...bent.pad, ...bent.leg, ...bent.leg2])) bent = null;
            if (!best && !bent) { if (bestAll) best = bestAll; else bent = bentAll; }
            if (bent) { for (const k of bent.pad) cells[k] = 1; for (const k of [...bent.leg, ...bent.leg2]) { cells[k] = 1; chasmUnder.add(k); }
              crossings.push({ kind: 'bridge', cells: bent.leg, axis: bent.hor ? 'x' : 'y', clean: 1, chasm: 1, alt: 1, of: B.cells[0] }, { kind: 'bridge', cells: bent.leg2, axis: bent.hor ? 'y' : 'x', clean: 1, chasm: 1, alt: 1, of: B.cells[0] }); alts++; continue; }
            if (!best) continue; for (const k of best.deck) { cells[k] = 1; chasmUnder.add(k); }
            crossings.push({ kind: 'bridge', cells: best.deck, axis: best.hor ? 'x' : 'y', clean: 1, chasm: 1, alt: 1, of: B.cells[0] }); alts++; }
          if (altTry && lone.length && !crossings.some((c) => c.alt)) return false; }   // (only the first tries: past them the floor's other rules are short of tries)
        // what a bridge left of its ridge off the way goes to the dark
        const sv = new Uint8Array(W * H), st = [start.cy * W + start.cx]; sv[st[0]] = 1;
        while (st.length) { const k = st.pop(); for (const o of D4) { const n = k + o; if (!sv[n] && (cells[n] === 1 || cells[n] === 4)) { sv[n] = 1; st.push(n); } } }
        for (let k = 0; k < W * H; k++) if (cells[k] === 1 && !sv[k] && !hidden.has(k)) cells[k] = 0;
        // and a cell of it left between the lava over and under it goes to lava (no strip of rock a cell thick)
        for (let k = W; k < W * (H - 1); k++) if (cells[k] === 0 && !held(k % W, Math.floor(k / W)) && cells[k - W] && cells[k + W] && (cells[k - W] === 3 || cells[k + W] === 3)) cells[k] = 3;
        // (a chain bridge's landing may take the last lava round a slab beside it, seed 4242's 14th of the campaign)
        loneCross(); }
      // a bridge's deck spans its cells along the way and stands on a post at each corner (TASKS 306's layout), some with a fire
      // a crossing laid where no ridge was cut would be a short cut: the walk to the stairs keeps its least (AR.path)
      { const dd = new Int32Array(W * H).fill(-1), qq = [start.cy * W + start.cx]; dd[qq[0]] = 0;
        for (let i = 0; i < qq.length; i++) for (const o of D4) { const n = qq[i] + o; if (dd[n] < 0 && (cells[n] === 1 || cells[n] === 4)) { dd[n] = dd[qq[i]] + 1; qq.push(n); } }
        if (far && dd[exitR.cy * W + exitR.cx] < pathMin) return false; }
      for (const c of crossings) { if (!c.chasm) c.lava = 1; if (c.kind !== 'bridge') continue; const hor = c.axis === 'x', us = c.cells.map((k) => (hor ? k % W : Math.floor(k / W))), vs = c.cells.map((k) => (hor ? Math.floor(k / W) : k % W));
        const u0 = Math.min(...us), u1 = Math.max(...us), v0 = Math.min(...vs), lit = P() < 0.5 ? [] : [P() < 0.5 ? 0 : 1]; c.span = [u0, u1, v0]; c.posts = bridgePosts(hor, u0, u1, v0, lit); }
      lavaUnder.push(...under);
      // crust: a cell of lava on a bank, with floor on one side only and lava two cells deep behind it, where the noise lays a stretch
      // of it; never by a crossing or a source. It can't join two floors, so no way ever needs it
      const src = new Set(lavaFeatures.flatMap((f) => [f.cell, f.cell + 1, f.cell - 1, f.cell + W, f.cell - W]));
      for (let k = 0; k < W * H; k++) { if (cells[k] !== 3 || src.has(k) || nzC(k % W, Math.floor(k / W)) < LV.crust) continue; const x = k % W, y = Math.floor(k / W);
        const fl = D4.filter((o) => cells[k + o] === 1); if (!fl.length || fl.length > 2) continue; const o = fl[0], ox = o === 1 ? 1 : o === -1 ? -1 : 0, oy = o === W ? 1 : o === -W ? -1 : 0;
        // (and no floor for five cells behind it, nor by a boss's arena: the hero it breaks under wades out through the lava, and over
        // a narrow channel between the close-set plateaus, TASKS 422, he came out on the next one, out of a sealed arena too)
        const deep = (d) => [3, 4, 5].every((i) => cells[k - i * d] !== 1);
        if (cells[k - o] !== 3 || cells[k - 2 * o] !== 3 || held(x, y) || arena[k] || !deep(o)) continue;
        const o2 = fl[1], ox2 = o2 === 1 ? 1 : o2 === -1 ? -1 : 0, oy2 = o2 === W ? 1 : o2 === -W ? -1 : 0;
        if (o2 !== undefined && (o2 === -o || cells[k - o2] !== 3 || cells[k - 2 * o2] !== 3 || cells[k + o + o2] !== 1 || !deep(o2))) continue;
        let ok = true; for (let j = -1; j <= 1 && ok; j++) for (let i = -1; i <= 1; i++) { const n = k + j * W + i; if (under.has(n) || (cells[n] === 1 && !((ox && i === ox) || (oy && j === oy) || (ox2 && i === ox2) || (oy2 && j === oy2)))) { ok = false; break; } }
        if (ok) crust.push(k); }
      // a hoard's islet (TASKS 476, AR.lava.islet): out in the open lava, a strip of thin crust its only way; crossed at a walk it bears,
      // stood on it gives and the hero falls through (sim.js CRUST); a hoard's room with no pack (none could reach it)
      if (!boss && !chasmF && LV.islet) { const IS = LV.islet, Ip = mul32(seed ^ 0x476a), [pw, ph] = IS.pad, cr = new Set(crust);
        const openL = (x, y) => x > 2 && y > 2 && x < W - 3 && y < H - 3 && cells[y * W + x] === 3 && !under.has(y * W + x) && !cr.has(y * W + x) && !src.has(y * W + x) && !arena[y * W + x];
        const cand = []; for (let y = 4; y < H - pw - 4; y++) for (let x = 4; x < W - pw - 4; x++) { let ok = true;
          for (let j = -IS.ring; j < ph + IS.ring && ok; j++) for (let i = -IS.ring; i < pw + IS.ring; i++) if (!openL(x + i, y + j)) { ok = false; break; } if (ok) cand.push([x, y]); }
        shuffleBy(cand, Ip);
        let made = 0;
        for (const [x, y] of cand) { if (made >= IS.n) break;
          // (a strip out of the pad's middle two rows or columns, straight on till it meets a plateau's floor)
          for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const hor = dx !== 0, a0 = hor ? y + ((ph - 2) >> 1) : x + ((pw - 2) >> 1), strip = [];
            let u = hor ? (dx > 0 ? x + pw : x - 1) : (dy > 0 ? y + ph : y - 1), len = 0, land = false;
            for (; len <= IS.len[1]; len++, u += hor ? dx : dy) { const c2 = [0, 1].map((o) => (hor ? [u, a0 + o] : [a0 + o, u]));
              if (c2.every(([cx2, cy2]) => at(cx2, cy2) === 1 && !under.has(cy2 * W + cx2) && rooms.some((r) => !r.pocket && !r.isle && cx2 >= r.x - 2 && cx2 < r.x + r.w + 2 && cy2 >= r.y - 2 && cy2 < r.y + r.h + 2) && !rooms.some((r) => (r.type === 'start' || r.type === 'shop' || r.type === 'boss') && cx2 >= r.x && cx2 < r.x + r.w && cy2 >= r.y && cy2 < r.y + r.h))) { land = [1, 2].every((s) => c2.every(([cx2, cy2]) => { const qx = cx2 + (hor ? dx * s : 0), qy = cy2 + (hor ? 0 : dy * s); return at(qx, qy) === 1 && !cr.has(qy * W + qx); })) && c2.every(([cx2, cy2]) => !cr.has(cy2 * W + cx2)); break; }   // (TASKS 1161: where one waits out the rocks is firm floor, not the bank's crust)
              if (!c2.every(([cx2, cy2]) => openL(cx2, cy2))) break; strip.push(...c2.map(([cx2, cy2]) => cy2 * W + cx2)); }
            if (!land || len < IS.len[0]) continue;
            for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) cells[(y + j) * W + x + i] = 1;
            // (kept only if a body two cells wide walks to it over its crust from the start)
            const c2 = cells.slice(); for (const k of strip) c2[k] = 1;
            if (narrowTo(c2, W, H, start.cy * W + start.cx, [(y + (ph >> 1)) * W + x + (pw >> 1)]).length) { for (let j = 0; j < ph; j++) for (let i = 0; i < pw; i++) cells[(y + j) * W + x + i] = 3; continue; }
            for (const k of strip) { crust.push(k); thin.push(k); }
            const shore = strip.slice(-2);   // (TASKS 1170: the bank's crust by the strip's foot is where one waits out the rocks, and it gives under a standing hero)
            for (let i = crust.length - 1; i >= 0; i--) { const k = crust[i]; if (!strip.includes(k) && shore.some((q) => Math.max(Math.abs(q % W - k % W), Math.abs(Math.floor(q / W) - Math.floor(k / W))) <= 2)) { crust.splice(i, 1); cr.delete(k); } }
            rooms.push({ x, y, w: pw, h: ph, cx: x + (pw >> 1), cy: y + (ph >> 1), type: 'islet', id: rooms.length, islet: 1 }); made++; break; } } }
      // a straight edge left along rock laid after the walls were broken (a cache's block, an arena's rim; TASKS 422) gets a notch of
      // lava in its middle, where the rock behind it stays two cells thick (the merchant's corner and the caches keep theirs)
      const plain = (x, y) => (Math.abs(x - shopR.cx) <= 5 && y >= shopR.y - 2 && y <= shopR.y + 5) || hidden.has(y * W + x) || rim(x, y, 2) || held(x, y) || chasmUnder.has(y * W + x);
      for (let pass = 0; pass < 4; pass++) { const runs = straightRuns(cells, W, H, plain); if (!runs.length) break;
        for (const { x, y, dx, dy, nx, ny, n } of runs) { const mx = x + dx * (n >> 1) + nx, my = y + dy * (n >> 1) + ny;
          if (at(mx, my) !== 0 || (plain(mx, my) && !chasmF)) continue; const b1 = at(mx + nx, my + ny), b2 = at(mx + 2 * nx, my + 2 * ny);
          // (a strip of rock two cells thick with lava behind it is cut through, an inlet; one cell thick, its middle goes)
          // (over the chasm, TASKS 429, a knob of the plateau out into the dark instead: lava has no place there)
          if (chasmF) { const fx = mx - nx, fy = my - ny;
            if (b1 === 0 && b2 === 0 && !plain(mx, my) && !D4.some((o) => chasmUnder.has(my * W + mx + o))) cells[my * W + mx] = 1;
            else if (at(fx - nx, fy - ny) === 1 && at(fx - 2 * nx, fy - 2 * ny) === 1 && !keep.has(fy * W + fx) && !chasmUnder.has(fy * W + fx)) { const k = fy * W + fx; cells[k] = 0;
              // (never leaving a cell of floor by it on fewer than two others)
              if (D4.some((o) => cells[k + o] === 1 && D4.filter((p) => cells[k + o + p] === 1).length < 2)) cells[k] = 1; }
            // (and a gap too narrow for a knob, floor past it, takes a cell of lava as the plain floor's channels do)
            else if (!plain(mx, my) && b1 !== 1 && at(mx, my) === 0) cells[my * W + mx] = 3; }
          else if ((b1 === 0 && b2 === 0) || b1 === 3) cells[my * W + mx] = 3;
          else if (b1 === 0 && b2 === 3 && !plain(mx + nx, my + ny)) { cells[my * W + mx] = 3; cells[(my + ny) * W + mx + nx] = 3; } } }
      // on a lake floor (TASKS 427) rock the lava closes round (once every pass above has laid its lava) is a hole into the dark in the lake, not an island: it fills with lava
      if (fig) { const comp = new Int32Array(W * H).fill(-1);
        for (let k0 = 0; k0 < W * H; k0++) { if (cells[k0] !== 0 || comp[k0] >= 0 || held(k0 % W, Math.floor(k0 / W))) continue;
          const cs = [k0]; let shut = true; comp[k0] = k0;
          for (let i = 0; i < cs.length; i++) for (const o of D4) { const n = cs[i] + o, x = n % W, y = Math.floor(n / W);
            if (cells[n] === 3) continue; if (cells[n] !== 0 || held(x, y) || rim(x, y, 2)) { shut = false; continue; } if (comp[n] < 0) { comp[n] = k0; cs.push(n); } }
          if (shut) for (const k of cs) cells[k] = 3; } }
      for (let k = 0; k < W * H; k++) if (cells[k] === 3) lava.push([k % W, Math.floor(k / W)]);
      return true; };
    const water = [], waterFlow = {}, waterFeatures = [], waterBridges = [], wet = new Set(), crossings = [];
    const waterRng = mul32(seed ^ 0x211a73), wi = (a, b) => a + Math.floor(waterRng() * (b - a + 1));
    const addWater = (k, dir) => { if (!wet.has(k)) { wet.add(k); water.push(k); } if (dir >= 0) waterFlow[k] = dir; };
    // ---- the cave's water (TASKS 302). It comes from a source (a fall down a top wall, a breach in a side wall, a spring from under
    // the rock) and spreads in a ragged patch over part of a hall; lakes lie in the rock on the way from one hall to the next, and
    // streams join a hall's water to a lake. Water with no dry floor among its eight neighbours is deep (cell 6): no one walks or is
    // knocked into it, bolts fly over it, and shallows ring it wherever it meets the floor. Where deep water cuts a way, a crossing
    // is laid along the shortest line over it: an isthmus of shallows, a ford of stones or a plank bridge. Its own random stream, so
    // the rest of the floor is laid out as without it. A hewn floor lays the same water by its look's relief, less of it, its halls'
    // middles and its corridors' mouths kept dry, only its shores broken ----
    const waterPlan = cave && !pl ? (lc ? { ...D.CAVE_WATER, goal: [TY.goal[0], TY.goal[1] - TY.goal[0]], least: TY.goal[0] * TY.least, more: TY.goal[0], pools: TY.pools, streams: TY.streams, refill: 0 } : D.CAVE_WATER)
      : hewn ? D.reliefOf(hewn, 'water') : null;
    if (waterPlan) {
      const Q = mul32(seed ^ 0x302c0de), shuffle = (a) => shuffleBy(a, Q);
      const wt = new Uint8Array(W * H), sunk = new Uint8Array(W * H), cross = new Uint8Array(W * H), deep = new Uint8Array(W * H), flowW = new Int8Array(W * H).fill(-1), D4 = [1, -1, W, -W], D8 = [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1];
      const inBox = (r, x, y, p) => x >= r.x - p && x < r.x + r.w + p && y >= r.y - p && y < r.y + r.h + p;
      // kept dry: the start, the merchant and the boss's hall with their rock round them (the shop's back wall stays two cells thick),
      // the pockets with their chests, every room's core (the fire, the stairs, the altar) and the map's rim
      const shut = rooms.filter((r) => r.type === 'start' || r.type === 'shop' || r.type === 'boss' || r.pocket);
      const cores = rooms.map((r) => DGX.roomCore(r, boss));
      const hewnDry = hewn ? DGX.hewnDryCells(rooms, W, H, GF.dryWays) : null;
      const dryAt = (x, y) => x < 3 || y < 4 || x > W - 4 || y > H - 4 || shopCorner(x, y) || shut.some((r) => inBox(r, x, y, r.type === 'shop' ? 3 : 2))
        || cores.some(([x0, x1, y0, y1]) => x >= x0 - 1 && x <= x1 + 1 && y >= y0 - 1 && y <= y1 + 1) || (hewnDry !== null && hewnDry[y * W + x] === 1);
      // a smooth noise of a few cells' grain: the water's edge wanders by it
      const nz = noise2(Q, 3);
      // while the water is laid it is floor in cells; settle() tells deep from shallow and lays the crossings, and fails when a deep
      // pool has no shallows at all or a part of the floor can't be reached
      const walk = (k) => cells[k] === 1 && !deep[k];
      // up to two cells an isthmus of shallows, to five a ford or a plank bridge; with no way to land both rows, stepping stones
      // (in a lava cave all of it is lava: a stone arch over two cells, basalt slabs or a chain bridge over more)
      const crossKind = lc ? (n) => (n <= 2 ? 'arch' : n <= 5 && Q() < 0.6 ? 'slabs' : 'bridge') : (n) => (n <= 2 ? 'neck' : n <= 5 && Q() < 0.6 ? 'ford' : 'bridge');
      const crossLow = lc ? 'slabs' : 'ford', crossShort = lc ? 'arch' : 'neck', isDeep = (k) => deep[k], takeCross = (k, kind) => { deep[k] = 0; if (kind !== 'neck') cross[k] = 1; };
      // every deep pool has a shore of shallows: the pools with none
      const shorelessDeep = () => { const seen = new Uint8Array(W * H), out = [];
        if (!lc) for (let k0 = 0; k0 < W * H; k0++) { if (!deep[k0] || seen[k0]) continue; const st = [k0], part = [k0]; seen[k0] = 1; let shore = false;
          while (st.length) { const k = st.pop(); for (const d of D8) { const n = k + d; if (deep[n] && !seen[n]) { seen[n] = 1; st.push(n); part.push(n); } else if (wt[n] && !deep[n] && !cross[n]) shore = true; } }
          if (!shore) out.push(part); }
        return out; };
      const shoresHeld = () => !shorelessDeep().length;
      // (a hewn floor's piece of floor the water cuts off under its `sliver` cells goes under the water, `sunk`: deep though dry floor
      // lies by it, and its crossings run straight, dungeon_caverns.js)
      const markDeep = () => { for (let k = 0; k < W * H; k++) deep[k] = wt[k] && (lc || sunk[k] || !D8.some((d) => cells[k + d] === 1 && !wt[k + d])) ? 1 : 0; };
      const from = start.cy * W + start.cx, keptDry = (k) => dryAt(k % W, Math.floor(k / W));
      const crossHewn = () => { for (let slivers = DGX.cutSlivers(W, H, from, walk, keptDry, waterPlan.cross); slivers.length; slivers = DGX.cutSlivers(W, H, from, walk, keptDry, waterPlan.cross)) {
        for (const k of slivers.flat()) { wt[k] = 1; sunk[k] = 1; } markDeep(); }
        return DGX.crossCutsStraight(W, H, from, walk, isDeep, takeCross, crossKind, waterPlan.cross, crossings); };
      const settle = () => { cross.fill(0); crossings.length = 0; markDeep();
        if (!(hewn ? crossHewn() : crossCuts(W, H, cells, from, walk, isDeep, takeCross, crossKind, crossLow, crossShort, crossings))) return false;
        return shoresHeld(); };
      const share = () => { let w = 0, o = 0; for (let k = 0; k < W * H; k++) if (cells[k] === 1) { o++; if (wt[k]) w++; } return w / Math.max(1, o); };
      const bodies = [];
      // one body of water at a time: undone whole if it leaves the floor in pieces no crossing can join
      const tryBody = (carve) => { const c0 = cells.slice(), w0 = wt.slice(), s0 = sunk.slice(), f0 = flowW.slice(), n0 = waterFeatures.length, b0 = bodies.length;
        if (carve() !== false) { tidy(); if (settle()) return true; }
        for (let k = 0; k < W * H; k++) cells[k] = c0[k]; wt.set(w0); sunk.set(s0); flowW.set(f0); waterFeatures.length = n0; bodies.length = b0; settle(); return false; };
      const mark = (ks, kind) => { for (const k of ks) { cells[k] = 1; wt[k] = 1; } bodies.push({ kind, cells: ks }); };
      // a source on the wall over a water cell (x, y): a fall needs the top wall three cells wide, a breach a side wall two thick
      const sourceAt = (x, y, room, kinds) => { const opts = [];
        if (!at(x, y - 1) && !at(x, y - 2) && !at(x - 1, y - 1) && !at(x + 1, y - 1)) opts.push(['waterfall', 0, -1, 3]);
        for (const dx of [-1, 1]) if (!at(x + dx, y) && !at(x + 2 * dx, y)) opts.push(['breach', dx, 0, 1.5], ['spring', dx, 0, 1]);
        if (!at(x, y + 1) && !at(x, y + 2)) opts.push(['spring', 0, 1, 1.5]);
        const ok = opts.filter((o) => kinds.includes(o[0])); if (!ok.length) return null;
        let roll = Q() * ok.reduce((a, o) => a + o[3], 0), o = ok[0]; for (const c of ok) { roll -= c[3]; if (roll < 0) { o = c; break; } }
        const [kind, dx, dy] = o;
        return { kind, room, cell: y * W + x, dir: dy < 0 ? 'u' : dy > 0 ? 'd' : dx < 0 ? 'l' : 'r', x: (x + 0.5 + dx / 2) * TILE, y: dy < 0 ? y * TILE : dy > 0 ? (y + 1) * TILE : (y + 0.5) * TILE, wallY: dy < 0 ? y : undefined }; };
      // a hall's water: from a source on its wall it spreads over 30–50 % of the hall's floor, the cheapest cells first (nearer, and
      // where the noise is low), so the patch is ragged by cells and never the whole hall
      const pool = (r, wide = 0) => { const srcs = [];
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const k = y * W + x; if (cells[k] !== 1 || wt[k] || dryAt(x, y)) continue;
          const s = sourceAt(x, y, r.id, ['waterfall', 'breach', 'spring']); if (s) srcs.push([x, y]); }
        if (!srcs.length) return false;
        const [sx, sy] = srcs[Math.floor(Q() * srcs.length)], src = sourceAt(sx, sy, r.id, ['waterfall', 'breach', 'spring']);
        const can = (x, y) => inBox(r, x, y, 0) && cells[y * W + x] === 1 && !wt[y * W + x] && !dryAt(x, y);
        let n = 0; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (can(x, y)) n++;
        const want = Math.round(n * (0.3 + 0.2 * Q() + wide)), got = new Set([sy * W + sx]), cand = new Map();
        const cost = (k) => Math.hypot(k % W - sx, (Math.floor(k / W) - sy) * 1.2) + 5 * nz(k % W, Math.floor(k / W));
        const grow = (k) => { for (const d of D4) { const m = k + d; if (!got.has(m) && !cand.has(m) && can(m % W, Math.floor(m / W))) cand.set(m, cost(m)); } };
        grow(sy * W + sx);
        while (got.size < want && cand.size) { let best = -1, bc = 1e9; for (const [k, c] of cand) if (c < bc) { bc = c; best = k; } cand.delete(best); got.add(best); grow(best); }
        // spurs a cell wide go back to floor, and a dry cell held on three sides fills
        for (let pass = 0; pass < 2; pass++) { for (const k of [...got]) if (k !== sy * W + sx && D4.filter((d) => got.has(k + d)).length < 2) got.delete(k);
          for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const k = y * W + x; if (!got.has(k) && can(x, y) && D4.filter((d) => got.has(k + d)).length >= 3) got.add(k); } }
        if (got.size < 8) return false;
        mark([...got], 'pool'); waterFeatures.push(Object.assign(src, { n: got.size, body: bodies.length - 1 })); };
      // a lake in the rock on the way between two halls: a ragged blob round a point near the middle of their link, mostly rock it
      // floods (or it is just a hall's pool); the way through it is then crossed where it ran. A hewn floor's (onWay) stands on its
      // link's corridor, the corridor's nearest cell to that point, and off the rooms' boxes: its corridors bend off the line
      const inRoomBox = (x, y) => rooms.some((r) => inBox(r, x, y, 1));
      const wayNear = (x0, y0, reach) => { let best = null;
        for (let y = Math.floor(y0) - reach; y <= Math.floor(y0) + reach; y++) for (let x = Math.floor(x0) - reach; x <= Math.floor(x0) + reach; x++) {
          if (at(x, y) !== 1 || wt[y * W + x] || dryAt(x, y) || inRoomBox(x, y)) continue; const d = Math.hypot(x + 0.5 - x0, y + 0.5 - y0); if (!best || d < best[0]) best = [d, x + 0.5, y + 0.5]; }
        return best && [best[1], best[2]]; };
      // a ragged oval round (cx, cy), radii rx and ry, its edge waved by four waves of its own: each cell inside it handed to `cell`
      const raggedOval = (cx, cy, rx, ry, cell) => { const ph = [0, 1, 2, 3].map(() => Q() * 6.283), am = [0, 1, 2, 3].map((k) => (0.04 + 0.1 * Q()) / (1 + 0.5 * k));
        for (let y = Math.floor(cy - ry - 1); y <= cy + ry + 1; y++) for (let x = Math.floor(cx - rx - 1); x <= cx + rx + 1; x++) { const u = (x + 0.5 - cx) / rx, v = (y + 0.5 - cy) / ry, an = Math.atan2(v, u);
          let lim = 1.05; for (let k = 0; k < 4; k++) lim -= am[k] * (1 + Math.cos((k + 2) * an + ph[k]));
          if (Math.hypot(u, v) < lim) cell(x, y); } };
      // a body in the rock fed by a fall down the rock over it, or else a spring from under it
      const feed = (got) => { const srcs = shuffle(got.slice()).map((k) => sourceAt(k % W, Math.floor(k / W), -1, ['waterfall'])).filter(Boolean);
        const src = srcs[0] || shuffle(got.slice()).map((k) => sourceAt(k % W, Math.floor(k / W), -1, ['spring'])).find(Boolean); if (!src) return false;
        waterFeatures.push(Object.assign(src, { n: got.length, body: bodies.length - 1 })); return true; };
      const lake = ([a, b]) => { const A = rooms[a], B = rooms[b]; if (A.pocket || B.pocket) return false;
        const L = Math.hypot(B.cx - A.cx, B.cy - A.cy); if (L < 14) return false;
        const t = 0.35 + 0.3 * Q(), off = (Q() * 2 - 1) * 2, lineX = A.cx + (B.cx - A.cx) * t - (B.cy - A.cy) / L * off + 0.5, lineY = A.cy + (B.cy - A.cy) * t + (B.cx - A.cx) / L * off + 0.5;
        const onWay = waterPlan.onWay ? wayNear(lineX, lineY, waterPlan.onWay) : null; if (waterPlan.onWay && !onWay) return false;
        const [cx, cy] = onWay || [lineX, lineY];
        const rx = 4 + 4 * Q(), ry = 3 + 2.5 * Q();
        const got = []; let rock = 0;
        raggedOval(cx, cy, rx, ry, (x, y) => { if (dryAt(x, y) || wt[y * W + x] || at(x, y) > 1 || (onWay && inRoomBox(x, y))) return; if (!at(x, y)) rock++; got.push(y * W + x); });
        if (got.length < 14 || rock < got.length * 0.5) return false;
        mark(got, 'lake');
        if (!feed(got)) return false; };
      // a floor of caves' lowland (its relief's `lowland`): the floor round a mouth between two halls on the walk from the start to the
      // stairs flooded with the rock beside it, a ragged oval of `r` radii, so the walk wades through it and its deep middle is crossed
      // where it cuts the way; `near`: how far off that walk a mouth may lie
      const lowland = ([cx, cy]) => { const L = waterPlan.lowland, rx = L.r[0][0] + Q() * (L.r[0][1] - L.r[0][0]), ry = L.r[1][0] + Q() * (L.r[1][1] - L.r[1][0]), got = [];
        raggedOval(cx, cy, rx, ry, (x, y) => { if (!onRim(x, y, W, H) && !dryAt(x, y) && !wt[y * W + x] && at(x, y) <= 1) got.push(y * W + x); });
        if (got.length < L.least) return false;
        mark(got, 'lowland');
        if (!feed(got)) return false; };
      // the middles of a cave's mouths (dungeon_caverns.js) within `near` cells of the shortest walk from the start's core to the stairs' room's
      const mouthsOnWalk = (near) => { const from = start.cy * W + start.cx, to = exitR.cy * W + exitR.cx, prev = new Int32Array(W * H).fill(-1), q = [from]; prev[from] = from;
        for (let i = 0; i < q.length && prev[to] < 0; i++) for (const d of D4) { const n = q[i] + d; if (prev[n] < 0 && cells[n] === 1) { prev[n] = q[i]; q.push(n); } }
        const walked = []; if (prev[to] >= 0) for (let k = to; k !== from; k = prev[k]) walked.push(k);
        return (GF.cavernWays || []).filter((w) => w.kind === 'mouth').map((w) => { const A = rooms[w.a], B = rooms[w.b], hor = w.axis === 'x', [first, second] = (hor ? A.x < B.x : A.y < B.y) ? [A, B] : [B, A];
          const across = ((hor ? first.x + first.w : first.y + first.h) + (hor ? second.x : second.y)) / 2, along = (w.lo + w.hi + 1) / 2; return hor ? [across, along] : [along, across]; })
          .filter(([x, y]) => walked.some((k) => Math.hypot(k % W + 0.5 - x, Math.floor(k / W) + 0.5 - y) <= near)); };
      // a stream from a hall's water (or a lake) to the nearest lake: a channel two cells wide wandering through the rock, its water running
      // towards the lake; crossing a way, it is shallows (or a crossing, if it runs deep there)
      const stream = (P) => { let best = null;
        for (const B of bodies) if (B.kind === 'lake' && B !== P) for (const k of B.cells) for (const j of P.cells) { const d = Math.hypot(k % W - j % W, Math.floor(k / W) - Math.floor(j / W)); if (!best || d < best[0]) best = [d, j, k]; }
        if (!best || best[0] > 22 || best[0] < 3) return false;
        const [, j, k] = best, x0 = j % W + 0.5, y0 = Math.floor(j / W) + 0.5, x1 = k % W + 0.5, y1 = Math.floor(k / W) + 0.5, L = best[0], nx = -(y1 - y0) / L, ny = (x1 - x0) / L;
        const dir = Math.abs(x1 - x0) >= Math.abs(y1 - y0) ? (x1 > x0 ? 0 : 2) : (y1 > y0 ? 1 : 3), amp = Math.min(3, L / 5) * (Q() * 2 - 1), got = new Set();
        for (let s = 0; s <= L; s += 0.5) { const u = s / L, o = amp * Math.sin(Math.PI * u), px = x0 + (x1 - x0) * u + nx * o, py = y0 + (y1 - y0) * u + ny * o;
          for (let jy = 0; jy < 2; jy++) for (let ix = 0; ix < 2; ix++) { const x = Math.round(px - 1) + ix, y = Math.round(py - 1) + jy;
            if (dryAt(x, y) || at(x, y) > 1) return false; if (!wt[y * W + x]) got.add(y * W + x); } }
        mark([...got], 'stream'); for (const c of got) flowW[c] = dir; };
      const { lakes, bigArea, least, more } = waterPlan, goal = waterPlan.goal[0] + waterPlan.goal[1] * Q();
      if (waterPlan.lowlands && waterPlan.lowlands[1] > 0) { let n = waterPlan.lowlands[0] + Math.floor(Q() * (waterPlan.lowlands[1] - waterPlan.lowlands[0] + 1));
        for (const mouth of shuffle(mouthsOnWalk(waterPlan.lowland.near))) { if (n <= 0) break; if (tryBody(() => lowland(mouth))) n--; } }
      let nLake = lakes[0] + (bigArea && W * H > bigArea ? 1 : 0) + (Q() < 0.5 ? lakes[1] - lakes[0] : 0);
      for (const e of shuffle(edges.slice())) { if (nLake <= 0 || share() >= goal * 0.7) break; if (tryBody(() => lake(e))) nLake--; }
      let nPool = 0;
      for (const r of shuffle(rooms.filter((q) => !q.pocket && ['combat', 'exit', 'shrine'].includes(q.type)))) { if (nPool >= waterPlan.pools || share() >= goal) break; if (tryBody(() => pool(r))) nPool++; }
      let nStream = 0; for (const P of bodies.filter((q) => q.kind === 'pool')) { if (nStream >= waterPlan.streams) break; if (tryBody(() => stream(P))) nStream++; }
      for (const P of bodies.filter((q) => q.kind === 'lake')) { if (nStream >= 1) break; if (tryBody(() => stream(P))) nStream++; }
      // a floor still short of water gets more lakes, then more pools, a second one in a hall too
      for (let round = 0; round < 2; round++) { for (const e of shuffle(edges.slice())) { if (share() >= more) break; tryBody(() => lake(e)); }
        for (const r of shuffle(rooms.filter((q) => !q.pocket && ['combat', 'exit', 'shrine'].includes(q.type)))) { if (share() >= more) break; tryBody(() => pool(r, waterPlan.refill)); } }
      // the lakes' and pools' shores along the rock are broken like the cave's walls: a knob of rock left in the water or a niche
      // of water dug into the rock (a hewn floor's walls are broken already, by passes of their own: only its shores here)
      const unbroken = hewn ? (x, y) => shopCorner(x, y) || !wt[y * W + x] : shopCorner;
      for (let pass = 0; pass < 8; pass++) { const runs = straightRuns(cells, W, H, unbroken); if (!runs.length) break;
        for (const { x, y, dx, dy, nx, ny, n } of runs) { const mx = x + dx * (n >> 1), my = y + dy * (n >> 1), k = my * W + mx;
          if (Q() < 0.5 && at(mx - nx, my - ny) && at(mx - 2 * nx, my - 2 * ny) && !cores.some(([x0, x1, y0, y1]) => mx >= x0 && mx <= x1 && my >= y0 && my <= y1)) { set(mx, my, 0); wt[k] = 0; }
          else if (!hewn || !dryAt(mx + nx, my + ny)) { set(mx + nx, my + ny, 1); wt[(my + ny) * W + mx + nx] = wt[k]; } }
        tidy(); }
      // rock the water left enclosed in the floor under `islet` cells (its relief's) goes under the water too, or is floor where the floor
      // is kept dry: a stub of rock standing in a flooded hall reads as rubble, not as the cave's rock
      if (waterPlan.islet) { for (const k of DGX.enclosedRock(cells, W, H, waterPlan.islet)) { const x = k % W, y = Math.floor(k / W); set(x, y, 1); if (!dryAt(x, y)) wt[k] = 1; } tidy(); }
      // a later lake, stream or the tidying may have dug out the rock behind a source: its body gets a source again where it can
      for (let i = waterFeatures.length - 1; i >= 0; i--) { const q = waterFeatures[i], back = { u: -W, d: W, l: -1, r: 1 }[q.dir];
        if (wt[q.cell] && !cells[q.cell + back] && (q.kind !== 'waterfall' || (!cells[q.cell - 2 * W] && !cells[q.cell - W - 1] && !cells[q.cell - W + 1]))) continue;
        const B = bodies[q.body], o = B && shuffle(B.cells.filter((k) => wt[k])).map((k) => sourceAt(k % W, Math.floor(k / W), q.room, [q.kind, 'spring'])).find(Boolean);
        if (o) waterFeatures[i] = Object.assign(o, { n: q.n, body: q.body }); else waterFeatures.splice(i, 1); }
      // a floor with too little water for a flooded cave (a few small halls, no room for lakes) is laid out anew
      if (!settle() || share() < least) return null;
      // a hewn floor's walk stays two cells wide past its water (its relief's `wide`, the passes it takes): where the deep water squeezes
      // the walk from the start to a room to one cell, the deep water beside the squeeze turns to shallows; a floor still squeezed
      // after the passes is laid again (before the crossings over long detours: they only add to the walk, and see the water as left)
      if (waterPlan.wide) { const from = start.cy * W + start.cx;
        const walkTo = (g, to) => { const prev = new Int32Array(W * H).fill(-1), q = [from]; prev[from] = from;
          for (let i = 0; i < q.length && prev[to] < 0; i++) for (const d of D4) { const n = q[i] + d; if (prev[n] < 0 && g[n]) { prev[n] = q[i]; q.push(n); } }
          const way = []; if (prev[to] >= 0) for (let k = to; k !== from; k = prev[k]) way.push(k); return way.reverse(); };
        const roomy = (g, k) => [0, 1, W, W + 1].some((o) => g[k - o] && g[k - o + 1] && g[k - o + W] && g[k - o + W + 1]);
        for (let pass = 0; ; pass++) { const g = Uint8Array.from(cells, (c, k) => (c === 1 && !deep[k] ? 1 : 0)), cov = wideReach(g, W, H, from);
          const to = rooms.map((r) => roomGoal(g, W, r)).find((k) => k >= 0 && !cov[k]); if (to === undefined) break;
          const way = walkTo(g, to), entry = way.findIndex((k) => !cov[k]); if (pass >= waterPlan.wide || entry < 0) return null;
          // (the squeeze runs from the last cell the body covers to the first cell past it that lies in a 2×2 of the walk)
          let opened = 0;
          for (let i = Math.max(0, entry - 1); i < way.length && (i <= entry || !roomy(g, way[i])); i++)
            for (const d of D8) if (deep[way[i] + d] && !cross[way[i] + d]) { deep[way[i] + d] = 0; opened++; }
          if (!opened) return null; } }
      // a hewn floor walks over its water, not round it (its relief's `detour`): where the walk round a deep body between two shore cells
      // is more than `most` times the way over, a crossing is laid on the way over, the worst first, `crossings` a floor at most
      if (waterPlan.detour) { const rule = waterPlan.detour, wade = (k) => deep[k] === 1;
        const bodiesOfDeep = () => { const seen = new Uint8Array(W * H), out = [];
          for (let k0 = 0; k0 < W * H; k0++) { if (!deep[k0] || seen[k0]) continue; const b = [k0]; seen[k0] = 1;
            for (let i = 0; i < b.length; i++) for (const d of D4) { const n = b[i] + d; if (deep[n] && !seen[n]) { seen[n] = 1; b.push(n); } } out.push(b); }
          return out; };
        const worstOf = () => bodiesOfDeep().map((b) => DGX.worstDetour(W, b, walk, wade, rule)).filter(Boolean).sort((p, q) => q.ratio - p.ratio)[0];
        for (let n = 0; n < rule.crossings; n++) { const worst = worstOf(); if (!worst) break;
          if (!DGX.crossDetour(W, H, worst, walk, isDeep, takeCross, crossKind, waterPlan.cross, rule, crossings)) return null;
          // (a sliver of deep water the crossing cut off from its shallows is waded as shallows)
          for (const part of shorelessDeep()) for (const k of part) deep[k] = 0; }
        if (worstOf()) return null; }
      // a hewn floor's crossing left over no deep water (by the squeezes widened, or the slivers a later crossing cut off) is waded as
      // shallows
      if (hewn) for (let i = crossings.length - 1; i >= 0; i--) { const c = crossings[i]; if (c.kind === 'neck' || c.cells.some((k) => D4.some((d) => deep[k + d]))) continue;
        for (const k of c.cells) cross[k] = 0; crossings.splice(i, 1); }
      // a lava cave's water is lava, running where its streams ran; its crossings stand over the lava, its sources pour or well
      // lava (a fall down a top wall, a vent for a breach or a spring); its bodies are the lakes and rivers of the plateaus' lava
      if (lc) { for (let k = 0; k < W * H; k++) if (wt[k]) { if (cross[k]) { lavaUnder.push(k); if (flowW[k] >= 0) flow[k] = flowW[k]; }
          else { cells[k] = 3; if (flowW[k] >= 0) flow[k] = flowW[k]; } }
        for (const c of crossings) c.lava = 1;
        // (a crossing that took all the lava by it joins the one beside it, or is plain floor)
        for (let i = crossings.length - 1; i >= 0; i--) { const c = crossings[i]; if (c.cells.some((k) => D4.some((o) => cells[k + o] === 3))) continue;
          const own = new Set(c.cells), to = crossings.find((e) => e !== c && e.kind !== 'bridge' && e.cells.some((k) => D4.some((o) => own.has(k + o))));
          if (to) to.cells.push(...c.cells); else for (const k of c.cells) { const j = lavaUnder.indexOf(k); if (j >= 0 && !crossings.some((e) => e !== c && e.cells.includes(k))) lavaUnder.splice(j, 1); } crossings.splice(i, 1); }
        for (const q of waterFeatures) { const y = Math.floor(q.cell / W), x = q.cell % W; if (cells[q.cell] !== 3) continue;
          lavaFeatures.push(q.kind === 'waterfall' ? { kind: 'fall', cell: q.cell, x: (x + 0.5) * TILE, y: y * TILE, w: 1, wallY: y - 1 } : { kind: 'vent', cell: q.cell, x: (x + 0.5) * TILE, y: (y + 0.5) * TILE, w: 2 }); }
        waterFeatures.length = 0; for (const b of bodies) lavaBodies.push({ kind: b.kind === 'stream' ? 'river' : 'lake', n: b.cells.length }); }
      else for (let k = 0; k < W * H; k++) if (wt[k]) { if (deep[k]) { cells[k] = 6; if (flowW[k] >= 0) waterFlow[k] = flowW[k]; } else if (!cross[k]) addWater(k, flowW[k]); }
      if (!lc) for (const c of crossings) if (c.kind === 'ford') waterBridges.push(...c.cells);
      // how each crossing is built (TASKS 306), from a stream of its own: a straight ford two cells wide is now and then a low plank
      // walk instead of stepping stones; a bridge's deck runs on over the shallows at either end to the dry floor, and stands on a
      // thick post at each corner, a fire on the posts of one end or both of most bridges. u along the way, v across it, in cells
      const Dq = mul32(seed ^ 0x306b41d);
      for (const c of crossings) { if (c.kind === 'neck') continue; const hor = c.axis === 'x', U = (k) => (hor ? k % W : Math.floor(k / W)), V = (k) => (hor ? Math.floor(k / W) : k % W);
        const us = c.cells.map(U), vs = c.cells.map(V), v0 = Math.min(...vs), straight = Math.max(...vs) - v0 === 1, cellAt = (u, v) => (hor ? v * W + u : u * W + v);
        let u0 = Math.min(...us), u1 = Math.max(...us);
        if (c.kind === 'ford') { c.look = straight && c.clean && Dq() < 0.45 ? 'walk' : 'stones'; if (c.look === 'stones') continue; }
        const shallow = (u) => [v0, v0 + 1].every((v) => wet.has(cellAt(u, v)));
        for (let n = 0; n < 3 && shallow(u0 - 1); n++) u0--; for (let n = 0; n < 3 && shallow(u1 + 1); n++) u1++;
        c.span = [u0, u1, v0];
        if (c.kind !== 'bridge') continue;
        const fire = Dq(), lit = fire < 0.35 ? [] : fire < 0.75 ? [Dq() < 0.5 ? 0 : 1] : [0, 1];
        c.posts = bridgePosts(hor, u0, u1, v0, lit); } }
    const serpentPools = [], floodCells = [];
    if (bossType === 'boss_serpent') {
      for (const [dx, dy] of [[0, -3], [-5, 2], [4, 2]]) {
        const cx = exitR.cx + dx, cy = exitR.cy + dy, body = [];
        for (let y = cy - 3; y <= cy + 3; y++) for (let x = cx - 3; x <= cx + 3; x++) {
          if (Math.hypot((x - cx) / 3, (y - cy) / 2.3) > 1) continue;
          const k = y * W + x; set(x, y, 1); body.push(k); addWater(k);
        }
        const pool = new Set(body), deep = body.filter((k) => [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1].every((d) => pool.has(k + d)));
        if (deep.length < 2) return null;
        for (const k of deep) { cells[k] = 6; wet.delete(k); water.splice(water.indexOf(k), 1); }
        serpentPools.push(deep);
      }
      for (let y = exitR.y + 1; y < exitR.y + exitR.h - 1; y++) for (let x = exitR.x + 1; x < exitR.x + exitR.w - 1; x++) {
        const k = y * W + x;
        if (at(x, y) === 1 && !wet.has(k) && Math.hypot(x - exitR.cx, y - exitR.cy - 4) > 2 && [1, -1, W, -W].some((d) => wet.has(k + d))) floodCells.push(k);
      }
      tidy();
      for (let pass = 0; pass < 8; pass++) { const runs = straightRuns(cells, W, H, shopCorner); if (!runs.length) break;
        for (const q of runs) { const x = q.x + q.dx * (q.n >> 1) + q.nx, y = q.y + q.dy * (q.n >> 1) + q.ny; set(x, y, 1); }
        tidy();
      }
      if (!connected()) return null;
    }
    // ---- secret rooms: anywhere off a straight stretch of wall (a room's or a corridor's, any side but the shop's), a small room
    // behind a two-cell-thick fake wall (cell 4: solid, drawn as rock) and a short passage. How many is
    // left to chance (1–10, fewer when the rock has no room for them; none at all only on the boss's floor, and rarely), so the
    // player never knows when a floor is cleaned out ----
    // a bridge over a rift on the way between rooms (data_world.js RIFT): on a fire floor of rooms, a straight stretch of
    // corridor two cells wide with rock both sides crossed by a rift of lava that runs into the rock either side; the corridor over
    // it is a plank bridge (a crossing over lava, as the plateaus' are: floor, with the lava drawn under its deck). A hewn floor's
    // relief may lay its rifts into the dark instead (a pit's cells, the deck a chasm bridge's), across a wider way too: the rift
    // takes its floor beside the deck down to the rock (`cut` cells at most), and is laid whole (`whole`) or not at all: kept only if
    // every room is still walked to and no wall a cell thick is left by it
    const deckUsed = [];
    // the rock a fall pours down or a spring comes out of is no secret's, nor a rift's
    const srcRock = new Set(waterFeatures.filter((q) => q.dir).flatMap((q) => { const b = { u: -W, d: W, l: -1, r: 1 }[q.dir]; return [q.cell + b, q.cell + 2 * b, q.cell + b - 1, q.cell + b + 1, q.cell + b - W, q.cell + b + W]; }));
    // (a rift into the dark stops at the map's rim, where no cell is set, and a cell off a source's rock, which would stand a wall a
    // cell thick between the water and the dark, and takes no water nor a crossing's cell; a lava rift reaches as the campaign's
    // floors have it laid)
    const bySource = (x, y) => [-1, 0, 1].some((j) => [-1, 0, 1].some((i) => srcRock.has((y + j) * W + x + i))), crossed = new Set(crossings.flatMap((c) => c.cells));
    const RIFT_BODIES = {
      lava: { cell: 3, lay: (x, y, hor) => { lava.push([x, y]); flow[y * W + x] = hor ? 1 : 0; }, under: (deck) => lavaUnder.push(...deck), crossing: { lava: 1 }, stops: () => false, keepsOff: () => false, whole: false },
      chasm: { cell: 6, lay: (x, y) => pits.push(y * W + x), under: (deck) => { for (const k of deck) chasmUnder.add(k); }, crossing: { chasm: 1 }, stops: (x, y) => onRim(x, y, W, H) || bySource(x, y),
        keepsOff: (k) => wet.has(k) || crossed.has(k), whole: true } };
    const riftOf = D.BIOMES[biome].lava ? (last && boss ? null : { ...D.RIFT, n: LY && (LY.bridges || [1, 2]), body: RIFT_BODIES.lava })
      : hewn && D.reliefOf(hewn, 'rift') ? { ...D.reliefOf(hewn, 'rift'), body: RIFT_BODIES.chasm } : null;
    if (LY && riftOf) { const T = riftOf, nb = ri(...T.n), runs = [];
      const clear = (x, y) => at(x, y) === 1 && !T.body.keepsOff(y * W + x) && !rooms.some((q) => inRm(q, x, y, T.off)), rock = (x, y) => at(x, y) === 0;
      // (the floor cells between a deck's row and the rock on its side, or -1 when the rock is farther than `cut`)
      const bank = (c, u, v, dir) => { for (let j = 0; j <= (T.cut || 0); j++) { const [x, y] = c(u, v + dir * j); if (rock(x, y)) return j; if (!clear(x, y)) return -1; } return -1; };
      for (const hor of [1, 0]) for (let v = 4; v < (hor ? H : W) - 5; v++) { let n = 0;
        for (let u = 3; u < (hor ? W : H) - 3; u++) { const c = (uu, vv) => (hor ? [uu, vv] : [vv, uu]);
          const ok = clear(...c(u, v)) && clear(...c(u, v + 1)) && bank(c, u, v - 1, -1) >= 0 && bank(c, u, v + 2, 1) >= 0;
          n = ok ? n + 1 : 0; if (n >= T.run) runs.push([hor, u - n + 1, v, n]); } }
      shuffleBy(runs, R);
      const took = [];
      for (const [hor, u0r, v, n] of runs) { if (took.length >= nb) break; const c = (uu, vv) => (hor ? [uu, vv] : [vv, uu]), s0 = ri(...T.span), u0 = u0r + ((n - s0) >> 1), u1 = u0 + s0 - 1;
        if (took.some(([h2, a, b]) => Math.abs(a - u0) < T.apart && Math.abs(b - v) < T.apart)) continue;
        const rift = [], floorTaken = []; let fine = true;
        for (let u = u0; u <= u1; u++) for (const [side, base] of [[-1, v - 1], [1, v + 2]]) { const cut = bank(c, u, base, side), d = ri(...T.reach);
          for (let j = 0; j < cut; j++) floorTaken.push(c(u, base + side * j));
          for (let k = 0; k < d; k++) { const [x, y] = c(u, base + side * (cut + k)); if (at(x, y) !== 0 || arenaWall(x, y) || T.body.stops(x, y)) { if (k < 1) fine = false; break; } rift.push([x, y]); } }
        if (!fine) continue;
        const before = T.body.whole ? cells.slice() : null, cores = rooms.filter((r) => r.type !== 'secret').map((r) => r.cy * W + r.cx), walkedTo = () => narrowTo(cells, W, H, start.cy * W + start.cx, cores).length;
        const lostBefore = before ? walkedTo() : 0;
        rift.push(...floorTaken);
        for (const [x, y] of rift) set(x, y, T.body.cell);
        // (rock one cell thick between the rift and a floor would hang as a strip of masonry: it becomes rift, as by a river)
        for (let pass = 0; pass < 2; pass++) for (const [x0, y0] of rift.slice()) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) { const x = x0 + i, y = y0 + j;
          if (at(x, y) === 0 && !arenaWall(x, y) && !T.body.stops(x, y) && at(x, y - 1) && at(x, y + 1) && at(x, y - 1) !== 4 && at(x, y + 1) !== 4) { set(x, y, T.body.cell); rift.push([x, y]); } }
        // (rock the rift leaves enclosed in the floor, under its relief's `islet` cells, goes into it as well: a block standing between
        // the dark and the hall read as rubble, not as the cave's rock)
        if (T.islet) for (const k of DGX.enclosedRock(cells, W, H, T.islet)) { const x = k % W, y = Math.floor(k / W);
          if (!arenaWall(x, y) && !T.body.stops(x, y)) { set(x, y, T.body.cell); rift.push([x, y]); } }
        const thinBy = ([x0, y0]) => { for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) if (at(x0 + i, y0 + j) === 0 && at(x0 + i, y0 + j - 1) && at(x0 + i, y0 + j + 1)) return true; return false; };
        if (before && (rift.some(thinBy) || walkedTo() > lostBefore)) { before.forEach((was, k) => { cells[k] = was; }); continue; }
        for (const [x, y] of rift) T.body.lay(x, y, hor);
        const deck = []; for (let u = u0; u <= u1; u++) for (const dv of [0, 1]) { const [x, y] = c(u, v + dv); deck.push(y * W + x); deckUsed.push([x, y]); }
        T.body.under(deck); const cr = { kind: 'bridge', cells: deck, axis: hor ? 'x' : 'y', clean: 1, ...T.body.crossing, span: [u0, u1, v], posts: [], rift: 1 };
        const lit = R() < 0.5 ? [] : [R() < 0.5 ? 0 : 1];
        cr.posts = bridgePosts(hor, u0, u1, v, lit);
        crossings.push(cr); took.push([hor, u0, v]); } }
    const secrets = [], onWater = new Set([...wet, ...crossings.flatMap((c) => c.cells)]);
    const secretsWanted = boss && R() < 0.06 ? 0 : Math.min(10, Math.max(1, Math.round((1 + Math.floor(Math.pow(R(), 1.8) * 10)) * (ST.secretK || 1))));
    { const want = secretsWanted, DIRS = [[0, -1, 'u'], [0, 1, 'd'], [-1, 0, 'l'], [1, 0, 'r']];
      const shopRoom = rooms.find((q) => q.type === 'shop') || NO_SHOP;
      const inShop = (x, y) => x >= shopRoom.x - 1 && x <= shopRoom.x + shopRoom.w && y >= shopRoom.y - 1 && y <= shopRoom.y + shopRoom.h;
      const rockAt = (x, y) => x >= 2 && y >= (pl ? 0 : 3) && x <= W - 3 && y <= H - 3 && at(x, y) === 0 && !srcRock.has(y * W + x);
      // a hewn hall's box is rock in its cut corners: a cache dug there stood in the hall's box, and its floor read as a way into the hall
      const inHallBox = (x, y, w, h) => rooms.some((q) => q.form && x < q.x + q.w && x + w > q.x && y < q.y + q.h && y + h > q.y);
      for (let k = 0; k < 8000 && secrets.length < want; k++) {
        // (a plateau's caches are sought only along the wall's foot, the rows a host floor under it can stand on)
        const hx = ri(2, W - 3), hy = pl ? ri(AR.cacheRows + 5, AR.cliff) : ri(3, H - 3), [dx, dy, dir] = DIRS[pl ? 0 : ((v) => (!cave && v < 0.55 ? 0 : Math.min(3, Math.floor((cave ? v : (v - 0.55) / 0.45) * 4))))(R())], px = dy ? 1 : 0, py = dx ? 1 : 0;
        // (depth, lateral) → cell: depth runs from the host floor (0) into the rock, lateral 0–1 is the two-cell-wide opening
        const C = (d, l) => [hx + dx * d + px * l, hy + dy * d + py * l];
        const all = (d0, d1, l0, l1, f) => { for (let d = d0; d <= d1; d++) for (let l = l0; l <= l1; l++) if (!f(...C(d, l))) return false; return true; };
        // a straight stretch of wall with open floor in front of it, clear of the shop; a side passage keeps two cells of rock above and
        // below its fake wall, or, broken, it leaves a one-cell strip of wall hanging over the next floor (TASKS 178)
        // (a cave's walls bend every few cells: there the floor has to be open only before the two-cell opening itself)
        if (!all(-1, 0, cave ? 0 : -1, cave ? 1 : 2, (x, y) => at(x, y) === 1 && !inShop(x, y) && !onWater.has(y * W + x) && !(cave && rooms.some((q) => q.type === 'secret' && x >= q.x - 1 && x <= q.x + q.w && y >= q.y - 1 && y <= q.y + q.h)) && !(boss && x >= exitR.x && x < exitR.x + exitR.w && y >= exitR.y && y < exitR.y + exitR.h)) || !all(-1, 0, -1, 2, (x, y) => !inShop(x, y)) || !all(1, 2, dx ? -2 : -1, dx ? 3 : 2, rockAt)) continue;   // the whole front (below) off the shop: a cave checks only the opening's floor
        const plen = ri(0, 2), dl = ri(3, 5), S = ri(3, 6), l0 = -ri(0, S - 2), d0 = 3 + plen, d1 = d0 + dl - 1;
        if (plen && !all(3, 2 + plen, -2, 3, rockAt)) continue;
        const [ax, ay] = C(d0, l0), [bx, by] = C(d1, l0 + S - 1), rx = Math.min(ax, bx), ry = Math.min(ay, by), rw = Math.abs(bx - ax) + 1, rh = Math.abs(by - ay) + 1;
        let ok = true; for (let y = ry - 3; y <= ry + rh + 1 && ok; y++) for (let x = rx - 2; x <= rx + rw + 1; x++) if (!rockAt(x, y)) { ok = false; break; }
        // a plateau arena's box is mostly rock round its blob: a cache dug beside it would read as a way into it and take a door
        if (plat && boss && rx - 2 <= exitR.x + exitR.w && rx + rw + 2 >= exitR.x && ry - 2 <= exitR.y + exitR.h && ry + rh + 2 >= exitR.y) ok = false;
        // nor in a lake's rock (TASKS 427): it all goes to lava, and a block of dark left standing in it gave the cache away
        if (figHit(rx - 2, ry - 2, rw + 4, rh + 4) || inHallBox(rx, ry, rw, rh)) ok = false;
        // (nor its passage past the fake wall: in a hall's box it read as the hall's way out, kept clear into the cache over its chest)
        if (plen) { const [ux, uy] = C(3, 0), [vx, vy] = C(2 + plen, 1); if (inHallBox(Math.min(ux, vx), Math.min(uy, vy), Math.abs(vx - ux) + 1, Math.abs(vy - uy) + 1)) ok = false; }
        // (never off another cache: its tell's cells took the one cell its chest stands on)
        if ((roomOf(hx, hy) || {}).type === 'secret') ok = false;
        // a plateau's cache is dug up into the top wall (TASKS 425): solid rock over it up to the map's edge, the wall coming down
        // to the plateau there (within AR.cliff rows), so the wall it hides in is the wall the floor has anyway
        // (and the plateau under every column of it and one past each side, or the wall would hang down to it as a block of its own)
        if (pl && ok) { const x0 = Math.min(rx, hx) - 2, x1 = Math.max(rx + rw, hx + 2) + 1; if (hy > AR.cliff) ok = false;
          for (let y = 0; y < hy && ok; y++) for (let x = x0; x <= x1; x++) if (!rockAt(x, y)) { ok = false; break; }
          for (let x = x0 - 1; x <= x1 + 1 && ok; x++) { let y = 1; while (y <= AR.cliff && at(x, y) === 0) y++; if (y > AR.cliff) ok = false; } }
        // (the magma caves' caches are rewards off the way, TASKS 433: the first half of the tries look off it only, and past them one
        // is dug from a plateau the walk crosses, a second only with four off it)
        if (plat && way.has((roomOf(hx, hy) || {}).id)) { const on = secrets.filter((q) => way.has(q.host)).length; if (k < 4000 || (on && 3 * (on + 1) > secrets.length + 1)) ok = false; }
        if (!ok) continue;
        const sr = { x: rx, y: ry, w: rw, h: rh, cx: rx + (rw >> 1), cy: ry + (rh >> 1), type: 'secret', id: rooms.length };
        rooms.push(sr); for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) set(x, y, 1);
        const wall = [], hide = [], front = [];
        for (let d = 1; d <= 2 + plen; d++) for (let l = 0; l <= 1; l++) { const [x, y] = C(d, l); set(x, y, d <= 2 ? 4 : 1); if (d <= 2) wall.push([x, y]); hide.push(y * W + x); }
        for (let d = -1; d <= 0; d++) for (let l = -1; l <= 2; l++) front.push(C(d, l));
        // the contact point: the middle of the opening's edge on the host side
        const ex = dy ? (hx + 1) * TILE : (dx < 0 ? hx : hx + 1) * TILE, ey = dx ? (hy + 1) * TILE : (dy < 0 ? hy : hy + 1) * TILE;
        // how it is hidden: a banner, a bookshelf or a statue in front of it (top walls only, the ones the camera faces),
        // or a mechanism somewhere near (a loose flagstone, a sconce or a lever that pulls down) that sinks it
        const kind = pick(dir === 'u' && !cave ? ['banner', 'banner', 'shelf', 'shelf', 'statue', 'statue', 'lever', 'lever'] : ['lever']);
        secrets.push({ room: sr.id, dir, dx, dy, x: ex, y: ey, wall, hide, front, open: 0, kind, host: (roomOf(hx, hy) || {}).id }); }
      // a cache inside a cache (TASKS 1692): rarely a second one dug on from the far wall of a first, deep enough that it stands free of the front rows
      const Nr = mul32(seed ^ 0x1671); if (!cave && !pl && Nr() < 0.14) for (const q0 of secrets.slice()) { const r0 = rooms[q0.room], [dx, dy, dir] = [q0.dx, q0.dy, q0.dir], px = dy ? 1 : 0, py = dx ? 1 : 0, dep0 = dy ? r0.h : r0.w, wid0 = dy ? r0.w : r0.h; if (dep0 < 4 || wid0 < 5) continue;
        const far = dx < 0 ? r0.x : dx > 0 ? r0.x + r0.w - 1 : dy < 0 ? r0.y : r0.y + r0.h - 1, u0 = dy ? r0.x : r0.y, fit = [];
        for (let u = u0 + 1; u + 2 <= u0 + wid0 - 2; u++) { const hx = dy ? u : far, hy = dy ? far : u, C = (d, l) => [hx + dx * d + px * l, hy + dy * d + py * l];
          const box = (d0, d1, l0, l1) => { for (let d = d0; d <= d1; d++) for (let l = l0; l <= l1; l++) if (!rockAt(...C(d, l))) return false; return true; };
          const D2 = 3, S2 = 3, lo = -Math.floor(Nr() * 2), d02 = 3, d12 = d02 + D2 - 1; if (!box(1, d12 + 2, -2, 3) || !box(d02, d12, lo, lo + S2 - 1)) continue;
          const [ax, ay] = C(d02, lo), [bx, by] = C(d12, lo + S2 - 1), cache = [Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax) + 1, Math.abs(by - ay) + 1];
          if (!inHallBox(...cache)) fit.push([hx, hy, ...cache]); }
        if (!fit.length) continue; const [hx, hy, rx, ry, rw, rh] = fit[Math.floor(Nr() * fit.length)], C = (d, l) => [hx + dx * d + px * l, hy + dy * d + py * l], sr = { x: rx, y: ry, w: rw, h: rh, cx: rx + (rw >> 1), cy: ry + (rh >> 1), type: 'secret', id: rooms.length, inner: 1 };
        rooms.push(sr); for (let y = ry; y < ry + rh; y++) for (let x = rx; x < rx + rw; x++) set(x, y, 1);
        const wall = [], hide = [], front = [];
        for (let d = 1; d <= 2; d++) for (let l = 0; l <= 1; l++) { const [x, y] = C(d, l); set(x, y, 4); wall.push([x, y]); hide.push(y * W + x); }
        for (let d = -1; d <= 0; d++) for (let l = -1; l <= 2; l++) front.push(C(d, l));
        const ex = dy ? (hx + 1) * TILE : (dx < 0 ? hx : hx + 1) * TILE, ey = dx ? (hy + 1) * TILE : (dy < 0 ? hy : hy + 1) * TILE;
        secrets.push({ room: sr.id, dir, dx, dy, x: ex, y: ey, wall, hide, front, open: 0, kind: dir === 'u' ? 'banner' : 'lever', host: q0.room, parent: secrets.indexOf(q0), inner: 1 }); break; } }
    // the arena's lake (TASKS 413), dug once the floor's shape and roles are set: an ellipse of rock in the ring's middle that the
    // a chapter opens on its lava (TASKS 1187): a pool cut from the rock beside the start room, in the first frame's view
      if (!boss && biome === 'magma' && (runFloor === 1 || (D.RUNS[opts.mode || 'campaign'].chapters || []).some((c) => c.from === runFloor))) { const Fp = mul32(seed ^ 0x1187), N4 = [1, -1, W, -W], floorBy = (k) => N4.some((o) => at(k % W + (o === 1 ? 1 : o === -1 ? -1 : 0), Math.floor(k / W) + (o === W ? 1 : o === -W ? -1 : 0)) === 1), inMap = (x, y) => x > 2 && y > 2 && x < W - 3 && y < H - 3, seeds = [], ax = start.cx, ay = opts.town ? start.y + 1 : start.cy, stairsWall = (x, y) => !!opts.town && y < start.y && Math.abs(x - start.cx) <= 4;
        for (let y = ay - 6; y <= ay + 6; y++) for (let x = ax - 11; x <= ax + 11; x++) { const d = Math.max(Math.abs(x - ax), Math.abs(y - ay)); if (d >= 3 && inMap(x, y) && at(x, y) === 0 && !stairsWall(x, y) && floorBy(y * W + x)) seeds.push([(y > ay ? 0 : 3) + Math.abs(d - 5) + Fp() * 0.5 + ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const u = x + a, v = y + b; return at(u, v) === 1 && u >= start.x && u < start.x + start.w && v >= start.y && v < start.y + start.h; }) ? 0 : 8), y * W + x]); }
        seeds.sort((a, b) => a[0] - b[0]);
        if (seeds.length) { const got = [seeds[0][1]], has = new Set(got); for (let i = 0; i < got.length && got.length < 14; i++) for (const o of N4) { const n = got[i] + o, x = n % W, y = Math.floor(n / W); if (!has.has(n) && inMap(x, y) && at(x, y) === 0 && !stairsWall(x, y) && Math.max(Math.abs(x - ax), Math.abs(y - ay)) <= 8 && got.length < 14) { has.add(n); got.push(n); } }
          for (const k of got) set(k % W, Math.floor(k / W), 3);
          // (a sliver of rock left between the pool and the floor is taken with it: selfCheck allows no one-cell walls)
          for (let pass = 0; pass < 4; pass++) for (const k of got.slice()) for (const o of N4) { const n = k + o, x = n % W, y = Math.floor(n / W), open = (u, v) => at(u, v) !== 0; if (at(x, y) === 0 && inMap(x, y) && ((open(x - 1, y) && open(x + 1, y)) || (open(x, y - 1) && open(x, y + 1)))) { set(x, y, 3); got.push(n); } } } }
    // lava fills (platLava), a few basalt columns left standing in it and a row of slabs over it the short way
    const arenaLake = new Set(), arenaSlabs = [];
    if (plat && boss) { const r = rooms[0], L = AR.arena, cx = r.cx + 0.5, cy = r.cy + 0.5;
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (Math.hypot((x + 0.5 - cx) / L.lake[0], (y + 0.5 - cy) / L.lake[1]) < 1) { const k = y * W + x; cells[k] = 0; keep.delete(k); arenaLake.add(k); }
      for (let y = r.y; y < r.y + r.h; y++) for (const x of [r.cx, r.cx + 1]) { const k = y * W + x; if (arenaLake.has(k)) arenaSlabs.push(k); } }
    if (plat && !platLava()) return null;
    // a lava crossing the walk can't go round gets a second row of slabs over the same lava `off` cells and more off it (TASKS 1722:
    // on the cave and terrace floors 97–99 % of the walk's crossings stood alone, 11 terrace floors of 15 without a way round any),
    // never on a crust (one by them goes back to lava), by a source or a secret; the walk to the stairs keeps its least and `keep` of its length
    if (plat && !boss && (ftype === 'terrace' || ftype === 'cave' || ftype === 'plain')) { const A = AR.lava.alt, D4 = [1, -1, W, -W], s0 = start.cy * W + start.cx, e0 = exitR.cy * W + exitR.cx;
      const reach = (from, ban) => { const d = new Int32Array(W * H).fill(-1), q = [from]; d[from] = 0;
        for (let i = 0; i < q.length; i++) for (const o of D4) { const n = q[i] + o; if (d[n] < 0 && cells[n] === 1 && !ban.has(n)) { d[n] = d[q[i]] + 1; q.push(n); } } return d; };
      const reachTo = (from, ban, to) => { const d = new Int32Array(W * H).fill(-1), q = [from]; d[from] = 0;
        for (let i = 0; i < q.length && d[to] < 0; i++) for (const o of D4) { const n = q[i] + o; if (d[n] < 0 && cells[n] === 1 && !ban.has(n)) { d[n] = d[q[i]] + 1; q.push(n); } } return d[to]; };
      const under = new Set(lavaUnder), cr = new Set(crust), bad = new Set();
      for (const f of lavaFeatures) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) bad.add(f.cell + j * W + i);
      for (const r of rooms) if (r.type === 'secret') for (let y = r.y - 2; y < r.y + r.h + 2; y++) for (let x = r.x - 2; x < r.x + r.w + 2; x++) bad.add(y * W + x);
      // (nor beside another crossing, TASKS 1922: its own lava would be decked over)
      const lane = (k) => cells[k] === 3 && !under.has(k) && !bad.has(k) && !cr.has(k) && !nearX.has(k);
      let nearX = new Set();
      const len0 = reach(s0, new Set())[e0]; let alts = 0;
      // a terrace's walk is one serpentine, every crossing on it a cut and any straight second row of slabs a shortcut past the walk's
      // least (TASKS 1939: no terrace floor of 36 took one): its way round bends, slabs two cells wide down into the lava beside the
      // crossing, along and back up, `ring` cells and more off it, touching no floor but its two ends and no rock (beside rock its
      // straight legs ran as the ruled walls selfCheck forbids)
      const bend = (B, ban, ds, de) => { const Bd = A.bend, cheb = new Int32Array(W * H).fill(-1), cq = [...new Set(B.cells)];
        for (const k of cq) cheb[k] = 0;
        for (let i = 0; i < cq.length; i++) { const k = cq[i], x = k % W, y = Math.floor(k / W); for (let j = -1; j <= 1; j++) for (let u = -1; u <= 1; u++) { const nx = x + u, ny = y + j, n = ny * W + nx; if (nx >= 0 && ny >= 0 && nx < W && ny < H && cheb[n] < 0) { cheb[n] = cheb[k] + 1; cq.push(n); } } }
        const blk = (k) => [k, k + 1, k + W, k + W + 1];
        // (an islet's thin crust, its one way, stays: a bend over it left the hoard out of reach)
        const isl = new Set(thin.flatMap((k) => [0, 1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1].map((o) => k + o)));
        // (its mouths within `reach` steps of the crossing's two ends: from anywhere, the nearest bend joined two rows, a shortcut)
        const near = (d) => { const o = new Int32Array(W * H).fill(-1), q = []; for (const b of B.cells) for (const s of D4) if (cells[b + s] === 1 && d[b + s] >= 0 && o[b + s] < 0) { o[b + s] = 0; q.push(b + s); }
          for (let i = 0; i < q.length; i++) for (const s of D4) { const n = q[i] + s; if (o[n] < 0 && cells[n] === 1 && d[n] >= 0 && !ban.has(n)) { o[n] = o[q[i]] + 1; q.push(n); } } return o; };
        const nA = near(ds), nZ = near(de), inR = (o, n) => o[n] >= 0 && o[n] <= Bd.reach;
        const sideC = new Int8Array(W * H).fill(-1), side = (k) => { if (sideC[k] >= 0) return sideC[k]; let a = 0; for (const q of blk(k)) for (const o of D4) { const n = q + o; if (cells[n] !== 1 || blk(k).includes(n)) continue; a |= ds[n] >= 0 ? (inR(nA, n) ? 1 : 4) : de[n] >= 0 ? (inR(nZ, n) ? 2 : 4) : 4; } return (sideC[k] = a); };
        const okC = new Int32Array(W * H).fill(-2), okAt = (k) => { if (okC[k] > -2) return okC[k]; const ok = blk(k).every((q) => (lane(q) || cr.has(q) && cells[q] === 3 && !under.has(q) && !bad.has(q) && !nearX.has(q)) && !isl.has(q) && D4.every((o) => cells[q + o] !== 0)) && !(side(k) & 4) && (side(k) & 3) !== 3;
          return (okC[k] = ok ? Math.min(...blk(k).map((q) => cheb[q])) : -1); };
        let got = null; for (let rad = Bd.ring[0]; rad <= Bd.ring[1]; rad += 2) { const okB = (k) => okAt(k) >= rad;
          const from = new Int32Array(W * H).fill(-2), dist = new Int32Array(W * H), q = [], ends = []; for (let k = W * 3; k < W * (H - 4); k++) if (k % W > 2 && k % W < W - 4 && okB(k) && side(k) & 1) { from[k] = -1; q.push(k); }
          for (let i = 0; i < q.length; i++) { const k = q[i]; if (side(k) & 2) { ends.push(k); continue; }
            for (const o of D4) { const n = k + o; if (from[n] === -2 && n % W > 2 && n % W < W - 4 && okB(n)) { from[n] = k; dist[n] = dist[k] + 1; q.push(n); } } }
          // (every mouth on the far side, the longest first: the nearest made the way round +10 at most)
          for (const end of ends.filter((k) => dist[k] < Bd.len).sort((p, r) => dist[r] - dist[p]).slice(0, Bd.tries)) {
            const path = []; for (let k = end; k >= 0; k = from[k]) path.push(k);
            const deck = [...new Set(path.flatMap(blk))]; for (const k of deck) cells[k] = 1; const n = reachTo(s0, new Set(), e0), nb = reachTo(s0, ban, e0);
            for (const k of deck) cells[k] = 3; if (n < Math.max(far ? pathMin : 0, A.keep * len0) || nb < n + Bd.more) continue;
            if (!got || got.r < Bd.round && nb - n > got.r) got = { path, deck, r: nb - n }; if (got.r >= Bd.round) break; }
          if (got && got.r >= Bd.round) break; }
        if (!got) return false; const { path, deck } = got; for (const k of deck) cells[k] = 1;
        lavaUnder.push(...deck); for (const k of deck) under.add(k);
        // (a crust on or by it, a corner too, goes back to lava: it would join the slabs to a bank)
        for (let i = crust.length - 1; i >= 0; i--) if ([0, 1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1].some((o) => deck.includes(crust[i] + o))) { cr.delete(crust[i]); crust.splice(i, 1); }
        const hz = path.slice(1).map((k, j) => Math.abs(k - path[j]) === 1);
        for (let j = 0; j < hz.length; ) { let j2 = j; while (j2 + 1 < hz.length && hz[j2 + 1] === hz[j]) j2++;
          const hor = hz[j], cs = [...new Set(path.slice(j ? j + 1 : 0, j2 + 2).flatMap(blk))], U = (k) => (hor ? k % W : Math.floor(k / W)), V = (k) => (hor ? Math.floor(k / W) : k % W);
          crossings.push({ kind: 'slabs', cells: cs, axis: hor ? 'x' : 'y', clean: 1, lava: 1, alt: 1, bend: 1, of: B.cells[0], span: [Math.min(...cs.map(U)), Math.max(...cs.map(U)), Math.min(...cs.map(V))] }); j = j2 + 1; }
        return true; };
      const done = new Set();
      for (const B of crossings.filter((c) => c.lava && !c.chasm)) { if (alts >= (ftype === 'terrace' && A.bend ? A.bend.max : A.max) || len0 < 0) break; const ban = new Set(B.cells), ds = reach(s0, ban); if (ds[e0] >= 0) continue;
        nearX = new Set(crossings.flatMap((c) => c.cells.flatMap((q) => [q, q + 1, q - 1, q + W, q - W])));
        const de = reach(e0, ban), cand = [], offB = (x, y) => B.cells.every((k) => Math.max(Math.abs(k % W - x), Math.abs(Math.floor(k / W) - y)) >= A.off);
        for (let y = 3; y < H - 3; y++) for (let x = 3; x < W - 3; x++) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const px = dx ? 0 : 1, py = dx ? 1 : 0, side = py * W + px;
          if (ds[y * W + x] < 0 || ds[y * W + x + side] < 0) continue; const deck = []; let u = 1, ok = true;
          for (; u <= A.len[1] + 1; u++) { const a = (y + dy * u) * W + x + dx * u, b = a + side;
            if (cells[a] === 1 && cells[b] === 1) break;
            // (lava or rock on both flanks: a row of slabs hugging a bank reads as no crossing)
            if (!lane(a) || !lane(b) || cells[a - side] === 1 || cells[b + side] === 1 || !offB(x + dx * u, y + dy * u)) { ok = false; break; } deck.push(a, b); }
          const f0 = (y + dy * u) * W + x + dx * u;
          if (!ok || u > A.len[1] + 1 || u - 1 < A.len[0] || de[f0] < 0 || de[f0 + side] < 0 || ds[f0] >= 0) continue;
          cand.push({ deck, hor: dx !== 0, d: Math.min(...B.cells.map((k) => Math.abs(k % W - x) + Math.abs(Math.floor(k / W) - y))) }); }
        // (a way round at least `wide` cells off first, the nearest such; one beside the first, over the same channel, only failing it)
        const far2 = (c) => (c.d >= A.wide ? 0 : 1); cand.sort((p, q) => far2(p) - far2(q) || p.d - q.d || p.deck.length - q.deck.length);
        for (const c of cand.slice(0, 120)) { for (const k of c.deck) cells[k] = 1; const n = reachTo(s0, new Set(), e0);
          if (n < Math.max(far ? pathMin : 0, A.keep * len0) || reachTo(s0, ban, e0) < n + A.more) { for (const k of c.deck) cells[k] = 3; continue; }
          const U = (k) => (c.hor ? k % W : Math.floor(k / W)), V = (k) => (c.hor ? Math.floor(k / W) : k % W);
          lavaUnder.push(...c.deck); for (const k of c.deck) under.add(k);
          // (a crust by the slabs would have floor on two sides: it goes back to lava)
          for (let i = crust.length - 1; i >= 0; i--) if (D4.some((o) => under.has(crust[i] + o) && c.deck.includes(crust[i] + o))) { cr.delete(crust[i]); crust.splice(i, 1); }
          crossings.push({ kind: 'slabs', cells: c.deck, axis: c.hor ? 'x' : 'y', clean: 1, lava: 1, alt: 1, of: B.cells[0], span: [Math.min(...c.deck.map(U)), Math.max(...c.deck.map(U)), Math.min(...c.deck.map(V))] }); alts++; done.add(B); break; }
        if (!done.has(B) && ftype === 'terrace' && A.bend && bend(B, ban, ds, de)) alts++; }
      // a cave's stream crosses a tunnel wall to wall, no lava beside it for slabs (TASKS 1726): a dry tunnel through the rock round
      // the crossing instead, from the tunnel `off` cells before it to the one past it, `len` cells at most, its cells three of rock
      // off any floor but at its two mouths, by no secret; the walk keeps its length
      if (ftype === 'cave' && A.dry) { const Dr = A.dry, D8 = [1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]; let dug = 0;
        for (const q of secrets) for (const [x, y] of q.front.concat(q.wall)) for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) bad.add((y + j) * W + x + i);
        for (const B of crossings.filter((c) => c.lava)) { if (dug >= Dr.max || len0 < 0) break; const ban = new Set(B.cells), ds = reach(s0, ban); if (ds[e0] >= 0) continue; const de = reach(e0, ban);
          const F = new Int32Array(W * H).fill(-1), fq = []; for (let k = 0; k < W * H; k++) if (cells[k] !== 0) { F[k] = 0; fq.push(k); }
          for (let i = 0; i < fq.length; i++) for (const o of D8) { const m2 = fq[i] + o; if (m2 >= 0 && m2 < W * H && F[m2] < 0) { F[m2] = F[fq[i]] + 1; fq.push(m2); } }
          const cheb = (k) => Math.min(...B.cells.map((b) => Math.max(Math.abs(b % W - k % W), Math.abs(Math.floor(b / W) - Math.floor(k / W)))));
          // (TASKS 1922: the nearest tunnel was often a shortcut the walk would take, or a step longer than the way over: it is sought
          // again `ring` cells further off the crossing each time, mouths and all, so the way round grows long instead of failing)
          const tryRing = (rad) => {
          const mouth = (d) => { const z = new Uint8Array(W * H); for (let k = 0; k < W * H; k++) { if (cells[k] !== 1 || under.has(k) || d[k] < 0) continue; const c = cheb(k); if (c < Math.max(Dr.off[0], rad) || c > Dr.off[1] + rad) continue;
            for (let j = -3; j <= 3; j++) for (let i = -3; i <= 3; i++) { const n2 = k + j * W + i; if (n2 >= 0 && n2 < W * H && cells[n2] === 0) z[n2] = 1; } } return z; };
          const zN = mouth(ds), zF = mouth(de), from = new Int32Array(W * H).fill(-2), bq = [];
          const ok = (k) => { const x = k % W, y = Math.floor(k / W); return x > 2 && y > 3 && x < W - 4 && y < H - 4 && cells[k] === 0 && !bad.has(k) && (F[k] >= 4 || zN[k] || zF[k]) && cheb(k) >= rad; };
          for (let k = 0; k < W * H; k++) if (zN[k] && F[k] === 1 && ok(k) && D4.some((o) => cells[k + o] === 1 && ds[k + o] >= 0)) { from[k] = -1; bq.push(k); }
          let end = -1; for (let i = 0; i < bq.length && end < 0; i++) { const k = bq[i];
            if (zF[k] && D4.some((o) => cells[k + o] === 1 && de[k + o] >= 0)) { end = k; break; }
            for (const o of D4) { const n2 = k + o; if (from[n2] === -2 && ok(n2)) { from[n2] = k; bq.push(n2); } } }
          if (end < 0) return 0; const path = []; for (let k = end; k >= 0; k = from[k]) path.push(k); if (path.length > Dr.len) return 0;
          // (two cells wide with a bulge every third cell, sides by turns: dug straight, its walls ran as the ruled runs selfCheck forbids)
          const dig = new Set(), bulge = [], c0 = cells.slice(); path.forEach((k, i) => { const p = Math.abs((path[i + 1] ?? path[i - 1] ?? k + 1) - k) === 1 ? W : 1;
            for (const o of [0, 1, W, W + 1]) if (cells[k + o] === 0 && !bad.has(k + o)) dig.add(k + o);
            if (i % 3 === 1) { const o = (i % 6 === 1 ? -1 : 2) * p; if (cells[k + o] === 0 && !bad.has(k + o)) { dig.add(k + o); bulge.push([i, k + o]); } } });
          for (const k of dig) cells[k] = 1; tidy();
          // (a run of wall still straight by it, at a mouth mostly, gets a niche in its middle, as the serpent's pools do)
          const nearDig = (x, y) => [...dig].some((k) => Math.abs(k % W - x) <= 2 && Math.abs(Math.floor(k / W) - y) <= 2);
          for (let pass = 0; pass < 6; pass++) { const runs = straightRuns(cells, W, H, shopCorner).filter((r) => nearDig(r.x + r.dx * (r.n >> 1), r.y + r.dy * (r.n >> 1))); if (!runs.length) break;
            for (const r of runs) { const x = r.x + r.dx * (r.n >> 1) + r.nx, y = r.y + r.dy * (r.n >> 1) + r.ny; if (!bad.has(y * W + x) && cells[y * W + x] === 0) cells[y * W + x] = 1; } tidy(); }
          const straight = straightRuns(cells, W, H, shopCorner).some((r) => nearDig(r.x + r.dx * (r.n >> 1), r.y + r.dy * (r.n >> 1)));
          const n = reach(s0, new Set())[e0];
          // (and longer than the way over by `more`: no longer, the walk left the lava for it on 13 floors of 30)
          const nB = reach(s0, ban)[e0]; if (straight || n < len0 || nB < 0 || nB < n + Dr.more) { for (let k = 0; k < W * H; k++) cells[k] = c0[k]; return 0; }
          // (a way round `pay` cells longer and more pays a chest half way along it, TASKS 1922: the gate's own pays nothing, decision 1723)
          if (nB - n >= Dr.pay) { const mid = bulge.filter(([, k]) => cells[k] === 1).sort((p, q) => Math.abs(p[0] - path.length / 2) - Math.abs(q[0] - path.length / 2))[0]; if (mid) dryPay.push(mid[1]); }
          return 1; };
          for (let rad = 0; rad <= Dr.ring * 3; rad += Dr.ring) if (tryRing(rad)) { dug++; break; } } } }
    // (the way again over the lava's crossings: a lake's slabs and a river's fords bring its islands on to it)
    if (plat) way = wayRooms(cells, W, H, rooms, start.cy * W + start.cx, exitR.cy * W + exitR.cx);
    const secretFront = new Set(secrets.flatMap((q) => q.front.concat(q.wall).map(([x, y]) => y * W + x)));
    if (!D.BIOMES[biome].lava && !(last && boss) && !cave) {
      // (a stream runs down from a room's top wall the length of its box: a shaped room's wings and pit leave it neither; a hewn
      // hall's top wall is where its box's top row is floor, and a hall the floor's water has a pool in takes none)
      const holdsWater = (r) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (wet.has(y * W + x) || at(x, y) === 6) return true; return false; };
      const fromTopWall = (r, x, w) => !r.form || Array.from({ length: w }, (_, i) => at(x + i, r.y)).every((c) => c === 1);
      const plain = (r) => !r.pit && !r.wings && !r.tier && !(hewn && holdsWater(r)), candidates = rooms.filter((r) => r.type === 'combat' && plain(r) && !r.trap && !secrets.some((q) => q.front.some(([x, y]) => roomOf(x, y) === r)));
      shuffleBy(candidates, waterRng);
      let n = 0;
      for (const r of candidates.concat(rooms.filter((q) => q.type === 'combat' && plain(q) && !candidates.includes(q) && !secrets.some((s) => s.front.some(([x, y]) => roomOf(x, y) === q))))) {
        if (n >= 2 * (FM.water || 1)) continue;
        const w = wi(1, 3), xs = [];
        for (let x = r.x + 2; x + w <= r.x + r.w - 2; x++) if (Array.from({ length: w + 2 }, (_, i) => x + i - 1).every((cx) => at(cx, r.y - 1) === 0 && !isDoor(cx, r.y) && !secretFront.has(r.y * W + cx)) && fromTopWall(r, x, w)) xs.push(x);
        if (!xs.length) continue;
        const startX = xs[wi(0, xs.length - 1)], path = [], bridge = [], fordY = r.y + Math.floor(r.h / 2); let x = startX;
        for (let y = r.y; y < r.y + r.h; y++) {
          if (w > 1 && y > r.y + 1 && y < r.y + r.h - 2 && waterRng() < 0.35) x = Math.max(r.x + 1, Math.min(r.x + r.w - w - 1, x + wi(-1, 1)));
          for (let i = 0; i < w; i++) { const k = y * W + x + i; if (at(x + i, y) !== 1 || secretFront.has(k)) continue;
            path.push(k); if (y === fordY || y === fordY + 1) bridge.push(k); else addWater(k, 1); }
        }
        if (path.length < r.h) continue;
        for (const k of bridge) waterBridges.push(k);
        const source = { x: (startX + w / 2) * TILE, y: r.y * TILE + 20 }, last = path[path.length - 1 - Math.floor(w / 2)];
        waterFeatures.push({ kind: n === 0 ? 'fountain' : 'stream', room: r.id, x: source.x, y: source.y, width: w, cells: path,
          source: path[0], drain: last, bridge }); n++;
      }
    }
    // ---- doors (TASKS 77, 78): a room whose every way in is a clean two-cell mouth in a straight wall may get a door in each, on
    // the first corridor cells past its edge, so the room stays unseen until one opens. One such room a floor may be locked, but
    // only one the floor can do without: shutting it cuts nothing else off, and its key or lever lies on this side (placed below,
    // once the rooms are furnished) ----
    const doors = [], locks = [];
    if (!cave) { const inAny = (x, y) => rooms.some((q) => inRm(q, x, y));
      const busy = new Set(water); for (const sc of secrets) for (const [x, y] of sc.front.concat(sc.wall)) busy.add(y * W + x);
      // (a hewn hall's box is partly rock: a corridor past its rock is no way in; a hall set against it and open to it by a mouth is,
      // and one no door shuts)
      const pastBox = (r, x, y) => (hewn ? !inRm(r, x, y) : !inAny(x, y));
      const doorsOf = (r) => { const ms = [], left = new Set(), out = [];
        for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) for (const [dx, dy, dir] of [[0, -1, 'u'], [0, 1, 'd'], [-1, 0, 'l'], [1, 0, 'r']]) {
          const ox = x + dx, oy = y + dy; if (at(ox, oy) === 1 && pastBox(r, ox, oy) && (!r.form || at(x, y) === 1)) { ms.push([ox, oy, dir, dx, dy]); left.add(oy * W + ox); } }
        // cells come in wall order, so each pair is met at its first cell: two side by side, rock either side, the corridor going on
        // straight past them, and rock beside its first cell past the door where the open leaf rests
        for (const [x, y, dir, dx, dy] of ms) { if (!left.has(y * W + x)) continue; if (!look.doorSides.includes(dir)) return null; const ax = dy ? 1 : 0, ay = dx ? 1 : 0, x2 = x + ax, y2 = y + ay;
          if (!left.has(y2 * W + x2) || at(x - ax, y - ay) !== 0 || at(x + 2 * ax, y + 2 * ay) !== 0 || at(x - ax + dx, y - ay + dy) !== 0) return null;
          for (const [px, py] of [[x, y], [x2, y2]]) if (at(px + dx, py + dy) !== 1 || inAny(px + dx, py + dy) || busy.has(py * W + px) || busy.has((py + dy) * W + px + dx)) return null;
          left.delete(y * W + x); left.delete(y2 * W + x2);
          out.push({ room: r.id, dir, cells: [[x, y], [x2, y2]], x: dy ? x2 * TILE : (dx < 0 ? r.x : r.x + r.w) * TILE, y: dx ? y2 * TILE : (dy < 0 ? r.y : r.y + r.h) * TILE, lock: -1, open: 0 }); }
        // two doors in one wall stand far enough apart for their arches
        if (out.some((d, i) => out.some((o, j) => j > i && o.dir === d.dir && Math.abs(o.x - d.x) + Math.abs(o.y - d.y) < 4 * TILE))) return null;
        return out.length ? out : null; };
      // no two doors share a corridor: back to back they would read as one wall of planks
      const clash = (ds) => ds.some((d) => d.cells.some(([x, y]) => doors.some((o) => o.cells.some(([ox, oy]) => Math.abs(ox - x) <= 2 && Math.abs(oy - y) <= 2))));
      // (a shaped room, TASKS 374, has ways in on its wings as well as its core: no doors, so no lock it leaks past)
      const cand = rooms.filter((r) => ['combat', 'shrine', 'exit'].includes(r.type) && !r.wings).map((r) => [r, doorsOf(r)]).filter(([, ds]) => ds);
      shuffleBy(cand, R);
      const flood = (shut) => { const seen = new Uint8Array(W * H), st = [start.cy * W + start.cx]; seen[st[0]] = 1;
        while (st.length) { const k = st.pop(); for (const d of [1, -1, W, -W]) { const n = k + d; if (!seen[n] && cells[n] === 1 && !shut.has(n)) { seen[n] = 1; st.push(n); } } } return seen; };
      const all = flood(new Set());
      const spare = (r, ds) => { const shut = new Set(ds.flatMap((d) => d.cells.map(([x, y]) => y * W + x))), got = flood(shut);
        for (let k = 0; k < W * H; k++) { const x = k % W, y = Math.floor(k / W); if (all[k] && !got[k] && !shut.has(k) && !(x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h)) return false; } return true; };
      if (R() < (depth === 1 ? 0.5 : 0.8)) { const lk = cand.filter(([r, ds]) => r.type !== 'exit' && spare(r, ds))[0];
        if (lk) { for (const d of lk[1]) { d.lock = 0; doors.push(d); } locks.push({ room: lk[0].id, kind: '', open: 0 }); lk[0].locked = lk[0].doors = 1; if (lk[0].w >= 8 && R() < 0.35) lk[0].trap = 1; } }
      let n = 0; const want = ri(1, 3) + (depth >= 4 ? 1 : 0);
      for (const [r, ds] of cand) { if (n >= want) break; if (r.locked || clash(ds)) continue; r.doors = 1; doors.push(...ds); n++; } }
    if (boss) {
      const key = (x, y) => y * W + x;
      const inR = (x, y) => x >= exitR.x && x < exitR.x + exitR.w && y >= exitR.y && y < exitR.y + exitR.h;
      const mouths = new Map();
      for (let y = exitR.y; y < exitR.y + exitR.h; y++) for (let x = exitR.x; x < exitR.x + exitR.w; x++) for (const [dx, dy, dir] of [[0, -1, 'u'], [0, 1, 'd'], [-1, 0, 'l'], [1, 0, 'r']]) {
        // (a hewn hall's box is partly rock: floor past its rock is no way in)
        const ox = x + dx, oy = y + dy; if (!inR(ox, oy) && at(ox, oy) === 1 && (!hewn || at(x, y) === 1)) mouths.set(key(ox, oy), { x: ox, y: oy, dir });
      }
      for (const p of mouths.values()) {
        const side = p.dir === 'l' || p.dir === 'r', mate = mouths.get(key(p.x + (side ? 0 : 1), p.y + (side ? 1 : 0)));
        if (p.used) continue; p.used = 1; const cs = [[p.x, p.y]];
        if (mate && !mate.used && mate.dir === p.dir) { mate.used = 1; cs.push([mate.x, mate.y]); }
        doors.push({ room: exitR.id, arena: 1, dir: p.dir, cells: cs, x: side ? (p.dir === 'l' ? exitR.x : exitR.x + exitR.w) * TILE : (p.x + cs.length / 2) * TILE,
          y: side ? (p.y + cs.length / 2) * TILE : (p.dir === 'u' ? exitR.y : exitR.y + exitR.h) * TILE, lock: -1, open: 1 });
        { const A = doors[doors.length - 1], twin = doors.find((d) => d.lock >= 0 && Math.hypot(d.x - A.x, d.y - A.y) < 70); if (twin) A.twin = 1; }
      }
      exitR.doors = 1;
      // a way into the arena wider than one door (a broad corridor, a room flush with it) takes a row of leaves side by side, read as
      // one doubled door (TASKS 355): such a floor is rolled again, as one with two plain doors that close (above); not in a cave, whose
      // arena edge is ragged rock (its leaves are a task of their own)
      const ad = doors.filter((d) => d.arena);
      if (strict && !cave && ad.some((d, i) => ad.some((o, j) => j > i && o.dir === d.dir && Math.abs(o.x - d.x) + Math.abs(o.y - d.y) < 4 * TILE))) return null;
      // (nor one with a way in through a wall its look stands no door in)
      if (!lastTry && ad.some((d) => !look.doorSides.includes(d.dir))) return null;
    }
    // a bridge over lava with an end that reaches no floor (a lava cave's water crossing whose shallows turned to lava, a deck run into
    // the rock) is a pier to nowhere: it goes back to lava unless the floor it touches would fall apart without it
    if (!opts.legacyBridges) dropDeadEndBridges(GF, crossings, lavaUnder, lava, start);
    // the magma caves' halls (TASKS 434, data.js MAGMA_HALLS): the big plateaus off the way to the stairs, dead ends first, each a
    // kind its floor's roster has, no kind twice; their own stream, so the rest of the floor is laid out as before
    const HL = D.MAGMA_HALLS, circles = [];
    if (plat && !boss && HL) { const Hr = mul32(seed ^ 0x434a), have = D.rosterAt(biome, Math.min(ST.n, floor + ST.early)), rank = (r) => (way.has(r.id) ? 2 : 0) + (deadEnd(r) ? 0 : 1);
      const cand = rooms.filter((r) => r.type === 'combat' && !r.pocket && !r.isle && !r.branch && r.kind !== 'ledge' && r.kind !== 'ridge' && r.w * r.h >= HL.area);
      shuffleBy(cand, Hr); cand.sort((a, b) => rank(a) - rank(b));
      // (a kind marked `early` comes on the 1st floor before its monster does, with the floor's own pack, TASKS 488: the prison alone
      // could, and was there in 30 runs of 30)
      let n = HL.n[0] + (Hr() < HL.two ? 1 : 0); const kinds = Object.entries(HL.kinds).filter(([, K]) => have.includes(K.need) || (floor === 1 && K.early)), took = new Set();
      for (const r of cand) { if (n <= 0 || !kinds.length) break; const pk = kinds.filter(([k]) => !took.has(k) && !(HL.kinds[k].pay.bless && Math.max(Math.abs(r.cx - exitR.cx), Math.abs(r.cy - exitR.cy)) < HL.blessOff)); if (!pk.length) continue;
        let roll = Hr() * pk.reduce((a, [, K]) => a + K.w, 0), pick = pk[0][0]; for (const [k, K] of pk) if ((roll -= K.w) < 0) { pick = k; break; } r.hall = pick; took.add(pick); n--; } }
    Object.assign(GF, {
      HL, chasmUnder, circles, cliff, crossings, crust, deadEnd, deckUsed, doors, dryPay, exitR, floodCells, flow, lakeWay, lava, lavaBodies,
      lavaFeatures, lavaUnder, ledges, locks, merchant, pathMin, pits, riverWay, roomOf, secrets, secretsWanted, serpentPools, shopR,
      start, stepHold, streams, thin, tierDecor, wander, water, waterBridges, waterFeatures, waterFlow, way, wet });
  };
})(typeof window !== 'undefined' ? window : globalThis);
