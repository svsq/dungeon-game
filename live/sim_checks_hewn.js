// live/sim_checks_hewn.js — selfCheck's part for the hewn floors (the looks run's floors, dungeon_hewn.js): each is walked from the
// spawn to the stairs and every room with no prop shutting a way, its halls keep their kept boxes open, its water is only its look's
// small waters within their share (no deep water, no crossing over it), its rifts are crossed by a deck that lands, nothing stands in
// the water or over the dark, its rim lies on rock with no face; over the floors checked its walls are broken, its relief comes up,
// every kind of its small waters is laid and its chests and doors keep near the campaign's.
// Node only, like sim_checks.js.
(function (root) {
  const SIMX = root.SIMX, { D, DG, ENEMIES, TILE } = SIMX, DGX = root.DGX;
  const SEEDS = [1, 77, 4242, 5];
  // over the floors checked: the share of the edge in straight runs at most, the relief details a floor at least (the glacier's
  // drop is its rift alone, on a floor in two at most, and no hall of its sinks into a pit: a floor of it keeps three), the share of the
  // campaign's chests and doors on the floors of the same numbers kept at least (a look laid as caves keeps its cavern's share of the
  // doors), the share of a rift's look's floors it crosses [least, most]: one floor in two at most, the floor not built round it
  const STRAIGHT_MAX = 0.7, RELIEF_MIN = 2.5, CHESTS_KEPT = 0.7, DOORS_KEPT = 0.6, RIFT_SHARE = [0.2, 0.5];
  const WALKED = new Set([1, 4, 5]), ROCK = new Set([0, 4]);
  const layFloor = (mode, runSeed, f) => DG.genFloor((runSeed * 31 + f * 1013) >>> 0, f, { mode, runSeed, from: 1, town: 0 });
  const cellOf = (m, o) => Math.floor(o.y / TILE) * m.W + Math.floor(o.x / TILE);
  const rockAt = (m, x, y) => x < 0 || y < 0 || x >= m.W || y >= m.H || ROCK.has(m.cells[y * m.W + x]);
  const roomCells = (m, r) => { const out = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) out.push(y * m.W + x); return out; };
  const mean = (list) => list.reduce((a, v) => a + v, 0) / Math.max(1, list.length);
  // the cells reached on foot from the spawn, `shut` cells left out
  const walk = (m, shut = new Set()) => { const seen = new Uint8Array(m.W * m.H), s0 = cellOf(m, m.spawn), st = [s0]; seen[s0] = 1;
    while (st.length) { const k = st.pop(); for (const d of [1, -1, m.W, -m.W]) { const n = k + d; if (!seen[n] && WALKED.has(m.cells[n]) && !shut.has(n)) { seen[n] = 1; st.push(n); } } }
    return seen; };
  // a two-level hall's drop: two rows of deep cells across its box, its railing standing on them (dungeon_rooms.js)
  const dropsOf = (m) => new Set(m.rooms.filter((r) => r.tier).flatMap((r) => roomCells(m, r).filter((k) => Math.floor(k / m.W) - r.tier.y === 0 || Math.floor(k / m.W) - r.tier.y === 1)));
  const waterOf = (m) => { const wet = new Set(m.water), pits = new Set(m.pits), drops = dropsOf(m);
    const deep = (k) => m.cells[k] === 6 && !pits.has(k) && !drops.has(k);
    return { wet, pits, drops, deep, inWater: (k) => wet.has(k) || deep(k) }; };

  function walkIssues(m, tag, out) {
    if (m.cells[cellOf(m, m.spawn)] !== 1) out.push(`${tag}: the spawn is not on the floor`);
    const seen = walk(m);
    if (!seen[m.exit.ty * m.W + m.exit.tx]) out.push(`${tag}: the stairs are not reached from the spawn`);
    const lost = m.cells.findIndex((c, k) => c === 1 && !seen[k]); if (lost >= 0) out.push(`${tag}: floor at ${lost % m.W},${Math.floor(lost / m.W)} cut off`);
    for (const r of m.rooms) if (!roomCells(m, r).some((k) => seen[k])) out.push(`${tag}: the ${r.type} room ${r.id} is not reached`);
    // (props as walls: the merchant's counter closes the space behind it on purpose, the shop is one built piece)
    const shop = m.rooms.find((r) => r.type === 'shop'), inShop = new Set(shop ? roomCells(m, shop) : []), blocked = new Set(m.block.concat(m.pots.map((p) => cellOf(m, p))));
    const free = walk(m, blocked), hid = SIMX.secretMask(m);
    const shut = m.cells.findIndex((c, k) => c === 1 && !free[k] && !blocked.has(k) && !inShop.has(k) && !hid.has(k)); if (shut >= 0) out.push(`${tag}: floor at ${shut % m.W},${Math.floor(shut / m.W)} shut off by the props`);
    for (const d of m.doors) if (!d.cells.some(([x, y]) => free[y * m.W + x])) out.push(`${tag}: the door at ${d.cells[0]} is shut off by the props`);
    for (const c of m.chests) { const k = cellOf(m, c); if (![0, 1, -1, m.W, -m.W].some((o) => free[k + o])) out.push(`${tag}: the chest at ${Math.round(c.x)},${Math.round(c.y)} is shut off by the props`); }
  }

  function hallIssues(m, tag, out) {
    const halls = m.rooms.filter((r) => r.form);
    if (!halls.length) out.push(`${tag}: no hall is cut to a form`);
    for (const r of halls) for (const [bx, by, bw, bh] of DGX.keptBoxes(r)) for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++)
      if (m.cells[y * m.W + x] !== 1) { out.push(`${tag}: hall ${r.id}'s kept box is not floor at ${x},${y}`); return; }
  }

  // the cells of `cells` four ways joined to `from`
  const joined = (W, cells, from) => { const own = new Set(cells), seen = new Set([from]), todo = [from];
    for (let i = 0; i < todo.length; i++) for (const d of [1, -1, W, -W]) { const n = todo[i] + d; if (own.has(n) && !seen.has(n)) { seen.add(n); todo.push(n); } }
    return seen; };
  const inRange = (v, [lo, hi]) => v >= lo && v <= hi;
  // a stream (a fountain's or a culvert's) runs unbroken from its top wall to its drain over a dry ford, as wide as its look lays
  // it, in a room that takes water
  const streamIssues = (m, q, where, kind) => { const r = m.rooms[q.room], sx = Math.floor(q.x / TILE), seen = joined(m.W, q.cells, q.source), out = [];
    if (DGX.DRY_ROLES.has(r.type)) out.push(`${where} in the ${r.type} room`);
    if (!inRange(q.width, kind.width)) out.push(`${where} ${q.width} cells wide in room ${r.id}, off its look's ${kind.width.join('–')}`);
    if (!seen.has(q.drain) || seen.size !== q.cells.length || !q.bridge.length) out.push(`${where} or its ford broken in room ${r.id}`);
    if (!rockAt(m, sx, r.y - 1) || (r.form && m.cells[r.y * m.W + sx] !== 1)) out.push(`${where} in room ${r.id} not out of its top wall`);
    return out; };
  // a leak: its foot floor under a top wall two rows high, its face flat across its hole (a hole the look lays, `lift` its range), its
  // puddle the size its look sets, joined to the foot and hugging the wall (PUDDLE_ROWS rows under it at most), in a room that takes water
  const leakIssues = (m, q, where, kind, wet) => { const at = (x, y) => (x < 0 || y < 0 || x >= m.W || y >= m.H ? undefined : m.cells[y * m.W + x]), x = q.cell % m.W, y = q.wallY, out = [];
    if (DGX.DRY_ROLES.has(m.rooms[q.room].type)) out.push(`${where} in the ${m.rooms[q.room].type} room`);
    if (at(x, y) !== 1 || !rockAt(m, x, y - 1) || !rockAt(m, x, y - 2)) out.push(`${where} not at the foot of a top wall`);
    if (!kind.holes.includes(q.hole) || !inRange(q.lift, kind.lift)) out.push(`${where} out of a hole its look lays no such way`);
    else if (!DGX.flatFace(at, q.x, y, D.FLOOR_LOOKS[m.look].dress.wall.kinds[q.hole].w / 2)) out.push(`${where} out of a hole across a step or a corner of the wall`);
    if (!inRange(q.cells.length, kind.puddle) || q.cells[0] !== q.cell || joined(m.W, q.cells, q.cell).size !== q.cells.length || q.cells.some((k) => !wet.has(k))) out.push(`${where}: its puddle off its size or broken`);
    if (q.cells.some((k) => Math.floor(k / m.W) - y >= DGX.PUDDLE_ROWS)) out.push(`${where}: its puddle runs off its wall's foot`);
    return out; };
  const FEATURE_ISSUES = { fountain: streamIssues, stream: streamIssues, leak: leakIssues };
  function waterIssues(m, tag, out) {
    const W = m.W, { wet, deep } = waterOf(m), spec = D.FLOOR_LOOKS[m.look].waters, laid = {};
    const deepAt = m.cells.findIndex((c, k) => deep(k)); if (deepAt >= 0) out.push(`${tag}: deep water at ${deepAt % W},${Math.floor(deepAt / W)}, which a hewn floor lays none of`);
    for (const k of wet) if (m.cells[k] !== 1) out.push(`${tag}: water off the floor at ${k % W},${Math.floor(k / W)}`);
    for (const k in m.waterFlow) if (!wet.has(+k) || !(m.waterFlow[k] >= 0 && m.waterFlow[k] <= 3)) { out.push(`${tag}: a stream's flow off its water`); break; }
    for (const c of m.crossings) if (!c.chasm) out.push(`${tag}: a ${c.kind} over water, which a hewn floor lays none of`);
    if (!spec) { if (wet.size || m.waterFeatures.length) out.push(`${tag}: water on a look with no small waters`); return; }
    for (const q of m.waterFeatures) { const where = `${tag}: a ${q.kind}`, kind = spec.kinds[q.kind];
      if (!kind || !FEATURE_ISSUES[q.kind]) { out.push(`${where}, which its look lays none of`); continue; }
      laid[q.kind] = (laid[q.kind] || 0) + 1;
      FEATURE_ISSUES[q.kind](m, q, where, kind, wet).forEach((s) => out.push(s)); }
    for (const [name, n] of Object.entries(laid)) if (n > spec.kinds[name].n[1]) out.push(`${tag}: ${n} of ${name} on a floor, over its look's ${spec.kinds[name].n[1]}`);
    const walked = m.cells.filter((c) => WALKED.has(c)).length, covered = wet.size + m.waterFeatures.reduce((a, q) => a + (q.bridge || []).length, 0);
    if (covered > spec.share * walked) out.push(`${tag}: water on ${covered} of ${walked} cells, over its look's share ${spec.share}`);
  }

  function riftIssues(m, tag, out) {
    const under = new Set(m.chasmUnder);
    for (const k of m.pits) if (m.cells[k] !== 6) { out.push(`${tag}: a pit cell is not deep`); break; }
    for (const k of m.pits) if (rockAt(m, k % m.W, Math.floor(k / m.W) - 1)) { out.push(`${tag}: a pit cell under a wall's face at ${k % m.W},${Math.floor(k / m.W)}`); break; }
    for (const c of m.crossings.filter((q) => q.rift)) { const across = c.axis === 'x' ? m.W : 1;
      if (!c.chasm || c.cells.some((k) => m.cells[k] !== 1 || !under.has(k))) out.push(`${tag}: a rift's deck is not floor over the dark`);
      if (!c.cells.some((k) => [across, -across].some((o) => m.pits.includes(k + o)))) out.push(`${tag}: a rift's deck with no dark beside it`);
      if (!DG.chasmBridgeLands(m, c)) out.push(`${tag}: a rift's bridge lands nowhere at an end`);
      if (c.posts.length) out.push(`${tag}: a rift's deck with posts in the way`); }
  }

  function standIssues(m, tag, out) {
    const { inWater, pits } = waterOf(m), deck = new Set(m.crossings.flatMap((c) => c.cells)), off = (k) => inWater(k) || pits.has(k) || deck.has(k);
    const things = [['monster', m.enemies.filter((e) => !ENEMIES[e.type].lurk && !ENEMIES[e.type].deep)], ['chest', m.chests], ['pot', m.pots], ['prop', m.decor.filter((d) => !d.wall && !d.lift)],
      ['fire', m.torches.filter((t) => t.kind !== 'wall')], ['altar', m.shrines]];
    for (const [what, list] of things) for (const o of list) if (off(cellOf(m, o))) out.push(`${tag}: a ${what} in the water, a pit or on a crossing at ${Math.round(o.x)},${Math.round(o.y)}`);
    for (const t of m.traps) for (const [i, j] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) if (off((t.y / TILE + j) * m.W + t.x / TILE + i)) { out.push(`${tag}: a spike plate in the water or over a pit`); break; }
  }

  function rimIssues(m, tag, out) {
    if (!Array.isArray(m.rim) || !m.rim.length) { out.push(`${tag}: no rim`); return; }
    const rim = new Set(m.rim);
    for (const k of rim) { const x = k % m.W, y = Math.floor(k / m.W);
      if (!rockAt(m, x, y) || !rockAt(m, x, y + 1) || !rockAt(m, x, y + 2)) { out.push(`${tag}: a rim cell off the rock or on a wall face at ${x},${y}`); return; }
      if (![-1, 0, 1].some((j) => [-1, 0, 1].some((i) => (i || j) && !rockAt(m, x + i, y + j)))) { out.push(`${tag}: a rim cell by no open floor at ${x},${y}`); return; } }
    // (the floor's lower edge: the rock under an open cell, with rock under it too, carries the rim)
    for (let k = 0; k < m.W * (m.H - 2); k++) { const x = k % m.W, y = Math.floor(k / m.W);
      if (!rockAt(m, x, y) && rockAt(m, x, y + 1) && rockAt(m, x, y + 2) && rockAt(m, x, y + 3) && !rim.has(k + m.W)) { out.push(`${tag}: the edge under ${x},${y} has no rim`); return; } }
  }

  function thinWallIssues(m, tag, out) {
    for (let y = 1; y < m.H - 1; y++) for (let x = 0; x < m.W; x++) if (!m.cells[y * m.W + x] && m.cells[(y - 1) * m.W + x] && m.cells[(y + 1) * m.W + x]) { out.push(`${tag}: one-cell wall between floors at ${x},${y}`); return; }
  }

  // a hero of the sim's own size walked along the path field, as a bot goes, from the spawn to the stairs, to each hall's middle and to each
  // crossing: from cell centre to cell centre, every WALK_SAMPLE px, he meets no wall, block or wall prop (a door's cells open as he comes,
  // a hall's middle may lie in a pit, so he goes to the floor nearest it). `rest` is where he stands in a cell, as the bot aims
  const WALK_SAMPLE = 4, WALK_REPORTS = 3, REST = [TILE / 2, TILE / 2 + 2];
  function stepWalkIssues(m, tag, out) {
    const { flow, boxHit, K } = SIMX, doorCells = new Set(m.doors.flatMap((d) => d.cells.map(([x, y]) => y * m.W + x)));
    const centre = (k) => [(k % m.W) * TILE + REST[0], Math.floor(k / m.W) * TILE + REST[1]], from = cellOf(m, m.spawn);
    const nearestFloor = (x, y) => { let best = null; for (let k = 0; k < m.cells.length; k++) if (m.cells[k] === 1) { const d = Math.hypot((k % m.W + 0.5) * TILE - x, (Math.floor(k / m.W) + 0.5) * TILE - y); if (!best || d < best[0]) best = [d, k]; } return best[1]; };
    const goals = [['the stairs', m.exit.ty * m.W + m.exit.tx], ...m.rooms.filter((r) => r.type !== 'secret').map((r) => [`room ${r.id}`, nearestFloor((r.x + r.w / 2) * TILE, (r.y + r.h / 2) * TILE)]),
      ...m.crossings.map((c, i) => [`crossing ${i} (${c.kind})`, c.cells[0]])];
    let reports = 0;
    for (const [what, goal] of goals) { const F = flow(m, goal % m.W, Math.floor(goal / m.W), 1); if (F[from] < 0) continue;
      for (let k = from; F[k] > 0 && reports < WALK_REPORTS;) { const next = [1, -1, m.W, -m.W].map((o) => k + o).find((n) => F[n] === F[k] - 1), [x0, y0] = centre(k), [x1, y1] = centre(next), n = Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) / WALK_SAMPLE);
        for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, y = y0 + (y1 - y0) * i / n; if (doorCells.has(cellOf(m, { x, y: y - REST[1] + TILE / 2 })) || !boxHit(m, x, y, K.R, false)) continue;
          out.push(`${tag}: the walk to ${what} meets a wall at ${Math.floor(x / TILE)},${Math.floor(y / TILE)}`); reports++; break; }
        k = next; } }
  }

  const FLOOR_ISSUES = [stepWalkIssues, walkIssues, hallIssues, waterIssues, riftIssues, standIssues, rimIssues, thinWallIssues];

  // the share of the floor's edge (a floor cell's side on rock) in straight runs of five cells and more
  const straightShare = (m) => { let sides = 0;
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (m.cells[y * m.W + x] === 1) for (const [dx, dy] of [[0, 1], [0, -1], [1, 0], [-1, 0]]) if (rockAt(m, x + dx, y + dy)) sides++;
    return DG.straightRuns(m.cells, m.W, m.H, () => false).reduce((a, run) => a + run.n, 0) / Math.max(1, sides); };
  const reliefDetails = (m) => m.waterFeatures.length + (m.streams || []).length + m.crossings.length + m.rooms.filter((r) => r.shape === 'pit').length;
  const doorsOf = (m) => m.doors.filter((d) => !d.arena).length;

  function shapeIssues(floors, out) {
    const byLook = {}; for (const q of floors) (byLook[q.hewn.look] = byLook[q.hewn.look] || []).push(q);
    for (const [look, list] of Object.entries(byLook)) { const maps = list.map((q) => q.hewn), rifts = D.reliefOf(D.FLOOR_LOOKS[look], 'rift');
      const st = mean(maps.map(straightShare)), relief = mean(maps.map(reliefDetails)), crossed = mean(maps.map((m) => (m.crossings.some((c) => c.rift) ? 1 : 0)));
      if (st > STRAIGHT_MAX) out.push(`hewn ${look}: ${Math.round(st * 100)} % of the edge in straight runs`);
      if (relief < RELIEF_MIN) out.push(`hewn ${look}: ${relief.toFixed(1)} relief details a floor`);
      if (rifts ? !inRange(crossed, RIFT_SHARE) : crossed > 0) out.push(`hewn ${look}: a rift crosses ${Math.round(crossed * 100)} % of its floors`);
      const waters = D.FLOOR_LOOKS[look].waters, kinds = new Set(maps.flatMap((m) => m.waterFeatures.map((q) => q.kind)));
      for (const [name, kind] of Object.entries(waters ? waters.kinds : {})) if (kind.n[1] > 0 && !kinds.has(name)) out.push(`hewn ${look}: no ${name} on any of its ${maps.length} floors checked`); }
    const hewnMean = (count) => mean(floors.map((q) => count(q.hewn))), plainMean = (count) => mean(floors.map((q) => count(q.campaign)));
    if (hewnMean((m) => m.chests.length) < CHESTS_KEPT * plainMean((m) => m.chests.length)) out.push(`hewn: ${hewnMean((m) => m.chests.length).toFixed(1)} chests a floor against the campaign's ${plainMean((m) => m.chests.length).toFixed(1)}`);
    // (a look laid as caves opens its halls to each other: only its chambers off a passage take doors, the share its cavern keeps)
    for (const [look, list] of Object.entries(byLook)) { const C = D.FLOOR_LOOKS[look].cavern, kept = C ? C.shape.doors : DOORS_KEPT;
      const got = mean(list.map((q) => doorsOf(q.hewn))), plain = mean(list.map((q) => doorsOf(q.campaign)));
      if (got < kept * plain) out.push(`hewn ${look}: ${got.toFixed(1)} doors a floor against the campaign's ${plain.toFixed(1)}`); }
  }

  function hewnFloorsCheck(out) {
    const floors = [];
    for (const sd of SEEDS) for (const [mode, f, campaignFloor] of D.LOOK_FLOORS) { const tag = `hewn ${mode} ${sd}/${f}`; let hewn;
      try { hewn = layFloor(mode, sd, f); } catch (e) { out.push(`${tag}: not laid: ${e.message}`); continue; }
      const campaign = layFloor('campaign', sd, campaignFloor);
      if ('rim' in campaign || campaign.rooms.some((r) => r.form)) out.push(`campaign ${sd}/${campaignFloor}: a floor of the campaign carries a hewn floor's rim or forms`);
      for (const issues of FLOOR_ISSUES) issues(hewn, tag, out);
      floors.push({ hewn, campaign }); }
    shapeIssues(floors, out);
  }

  SIMX.checks.add('hewnFloorsCheck', hewnFloorsCheck, { slow: true });
})(typeof window !== 'undefined' ? window : globalThis);
