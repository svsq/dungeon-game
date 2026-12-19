// live/sim_checks_dress.js — selfCheck's part for a look's dressing (dungeon_dress.js): on the dressed floors of the looks run its
// set pieces and their small things keep off the doorways, the traps and the squares round where the hero comes in, a hall's clear
// middle holds only the floor's own wear and the pieces let into it, a wide piece blocks the floor under its width, the rim's pieces
// lie on the rim and what hangs under the rim's cap has floor over it, a painted piece wears the painting its spot picks, nothing of another look's lies there nor any of the biome's old paintings, and over the floors checked the decals, the wall details and the set-piece halls come up to the dressing's numbers, no decal takes more than its share and a room's spike plates keep to the look's trap rule.
// The campaign's floors carry none of it. Node only, like sim_checks.js.
(function (root) {
  const SIMX = root.SIMX, { D, DG, TILE } = SIMX, DGX = root.DGX;
  const SEEDS = [1, 77, 4242, 5];
  // a top corner's web hangs over the top wall (a web laid on the floor is a set piece's): its room's first row lies this many rows under the web's middle
  const WEB_ROWS_OVER = 2;
  // over the floors checked: the decals a floor's 100 cells of floor within the dressing's `floor` band, the wall details per 8 cells
  // of top-wall face against its per8 at least, the wall details' kinds at least, the set-piece halls a floor at least
  // OPEN_MOST: the open floor's decals to 100 of its cells against those by the walls, where its marks keep near the walls
  // ROW_COVER_LEAST: the share of the top and bottom walls' feet a dressing's long foot pieces lie along at the least, by their runs
  const ROW_COVER_LEAST = 0.3, OPEN_MOST = 0.3, WALL_SHARE = 0.3, WALL_KINDS = 7, SET_HALLS = 1, STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  const layFloor = (mode, runSeed, f) => DG.genFloor((runSeed * 31 + f * 1013) >>> 0, f, { mode, runSeed, from: 1, town: 0 });
  const cellAt = (m, x, y) => Math.floor(y / TILE) * m.W + Math.floor(x / TILE);
  const footCell = (m, d) => cellAt(m, d.x, d.y - 1);
  const rockAt = (m, x, y) => x < 0 || y < 0 || x >= m.W || y >= m.H || m.cells[y * m.W + x] === 0;
  const mean = (list) => list.reduce((a, v) => a + v, 0) / Math.max(1, list.length);
  // a hall's entries: its boss hall's set, or every piece of its look's set-pieces for its plan (data_looks.js planEntries)
  const entriesOf = (L, r, P) => (P.set && r.type === 'boss' ? P.set : D.planEntries(L, r.plan));
  const setNames = (entries, P) => new Set([...entries.flatMap((e) => e.n), ...(P.litter || [])]);
  const midNames = (entries) => new Set(entries.filter((e) => e.mid).flatMap((e) => e.n));
  const ALL_SET = new Set([...Object.values(D.ROOM_PLANS).flatMap((P) => [...setNames(P.set || [], P)]), ...Object.values(D.FLOOR_LOOKS).flatMap((L) => D.setPiecesOf(L).flatMap((S) => S.pieces.flatMap((e) => e.n)))]);
  // what a look may draw in its biome's own painting: the dead's bones and lit candles every floor shares, and its shop's wares and sign
  const SHARED_PAINTINGS = new Set(['bones', 'candles', 'shop_sign']);

  // the cells where nothing of a dressing may stand: a door's cells, a trap's plate, the spawn and the stairs
  const keptCells = (m) => { const out = new Set(), mark = (x, y) => out.add(y * m.W + x);
    for (const d of m.doors) for (const [x, y] of d.cells) mark(x, y);
    for (const t of m.traps) for (const [i, j] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) mark(Math.floor(t.x / TILE) + i, Math.floor(t.y / TILE) + j);
    mark(Math.floor(m.spawn.x / TILE), Math.floor(m.spawn.y / TILE)); mark(m.exit.tx, m.exit.ty); mark(m.exit.tx + 1, m.exit.ty);
    if (m.up) mark(m.up.tx, m.up.ty + 1);
    return out; };
  const middleOf = (DR, r) => { const s = Math.min(DR.clear.middle, r.w - 2 * DR.clear.margin, r.h - 2 * DR.clear.margin), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
    return s >= 2 ? (x, y) => x + 0.5 > cx - s / 2 && x + 0.5 < cx + s / 2 && y + 0.5 > cy - s / 2 && y + 0.5 < cy + s / 2 : () => false; };

  function placeIssues(m, DR, tag, out) {
    const kept = keptCells(m), block = new Set(m.block), rim = new Set(m.rim || []);
    for (const d of m.decor) { if (d.wall || !ALL_SET.has(d.n)) continue; const k = footCell(m, d);
      if (kept.has(k)) out.push(`${tag}: ${d.n} stands on a door, a trap or where the hero comes in, at ${k % m.W},${Math.floor(k / m.W)}`);
      for (let i = -(d.span || 0); i <= (d.span || 0); i++) { const c = k + i;
        if (m.cells[c] !== 1) out.push(`${tag}: ${d.n} spreads off the floor at ${c % m.W},${Math.floor(c / m.W)}`);
        else if (d.solid && !block.has(c)) out.push(`${tag}: ${d.n} leaves the floor under its width at ${c % m.W},${Math.floor(c / m.W)} unblocked`); } }
    // (a boss's hall is laid to its look's hall, data_looks.js bossHalls)
    const planOf = (r) => (r.type === 'boss' && D.bossHallOf(D.floorLookOf(m), m.bossType)) || D.ROOM_PLANS[r.plan];
    for (const r of m.rooms) { const P = planOf(r); if (!P || r.type === 'shop' || r.type === 'secret') continue; const inMid = middleOf(DR, r), entries = entriesOf(D.floorLookOf(m), r, P), mid = midNames(entries), names = setNames(entries, P);
      for (const d of m.decals) { const k = cellAt(m, d.x, d.y), x = k % m.W, y = Math.floor(k / m.W);
        if (x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h && inMid(x, y) && !DR.material.includes(d.n) && !mid.has(d.n)) out.push(`${tag}: ${d.n} lies in the clear middle of room ${r.id}`); }
      for (const d of m.decor) { const k = footCell(m, d), x = k % m.W, y = Math.floor(k / m.W);
        if (d.r === r.id && d.solid && names.has(d.n) && !mid.has(d.n) && inMid(x, y)) out.push(`${tag}: ${d.n} stands in the clear middle of room ${r.id}`); } }
    for (const [n, rule] of Object.entries(DR.litter.by || {})) for (const r of m.rooms) { const mine = m.decor.filter((d) => d.r === r.id && d.n === n && !d.wall);
      if (mine.length > rule.most) out.push(`${tag}: room ${r.id} lays ${mine.length} of ${n}, more than ${rule.most}`);
      const reach = (d) => (DR.litter.reach + (d.span || 0) + 1) * TILE;
      for (const q of mine) if (!m.decor.some((d) => d.r === r.id && rule.of.includes(d.alt || d.n) && Math.hypot(d.x - q.x, d.y - q.y) <= reach(d))) out.push(`${tag}: ${n} at ${q.x},${q.y} lies by none of ${rule.of.join(', ')}`); }
    for (const t of m.trim || []) if (!rim.has(t.k)) out.push(`${tag}: the rim piece ${t.n} lies off the rim`);
    for (const d of m.decor) if (d.alt && !(D.floorLookOf(m).alt[d.n] || []).includes(d.alt)) out.push(`${tag}: ${d.n} is painted as ${d.alt}, not one of its look's`);
    // (the ways fit a piece by the painting its spot picks: one moved and still wearing another spot's is drawn wider than fitted)
    for (const d of m.decor) if (d.alt && d.alt !== DGX.paintedAs(D.floorLookOf(m), d)) out.push(`${tag}: ${d.n} at ${d.x},${d.y} is painted as ${d.alt}, not as its spot picks`);
    const L = D.floorLookOf(m), foreign = (n) => !D.lookOwns(L, n) && Object.values(D.FLOOR_LOOKS).some((Q) => Q !== L && D.lookOwns(Q, n));
    for (const d of [...m.decor.filter((q) => !q.wall), ...m.decals, ...(m.trim || [])]) if (foreign(d.n)) out.push(`${tag}: ${d.n} of another look lies on the floor`);
    const shopRooms = new Set(m.rooms.filter((r) => r.type === 'shop').map((r) => r.id));
    const wallKinds = new Set([DR.wall.kinds, (DR.rimHang || {}).kinds, ...Object.values(L.bossHalls).map((h) => (h.wall || {}).kinds)].flatMap((kinds) => Object.keys(kinds || {})));
    for (const d of m.decor) { const n = d.alt || d.n; if (!D.lookOwns(L, n) && !wallKinds.has(n) && !SHARED_PAINTINGS.has(n) && !shopRooms.has(d.r)) out.push(`${tag}: ${n} stands in the biome's old painting, not one of the look's`); }
    for (const d of rimHangsOf(m, DR)) { const k = cellAt(m, d.x, d.y), x = k % m.W, y = Math.floor(k / m.W);
      if (m.cells[(y - 1) * m.W + x] !== 1 || !rockAt(m, x, y + 1)) out.push(`${tag}: ${d.n} hangs under the rim at ${x},${y} with no floor over it or over open floor`); }
  }
  // the pieces hung under the low rim's cap (a dressing's rimHang): their foot lies in a rim cell, a wall detail's on the face over the floor
  const rimHangsOf = (m, DR) => { const rim = new Set(m.rim || []), kinds = (DR.rimHang || {}).kinds || {}; return m.decor.filter((d) => d.wall && kinds[d.n] && rim.has(cellAt(m, d.x, d.y))); };
  const rimUnderFloor = (m) => (m.rim || []).filter((k) => m.cells[k - m.W] === 1).length;

  const rowFootCells = (m) => { let n = 0; for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (m.cells[y * m.W + x] === 1 && (rockAt(m, x, y - 1) || rockAt(m, x, y + 1))) n++; return n; };
  const faceCells = (m) => { let n = 0; for (let y = 2; y < m.H; y++) for (let x = 0; x < m.W; x++) if (m.cells[y * m.W + x] === 1 && rockAt(m, x, y - 1) && rockAt(m, x, y - 2)) n++; return n; };
  // a floor's cells and decals by the rock (within `near` steps of it) and in the open farther in
  const decalsBySide = (m, near) => { const steps = new Int16Array(m.W * m.H).fill(-1), queue = [];
    m.cells.forEach((c, k) => { if (c === 0) { steps[k] = 0; queue.push(k); } });
    for (let i = 0; i < queue.length; i++) { const k = queue[i], x = k % m.W, y = (k - x) / m.W;
      for (const [dx, dy] of STEPS) { const X = x + dx, Y = y + dy, n = Y * m.W + X; if (X < 0 || Y < 0 || X >= m.W || Y >= m.H || steps[n] >= 0) continue; steps[n] = steps[k] + 1; queue.push(n); } }
    const sides = { wall: { cells: 0, decals: 0 }, open: { cells: 0, decals: 0 } }, sideOf = (k) => sides[steps[k] > near ? 'open' : 'wall'];
    m.cells.forEach((c, k) => { if (c === 1) sideOf(k).cells++; }); for (const d of m.decals) sideOf(cellAt(m, d.x, d.y)).decals++;
    return sides; };
  function amountIssues(floors, DR, out) {
    const floorCells = (m) => m.cells.filter((c) => c === 1).length;
    const onFace = (m) => { const under = new Set(rimHangsOf(m, DR)); return m.decor.filter((d) => d.wall && DR.wall.kinds[d.n] && !under.has(d)); };
    const decals = mean(floors.map((m) => m.decals.length * 100 / floorCells(m))), wall = mean(floors.map((m) => onFace(m).length * 8 / Math.max(1, faceCells(m))));
    const kinds = new Set(floors.flatMap((m) => m.decor.filter((d) => d.wall && DR.wall.kinds[d.n]).map((d) => d.n))), halls = mean(floors.map((m) => m.rooms.filter((r) => r.set).length));
    const near = DR.decals.near, sides = near === undefined ? null : floors.map((m) => decalsBySide(m, near)), per100 = (side) => mean(sides.map((s) => s[side].decals * 100 / Math.max(1, s[side].cells)));
    const [fewest, densest] = DR.decals.floor;
    if (decals < fewest || decals > densest) out.push(`dress: ${decals.toFixed(1)} decals to 100 cells of floor against ${fewest}–${densest}`);
    if (sides && per100('open') > OPEN_MOST * per100('wall')) out.push(`dress: ${per100('open').toFixed(1)} decals to 100 cells of the open floor against ${per100('wall').toFixed(1)} by the walls`);
    const row = DR.decals.row;
    if (row) { const covered = mean(floors.map((m) => m.decals.reduce((a, d) => a + (row.runs[d.n] || 0), 0) / Math.max(1, rowFootCells(m))));
      if (covered < ROW_COVER_LEAST) out.push(`dress: its long foot pieces lie along ${covered.toFixed(2)} of the top and bottom walls' feet against ${ROW_COVER_LEAST}`); }
    if (wall < WALL_SHARE * DR.wall.per8) out.push(`dress: ${wall.toFixed(2)} wall details to 8 cells of face against ${DR.wall.per8}`);
    if (kinds.size < WALL_KINDS) out.push(`dress: ${kinds.size} kinds of wall detail`);
    if (halls < SET_HALLS) out.push(`dress: ${halls.toFixed(1)} set-piece halls a floor`);
    const byName = {}; for (const m of floors) for (const d of m.decals) byName[d.n] = (byName[d.n] || 0) + 1;
    const all = floors.reduce((a, m) => a + m.decals.length, 0), [top, most] = Object.entries(byName).reduce((a, e) => (e[1] > a[1] ? e : a), ['', 0]);
    if (most > DR.decals.most * all) out.push(`dress: ${top} is ${(most / all).toFixed(2)} of the decals against ${DR.decals.most}`);
    if (DR.rimHang) { const hung = mean(floors.map((m) => rimHangsOf(m, DR).length * 8 / Math.max(1, rimUnderFloor(m))));
      if (hung < WALL_SHARE * DR.rimHang.per8) out.push(`dress: ${hung.toFixed(2)} pieces under the rim to 8 cells of it against ${DR.rimHang.per8}`); }
  }

  // a pile's pots: none has its own kind for its nearest neighbour in the pile (the dressing's `pile`)
  function pileIssues(m, DR, tag, out) {
    const piles = new Map(); for (const p of m.pots) if (p.stack !== undefined && DR.pile.includes(p.kind)) { if (!piles.has(p.stack)) piles.set(p.stack, []); piles.get(p.stack).push(p); }
    for (const pile of piles.values()) for (const p of pile) { const others = pile.filter((q) => q !== p); if (!others.length) continue;
      const by = others.reduce((a, q) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? q : a));
      if (by.kind === p.kind) out.push(`${tag}: the ${p.kind} at ${p.x},${p.y} stands by a ${by.kind} in its pile`); }
  }
  // what the old furnishing lays in a dressed hall (the dressing's `fill`): no more piles of barrels and crates than `stacks` a stretch,
  // no more bones than the `bones` share of its plan's a stretch
  function fillIssues(m, DR, tag, out) { const F = DR.fill; if (!F) return;
    for (const r of m.rooms) { const P = D.ROOM_PLANS[r.plan]; if (!P || r.type === 'boss') continue; const inR = (o) => DGX.standsIn(r, o), stretches = (r.parts || [r]).length;
      const piles = new Set(m.pots.filter((p) => p.stack !== undefined && inR(p)).map((p) => p.stack)).size, bones = m.decor.filter((d) => d.n === 'bones' && inR(d)).length;
      if (F.stacks !== undefined && piles > F.stacks * stretches) out.push(`${tag}: room ${r.id} lays ${piles} piles in ${stretches} stretches, more than ${F.stacks} a stretch`);
      if (F.bones !== undefined && bones > Math.floor((P.bones || 0) * F.bones) * stretches) out.push(`${tag}: room ${r.id} lays ${bones} bones, more than its plan's share`); }
  }
  // a hall one of its own pieces lights (`lightsHall`) keeps a light of the rule's `yields` only for a chest of its or for another room it
  // reaches; a hall lit stretch by stretch (its `litParts`, else its `parts`) is held to it only in the stretches such a piece stands in
  function yieldIssues(m, L, tag, out) {
    const rule = D.lightRuleOf(L), glow = L.light.glow || {}, LR = DGX.LIGHT_R, inBox = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    const stretchOf = (r, o) => (r.litParts || r.parts || [[r.x, r.y, r.w, r.h]]).findIndex(([x, y, w, h]) => DGX.standsIn({ x, y, w, h }, o));
    const reaches = (o, [x, y, reach]) => Math.hypot(x - o.x, (y - o.y) / DGX.LIGHT_SQUASH) <= reach * TILE;
    const lights = [...m.torches.map((t) => [t.x, t.y, LR[t.kind], t]), ...m.decor.filter((d) => LR[d.n]).map((d) => [d.x, d.y, LR[d.n], d]), ...m.shrines.map((q) => [q.x, q.y, LR.shrine, q])];
    for (const r of m.rooms) { const lit = new Set(m.decor.filter((d) => d.r === r.id && !d.wall && (glow[d.n] || {}).lightsHall).map((d) => stretchOf(r, d)).filter((i) => i >= 0));
      for (const s of m.decor.filter((d) => d.r === r.id && rule.yields.includes(d.n) && lit.has(stretchOf(r, d)))) { const own = [s.x, s.y, LR[s.n]], rest = lights.filter((l) => l[3] !== s);
        const forChest = m.chests.some((c) => inBox(r, Math.floor(c.x / TILE), Math.floor((c.y - 1) / TILE)) && !rest.some((l) => reaches(c, l)));
        const forOther = m.rooms.some((q) => q !== r && Array.from({ length: q.w * q.h }, (_, i) => [q.x + (i % q.w), q.y + Math.floor(i / q.w)]).some(([x, y]) => m.cells[y * m.W + x] === 1 && reaches({ x: (x + 0.5) * TILE, y: (y + 0.5) * TILE + DGX.CELL_FOOT }, own)));
        if (!forChest && !forOther) out.push(`${tag}: a ${s.n} stays in room ${r.id}, which a piece of its own lights`); } }
  }
  // the details on a top wall's face keep DETAIL_GAP apart and hang behind a piece standing against the wall only over its top
  function detailIssues(m, L, tag, out) {
    const widths = Object.assign({}, L.dress.wall.kinds, ...Object.values(L.bossHalls).map((h) => (h.wall || {}).kinds || {}));
    const face = (x, y) => m.cells[y * m.W + x] === 1 && rockAt(m, x, y - 1) && rockAt(m, x, y - 2);
    const rowOf = (d) => { const x = Math.floor(d.x / TILE); for (let y = Math.ceil((d.y + 8) / TILE); y * TILE <= d.y + 8 + DGX.FACE_TOP; y++) if (face(x, y)) return y; return -1; };
    const under = new Set(rimHangsOf(m, L.dress)), hung = m.decor.filter((d) => d.wall && widths[d.n] && !under.has(d)).map((d) => ({ d, w: widths[d.n].w, row: rowOf(d) }));
    for (let i = 0; i < hung.length; i++) for (let j = i + 1; j < hung.length; j++) { const a = hung[i], b = hung[j];
      if (a.row >= 0 && a.row === b.row && Math.abs(a.d.x - b.d.x) < (a.w + b.w) / 2 + DGX.DETAIL_GAP) out.push(`${tag}: ${a.d.n} and ${b.d.n} overlap on the wall at ${a.d.x},${b.d.x}`); }
    for (const { d, w, row } of hung) { if (row < 0) continue;
      const hides = m.decor.find((q) => q.solid && !q.wall && Math.abs(q.y - (row * TILE + DGX.BACK_FOOT)) < DGX.BACK_SLACK && Math.abs(q.x - d.x) < w / 2 + (D.PROP_W[q.n] || 0) / 2 && q.y - (D.PROP_H[q.n] || 2 * TILE) < d.y);
      if (hides) out.push(`${tag}: ${d.n} hangs behind ${hides.n} at ${d.x},${d.y}`); }
  }

  // the ways a dressed floor keeps (dungeon_ways.js): nothing solid stands on a hall's lanes, and no solid piece is drawn over an
  // opening, a passage out of it, the stairs or their way in, nor a wide one over a narrow way up out of its cells (a shop's or a
  // cache's own pieces keep their layout)
  function wayIssues(m, L, tag, out) {
    const at = (x, y) => (x < 0 || y < 0 || x >= m.W || y >= m.H ? undefined : m.cells[y * m.W + x]), keeper = DGX.wayKeeper({ look: L, W: m.W, at, rooms: m.rooms, exit: m.exit, fords: m.waterBridges });
    const things = [...m.decor.filter((d) => d.solid && !d.wall).map((d) => ({ n: d.n, d, cells: Array.from({ length: 2 * (d.span || 0) + 1 }, (_, i) => footCell(m, d) - (d.span || 0) + i) })),
      ...m.chests.map((c) => ({ n: 'chest', cells: [footCell(m, c)] })), ...m.pots.map((p) => ({ n: p.kind, cells: [footCell(m, p)] }))];
    for (const q of things) { const k = q.cells.find((c) => keeper.lane.has(c)); if (k !== undefined) out.push(`${tag}: a ${q.n} stands on a hall's way in at ${k % m.W},${Math.floor(k / m.W)}`); }
    const ownLayout = (d) => d.r !== undefined && L.dress.ways.skip.includes(m.rooms[d.r].type);
    for (const d of m.decor) { if (!d.solid || d.wall || ownLayout(d)) continue; const box = DGX.drawnBox(d.alt || d.n, d.x, d.y);
      if (keeper.sight.some((q) => Math.min(box[2], q[2]) - Math.max(box[0], q[0]) > L.dress.ways.pad && Math.min(box[3], q[3]) - Math.max(box[1], q[1]) > L.dress.ways.pad)) out.push(`${tag}: ${d.alt || d.n} is drawn over a way in or the stairs at ${d.x},${d.y}`);
      if (keeper.hidesWayUp(d.alt || d.n, d.x, d.y)) out.push(`${tag}: ${d.alt || d.n} is drawn over a narrow way up at ${d.x},${d.y}`); }
    for (const q of things) if (q.d && keeper.crowdsOpening(q.d.alt || q.d.n, q.cells.map((k) => [k % m.W, Math.floor(k / m.W)]))) out.push(`${tag}: ${q.d.alt || q.d.n} stands by a hall's opening at ${q.d.x},${q.d.y}`);
    // nothing solid on the water, and no stream's bed, its fords left dry, cuts its room's floor in two
    const wet = new Set(m.water), shut = new Set([...m.block, ...m.pots.map((p) => footCell(m, p))]), wetUnder = m.block.find((k) => wet.has(k));
    if (wetUnder !== undefined) out.push(`${tag}: a solid piece stands on the water at ${wetUnder % m.W},${Math.floor(wetUnder / m.W)}`);
    for (const q of m.waterFeatures || []) { if (!q.bridge) continue; const ford = new Set(q.bridge), bedShut = new Set([...shut, ...q.cells.filter((k) => !ford.has(k))]);
      if (DGX.splitsRoom({ W: m.W, at }, m.rooms[q.room], bedShut)) out.push(`${tag}: the ${q.kind} in room ${q.room} cuts off a piece of its floor only wading reaches`); }
  }
  // a web hung in a top corner faces it: mirrored when its picture is spun into the other corner (a look's `spun`), so its spun corner
  // meets the walls' top edge, not the room
  function webIssues(m, L, tag, out) {
    const rock = (x, y) => x < 0 || y < 0 || x >= m.W || y >= m.H || m.cells[y * m.W + x] === 0;
    for (const d of m.decals) { const x = Math.floor(d.x / TILE), y = Math.floor(d.y / TILE) + WEB_ROWS_OVER;
      if (!L.webs.includes(d.n) || !rock(x, y - WEB_ROWS_OVER) || rock(x, y)) continue; const side = rock(x - 1, y) ? -1 : rock(x + 1, y) ? 1 : 0;
      if (side && d.f !== (side === DGX.spunSide(L, d.n) ? 0 : 1)) out.push(`${tag}: ${d.n} at ${d.x},${d.y} hangs with its spun corner away from its wall`); }
  }
  // a room's spike plates (corridors' rows aside) keep to the look's trap rule: no more than its `perRoom`, and none sharing a row or a
  // column with another of the room's unless the rule lets them line up
  function trapIssues(m, L, tag, out) {
    const T = L.trap, inBox = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    for (const r of m.rooms) { const plates = m.traps.filter((t) => !t.cor && inBox(r, t.x / TILE - 1, t.y / TILE - 1)).map((t) => [t.x / TILE - 1, t.y / TILE - 1]);
      if (T.perRoom !== null && plates.length > T.perRoom) out.push(`${tag}: room ${r.id} lays ${plates.length} spike plates against ${T.perRoom}`);
      if (!T.aligned && plates.some(([x, y], i) => plates.some(([u, v], j) => j > i && (u === x || v === y)))) out.push(`${tag}: room ${r.id} lines its spike plates up in a row`); }
  }
  // every room behind a lock or a secret holds its reward: a chest, a heap of gold or an altar
  function rewardIssues(m, tag, out) {
    const inBox = (r, o) => { const x = Math.floor(o.x / TILE), y = Math.floor((o.y - 1) / TILE); return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; };
    const shut = [...m.locks.map((q) => ['locked', q.room]), ...m.secrets.map((q) => ['secret', q.room])];
    for (const [kind, id] of shut) { const r = m.rooms[id];
      if (![...m.chests, ...m.pots.filter((p) => p.rich || p.kind === 'goldpile'), ...m.shrines].some((o) => inBox(r, o))) out.push(`${tag}: the ${kind} room ${id} holds no reward`); }
  }

  // a prop with several paintings shows more than one of them over the floors checked, once enough of it stand to tell
  const ALT_ENOUGH = 8;
  function altVariantIssues(floors, L, out) {
    for (const [name, paintings] of Object.entries(L.alt)) { if (paintings.length < 2) continue;
      const placed = floors.flatMap((m) => m.decor.filter((d) => d.n === name && d.alt)), shown = new Set(placed.map((d) => d.alt));
      if (placed.length >= ALT_ENOUGH && shown.size < 2) out.push(`dress ${L.id}: ${placed.length} ${name} all painted as ${[...shown][0]}`); }
  }

  function dressCheck(out) {
    const byLook = {};
    for (const sd of SEEDS) for (const [mode, f, campaignFloor] of D.LOOK_FLOORS) { const m = layFloor(mode, sd, f), L = D.floorLookOf(m), tag = `dress ${L.id} ${sd}/${f}`;
      if (!L.dress.decals) { if (m.trim || m.decor.some((d) => d.span !== undefined || d.alt)) out.push(`${tag}: an undressed floor carries a dressing`); continue; }
      placeIssues(m, L.dress, tag, out); pileIssues(m, L.dress, tag, out); fillIssues(m, L.dress, tag, out); yieldIssues(m, L, tag, out); detailIssues(m, L, tag, out); wayIssues(m, L, tag, out); rewardIssues(m, tag, out); webIssues(m, L, tag, out); trapIssues(m, L, tag, out);
      (byLook[L.id] = byLook[L.id] || []).push(m);
      const campaign = layFloor('campaign', sd, campaignFloor);
      if (campaign.trim || campaign.decor.some((d) => d.span !== undefined || d.alt)) out.push(`campaign ${sd}/${campaignFloor}: a floor of the campaign carries a dressing`);
      rewardIssues(campaign, `campaign ${sd}/${campaignFloor}`, out); }
    for (const [id, floors] of Object.entries(byLook)) { amountIssues(floors, D.FLOOR_LOOKS[id].dress, out); altVariantIssues(floors, D.FLOOR_LOOKS[id], out); }
  }

  SIMX.checks.add('dressCheck', dressCheck, { slow: true });
})(typeof window !== 'undefined' ? window : globalThis);
