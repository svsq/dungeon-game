// live/sim_checks_caverns.js — selfCheck's part for the floors of caves (a hewn look's `cavern`, dungeon_caverns.js): over the floors
// checked, each look's floors keep the shape its cavern's `shape` asks for (the halls' share of the floor, the median width, the
// corridors' share, the straight edge within its band, its big halls no fewer than the cavern's least), and read as rooms apart with
// passages between them: pieces of wide floor enough, the biggest holding no more than its share of the floor, halls of several forms and of sizes far
// apart and longer than wide, its edge free of one-cell teeth, its ways running round blocks of rock and its stairs with a second way. Every floor is laid on its cavern's map size, every
// rift's bridge lands at both ends and nothing is cut off without it, and every floor has no rock enclosed in it and no way to a room narrower than
// two cells; every form a look cuts its rooms to is one its kind's shaper reads; every door stands in a wall its look takes doors in, rock either side; every piece against the top wall stands whole on one flat stretch of it, every piece flat in the floor lies on dry floor off deep water, and every big piece of its `offDeep` stands a cell off it. The shape is read as the geometry critic's tools read it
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
  // a hall's length over its width: the long side of the box of each stretch WIDE_MIN cells wide and more over its short side, for
  // the stretches of ASPECT_LEAST cells and more (tools/measure/floors_fidelity/remnants.py)
  const ASPECT_LEAST = 40;
  // a tooth of the edge: a cell with TOOTH_SIDES of its four sides on the other kind, a knob of rock in the floor or a niche of floor in the rock
  const TOOTH_SIDES = 3, SIDES4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // a second way to the stairs counts when, the first way's middle shut (all but SECOND_WAY_ENDS cells at each end), it is no longer
  // than SECOND_WAY times the first, as the game critic's tool walks it (tools/measure/floors_game/terrain3.cjs)
  const SECOND_WAY = 1.5, SECOND_WAY_ENDS = 3;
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
  // the pieces the cells `keep` passes fall into, four ways: each one's cells and the sides of its box
  const piecesOf = (keep, W, H) => { const seen = new Uint8Array(W * H), pieces = [];
    for (let k0 = 0; k0 < W * H; k0++) { if (!keep(k0) || seen[k0]) continue; const part = [k0]; seen[k0] = 1; let x0 = W, x1 = 0, y0 = H, y1 = 0;
      for (let i = 0; i < part.length; i++) { const k = part[i], x = k % W, y = Math.floor(k / W); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
        for (const n of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) if (n >= 0 && n < W * H && keep(n) && !seen[n]) { seen[n] = 1; part.push(n); } }
      pieces.push({ cells: part.length, w: x1 - x0 + 1, h: y1 - y0 + 1 }); }
    return pieces; };

  const teethOf = (open, W, H) => { let n = 0;
    for (let y = 1; y < H - 1; y++) for (let x = 1; x < W - 1; x++) { const v = open[y * W + x]; if (SIDES4.filter(([i, j]) => open[(y + j) * W + x + i] !== v).length >= TOOTH_SIDES) n++; }
    return n; };
  // the cells a floor's bays end in upright, in the ends its cavern narrows to a point (a cache is no bay of the floor's)
  const bluntCells = (m, point) => { const W = m.W, hid = new Set(m.rooms.filter((r) => r.type === 'secret').flatMap((r) => Array.from({ length: r.w * r.h }, (_, i) => (r.y + Math.floor(i / r.w)) * W + r.x + (i % r.w))));
    const open = (x, y) => x >= 0 && y >= 0 && x < W && y < m.H && !CLOSED.has(m.cells[y * W + x]) && !hid.has(y * W + x);
    return DGX.bluntEnds(open, W, m.H, point).reduce((sum, end) => sum + end.tall, 0); };
  // a floor's shape as the critic's tool reads it
  const caveShape = (m) => { const { W, H } = m, open = Uint8Array.from(m.cells, (c) => (CLOSED.has(c) ? 0 : 1)), width = localWidth(open, W, H);
    const cells = [...open.keys()].filter((k) => open[k]), widths = cells.map((k) => width[k]), runs = edgeRuns(open, W, H), edges = runs.reduce((a, n) => a + n, 0);
    const wideNear = (k) => { const x = k % W, y = Math.floor(k / W);
      for (let j = -NECK_REACH; j <= NECK_REACH; j++) for (let i = -NECK_REACH; i <= NECK_REACH; i++) { const nx = x + i, ny = y + j;
        if (i * i + j * j <= NECK_REACH * NECK_REACH && nx >= 0 && ny >= 0 && nx < W && ny < H && width[ny * W + nx] >= WIDE_MIN) return true; }
      return false; };
    const corridor = (k) => open[k] && width[k] <= NARROW_MAX && !wideNear(k);
    return { halls: widths.filter((w) => w >= HALL_MIN).length / cells.length, width: median(widths),
      corridors: cells.filter(corridor).length / cells.length,
      teeth: teethOf(open, W, H),
      straight: runs.filter((n) => n >= STRAIGHT_RUN).reduce((a, n) => a + n, 0) / Math.max(1, edges),
      pieces: piecesOf((k) => width[k] >= PIECE_WIDTH, W, H).filter((p) => p.cells >= PIECE_LEAST).length,
      merged: Math.max(0, ...piecesOf((k) => width[k] >= MERGE_WIDTH, W, H).map((p) => p.cells)) / cells.length,
      aspects: piecesOf((k) => width[k] >= WIDE_MIN, W, H).filter((p) => p.cells >= ASPECT_LEAST).map((p) => Math.max(p.w, p.h) / Math.min(p.w, p.h)),
      islets: islets(open, W, H) }; };
  // a floor's halls (its rooms but the chambers and the secret ones): the forms they are cut to, and their biggest box's area over
  // the smallest's
  const hallsOf = (m) => m.rooms.filter((r) => r.type !== 'secret' && !r.chamber);
  const spreadOf = (halls) => { const areas = halls.map((r) => r.w * r.h); return Math.max(...areas) / Math.min(...areas); };

  // the walk over the floor cells no prop or pot blocks, from `from`, `shut` cells left out
  const walkFrom = (m, from, shut) => { const blocked = new Set([...m.block, ...m.pots.map((p) => Math.floor(p.y / TILE) * m.W + Math.floor(p.x / TILE)), ...shut]), d = new Int32Array(m.W * m.H).fill(-1), q = [from]; d[from] = 0;
    for (let i = 0; i < q.length; i++) for (const o of [1, -1, m.W, -m.W]) { const n = q[i] + o; if (n >= 0 && n < d.length && d[n] < 0 && m.cells[n] === 1 && !blocked.has(n)) { d[n] = d[q[i]] + 1; q.push(n); } }
    return d; };
  // whether the stairs have a second way (SECOND_WAY)
  const secondWay = (m) => { const W = m.W, s0 = Math.floor(m.spawn.y / TILE) * W + Math.floor(m.spawn.x / TILE), ex = m.exit.ty * W + m.exit.tx, d0 = walkFrom(m, s0, []);
    if (d0[ex] < 0) return false; const shut = []; for (let k = ex; d0[k] > 0; k = [1, -1, W, -W].map((o) => k + o).find((n) => d0[n] === d0[k] - 1)) if (d0[k] > SECOND_WAY_ENDS && d0[k] < d0[ex] - SECOND_WAY_ENDS) shut.push(k);
    const d1 = walkFrom(m, s0, shut); return d1[ex] >= 0 && d1[ex] <= SECOND_WAY * d0[ex]; };
  // a rift's bridge lands at both ends on the floor walked to, and the stairs and every room are walked to with its deck shut
  // a bridge leads on when the stairs are nearer over it than round it, or a chest stands on floor walked to only over it
  const leadsOn = (m, from, round) => { const W = m.W, over = walkFrom(m, from, []), ex = m.exit.ty * W + m.exit.tx, around = (k) => [1, -1, W, -W].map((o) => k + o);
    const onlyOver = (k) => around(k).some((n) => over[n] >= 0) && !around(k).some((n) => round[n] >= 0);
    return round[ex] > over[ex] || m.chests.some((c) => onlyOver(Math.floor(c.y / TILE) * W + Math.floor(c.x / TILE))); };
  // (a room's middle may stand under a set piece: the room is walked into when any cell of its box is)
  const walkedInto = (walked, W, r) => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (walked[y * W + x] >= 0) return true; return false; };
  const riftIssues = (m, pay) => { const W = m.W, s0 = Math.floor(m.spawn.y / TILE) * W + Math.floor(m.spawn.x / TILE), out = [];
    for (const c of m.crossings.filter((q) => q.rift)) { const where = `the rift's bridge at ${c.cells[0] % W},${Math.floor(c.cells[0] / W)}`, round = walkFrom(m, s0, c.cells);
      if (!DG.chasmBridgeLands(m, c)) out.push(`${where} lands nowhere at an end`);
      const ex = m.exit.ty * W + m.exit.tx, lost = [0, 1, -1, W, -W].every((o) => round[ex + o] < 0) ? 'the stairs' : m.rooms.filter((r) => r.type !== 'secret' && !walkedInto(round, W, r)).map((r) => `the ${r.type} room ${r.id}`)[0];
      if (lost) out.push(`${where}: ${lost} is cut off without it`);
      if (pay && !leadsOn(m, s0, round)) out.push(`${where} leads nowhere: no chest past it and no shorter way to the stairs over it`); }
    return out; };

  // a body two cells wide walks from the spawn to the stairs and into every room but a secret one (the caverns' ways are two cells
  // wide at least, dungeon_caverns.js)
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
    const byLook = {}, laid = [];
    for (const sd of SEEDS) for (const [mode, f] of D.LOOK_FLOORS) { const tag = `cavern ${mode} ${sd}/${f}`; let m;
      try { m = layFloor(mode, sd, f); } catch (e) { out.push(`${tag}: not laid: ${e.message}`); continue; }
      const look = D.FLOOR_LOOKS[m.look], C = look && look.cavern;
      if (!C) continue;
      if (C.size && (m.W !== C.size[0] || m.H !== C.size[1])) out.push(`${tag}: laid on ${m.W}×${m.H}, not its cavern's ${C.size.join('×')}`);
      const halls = hallsOf(m), shape = { ...caveShape(m), bigHalls: halls.length, forms: halls.map((r) => r.form), spread: spreadOf(halls) };
      shape.rings = shape.islets.filter((n) => n >= C.islet).length; shape.choice = secondWay(m) ? 1 : 0; shape.blunt = bluntCells(m, C.point);
      for (const issue of riftIssues(m, (D.reliefOf(look, 'rift') || {}).pay)) out.push(`${tag}: ${issue}`);
      const islets = shape.islets.filter((n) => n < C.islet); if (islets.length) out.push(`${tag}: rock enclosed in the floor, ${islets.join(', ')} cells`);
      const narrow = narrowIssue(m); if (narrow) out.push(`${tag}: ${narrow}`);
      for (const issue of doorIssues(m, look)) out.push(`${tag}: ${issue}`);
      if (look.wholeOnFace) for (const issue of backPieceIssues(m)) out.push(`${tag}: ${issue}`);
      for (const issue of flatIssues(m, look)) out.push(`${tag}: ${issue}`);
      for (const issue of offDeepIssues(m, look)) out.push(`${tag}: ${issue}`);
      (byLook[m.look] = byLook[m.look] || { C, list: [] }).list.push(shape); laid.push(m); }
    for (const [look, { C, list }] of Object.entries(byLook)) { const at = (key) => mean(list.map((q) => q[key])), S = C.shape, tag = `cavern ${look}`;
      if (at('bigHalls') < C.halls[0]) out.push(`${tag}: ${at('bigHalls').toFixed(1)} big halls a floor, under ${C.halls[0]}`);
      if (at('halls') < S.halls) out.push(`${tag}: halls ${at('halls').toFixed(2)} of the floor, under ${S.halls}`);
      if (at('width') < S.width) out.push(`${tag}: median width ${at('width').toFixed(1)}, under ${S.width}`);
      if (at('corridors') > S.corridors) out.push(`${tag}: corridors ${at('corridors').toFixed(2)} of the floor, over ${S.corridors}`);
      if (at('straight') < S.straight[0] || at('straight') > S.straight[1]) out.push(`${tag}: straight edge ${at('straight').toFixed(2)}, off ${S.straight.join('–')}`);
      if (at('pieces') < S.rooms) out.push(`${tag}: ${at('pieces').toFixed(1)} pieces of floor ${PIECE_WIDTH} cells wide a floor, under ${S.rooms}`);
      if (at('merged') > S.biggest) out.push(`${tag}: its biggest stretch ${MERGE_WIDTH} cells wide holds ${at('merged').toFixed(2)} of the floor, over ${S.biggest}`);
      if (at('blunt') > S.blunt) out.push(`${tag}: its bays end upright over ${at('blunt').toFixed(1)} cells a floor, over ${S.blunt}`);
      if (at('teeth') > S.teeth) out.push(`${tag}: ${at('teeth').toFixed(1)} one-cell teeth in a floor's edge, over ${S.teeth}`);
      const forms = new Set(list.flatMap((q) => q.forms)).size; if (forms < S.forms) out.push(`${tag}: ${forms} forms of hall over the floors checked, under ${S.forms}`);
      if (at('spread') < S.spread) out.push(`${tag}: its biggest hall's box ${at('spread').toFixed(1)} times its smallest's, under ${S.spread}`);
      const aspect = median(list.flatMap((q) => q.aspects)); if (aspect < S.aspect) out.push(`${tag}: its halls ${aspect.toFixed(2)} times as long as wide (the median), under ${S.aspect}`);
      if (at('rings') < S.rings) out.push(`${tag}: ${at('rings').toFixed(2)} blocks of rock a floor its ways run round, under ${S.rings}`);
      if (at('choice') < S.choice) out.push(`${tag}: a second way to the stairs on ${at('choice').toFixed(2)} of its floors, under ${S.choice}`); }
    if (!laid.length) { out.push('cavern: no floor of the looks run is laid as caves'); return; }
    // (a bridge with no chest past it and the stairs no nearer over it than round it: seen)
    const spawnCell = Math.floor(laid[0].spawn.y / TILE) * laid[0].W + Math.floor(laid[0].spawn.x / TILE);
    if (leadsOn({ ...laid[0], chests: [] }, spawnCell, walkFrom(laid[0], spawnCell, []))) out.push('cavern: a rift\'s bridge that leads nowhere is not caught');
    const m = laid[0], W = m.W;
    // (a door in a bottom wall its look keeps doors out of, its opening in the open floor: both are seen)
    const look = D.FLOOR_LOOKS[m.look], open = m.cells.findIndex((c, k) => c === 1 && [k - 1, k + 1, k + 2].every((n) => m.cells[n] === 1)), loose = { dir: 'd', cells: [[open % W, Math.floor(open / W)], [open % W + 1, Math.floor(open / W)]] };
    // (a shelf against the wall at the edge of the floor, half over the rock beside it: seen)
    const edge = m.cells.findIndex((c, k) => c === 1 && m.cells[k - W] === 0 && m.cells[k - 2 * W] === 0 && m.cells[k + 1] === 0);
    if (!backPieceIssues({ ...m, decor: [{ n: 'shop_shelf', solid: 1, x: (edge % W + 0.5) * TILE, y: Math.floor(edge / W) * TILE + DGX.BACK_FOOT }] }).length) out.push('cavern: a piece against the wall over its corner is not caught');
    // (a flat piece laid on a water cell, a big piece stood on a deep cell, a pit's: seen, on the first floors checked that have them)
    const wetFloor = laid.find((q) => q.water.length), pitFloor = laid.find((q) => q.cells.includes(DGX.DEEP_CELL));
    if (!wetFloor || !pitFloor) out.push('cavern: no floor checked has water or a pit to test a piece laid on them');
    else { const wetLook = D.FLOOR_LOOKS[wetFloor.look], pitLook = D.FLOOR_LOOKS[pitFloor.look], pond = wetFloor.water[0], flatOne = (wetLook.dress.flat || [])[0];
      if (flatOne && !flatIssues({ ...wetFloor, decals: [{ n: flatOne, x: (pond % wetFloor.W + 0.5) * TILE, y: (Math.floor(pond / wetFloor.W) + 0.5) * TILE }] }, wetLook).length) out.push('cavern: a flat piece on the water is not caught');
      const deep = pitFloor.cells.indexOf(DGX.DEEP_CELL), offOne = (pitLook.dress.offDeep || [])[0];
      if (offOne && !offDeepIssues({ ...pitFloor, decor: [{ n: offOne, solid: 1, x: (deep % pitFloor.W + 0.5) * TILE, y: (Math.floor(deep / pitFloor.W) + 1) * TILE - 1 }] }, pitLook).length) out.push('cavern: a big piece by deep water is not caught'); }
    if (doorIssues({ ...m, doors: [loose] }, look).length < (look.doorSides.includes('d') ? 1 : 2)) out.push('cavern: a door off its look\'s walls or in the open floor is not caught');
  }

  // every form a look cuts its rooms to (its cavern's, its halls', its boss halls') is one its kind's shaper reads, and the shapers
  // tell a form of no kind and one short of its kind's knobs
  const BROKEN_FORMS = [{ id: 'no_kind', kind: 'none' }, { id: 'no_knobs', kind: 'lobes' }, { id: 'no_reach', kind: 'oval', reach: [1, 0] }, { id: 'broken_ripple', kind: 'oval', ripple: { order: [1.5, 2], cells: [1, 1] } }];
  function cavernFormsCheck(out) {
    for (const [id, L] of Object.entries(D.FLOOR_LOOKS)) { const C = L.cavern || {};
      const forms = [...(C.hubForms || []), ...(C.forms || []), ...((C.chamber || {}).forms || []), ...(L.halls || []), ...Object.values(L.bossHalls || {}).map((h) => h.form).filter(Boolean)];
      for (const form of forms) for (const issue of DGX.formIssues(form)) out.push(`look ${id}: the form «${form.id}» ${issue}`); }
    for (const form of BROKEN_FORMS) if (!DGX.formIssues(form).length) out.push(`cavern forms: the broken form «${form.id}» passes its shaper`);
  }

  // a look whose wall band slants (data_looks.js wallBand.slant): every floor checked has slanted columns and none of them is cut
  // where there is no rock; a staircase of one-cell steps is slanted column by column from a step's height to none, a wall with no
  // step is not, a slant cut into the floor is caught, and a bay's upright end is cut to a point where its band takes ends
  const STAIR = ['    ....', '   .....', '  ......', ' .......', '........'], LEVEL = ['........', '........'];
  // a bay with an upright end at each side, rock enough round it for the columns its ends are cut in and the wall past them
  const BAY = ['   ....   ', '   ....   '], BAY_ROCK = ' '.repeat(BAY[0].length), BAY_ENDS = 2;
  const gridOpen = (rows) => (x, y) => y >= 0 && y < rows.length && rows[y][x] === '.';
  function wallSlantCheck(out) {
    for (const [id, look] of Object.entries(D.FLOOR_LOOKS)) { const spec = look.wallBand && look.wallBand.slant; if (!spec) continue;
      const stair = [...Array(spec.deep.back + 1).fill(' '.repeat(STAIR[0].length)), ...STAIR], open = gridOpen(stair), slants = DGX.wallSlants(open, stair[0].length, stair.length, spec);
      const steps = slants.filter((q) => q.wall === 'back' && q.from === 0 && q.to === -1);
      if (steps.length !== STAIR.length - 1) out.push(`wall slants ${id}: a staircase of ${STAIR.length - 1} steps is slanted over ${steps.length} columns`);
      if (DGX.wallSlants(gridOpen(LEVEL), LEVEL[0].length, LEVEL.length, spec).length) out.push(`wall slants ${id}: a wall with no step is slanted`);
      if (!DGX.slantIssues(open, stair[0].length, stair.length, spec, [{ wall: 'back', x: 0, row: stair.length - 1, from: 1, to: 0, cut: 1 }]).length) out.push(`wall slants ${id}: a slant cut into the floor is not caught`);
      if (spec.end) { const bay = [...Array(spec.deep.back).fill(BAY_ROCK), ...BAY, ...Array(spec.deep.front).fill(BAY_ROCK)], ends = DGX.wallSlants(gridOpen(bay), BAY_ROCK.length, bay.length, spec).filter((q) => q.end);
        const point = (q) => (q.end < 0 ? q.from : q.to), mouth = (q) => (q.end < 0 ? q.to : q.from);
        if (ends.length !== 2 * BAY_ENDS || ends.some((q) => point(q) !== 0) || ends.reduce((rows, q) => rows + Math.abs(mouth(q)), 0) !== BAY_ENDS * BAY.length) out.push(`wall slants ${id}: a bay ${BAY.length} rows tall is not cut to a point at both its ends`);
        if (DGX.wallSlants(gridOpen(bay), BAY_ROCK.length, bay.length, { ...spec, end: BAY.length - 1 }).some((q) => q.end)) out.push(`wall slants ${id}: a bay's end taller than the band takes is cut to a point`); }
      for (const sd of SEEDS) for (const [mode, f] of D.LOOK_FLOORS) { const m = layFloor(mode, sd, f); if (m.look !== id) continue;
        const rock = (x, y) => x < 0 || y < 0 || x >= m.W || y >= m.H || CLOSED.has(m.cells[y * m.W + x]), floorOpen = (x, y) => !rock(x, y), laid = DGX.wallSlants(floorOpen, m.W, m.H, spec), tag = `wall slants ${mode} ${sd}/${f}`;
        if (!laid.length) out.push(`${tag}: no wall of the floor is slanted`);
        for (const issue of DGX.slantIssues(floorOpen, m.W, m.H, spec, laid)) out.push(`${tag}: ${issue}`); } }
  }

  // a look whose relief lays a brink (data_world.js RELIEF.brink): over the floors checked some floor has one; each lies on open
  // floor, the short walk to the stairs runs along its edge and a walk a cell off it is no longer than the relief's `bypass` times
  // that (both walked between the middles of the spawn's room and the stairs', as the generator lays it); a pit that fills its way from wall to wall is told to have no way round
  const BLOCKED_WAY = ['         ', ' ....... ', ' ....... ', ' ....... ', '         '], BLOCKING_PIT = [[4, 1], [4, 2], [4, 3]];
  function brinkCheck(out) {
    const gridW = BLOCKED_WAY[0].length, gridCells = Uint8Array.from(BLOCKED_WAY.join(''), (c) => (c === '.' ? 1 : 0)); for (const [x, y] of BLOCKING_PIT) gridCells[y * gridW + x] = DGX.DEEP_CELL;
    if (DGX.brinkWalks(gridCells, gridW, gridW + 1, 2 * gridW - 2, BLOCKING_PIT).safe >= 0) out.push('brink: a pit across the whole way is not told to have no way round');
    const coreOf = (m, types) => { const r = m.rooms.find((q) => types.includes(q.type)); return r.cy * m.W + r.cx; };
    for (const mode of D.LOOK_RUN_IDS) { const laid = SEEDS.flatMap((sd) => D.LOOK_FLOORS.filter(([m]) => m === mode).map(([, f]) => [sd, f, layFloor(mode, sd, f)]));
      const spec = laid.length ? D.reliefOf(D.FLOOR_LOOKS[laid[0][2].look], 'brink') : null; if (!spec) continue;
      if (!laid.some(([, , m]) => m.brinks)) out.push(`brink ${mode}: no floor of the ${laid.length} checked has a brink on its way`);
      for (const [sd, f, m] of laid) for (const keys of m.brinks || []) { const W = m.W, pit = keys.map((k) => [k % W, Math.floor(k / W)]), tag = `brink ${mode} ${sd}/${f}`;
        const walks = DGX.brinkWalks(m.cells, W, coreOf(m, ['start']), coreOf(m, ['exit', 'boss']), pit);
        if (keys.some((k) => m.cells[k] !== DGX.DEEP_CELL)) out.push(`${tag}: its pit is not all a drop`);
        if (!walks.along) out.push(`${tag}: the short way to the stairs does not run along its edge`);
        if (walks.safe < 0 || walks.safe > spec.bypass * walks.short) out.push(`${tag}: the way off its edge is ${walks.safe} steps against ${walks.short} along it`); } }
  }

  SIMX.checks.kit.caveShape = caveShape;
  SIMX.checks.add('cavernShapeCheck', cavernShapeCheck, { slow: true });
  SIMX.checks.add('cavernFormsCheck', cavernFormsCheck);
  SIMX.checks.add('brinkCheck', brinkCheck, { slow: true });
  SIMX.checks.add('wallSlantCheck', wallSlantCheck, { slow: true });
})(typeof window !== 'undefined' ? window : globalThis);
