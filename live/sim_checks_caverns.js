// live/sim_checks_caverns.js — selfCheck's part for the floors of caves (a hewn look's `cavern`, dungeon_caverns.js): over the floors
// checked, each look's floors keep the shape its cavern's `shape` asks for (the halls' share of the floor, the median width, the
// corridors' share, the straight edge within its band, the water and the crossings a floor, its big halls no fewer than the cavern's
// least), and read as one cave, not a cluster of rooms: few pieces of wide floor, the biggest holding its share of the floor, halls of
// several forms and of sizes far apart. Every floor is laid on its cavern's map size, and every floor has no rock enclosed in it, no
// walk round deep water longer than its relief's `detour` allows, no way to a room narrower than two cells and no crossing over the
// water that runs crooked, ends at a wall, in the water or by another crossing, or lays its stones too close; every form a look
// cuts its rooms to is one its kind's shaper reads; every door stands in a wall its look takes doors in, rock either side; every piece against the top wall stands whole on one flat stretch of it, every piece flat in the floor lies on dry floor off deep water, and every big piece of its `offDeep` stands a cell off it. The shape is read as the geometry critic's tools read it
// (tools/measure/floors_fidelity/shape.py, plan.py), so they give the same numbers. Node only, like sim_checks.js.
(function (root) {
  const SIMX = root.SIMX, { D, DG, TILE } = SIMX, DGX = root.DGX;
  const SEEDS = [1, 77, 4242, 5];
  // the critic's widths: a hall cell lies in a disk HALL_MIN cells across; a corridor cell in a stretch NARROW_MAX across at most and
  // more than NECK_REACH cells off any stretch WIDE_MIN across (a short neck between two halls is no corridor); a straight edge is a
  // run of STRAIGHT_RUN cells and more along one side
  const HALL_MIN = 9, NARROW_MAX = 3, WIDE_MIN = 7, NECK_REACH = 2, STRAIGHT_RUN = 5;
  // the plan's widths: the floor's stretches PIECE_WIDTH cells wide and more fall into pieces (four ways; one of PIECE_LEAST cells and
  // more counts), and its stretches MERGE_WIDTH wide and more into the halls a wide mouth merges
  const PIECE_WIDTH = 5, MERGE_WIDTH = 7, PIECE_LEAST = 20;
  const CLOSED = new Set([0, 4]), WALKED = new Set([1, 5]);
  const layFloor = (mode, runSeed, f) => DG.genFloor((runSeed * 31 + f * 1013) >>> 0, f, { mode, runSeed, from: 1, town: 0 });
  const mean = (list) => list.reduce((a, v) => a + v, 0) / Math.max(1, list.length);
  const median = (list) => { const s = list.slice().sort((a, b) => a - b), h = s.length >> 1; return s.length % 2 ? s[h] : (s[h - 1] + s[h]) / 2; };

  // the squared distance from each open cell to the nearest closed one (0 on a closed cell)
  const closedDist2 = (open, W, H) => { const d2 = new Float64Array(W * H);
    for (let k = 0; k < W * H; k++) { if (!open[k]) continue; const x = k % W, y = Math.floor(k / W); let best = Infinity;
      for (let r = 1; r * r < best; r++) for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) { if (Math.max(Math.abs(i), Math.abs(j)) !== r) continue;
        const nx = x + i, ny = y + j, closed = nx < 0 || ny < 0 || nx >= W || ny >= H ? false : !open[ny * W + nx];
        if (closed && i * i + j * j < best) best = i * i + j * j; }
      d2[k] = best; }
    return d2; };
  // the width of the widest disk-fitting stretch each open cell lies in: 2r - 1 for a disk of radius r
  const localWidth = (open, W, H) => { const d2 = closedDist2(open, W, H), width = new Int32Array(W * H);
    const most = Math.floor(Math.sqrt(d2.reduce((a, v) => (v < Infinity ? Math.max(a, v) : a), 0)));
    for (let r = 1; r <= most; r++) { const reach = (r - 1) * (r - 1) + 0.5, offs = [];
      for (let j = -(r - 1); j <= r - 1; j++) for (let i = -(r - 1); i <= r - 1; i++) if (i * i + j * j <= reach) offs.push([i, j]);
      for (let k = 0; k < W * H; k++) { if (d2[k] < r * r) continue; const x = k % W, y = Math.floor(k / W);
        for (const [i, j] of offs) { const n = (y + j) * W + x + i; if (open[n]) width[n] = 2 * r - 1; } } }
    return width; };
  // the floor's edge in runs along each side, for its straight share
  const edgeRuns = (open, W, H) => { const runs = [], at = (x, y) => x >= 0 && y >= 0 && x < W && y < H && open[y * W + x];
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const lines = dy ? H : W, along = dy ? W : H;
      for (let l = 0; l < lines; l++) { let n = 0;
        for (let a = 0; a < along; a++) { const [x, y] = dy ? [a, l] : [l, a];
          if (at(x, y) && !at(x + dx, y + dy)) n++; else if (n) { runs.push(n); n = 0; } }
        if (n) runs.push(n); } }
    return runs; };
  // rock enclosed in the floor: the pieces of closed cells (four ways) no border of the map reaches
  const islets = (open, W, H) => { const seen = new Uint8Array(W * H), out = [];
    for (let k0 = 0; k0 < W * H; k0++) { if (open[k0] || seen[k0]) continue; const part = [k0]; seen[k0] = 1; let border = false;
      for (let i = 0; i < part.length; i++) { const k = part[i], x = k % W, y = Math.floor(k / W); if (!x || !y || x === W - 1 || y === H - 1) border = true;
        for (const [i2, j2] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + i2, ny = y + j2, n = ny * W + nx;
          if (nx >= 0 && ny >= 0 && nx < W && ny < H && !open[n] && !seen[n]) { seen[n] = 1; part.push(n); } } }
      if (!border) out.push(part.length); }
    return out; };
  // the sizes of the pieces the cells `keep` passes fall into, four ways
  const piecesOf = (keep, W, H) => { const seen = new Uint8Array(W * H), sizes = [];
    for (let k0 = 0; k0 < W * H; k0++) { if (!keep(k0) || seen[k0]) continue; const part = [k0]; seen[k0] = 1;
      for (let i = 0; i < part.length; i++) { const k = part[i], x = k % W;
        for (const n of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) if (n >= 0 && n < W * H && keep(n) && !seen[n]) { seen[n] = 1; part.push(n); } }
      sizes.push(part.length); }
    return sizes; };
  const deepWater = (m) => { const pits = new Set(m.pits); return (k) => m.cells[k] === 6 && !pits.has(k); };
  const realCrossings = (m) => m.crossings.filter((c) => !c.rift && !c.chasm && c.kind !== 'neck').length;

  // a floor's shape as the critic's tool reads it
  const caveShape = (m) => { const { W, H } = m, open = Uint8Array.from(m.cells, (c) => (CLOSED.has(c) ? 0 : 1)), width = localWidth(open, W, H);
    const cells = [...open.keys()].filter((k) => open[k]), widths = cells.map((k) => width[k]), runs = edgeRuns(open, W, H), edges = runs.reduce((a, n) => a + n, 0);
    const wideNear = (k) => { const x = k % W, y = Math.floor(k / W);
      for (let j = -NECK_REACH; j <= NECK_REACH; j++) for (let i = -NECK_REACH; i <= NECK_REACH; i++) { const nx = x + i, ny = y + j;
        if (i * i + j * j <= NECK_REACH * NECK_REACH && nx >= 0 && ny >= 0 && nx < W && ny < H && width[ny * W + nx] >= WIDE_MIN) return true; }
      return false; };
    const deep = deepWater(m), water = m.water.length + m.cells.reduce((a, c, k) => a + (deep(k) ? 1 : 0), 0);
    return { halls: widths.filter((w) => w >= HALL_MIN).length / cells.length, width: median(widths),
      corridors: cells.filter((k) => width[k] <= NARROW_MAX && !wideNear(k)).length / cells.length,
      straight: runs.filter((n) => n >= STRAIGHT_RUN).reduce((a, n) => a + n, 0) / Math.max(1, edges),
      pieces: piecesOf((k) => width[k] >= PIECE_WIDTH, W, H).filter((n) => n >= PIECE_LEAST).length,
      merged: Math.max(0, ...piecesOf((k) => width[k] >= MERGE_WIDTH, W, H)) / cells.length,
      water, crossings: realCrossings(m), islets: islets(open, W, H) }; };
  // a floor's halls (its rooms but the chambers and the secret ones): the forms they are cut to, and their biggest box's area over
  // the smallest's
  const hallsOf = (m) => m.rooms.filter((r) => r.type !== 'secret' && !r.chamber);
  const spreadOf = (halls) => { const areas = halls.map((r) => r.w * r.h); return Math.max(...areas) / Math.min(...areas); };

  // the walk round a deep body against the way over it, as the water stage lays its crossings (dungeon_terrain.js)
  const detourIssue = (m, rule) => { const deep = deepWater(m), walk = (k) => WALKED.has(m.cells[k]), seen = new Uint8Array(m.W * m.H);
    for (let k0 = 0; k0 < m.W * m.H; k0++) { if (!deep(k0) || seen[k0]) continue; const body = [k0]; seen[k0] = 1;
      for (let i = 0; i < body.length; i++) for (const d of [1, -1, m.W, -m.W]) { const n = body[i] + d; if (deep(n) && !seen[n]) { seen[n] = 1; body.push(n); } }
      const worst = DG.worstDetour(m.W, body, walk, deep, rule);
      if (worst) return `the walk round the water from ${worst.a % m.W},${Math.floor(worst.a / m.W)} is ${worst.round < 0 ? 'cut off' : worst.round + ' steps'} against ${worst.over} over it`; }
    return null; };
  // the crossings over the water (the relief's water `cross`, dungeon_caverns.js): each straight and two lanes wide, both lanes landing
  // `landing` cells deep on walked floor at either end, that floor leading on, the crossing itself left out, to `sliver` cells at least (no
  // crossing ends at a wall, in the water or on a strip of floor under a wall), no other crossing `apart` cells near it; a ford's
  // stones (the look's water `ford`) no more than `perCell` a cell of it, on its own cells, `gap` px apart at least
  const crossingIssues = (m, cross, ford) => { const { W, H } = m, out = [], real = m.crossings.filter((c) => !c.rift && !c.chasm), deep = deepWater(m);
    const all = new Set(real.flatMap((c) => c.cells)), walked = (k) => WALKED.has(m.cells[k]) && !deep(k) && !all.has(k);
    const leadsOn = (k, own) => { const seen = new Set([k]), q = [k];
      for (let i = 0; i < q.length && q.length < cross.sliver; i++) for (const d of [1, -1, W, -W]) { const n = q[i] + d; if (!seen.has(n) && !own.has(n) && WALKED.has(m.cells[n]) && !deep(n)) { seen.add(n); q.push(n); } }
      return q.length >= cross.sliver; };
    for (const c of real) { const hor = c.axis === 'x', U = (k) => (hor ? k % W : Math.floor(k / W)), V = (k) => (hor ? Math.floor(k / W) : k % W), at = (u, v) => (hor ? v * W + u : u * W + v);
      const us = c.cells.map(U), lanes = [...new Set(c.cells.map(V))].sort((a, b) => a - b), where = `a ${c.kind} at ${c.cells[0] % W},${Math.floor(c.cells[0] / W)}`;
      if (lanes.length !== 2 || lanes[1] - lanes[0] !== 1) { out.push(`${where} runs on ${lanes.length} lanes`); continue; }
      for (const [end, dir] of [[Math.min(...us) - 1, -1], [Math.max(...us) + 1, 1]]) { const steps = Array.from({ length: cross.landing }, (_, i) => end + dir * i);
        if (!steps.every((u) => lanes.every((v) => walked(at(u, v))))) out.push(`${where} lands on no floor ${cross.landing} cells deep`);
        else if (!leadsOn(at(end, lanes[0]), new Set(c.cells))) out.push(`${where} lands on a strip of floor that leads nowhere`); }
      const near = new Set(c.cells.flatMap((k) => { const x = k % W, y = Math.floor(k / W), ks = [];
        for (let j = -cross.apart; j <= cross.apart; j++) for (let i = -cross.apart; i <= cross.apart; i++) if (Math.abs(i) + Math.abs(j) <= cross.apart && x + i >= 0 && y + j >= 0 && x + i < W && y + j < H) ks.push((y + j) * W + x + i); return ks; }));
      if (real.some((o) => o !== c && o.cells.some((k) => near.has(k)))) out.push(`${where} lies within ${cross.apart} cells of another crossing`);
      if (!ford || !SIMX.crossingOnStones(m, c)) continue;
      const stones = DG.fordStones(m, c, ford), own = new Set(c.cells);
      if (stones.length > ford.perCell * c.cells.length) out.push(`${where} lays ${stones.length} stones on ${c.cells.length} cells`);
      if (stones.some((o) => !own.has(Math.floor(o.y / TILE) * W + Math.floor(o.x / TILE)))) out.push(`${where} lays a stone off its cells`);
      if (stones.some((a, i) => stones.slice(i + 1).some((b) => DGX.stoneGap(a, b) < ford.gap))) out.push(`${where} lays two stones nearer than ${ford.gap} px`); }
    return out; };
  // a body two cells wide walks from the spawn to the stairs and into every room but a secret one (the water stage keeps the walk
  // that wide past its deep water, dungeon_terrain.js)
  const narrowIssue = (m) => { const walk = Uint8Array.from(m.cells, (c) => (WALKED.has(c) ? 1 : 0)), from = Math.floor(m.spawn.y / TILE) * m.W + Math.floor(m.spawn.x / TILE);
    const reach = DG.wideReach(walk, m.W, m.H, from), goals = [['the stairs', m.exit.ty * m.W + m.exit.tx], ...m.rooms.filter((r) => r.type !== 'secret').map((r) => [`the ${r.type} room ${r.id}`, DG.roomGoal(walk, m.W, r)])];
    const lost = goals.find(([, k]) => k < 0 || !reach[k]); return lost ? `${lost[0]} is out of reach of a body two cells wide` : null; };

  // a door stands in a wall its look takes doors in, rock either side of its opening, so its jambs and the wall its open leaf lies
  // against are there
  const doorIssues = (m, look) => { const out = [], rock = (x, y) => m.cells[y * m.W + x] === 0;
    for (const d of m.doors) { const [x0, y0] = d.cells[0], [x1, y1] = d.cells[d.cells.length - 1], across = d.dir === 'l' || d.dir === 'r' ? [0, 1] : [1, 0], where = `a door at ${x0},${y0}`;
      if (!look.doorSides.includes(d.dir)) out.push(`${where} stands in a '${d.dir}' wall, which the look keeps doors out of`);
      if (!rock(x0 - across[0], y0 - across[1]) || !rock(x1 + across[0], y1 + across[1])) out.push(`${where} has no rock either side of its opening`); }
    return out; };

  // a piece made to stand against a top wall (WALL_PIECES), its foot BACK_FOOT down a row under rock, stands whole on one flat stretch of face of one height
  const backPieceIssues = (m) => { const at = (x, y) => (x < 0 || y < 0 || x >= m.W || y >= m.H ? undefined : m.cells[y * m.W + x]);
    const rock = (x, y) => [0, 4, undefined].includes(at(x, y)), against = (d) => rock(Math.floor(d.x / TILE), Math.floor(d.y / TILE) - 1);
    return m.decor.filter((d) => d.solid && !d.wall && D.WALL_PIECES.has(d.n) && d.y % TILE === DGX.BACK_FOOT && against(d)).filter((d) => !DGX.flatFace(at, d.x, Math.floor(d.y / TILE), D.backPropWidth(d.n) / 2))
      .map((d) => `the ${d.n} at ${Math.floor(d.x / TILE)},${Math.floor(d.y / TILE)} stands across a step or a corner of the wall`); };

  // a piece of the look's `flat` lies on dry floor, off deep water
  const flatIssues = (m, look) => { const at = (x, y) => (x < 0 || y < 0 || x >= m.W || y >= m.H ? undefined : m.cells[y * m.W + x]), wet = new Set(m.water), flat = new Set(look.dress.flat || []);
    return m.decals.filter((d) => flat.has(d.n) && !DGX.flatDry(at, wet, m.W, d.n, d.x, d.y)).map((d) => `the ${d.n} at ${Math.floor(d.x / TILE)},${Math.floor(d.y / TILE)} lies on water or by deep water`); };

  // a piece of the look's `offDeep` stands a cell off deep water all round its drawn width
  const offDeepIssues = (m, look) => { const at = (x, y) => (x < 0 || y < 0 || x >= m.W || y >= m.H ? undefined : m.cells[y * m.W + x]), off = new Set(look.dress.offDeep || []);
    return m.decor.filter((d) => off.has(d.n) && !d.wall && !DGX.clearOfDeep(at, d.n, d.x, Math.floor((d.y - 1) / TILE))).map((d) => `the ${d.n} at ${Math.floor(d.x / TILE)},${Math.floor(d.y / TILE)} stands by deep water`); };

  function cavernShapeCheck(out) {
    const byLook = {};
    for (const sd of SEEDS) for (const [mode, f] of D.LOOK_FLOORS) { const tag = `cavern ${mode} ${sd}/${f}`; let m;
      try { m = layFloor(mode, sd, f); } catch (e) { out.push(`${tag}: not laid: ${e.message}`); continue; }
      const look = D.FLOOR_LOOKS[m.look], C = look && look.cavern;
      if (!C) continue;
      if (C.size && (m.W !== C.size[0] || m.H !== C.size[1])) out.push(`${tag}: laid on ${m.W}×${m.H}, not its cavern's ${C.size.join('×')}`);
      const halls = hallsOf(m), shape = { ...caveShape(m), bigHalls: halls.length, forms: halls.map((r) => r.form), spread: spreadOf(halls) };
      const islets = shape.islets.filter((n) => n < C.islet); if (islets.length) out.push(`${tag}: rock enclosed in the floor, ${islets.join(', ')} cells`);
      const water = D.reliefOf(look, 'water'), issue = water && water.detour && detourIssue(m, water.detour);
      if (issue) out.push(`${tag}: ${issue}`);
      const narrow = narrowIssue(m); if (narrow) out.push(`${tag}: ${narrow}`);
      if (water && water.cross) for (const issue of crossingIssues(m, water.cross, look.water && look.water.ford)) out.push(`${tag}: ${issue}`);
      for (const issue of doorIssues(m, look)) out.push(`${tag}: ${issue}`);
      if (look.wholeOnFace) for (const issue of backPieceIssues(m)) out.push(`${tag}: ${issue}`);
      for (const issue of flatIssues(m, look)) out.push(`${tag}: ${issue}`);
      for (const issue of offDeepIssues(m, look)) out.push(`${tag}: ${issue}`);
      (byLook[m.look] = byLook[m.look] || { C, list: [] }).list.push(shape); }
    for (const [look, { C, list }] of Object.entries(byLook)) { const at = (key) => mean(list.map((q) => q[key])), S = C.shape, tag = `cavern ${look}`;
      if (at('bigHalls') < C.halls[0]) out.push(`${tag}: ${at('bigHalls').toFixed(1)} big halls a floor, under ${C.halls[0]}`);
      if (at('halls') < S.halls) out.push(`${tag}: halls ${at('halls').toFixed(2)} of the floor, under ${S.halls}`);
      if (at('width') < S.width) out.push(`${tag}: median width ${at('width').toFixed(1)}, under ${S.width}`);
      if (at('corridors') > S.corridors) out.push(`${tag}: corridors ${at('corridors').toFixed(2)} of the floor, over ${S.corridors}`);
      if (at('straight') < S.straight[0] || at('straight') > S.straight[1]) out.push(`${tag}: straight edge ${at('straight').toFixed(2)}, off ${S.straight.join('–')}`);
      if (at('water') < S.water) out.push(`${tag}: ${at('water').toFixed(0)} water cells a floor, under ${S.water}`);
      if (at('crossings') < S.crossings[0] || at('crossings') > S.crossings[1]) out.push(`${tag}: ${at('crossings').toFixed(1)} crossings a floor, off ${S.crossings.join('–')}`);
      if (at('pieces') > S.pieces) out.push(`${tag}: ${at('pieces').toFixed(1)} pieces of floor ${PIECE_WIDTH} cells wide a floor, over ${S.pieces}`);
      if (at('merged') < S.merged) out.push(`${tag}: its biggest stretch ${MERGE_WIDTH} cells wide holds ${at('merged').toFixed(2)} of the floor, under ${S.merged}`);
      const forms = new Set(list.flatMap((q) => q.forms)).size; if (forms < S.forms) out.push(`${tag}: ${forms} forms of hall over the floors checked, under ${S.forms}`);
      if (at('spread') < S.spread) out.push(`${tag}: its biggest hall's box ${at('spread').toFixed(1)} times its smallest's, under ${S.spread}`); }
    if (!Object.keys(byLook).length) out.push('cavern: no floor of the looks run is laid as caves');
    // (a crossing laid on the map's corner rock, two lanes wide, lands nowhere: the check sees it)
    const [firstMode, firstFloor] = D.LOOK_FLOORS[0], m = layFloor(firstMode, SEEDS[0], firstFloor), water = D.reliefOf(D.FLOOR_LOOKS[m.look], 'water'), W = m.W, rockCorner = [W + 1, W + 2, 2 * W + 1, 2 * W + 2];
    if (water && !crossingIssues({ ...m, crossings: [{ kind: 'ford', axis: 'x', cells: rockCorner }] }, water.cross, null).length) out.push('cavern: a crossing on the rock is not caught');
    // (a door in a bottom wall its look keeps doors out of, its opening in the open floor: both are seen)
    const look = D.FLOOR_LOOKS[m.look], open = m.cells.findIndex((c, k) => c === 1 && [k - 1, k + 1, k + 2].every((n) => m.cells[n] === 1)), loose = { dir: 'd', cells: [[open % W, Math.floor(open / W)], [open % W + 1, Math.floor(open / W)]] };
    // (a shelf against the wall at the edge of the floor, half over the rock beside it: seen)
    const edge = m.cells.findIndex((c, k) => c === 1 && m.cells[k - W] === 0 && m.cells[k - 2 * W] === 0 && m.cells[k + 1] === 0);
    if (!backPieceIssues({ ...m, decor: [{ n: 'shop_shelf', solid: 1, x: (edge % W + 0.5) * TILE, y: Math.floor(edge / W) * TILE + DGX.BACK_FOOT }] }).length) out.push('cavern: a piece against the wall over its corner is not caught');
    // (a flat piece laid on a water cell: seen)
    const pond = m.water[0], flatOne = (look.dress.flat || [])[0];
    if (pond !== undefined && flatOne && !flatIssues({ ...m, decals: [{ n: flatOne, x: (pond % W + 0.5) * TILE, y: (Math.floor(pond / W) + 0.5) * TILE }] }, look).length) out.push('cavern: a flat piece on the water is not caught');
    // (a big piece stood on a deep cell: seen)
    const deep = m.cells.findIndex((c) => c === DGX.DEEP_CELL), offOne = (look.dress.offDeep || [])[0];
    if (deep >= 0 && offOne && !offDeepIssues({ ...m, decor: [{ n: offOne, solid: 1, x: (deep % W + 0.5) * TILE, y: (Math.floor(deep / W) + 1) * TILE - 1 }] }, look).length) out.push('cavern: a big piece by deep water is not caught');
    if (doorIssues({ ...m, doors: [loose] }, look).length < (look.doorSides.includes('d') ? 1 : 2)) out.push('cavern: a door off its look\'s walls or in the open floor is not caught');
  }

  // every form a look cuts its rooms to (its cavern's, its halls', its boss halls') is one its kind's shaper reads, and the shapers
  // tell a form of no kind and one short of its kind's knobs
  const BROKEN_FORMS = [{ id: 'no_kind', kind: 'none' }, { id: 'no_knobs', kind: 'lobes' }];
  function cavernFormsCheck(out) {
    for (const [id, L] of Object.entries(D.FLOOR_LOOKS)) { const C = L.cavern || {};
      const forms = [...(C.hubForms || []), ...(C.forms || []), ...((C.chamber || {}).forms || []), ...(L.halls || []), ...Object.values(L.bossHalls || {}).map((h) => h.form).filter(Boolean)];
      for (const form of forms) for (const issue of DGX.formIssues(form)) out.push(`look ${id}: the form «${form.id}» ${issue}`); }
    for (const form of BROKEN_FORMS) if (!DGX.formIssues(form).length) out.push(`cavern forms: the broken form «${form.id}» passes its shaper`);
  }

  SIMX.checks.kit.caveShape = caveShape;
  SIMX.checks.add('cavernShapeCheck', cavernShapeCheck, { slow: true });
  SIMX.checks.add('cavernFormsCheck', cavernFormsCheck);
})(typeof window !== 'undefined' ? window : globalThis);
