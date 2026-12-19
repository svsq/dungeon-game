// live/dungeon_dress.js — a look's dressing of a hewn floor (data_looks.js `dress`): each hall's set piece by its plan
// (ROOM_PLANS `set`), the small things round its pieces, the wear, stains and rubble on its floor, the details on its top walls,
// the rim's corner and end pieces, and the paintings the old props take on this look. A hall's middle and the squares round where
// the hero comes in, the stairs, the doors and the traps stay clear. It draws from streams of its own: nothing else on the floor
// moves, and a floor whose look has no dressing never comes here. Painting names with no art yet are laid all the same: the
// scene leaves out what the manifest lacks, and a new batch shows up where the map put it.
(function (root) {
  const DGX = root.DGX, D = root.DATA, { TILE, mul32, mix32, shuffleBy } = D;
  // (the flat litter's marks are thinned on their own stream once laid, so the pieces the dressing lays stay where they were)
  const DRESS_SEED = 0x5d7e55, DECAL_SEED = 0x5d7e5d, LITTER_FLAT_SEED = 0x5d7e1f;
  const N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // a piece against the top wall stands this far down its first row (view px), as the plans' back rows do
  const BACK_FOOT = 22;
  // a piece whose foot lies this near a back row's foot stands against the top wall (view px)
  const BACK_SLACK = 4;
  // how far a piece laid round another looks for its cell, unless its entry sets `reach` (cells)
  const BY_REACH = 2;
  // the sides a piece is laid on in the other's row: either, or only to its left (-1) or right (1)
  const SIDEWAYS = { beside: 0, left: -1, right: 1 };
  // a piece laid left or right of another takes the other side only when its own has no room: the cells there come after (cells)
  const OFF_SIDE = 2 * BY_REACH + 2;
  // how many times a wall detail is drawn again when it falls across a step of the wall
  const FIT_PICKS = 3;
  // a piece lying flat in the floor keeps this many cells off deep water (a lid at the brink read as a box over the water)
  const FLAT_DEEP_GAP = 1;
  // a piece lying flat in the floor, `n` centred on (px, py): every cell under its drawn box dry floor, no deep water FLAT_DEEP_GAP
  // cells round it (`at` the map's cells, `wet` its water cells)
  // a piece lying flat, `n` centred on (px, py), and a thing standing with its foot at footY: their drawn boxes (view px)
  const flatHalf = (n) => [(D.PROP_W[n] || TILE) / 2, (D.PROP_H[n] || TILE) / 2];
  const flatBox = (n, px, py) => { const [hw, hh] = flatHalf(n); return [px - hw, py - hh, px + hw, py + hh]; };
  const standBox = (n, px, footY) => { const hw = (D.PROP_W[n] || TILE) / 2; return [px - hw, footY - (D.PROP_H[n] || TILE), px + hw, footY]; };
  const boxesMeet = (a, b) => a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3];
  const flatDry = (at, wet, W, n, px, py) => { const [bx0, by0, bx1, by1] = flatBox(n, px, py);
    const x0 = Math.floor(bx0 / TILE), x1 = Math.floor((bx1 - 1) / TILE), y0 = Math.floor(by0 / TILE), y1 = Math.floor((by1 - 1) / TILE);
    for (let j = y0 - FLAT_DEEP_GAP; j <= y1 + FLAT_DEEP_GAP; j++) for (let i = x0 - FLAT_DEEP_GAP; i <= x1 + FLAT_DEEP_GAP; i++) {
      if (at(i, j) === DGX.DEEP_CELL) return false;
      if (i >= x0 && i <= x1 && j >= y0 && j <= y1 && (at(i, j) !== 1 || wet.has(j * W + i))) return false; }
    return true; };
  // a piece standing with its foot in row y, `n` centred on px: no deep water under its drawn width nor FLAT_DEEP_GAP cells round it
  const clearOfDeep = (at, n, px, y) => { const hw = (D.PROP_W[n] || TILE) / 2, x0 = Math.floor((px - hw) / TILE), x1 = Math.floor((px + hw - 1) / TILE);
    for (let j = y - FLAT_DEEP_GAP; j <= y + FLAT_DEEP_GAP; j++) for (let i = x0 - FLAT_DEEP_GAP; i <= x1 + FLAT_DEEP_GAP; i++) if (at(i, j) === DGX.DEEP_CELL) return false;
    return true; };
  // pieces standing snug may come this close, as a share of their two half widths
  const SNUG_OVERLAP = 0.8;
  // how many rows further than its depth the wall may stand behind a backed row piece (a hall's back wall steps)
  const BACKED_SLACK = 1;
  // a wide piece blocks the cells its drawn width covers, less this much at each end (view px)
  const SPAN_INSET = 8;
  // a light's reach is read on the floor squashed to the view's slant, as the generator's lightRoom reads it
  const LIGHT_SQUASH = 0.8;
  // a wall detail keeps this far from a sconce, a hanging or a door (view px), and its foot this far over the wall's foot is the face's top;
  // its foot is set this far over the top of the floor row under the face, with its lift over that (the scene hangs it by its foot)
  const WALL_GAP = 6, FACE_TOP = 56, DETAIL_FOOT = 8;
  // two wall details keep this far apart (view px): the brick between them shows
  const DETAIL_GAP = 4;
  // a source of water on a top wall (a fountain, a culvert, a leak's hole) keeps the details this many cells off
  const SOURCE_GAP = 2;
  // a decal's scale over its table size [least, span]; a decal is jittered this far round its cell's middle (share of a cell)
  const DECAL_SCALE = [0.85, 0.3], DECAL_JITTER = 0.6;
  // a rubble heap at a wall's foot leans this far toward the wall (share of a cell)
  const FOOT_LEAN = 0.1;
  // a bend of the low rim a kit piece covers, round a rim cell: the rim cells it takes and the open cells it wants; `side` 0 puts the
  // piece's left edge on the cell's left edge, 1 its right edge on the cell's right edge; its foot lies `foot` rows under the cell's top
  const TRIMS = {
    outerL: { rim: [[0, 0], [0, -1], [1, 0]], open: [[1, -1]], side: 0, foot: 1 },
    outerR: { rim: [[0, 0], [0, -1], [-1, 0]], open: [[-1, -1]], side: 1, foot: 1 },
    innerL: { rim: [[0, 0], [1, 0], [0, 1]], open: [[0, -1], [-1, 0]], side: 0, foot: 2 },
    innerR: { rim: [[0, 0], [-1, 0], [0, 1]], open: [[0, -1], [1, 0]], side: 1, foot: 2 },
    endL: { rim: [[0, 0], [1, 0]], open: [[-1, 0], [0, -1]], side: 0, foot: 1 },
    endR: { rim: [[0, 0], [-1, 0]], open: [[1, 0], [0, -1]], side: 1, foot: 1 },
  };

  // a piece against the top wall, or hung on its face, `hw` view px either side of `px` over the floor row y: every cell it covers has
  // floor at y and rock over it as many cells high (up to the face's FACE_ROWS) as the cell under its middle, so it stands whole on one
  // flat stretch of face of one height, never across a step of the wall or round its corner
  const FACE_ROWS = 2;
  const flatFace = (at, px, y, hw) => { const rockAt = (x, ry) => { const c = at(x, ry); return c === 0 || c === 4 || c === undefined; };
    const height = (x) => { let n = 0; while (n < FACE_ROWS && rockAt(x, y - 1 - n)) n++; return n; }, mid = height(Math.floor(px / TILE));
    if (!mid) return false;
    for (let x = Math.floor((px - hw) / TILE); x <= Math.floor((px + hw - 1) / TILE); x++) if (at(x, y) !== 1 || height(x) !== mid) return false;
    return true; };
  const spanOf = (n) => Math.max(0, Math.floor(((D.PROP_W[n] || 0) - 2 * SPAN_INSET) / (2 * TILE)));
  // the raw product of two odd primes keeps the parity of the coordinates, so on cells of even coordinates a list of two always gave its first
  const pickBy = (list, x, y) => list[mix32(Math.imul(Math.round(x), 73856093) ^ Math.imul(Math.round(y), 19349663)) % list.length];
  // the painting a look draws an old prop as (its `alt`), picked by place
  const paintedAs = (look, d) => pickBy(look.alt[d.n], d.x, d.y);

  // ctx: the fill stage's floor and its helpers (dungeon_fill.js)
  const dresser = (ctx) => {
    const { look, seed, W, H, at, rooms, wet, used, bulk, wide, key, free, claim, doorway, half, decor, pots, chests, torches, shrines, traps, doors,
      spawn, exit, up, crossings, secrets, hangs, hungAt, doorTop, waterFeatures, wx, wy, bossType, enemies, partsOf, litPartsOf, ways } = ctx;
    const DR = look.dress, SP = DR.sets, Dz = mul32(seed ^ DRESS_SEED), dri = (lo, hi) => lo + Math.floor(Dz() * (hi - lo + 1)), pick = (list) => list[Math.floor(Dz() * list.length)];
    const inBox = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
    const rock = (x, y) => { const c = at(x, y); return c === 0 || c === undefined; };
    const offDeepSet = new Set(DR.offDeep || []), flatSet = new Set(DR.flat || []), isDecal = (n) => n.startsWith('dc_') || flatSet.has(n);
    const cellK = (o) => Math.floor((o.y - 1) / TILE) * W + Math.floor(o.x / TILE);
    // the cells kept clear round where the hero comes in, the stairs, the doors, the traps, the start's fire, the altars and chests
    const zone = new Set(), clearRound = (x, y, r) => { for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) zone.add((y + j) * W + x + i); }, hero = DR.clear.hero;
    clearRound(Math.floor(spawn.x / TILE), Math.floor(spawn.y / TILE), hero);
    if (up) clearRound(up.tx, up.ty + 1, hero);
    for (const dx of [0, 1]) clearRound(exit.tx + dx, exit.ty, hero);
    for (const d of doors) for (const [x, y] of d.cells) clearRound(x, y, hero);
    for (const t of traps) for (const [i, j] of [[-1, -1], [0, -1], [-1, 0], [0, 0]]) clearRound(Math.floor(t.x / TILE) + i, Math.floor(t.y / TILE) + j, hero);
    for (const o of [...torches.filter((t) => t.kind === 'fire'), ...shrines]) clearRound(Math.floor(o.x / TILE), Math.floor(o.y / TILE), hero);
    for (const c of chests) clearRound(Math.floor(c.x / TILE), Math.floor((c.y - 1) / TILE), 0);
    for (const c of crossings) for (const k of c.cells) zone.add(k);
    // the boss's own hall (data_looks.js bossHalls) keeps its boss's ground open
    const bossHall = D.bossHallOf(look, bossType);
    if (bossHall) for (const e of enemies) if (D.BOSSES[e.type]) clearRound(Math.floor(e.x / TILE), Math.floor(e.y / TILE), bossHall.clear);
    // a hall's clear middle: a square `middle` cells a side, never past the room less `margin` cells each side
    const middleOf = new Map(rooms.map((r) => { const s = Math.min(DR.clear.middle, r.w - 2 * DR.clear.margin, r.h - 2 * DR.clear.margin), cx = r.x + r.w / 2, cy = r.y + r.h / 2;
      return [r.id, s >= 2 ? [cx - s / 2, cy - s / 2, cx + s / 2, cy + s / 2] : null]; }));
    const inMiddle = (r, x, y) => { const q = middleOf.get(r.id); return !!q && x + 0.5 > q[0] && x + 0.5 < q[2] && y + 0.5 > q[1] && y + 0.5 < q[3]; };
    const secretCells = new Set(secrets.flatMap((q) => { const r = rooms[q.room], out = [...q.hide]; for (let y = r.y - 1; y <= r.y + r.h; y++) for (let x = r.x - 1; x <= r.x + r.w; x++) out.push(y * W + x); return out; }));
    // the cells things stand on: no other thing stands there, and a room's floor must stay one piece round them
    const hard = new Set(); const harden = (x, y) => hard.add(y * W + x);
    for (const o of [...chests, ...pots, ...shrines, ...torches.filter((t) => t.kind !== 'wall')]) hard.add(cellK(o));
    for (const d of decor) if (d.solid && !d.wall) for (let i = -(d.span || 0); i <= (d.span || 0); i++) hard.add(cellK(d) + i);
    const mouthsOf = (r) => { const out = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (at(x, y) === 1 && N4.some(([dx, dy]) => { const c = at(x + dx, y + dy); return (c === 1 || c === 4 || c === 5) && !inBox(r, x + dx, y + dy); })) out.push([x, y]); return out; };
    // (a way in something of a neighbour's already stands on, a lamp of a room whose box overlaps, is no way in to keep open)
    const keepsRoom = (r, cs) => { const add = new Set(cs.map(([x, y]) => y * W + x)), open = (x, y) => inBox(r, x, y) && at(x, y) === 1 && !hard.has(y * W + x) && !add.has(y * W + x);
      const mouths = mouthsOf(r).filter(([x, y]) => !hard.has(y * W + x)); if (!mouths.length) return true; if (!mouths.every(([x, y]) => open(x, y))) return false;
      const seen = new Set(mouths.map(([x, y]) => y * W + x)), st = mouths.slice(); let total = 0;
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (open(x, y)) total++;
      while (st.length) { const [x, y] = st.pop(); for (const [dx, dy] of N4) { const nx = x + dx, ny = y + dy, k = ny * W + nx; if (open(nx, ny) && !seen.has(k)) { seen.add(k); st.push([nx, ny]); } } }
      return seen.size === total; };
    const cellsOf = (r, f) => { const out = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (at(x, y) === 1 && f(x, y)) out.push([x, y]); return out; };
    const shuffled = (a) => shuffleBy(a, Dz);
    const placedIn = (r, names) => decor.filter((d) => d.r === r.id && !d.wall && names.includes(d.n));
    const footCells = (d) => spanCells(Math.floor(d.x / TILE), Math.floor((d.y - 1) / TILE), d.span || 0).map(([x, y]) => y * W + x);
    const wideOf = (d) => wide.find(([ex, ey]) => ex === d.x && ey === Math.floor((d.y - 1) / TILE));
    // room for a piece n at (x, y): no bulk round it and no drawn width over its own; the pieces it stands snug by may come up to
    // SNUG_OVERLAP of the two half widths, side by side
    const roomyFor = (x, y, n, snug) => { const near = new Set(snug.flatMap(footCells)), nearWide = new Set(snug.map(wideOf));
      for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) if (bulk.has(key(x + i, y + j)) && !near.has((y + j) * W + x + i)) return false;
      return !wide.some((q) => Math.abs(q[1] - y) <= 1 && Math.abs(q[0] - wx(x)) < (nearWide.has(q) ? (q[1] === y ? SNUG_OVERLAP * (q[2] + half(n)) : 0) : q[2] + half(n) + 4)); };
    const spanCells = (x, y, s) => Array.from({ length: 2 * s + 1 }, (_, i) => [x - s + i, y]);
    const standable = (r, e, x, y) => inBox(r, x, y) && at(x, y) === 1 && !wet.has(y * W + x) && !zone.has(y * W + x) && !doorway(x, y) && (e.mid || !inMiddle(r, x, y));

    // cells in the order that keeps each next one farthest from those before it and from the pieces of its entry already laid, so
    // the pieces lie spread round the ring
    const spreadOut = (cells, laid) => { const taken = laid.map((d) => [Math.floor(d.x / TILE), Math.floor((d.y - 1) / TILE)]), out = [];
      const gap = (c) => Math.min(...[...taken, ...out].map((o) => Math.hypot(o[0] - c[0], o[1] - c[1])));
      if (!taken.length && cells.length) out.push(cells.shift());
      while (cells.length) { let best = 0; for (let i = 1; i < cells.length; i++) if (gap(cells[i]) > gap(cells[best])) best = i; out.push(cells.splice(best, 1)[0]); }
      return out; };
    // the anchors a set entry's cells are drawn from, each [x, y, the piece it is laid by], nearest first
    // the pieces an entry is laid by: a set-piece's own laid before it (its `group`), else the room's
    const byPieces = (r, e) => (e.group ? e.group.filter((d) => e.of.includes(d.n)) : placedIn(r, e.of));
    const topOf = (r, x) => { for (let y = r.y; y < r.y + r.h; y++) if (at(x, y) === 1) return y; return -1; };
    const fromMiddle = (r, x) => Math.abs(x + 0.5 - r.x - r.w / 2);
    const ANCHORS = {
      back: (r) => cellsOf(r, (x, y) => rock(x, y - 1) && rock(x, y - 2)).map(([x, y]) => [x, y, null, fromMiddle(r, x) + Dz()]).sort((a, b) => a[3] - b[3]),
      wall: (r) => shuffled(cellsOf(r, (x, y) => N4.some(([dx, dy]) => rock(x + dx, y + dy)))),
      corner: (r) => shuffled(cellsOf(r, (x, y) => (rock(x - 1, y) || rock(x + 1, y)) && (rock(x, y - 1) || rock(x, y + 1)))),
      row: (r, e) => cellsOf(r, (x, y) => topOf(r, x) >= 0 && y === topOf(r, x) + (e.depth || 1)).sort((a, b) => fromMiddle(r, a[0]) - fromMiddle(r, b[0])),
      ring: (r, e, laid) => spreadOut(shuffled(cellsOf(r, (x, y) => { const d = Math.hypot(x + 0.5 - r.x - r.w / 2, y + 0.5 - r.y - r.h / 2); return d >= e.ring[0] && d <= e.ring[1]; })), laid),
      mid: (r) => cellsOf(r, () => true).sort((a, b) => Math.hypot(a[0] + 0.5 - r.x - r.w / 2, a[1] + 0.5 - r.y - r.h / 2) - Math.hypot(b[0] + 0.5 - r.x - r.w / 2, b[1] + 0.5 - r.y - r.h / 2)),
      floor: (r) => shuffled(cellsOf(r, () => true)),
      by: (r, e) => { const out = [], reach = e.reach || BY_REACH;
        for (const d of shuffled(byPieces(r, e))) { const ax = Math.floor(d.x / TILE), ay = Math.floor((d.y - 1) / TILE), s = d.span || 0;
          for (let j = -reach; j <= reach; j++) for (let i = -reach - s; i <= reach + s; i++) { const x = ax + i, y = ay + j;
            if ((e.side === 'above' && j >= 0) || (e.side === 'below' && j <= 0) || (e.side in SIDEWAYS && (j !== 0 || Math.abs(i) <= s)) || (e.straight && i !== 0)) continue;
            out.push([x, y, d, (e.side in SIDEWAYS ? Math.abs(i) - s : Math.abs(i)) + Math.abs(j) + Dz() * 0.5 + (SIDEWAYS[e.side] * i < 0 ? OFF_SIDE : 0)]); } }
        return out.sort((a, b) => a[3] - b[3]); },
      on: (r, e) => byPieces(r, e).map((d) => [Math.floor(d.x / TILE), Math.floor((d.y - 1) / TILE), d]),
    };

    const stains = [], flatTaken = new Set();
    // no piece lying flat lies over another or under anything standing, a chest, a pot, a light or a set piece, by their drawn boxes
    const flatBoxes = [], CHEST = 'chest', SHRINE = 'shrine';
    const standingBoxes = () => [...decor.filter((d) => !d.wall).map((d) => standBox(d.n, d.x, d.y)), ...chests.map((c) => standBox(CHEST, c.x, c.y)), ...pots.map((p) => standBox(p.kind, p.x, p.y)),
      ...torches.filter((t) => t.kind !== 'wall').map((t) => standBox(t.kind, t.x, t.y)), ...shrines.map((q) => standBox(SHRINE, q.x, q.y))];
    const flatClear = (box) => !flatBoxes.some((b) => boxesMeet(b, box)) && !standingBoxes().some((b) => boxesMeet(b, box));
    const offFlat = (n, px, footY) => !flatBoxes.some((b) => boxesMeet(b, standBox(n, px, footY)));
    // the side of a corner cell its rock stands on (-1 left, 1 right): a web spun into a top corner faces it
    const cornerSide = (x, y) => (rock(x - 1, y) ? -1 : rock(x + 1, y) ? 1 : 0);
    // one piece n of entry e at (x, y), `snug` the pieces it may stand close by: the piece laid, or null when the cell does not take it
    const laid = (list, o) => { list.push(o); return o; };
    // a row piece that closes a space against the top wall (a set entry's `backed`: the cells' and the nest's fence): every column under
    // its drawn width has `depth` rows of floor behind it and the rock right past them, so it never stands loose across a ragged hall
    const backedRow = (n, x, y, depth) => { const hw = (D.PROP_W[n] || TILE) / 2;
      for (let cx = Math.floor((wx(x) - hw) / TILE); cx <= Math.floor((wx(x) + hw - 1) / TILE); cx++) {
        for (let j = 1; j <= depth; j++) if (at(cx, y - j) !== 1) return false;
        if (!Array.from({ length: BACKED_SLACK + 1 }, (_, i) => y - depth - 1 - i).some((ry) => rock(cx, ry))) return false; }
      return true; };
    const dryUnder = (n, x, y) => flatDry(at, wet, W, n, wx(x), (y + 0.5) * TILE);
    const put = (r, e, at, n, x, y, by, snug) => {
      const k = y * W + x;
      if (at === 'on') return laid(decor, { x: by.x, y: by.y + 1, n, r: r.id });
      if (isDecal(n)) { const flat = flatSet.has(n), box = flat && flatBox(n, wx(x), (y + 0.5) * TILE);
        if (flatTaken.has(k) || hard.has(k) || !standable(r, e, x, y) || (flat && (!dryUnder(n, x, y) || !flatClear(box)))) return null; flatTaken.add(k); if (flat) flatBoxes.push(box); const coin = Dz() < 0.5 ? 1 : 0, side = at === 'corner' && look.spun[n] ? cornerSide(x, y) : 0;
        return laid(stains, { x: wx(x), y: (y + 0.5) * TILE, n, f: side ? (side === look.spun[n] ? 0 : 1) : coin, s: 1 }); }
      if (!standable(r, e, x, y) || !free(x, y) || hard.has(k) || !offFlat(n, wx(x), at === 'back' ? y * TILE + BACK_FOOT : wy(y))) return null;
      if (standsLit(look, { n }) && standingLightNear(look, decor, wx(x), wy(y))) return null;
      if (e.open) { used.add(key(x, y)); return laid(decor, { x: wx(x), y: wy(y), n, r: r.id }); }
      if (at === 'row' && e.backed && !backedRow(n, x, y, e.depth || 1)) return false;
      const back = at === 'back', s = spanOf(n), cs = spanCells(x, y, s);
      if (!cs.every(([cx, cy]) => standable(r, e, cx, cy) && free(cx, cy) && !hard.has(cy * W + cx) && (!back || rock(cx, cy - 1)))) return false;
      if (D.WALL_PIECES.has(n) && rock(x, y - 1) && !flatFace(ctx.at, wx(x), y, D.backPropWidth(n) / 2)) return false;
      if (offDeepSet.has(n) && !clearOfDeep(ctx.at, n, wx(x), y)) return false;
      if (!roomyFor(x, y, n, snug) || (back && hungAt(wx(x), y, half(n))) || !ways.fits(n, wx(x), back ? y * TILE + BACK_FOOT : wy(y), cs, e.mid) || !keepsRoom(r, cs)) return null;
      claim(x, y, n); for (const [cx, cy] of cs) { used.add(key(cx, cy)); bulk.add(key(cx, cy)); harden(cx, cy); }
      if (back) { used.add(key(x, y + 1)); bulk.add(key(x, y + 1)); }
      return laid(decor, { x: wx(x), y: back ? y * TILE + BACK_FOOT : wy(y), n, solid: 1, r: r.id, ...(s ? { span: s } : {}), ...(e.cover ? { cover: 1 } : {}) }); };
    // a plan's lists name the pieces of every look: a floor lays only its own look's; a boss hall's are all its look's
    const inPool = (n) => D.lookOwns(look, n), anyPiece = () => true;
    // a piece of the same kind standing within the dressing's `apart` cells of (x, y): a cell by one is tried only after the rest
    const sameNear = (n, x, y) => { const reach = DR.apart * TILE, px = wx(x), py = wy(y);
      return decor.some((d) => !d.wall && d.n === n && Math.hypot(d.x - px, d.y - py) < reach) || pots.some((p) => p.kind === n && Math.hypot(p.x - px, p.y - py) < reach); };
    const apartFirst = (n, cells) => { const far = [], near = []; for (const c of cells) (sameNear(n, c[0], c[1]) ? near : far).push(c); return far.concat(near); };
    // a set-piece's piece is tried nearest the cells `from` (its own pieces it is laid by, else its first piece, else the middle of
    // the stretch it falls to), on their left or right first for a side that says so; a piece laid round another keeps its own order
    const RELATIVE = new Set(['by', 'on']);
    const nearestFrom = (cells, from, side) => { const dir = SIDEWAYS[side], gap = (c) => Math.min(...from.map(([fx, fy]) => Math.hypot(c[0] - fx, c[1] - fy)));
      const sorted = cells.map((c) => [c, gap(c)]).sort((a, b) => a[1] - b[1]).map(([c]) => c), onSide = (c) => from.every(([fx]) => dir * (c[0] - fx) > 0);
      return dir ? [...sorted.filter(onSide), ...sorted.filter((c) => !onSide(c))] : sorted; };
    // an entry's pieces, each at the first of its anchors that takes it: a row's pieces stand snug by each other, a snug piece by the
    // one it is laid by; `apart` (a plan's piece, a set-piece's first) tries the cells by one of its own kind last
    // (a set-piece laid between the lanterns the rooms were lit with, or by another set-piece, read as the old row down the wall:
    // its pieces take the cells `gap` cells off a standing light and off another set-piece's solid piece first)
    const crowded = (x, y, g) => decor.some((d) => !d.wall && (standsLit(look, d) || (d.solid && d.g !== undefined && d.g !== g)) && Math.max(Math.abs(Math.floor(d.x / TILE) - x), Math.abs(Math.floor((d.y - 1) / TILE) - y)) <= SP.gap);
    const roomyFirst = (cells, g) => { const far = [], near = []; for (const c of cells) (crowded(c[0], c[1], g) ? near : far).push(c); return far.concat(near); };
    const layOne = (r, e, n, mine, from = null, apart = true, g = undefined) => { for (const at of [].concat(e.at)) { const cells = ANCHORS[at](r, e, mine), near = from && !RELATIVE.has(at) ? roomyFirst(nearestFrom(cells, from, e.side), g) : cells;
      for (const [x, y, by] of apart ? apartFirst(n, near) : near) {
        const snug = [...(at === 'row' ? mine : []), ...(e.snug && by ? [by] : [])], piece = put(r, e, at, n, x, y, by, snug); if (piece) return piece; } } return null; };
    // an entry's names are taken in turn from a drawn first, so the pieces it lays side by side differ
    const dryFloor = (r) => { let n = 0; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (at(x, y) === 1 && !wet.has(y * W + x)) n++; return n; };
    const solidCells = (r) => decor.filter((d) => d.solid && !d.wall && DGX.standsIn(r, d)).reduce((n, d) => n + 2 * (d.span || 0) + 1, 0) + torches.filter((t) => t.kind !== 'wall' && DGX.standsIn(r, t)).length;
    const standsSolid = (e, n) => !e.open && e.at !== 'on' && !isDecal(n);
    const laySet = (r, P, own) => { let count = 0; const dry = dryFloor(r), room = D.SET_CROWD * dry;
      for (const e of P.set) { const names = e.n.filter(own), mine = []; if (!names.length || dry < (e.least || 0)) continue;
        for (let i = 0, k = dri(e.k[0], e.k[1]), first = dri(0, names.length - 1); i < k; i++) { const n = names[(first + i) % names.length];
          if (standsSolid(e, n) && solidCells(r) + 2 * spanOf(n) + 1 > room) continue;
          const piece = layOne(r, e, n, mine); if (piece) { count++; mine.push(piece); } } }
      return count; };
    // a wide piece the plan laid takes the cells under its drawn width, as far as the room lets it
    const spread = (r) => { for (const d of decor) { if (d.r !== r.id || !d.solid || d.wall || d.span !== undefined) continue; const x = Math.floor(d.x / TILE), y = Math.floor((d.y - 1) / TILE);
      for (let s = spanOf(d.n); s > 0; s--) { const side = spanCells(x, y, s).filter(([cx]) => cx !== x);
        if (side.every(([cx, cy]) => inBox(r, cx, cy) && at(cx, cy) === 1 && !hard.has(cy * W + cx) && !doorway(cx, cy) && !wet.has(cy * W + cx) && !ways.lane.has(cy * W + cx)) && keepsRoom(r, side)) {
          for (const [cx, cy] of side) { used.add(key(cx, cy)); bulk.add(key(cx, cy)); harden(cx, cy); } d.span = s; break; } } } };
    const litterMarks = new Set();
    const litterFits = (r, n, d) => { const rule = (DR.litter.by || {})[n]; return !rule || (rule.of.includes(d.alt || d.n) && placedIn(r, [n]).length < rule.most); };
    const litter = (r, P, ownPiece) => { const all = (P.litter || []).filter(ownPiece); if (!all.length) return; const L = DR.litter;
      for (const d of decor.filter((q) => q.r === r.id && q.solid && !q.wall)) { const own = all.filter((n) => litterFits(r, n, d)); if (Dz() >= L.p || !own.length) continue;
        const drawn = pick(own), ax = Math.floor(d.x / TILE), ay = Math.floor((d.y - 1) / TILE);
        const e = { open: 1 }, cs = shuffled(cellsOf(r, (x, y) => Math.abs(x - ax) <= L.reach + (d.span || 0) && Math.abs(y - ay) <= L.reach));
        for (const [x, y] of cs) { const n = sameNear(drawn, x, y) ? own.find((q) => !sameNear(q, x, y)) || drawn : drawn, o = put(r, e, 'by', n, x, y, d, []); if (o) { if (isDecal(n)) litterMarks.add(o); break; } } } };
    // a pile's pots take the dressing's pile kinds so none stands by its own kind: each one after the first takes the kind after its
    // nearest laid neighbour's
    const unpile = () => { const PK = DR.pile, piles = new Map();
      for (const p of pots) if (p.stack !== undefined && PK.includes(p.kind)) { if (!piles.has(p.stack)) piles.set(p.stack, []); piles.get(p.stack).push(p); }
      for (const pile of piles.values()) for (let i = 1; i < pile.length; i++) { const p = pile[i];
        const by = pile.slice(0, i).reduce((a, q) => (Math.hypot(q.x - p.x, q.y - p.y) < Math.hypot(a.x - p.x, a.y - p.y) ? q : a));
        p.kind = PK[(PK.indexOf(by.kind) + 1) % PK.length]; } };
    // a hall whose own piece lights it (a glow with `lightsHall`) lets the rule's laid lights (`yields`) give way, unless a chest of
    // the hall would be left out of every light's whole reach or the light reaches into another room (it may be that room's only light);
    // a hall lit stretch by stretch (litPartsOf) only in the stretches such a piece stands in
    const LT = look.light, LRULE = D.lightRuleOf(look), LIGHT_R = DGX.LIGHT_R;
    const reachesFrom = (o, list) => list.some(([x, y, reach]) => Math.hypot(x - o.x, (y - o.y) / LIGHT_SQUASH) <= reach * TILE);
    const giveWay = (r) => { const stretches = litPartsOf(r), stretchOf = (o) => stretches.findIndex((p) => DGX.standsIn(p, o));
      const lit = new Set(decor.filter((d) => d.r === r.id && !d.wall && ((LT.glow || {})[d.n] || {}).lightsHall).map(stretchOf).filter((i) => i >= 0)); if (!lit.size) return;
      const lightsBut = (gone) => [...torches.map((t) => [t.x, t.y, LIGHT_R[t.kind]]), ...decor.filter((d) => d !== gone && LIGHT_R[d.n]).map((d) => [d.x, d.y, LIGHT_R[d.n]]), ...shrines.map((s) => [s.x, s.y, LIGHT_R.shrine])];
      const intoOther = (s) => rooms.some((q) => q !== r && cellsOf(q, () => true).some(([x, y]) => reachesFrom({ x: wx(x), y: wy(y) }, [[s.x, s.y, LIGHT_R[s.n]]])));
      for (const s of decor.filter((d) => d.r === r.id && LRULE.yields.includes(d.n) && lit.has(stretchOf(d)))) {
        const left = lightsBut(s); if (!intoOther(s) && chests.every((c) => !inBox(r, Math.floor(c.x / TILE), Math.floor((c.y - 1) / TILE)) || reachesFrom(c, left))) decor.splice(decor.indexOf(s), 1); } };
    const yieldLights = () => { for (const r of rooms) giveWay(r); };
    // (the rooms were lit before they were dressed, a lantern every few cells down a wall, and a set-piece laid between two read as the
    // old row, lantern, piece, lantern: a light of the rule's laid ones (`yields`) standing `gap` cells off a set-piece's piece
    // moves to the nearest cell by a wall of its room clear of the set-pieces, so the hall keeps its lights and their count; it is
    // painted anew where it stands (repaint), as the ways fitted it there: its old painting may be wider and cover a way in)
    const lampsOffSets = () => { const nearSet = (d) => setPieceNear(look, decor, Math.floor(d.x / TILE), Math.floor((d.y - 1) / TILE));
      for (const s of decor.filter((d) => LRULE.yields.includes(d.n) && rooms[d.r] && nearSet(d))) { const r = rooms[s.r], [sx, sy] = cellOfThing(s);
        decor.splice(decor.indexOf(s), 1);
        const moved = ANCHORS.wall(r).sort((a, b) => Math.hypot(a[0] - sx, a[1] - sy) - Math.hypot(b[0] - sx, b[1] - sy))
          .filter(([x, y]) => !setPieceNear(look, decor, x, y)).reduce((got, [x, y]) => got || put(r, {}, 'wall', s.n, x, y, null, []), null);
        if (!moved) decor.push(s); } };
    const pay = (setRooms) => { let n = DR.pay.n;
      for (const r of shuffled(setRooms)) { if (n <= 0) break; if (chests.some((c) => inBox(r, Math.floor(c.x / TILE), Math.floor((c.y - 1) / TILE)))) continue;
        const piece = decor.find((d) => d.r === r.id && d.solid && !d.wall); if (!piece) continue;
        const spot = ANCHORS.by(r, { of: [piece.n], reach: BY_REACH + 1 }).find(([x, y]) => standable(r, { mid: 1 }, x, y) && free(x, y) && !hard.has(y * W + x) && offFlat(CHEST, wx(x), wy(y)) && roomyFor(x, y, CHEST, []) && ways.fits('chest', wx(x), wy(y), [[x, y]], true) && keepsRoom(r, [[x, y]]));
        if (!spot) continue; claim(spot[0], spot[1], 'chest'); harden(spot[0], spot[1]); chests.push({ x: wx(spot[0]), y: wy(spot[1]), tier: DR.pay.tier, open: 0 }); r.paid = 1; n--; } };

    // the top walls' faces: details hung by weight, `per8` of them to every 8 cells of face, kept off the sconces, the doors, the
    // sources of water, the secrets and from behind what stands against the wall
    const pickKind = (kinds) => { let roll = Dz() * kinds.reduce((a, [, q]) => a + q.p, 0); for (const f of kinds) { roll -= f[1].p; if (roll < 0) return f; } return kinds[kinds.length - 1]; };
    const liftOf = (q) => Math.min(FACE_TOP, q.lift[0] + Math.round(Dz() * (q.lift[1] - q.lift[0])));
    // (two details keep apart by their own widths: the floor's hangings keep a sconce's width off each other, which left every other cell bare)
    const details = [], detailAt = (px, y, w) => details.some(([qx, qy, qw]) => qy === y && Math.abs(qx - px) < (w + qw) / 2 + DETAIL_GAP);
    // a detail is hung behind a piece standing against the wall only over the piece's top
    const hiddenAt = (px, y, hw, foot) => decor.some((d) => d.solid && !d.wall && Math.abs(d.y - (y * TILE + BACK_FOOT)) < BACK_SLACK && Math.abs(d.x - px) < hw + half(d.n) && d.y - (D.PROP_H[d.n] || 2 * TILE) < foot);
    // a cell of face is tried `per8 / 8` times (the share over a whole number a chance of one more try)
    const wallDetails = (spec, only) => { const kinds = Object.entries(spec.kinds), chance = spec.per8 / 8;
      for (let y = 2; y < H; y++) for (let x = 1; x < W - 1; x++) { if (at(x, y) !== 1 || !rock(x, y - 1) || !rock(x, y - 2) || secretCells.has(y * W + x) || !only(x, y)) continue;
        for (let t = 0, tries = Math.floor(chance) + (Dz() < chance % 1 ? 1 : 0); t < tries; t++) {
          // (a detail across a step of the wall is drawn again, another kind at another place, up to FIT_PICKS times)
          let px, n, q; for (let pick = 0; pick < FIT_PICKS && !(q && flatFace(at, px, y, q.w / 2)); pick++) { px = wx(x) + Math.round((Dz() - 0.5) * TILE * 0.5); [n, q] = pickKind(kinds); }
          const hw = q.w / 2 + WALL_GAP, foot = y * TILE - DETAIL_FOOT - liftOf(q);
          if (!flatFace(at, px, y, q.w / 2) || detailAt(px, y, q.w) || hungAt(px, y, hw) || doorTop(px, y, hw) || hiddenAt(px, y, hw, foot) || waterFeatures.some((s) => Math.abs(s.x - px) < SOURCE_GAP * TILE && Math.abs(s.y - y * TILE) < SOURCE_GAP * TILE)) continue;
          decor.push({ x: px, y: foot, n, wall: 1 }); details.push([px, y, q.w]); } } };
    // (a detail keeps what stands against the wall after it off its own width: a web as wide as a lantern hung behind it)
    const hangDetails = () => { for (const [px, y, w] of details) hangs.push([px, y, w / 2]); };
    // the rim's bends: a piece of the look's kit over each corner and free end of the low rim, none over another
    const rimSet = new Set(DGX.rimCells(ctx.cells, W, H)), trimTaken = new Set();
    const trims = () => { const rim = rimSet, out = [], taken = trimTaken, isRim = (x, y) => rim.has(y * W + x), open = (x, y) => !rock(x, y) && at(x, y) !== 4;
      for (const k of [...rim].sort((a, b) => a - b)) { const x = k % W, y = Math.floor(k / W); if (secretCells.has(k)) continue;
        for (const [kind, T] of Object.entries(TRIMS)) { const names = DR.edges[kind]; if (!names || !names.length) continue;
          if (!T.rim.every(([i, j]) => isRim(x + i, y + j)) || !T.open.every(([i, j]) => open(x + i, y + j)) || T.rim.some(([i, j]) => taken.has((y + j) * W + x + i))) continue;
          for (const [i, j] of T.rim) taken.add((y + j) * W + x + i);
          out.push({ n: pickBy(names, x, y), x: (x + T.side) * TILE, y: (y + T.foot) * TILE, ax: T.side, k }); break; } }
      return out; };
    // the old props this look paints otherwise keep their names (their light, sound and size): `alt` is what is drawn
    // the low rim's cap under floor (`rimHang`): its pieces hang over the rim's face, the rock under it, never over a rim piece. `per8`
    // counts every cell of rim under floor: a rim bending at every few cells (a cave's) gives most of its cells to its bends' pieces,
    // so the cells left between them take the whole count
    const rimHangs = () => { const RH = DR.rimHang; if (!RH) return; const kinds = Object.entries(RH.kinds);
      const under = [...rimSet].filter((k) => at(k % W, Math.floor(k / W) - 1) === 1).sort((a, b) => a - b), free = under.filter((k) => !trimTaken.has(k) && !secretCells.has(k));
      const chance = Math.min(1, RH.per8 / 8 * under.length / Math.max(1, free.length));
      for (const k of free) { if (Dz() >= chance) continue;
        const [n, q] = pickKind(kinds); decor.push({ x: wx(k % W), y: (Math.floor(k / W) + 1) * TILE - DETAIL_FOOT - liftOf(q), n, wall: 1 }); } };
    const repaint = () => { for (const d of decor) if (look.alt[d.n] && !d.alt) d.alt = paintedAs(look, d); };

    // a hall laid from its look's set-pieces (data_looks.js dress.sets): as many as its dry floor takes, each one whole round its
    // first piece in its own stretch of the hall (dungeon_fill.js partsOf), the first a key of its plan; a set-piece's count a hall
    // and a floor, and the lids, one painting a hall and their count a hall and a floor, kept to the look's numbers
    const LIDS = DR.lids, setsLaid = new Map(); let lidsLaid = 0, groups = 0;
    const cellOfThing = (d) => [Math.floor(d.x / TILE), Math.floor((d.y - 1) / TILE)];
    const drawn = (pool) => { let roll = Dz() * pool.reduce((a, P) => a + P.w, 0); for (const P of pool) { roll -= P.w; if (roll < 0) return P; } return pool[pool.length - 1]; };
    const lidRoom = (lid, n) => lid.laid < LIDS.room && lidsLaid < LIDS.floor && (!lid.n || n === lid.n);
    // a set-piece crowds neither its hall nor the stretch it is laid round (a split hall's stretch is walked on its own) past SET_CROWD
    const laySetPiece = (r, P, focus, lid, crowds) => { const turn = D.SET_TURN_SIDES[P.turns[Math.floor(Dz() * P.turns.length)]], group = [], g = groups++;
      for (const [idx, e0] of P.pieces.entries()) { const e = { ...e0, side: turn[e0.side] || e0.side, group }, names = e.n.filter(inPool), mine = [];
        const from = e.of ? group.filter((d) => e.of.includes(d.n)).map(cellOfThing) : group.length ? [cellOfThing(group[0])] : [focus];
        if (!from.length) continue;
        for (let i = 0, k = dri(e.k[0], e.k[1]), first = dri(0, names.length - 1); i < k && names.length; i++) { const n = names[(first + i) % names.length];
          if (e.lid && !lidRoom(lid, n)) continue;
          if (standsSolid(e, n) && crowds.some((box) => solidCells(box) + 2 * spanOf(n) + 1 > D.SET_CROWD * dryFloor(box))) continue;
          const piece = layOne(r, e, n, mine, from, !group.length, g); if (!piece) continue;
          mine.push(piece); group.push(piece); if ('r' in piece) piece.g = g;
          if (e.lid) { lid.n = n; lid.laid++; lidsLaid++; } }
        if (!idx && !group.length) return 0; }
      return group.length; };
    const composeHall = (r) => { const dry = dryFloor(r), want = Math.max(1, Math.min(SP.most, Math.round(dry / SP.per))), stretches = partsOf(r), inHall = new Map(), lid = { n: null, laid: 0 };
      const fits = (P) => P.plans.includes(r.plan) && (setsLaid.get(P.id) || 0) < P.floor && (inHall.get(P.id) || 0) < P.room && dry >= (P.least || 0);
      let count = 0; r.sets = [];
      for (let j = 0; j < want; j++) { const part = stretches[Math.floor((j + 0.5) * stretches.length / want)], focus = [part.x + (part.w - 1) / 2, part.y + (part.h - 1) / 2];
        for (const pool of j ? [SP.list.filter(fits)] : [SP.list.filter((P) => P.key && fits(P)), SP.list.filter((P) => !P.key && fits(P))]) {
          let laid = 0; while (pool.length && !laid) { const P = drawn(pool); laid = laySetPiece(r, P, focus, lid, [r, part]);
            if (laid) { count += laid; setsLaid.set(P.id, (setsLaid.get(P.id) || 0) + 1); inHall.set(P.id, (inHall.get(P.id) || 0) + 1); r.sets.push(P.id); } else pool.splice(pool.indexOf(P), 1); }
          if (laid) break; } }
      return count; };
    const halls = () => { const setRooms = [];
      for (const r of rooms) { if (r.type === 'shop' || r.type === 'secret') continue; spread(r);
        const P = r.type === 'boss' ? bossHall : D.ROOM_PLANS[r.plan]; if (!P || (r.type === 'boss' ? !P.set : !SP)) continue; const own = P === bossHall ? anyPiece : inPool;
        const pieces = P === bossHall ? laySet(r, P, own) : composeHall(r);
        if (pieces > 0) { r.set = 1; if (P.pay) setRooms.push(r); } litter(r, P, own); }
      pay(setRooms); unpile(); lampsOffSets(); yieldLights();
      if (bossHall && bossHall.wall) for (const r of rooms) if (r.type === 'boss') wallDetails(bossHall.wall, (x, y) => inBox(r, x, y));
      wallDetails(DR.wall, anyPiece); hangDetails(); repaint();
      const rimPieces = trims(); rimHangs(); return rimPieces; };

    // the floor's decals: wear, rubble at the walls' feet, stains where the fights are, wax and embers by the lights, a worn way down
    // the corridors; a hall's middle and the clear squares take only the floor's own wear
    const decals = (fitDecal) => { const Dd = mul32(seed ^ DECAL_SEED), dpick = (list) => list[Math.floor(Dd() * list.length)], DC = DR.decals, PL = DR.pools;
      const material = PL.wear.filter((n) => DR.material.includes(n)), lamps = [...torches.filter((t) => t.kind !== 'wall'), ...decor.filter((d) => DGX.LIGHT_R[d.n])];
      const lay = (x, y, n, lean) => fitDecal({ x: (x + 0.5 + (lean ? lean[0] : (Dd() - 0.5) * DECAL_JITTER)) * TILE, y: (y + 0.5 + (lean ? lean[1] : (Dd() - 0.5) * DECAL_JITTER)) * TILE, n, f: Dd() < 0.5 ? 1 : 0, s: DECAL_SCALE[0] + DECAL_SCALE[1] * Dd() });
      const clearAt = (r, x, y) => inMiddle(r, x, y) || zone.has(y * W + x);
      // (a look's long foot pieces `row` lie along a top or bottom wall, each on a straight run of dry foot cells as long as its `runs`
      // with the rock on the same side, `depth` of a cell deep against the wall: laid at a side wall's foot or round a corner they
      // crossed the rock. They cover about `cover` of a room's foot cells that take one, ahead of its other decals: the concept's walls
      // stand in a band of rubble)
      const ROW = PL.row && DC.row, longest = ROW ? Math.max(...Object.values(ROW.runs)) : 0;
      const runOf = (x, len) => Array.from({ length: len }, (_, i) => x + i);
      const alongWall = (r, x, y, dy, len) => runOf(x, len).every((X) => at(X, y) === 1 && !wet.has(y * W + X) && !clearAt(r, X, y) && rock(X, y + dy));
      const layRows = (r, foot) => { const runs = [], under = new Set(), meanRun = PL.row.reduce((a, n) => a + ROW.runs[n], 0) / PL.row.length;
        for (const [x, y] of foot) for (const dy of [-1, 1]) for (let len = longest; len > 0; len--) if (PL.row.some((n) => ROW.runs[n] <= len) && alongWall(r, x, y, dy, len)) {
          runs.push([x, y, dy, len]); runOf(x, len).forEach((X) => under.add(y * W + X)); break; }
        // (the piece is drawn before the run it lies on: drawn from those a run takes, the short pieces took every short run and their
        // share of the long ones, each a sixth of the floor's decals once the halls' stepped ends lengthened the walls' feet)
        const taken = new Set(), want = Math.round(under.size * ROW.cover / meanRun), runsFor = new Map(PL.row.map((n) => [n, runs.filter((q) => q[3] >= ROW.runs[n])]));
        for (let i = 0, laid = 0; laid < want && i < under.size; i++) { const n = dpick(PL.row), fitting = runsFor.get(n); if (!fitting.length) continue;
          const [x, y, dy] = dpick(fitting), run = ROW.runs[n];
          const span = runOf(x, run).map((X) => y * W + X); if (span.some((k) => taken.has(k))) continue; span.forEach((k) => taken.add(k)); laid++;
          fitDecal({ x: (x + run / 2) * TILE, y: (y + 0.5 + dy * (1 - ROW.depth) / 2) * TILE, n, f: Dd() < 0.5 ? 1 : 0, s: DECAL_SCALE[0] + DECAL_SCALE[1] * Dd() },
            [run * TILE / 2, ROW.depth * TILE / 2]); } };
      // (a look whose decals keep `near` the walls: its marks lie within that many cells of the rock, and the open floor farther in
      // takes `open` of the floor's own wear for every 100 of its cells)
      const byWall = (x, y) => { for (let j = -DC.near; j <= DC.near; j++) for (let i = -DC.near; i <= DC.near; i++) if (Math.abs(i) + Math.abs(j) <= DC.near && rock(x + i, y + j)) return true; return false; };
      for (const r of rooms) { if (r.type === 'shop') continue;
        const dry = cellsOf(r, (x, y) => !wet.has(y * W + x)), cells = DC.near === undefined ? dry : dry.filter(([x, y]) => byWall(x, y)), inner = DC.near === undefined ? [] : dry.filter(([x, y]) => !byWall(x, y));
        const n = Math.round(cells.length * DC.per100 / 100), fight = r.type === 'combat' || r.type === 'exit' || r.type === 'boss';
        const foot = cells.filter(([x, y]) => N4.some(([dx, dy]) => rock(x + dx, y + dy)) && !clearAt(r, x, y)), byLamp = cells.filter(([x, y]) => !clearAt(r, x, y) && lamps.some((o) => Math.hypot(o.x - wx(x), o.y - wy(y)) < 2 * TILE));
        const nFoot = Math.round(n * DC.foot), nLight = byLamp.length ? Math.round(n * DC.light) : 0, nFight = fight ? Math.round(n * DC.fight) : 0;
        if (ROW) layRows(r, foot);
        for (let i = 0; i < nFoot && foot.length; i++) { const [x, y] = dpick(foot), d = N4.find(([dx, dy]) => rock(x + dx, y + dy)); lay(x, y, dpick(PL.foot), [d[0] * FOOT_LEAN, d[1] * FOOT_LEAN]); }
        for (let i = 0; i < nLight; i++) { const [x, y] = dpick(byLamp); lay(x, y, dpick(PL.light)); }
        const loose = cells.filter(([x, y]) => !clearAt(r, x, y));
        for (let i = 0; i < nFight && loose.length; i++) { const [x, y] = dpick(loose); lay(x, y, dpick(PL.fight)); }
        for (let i = nFoot + nLight + nFight; i < n && cells.length; i++) { const [x, y] = dpick(cells); lay(x, y, dpick(clearAt(r, x, y) ? material : PL.wear)); }
        for (let i = Math.round(inner.length * (DC.open || 0) / 100); i > 0; i--) { const [x, y] = dpick(inner); lay(x, y, dpick(material)); } }
      for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (at(x, y) === 1 && !wet.has(y * W + x) && !rooms.some((q) => inBox(q, x, y)) && !zone.has(y * W + x) && Dd() < DC.path) lay(x, y, dpick(PL.path));
      const keepFlat = mul32(seed ^ LITTER_FLAT_SEED);
      for (const s of stains) if (!litterMarks.has(s) || keepFlat() < DR.litter.flat) { const flat = flatSet.has(s.n); fitDecal(s, flat ? flatHalf(s.n) : undefined, flat); } };

    return { halls, decals, yieldLights, offFlat };
  };

  // a prop standing on the floor with a fire of its own: an old standing light, or one painted as a lantern of its look
  const standsLit = (look, d) => !d.wall && !!(D.STAND_FLAME[d.n] || ((look.light || {}).flame || {})[d.alt || d.n]);
  // a standing light of the floor closer to (px, py) than its look's rule lets two stand (`standGap`)
  const standingLightNear = (look, decor, px, py) => { const gap = D.lightRuleOf(look).standGap * TILE;
    return gap > 0 && decor.some((d) => standsLit(look, d) && Math.hypot(d.x - px, d.y - py) < gap); };
  // a solid piece of a set-piece (decor `g`) within its look's `gap` cells of the cell (x, y): a standing light laid after the
  // dressing keeps off it, as the set-piece kept off the lights laid before
  const setPieceNear = (look, decor, x, y) => { const gap = ((look.dress || {}).sets || {}).gap;
    return gap !== undefined && decor.some((d) => d.g !== undefined && d.solid && Math.max(Math.abs(Math.floor(d.x / TILE) - x), Math.abs(Math.floor((d.y - 1) / TILE) - y)) <= gap); };
  // the top corner a look's web or nest is drawn spun into (-1 left, 1 right): left unless its look's `spun` says otherwise
  const spunSide = (look, n) => (look.spun && look.spun[n]) || -1;
  Object.assign(DGX, { dresser, setPieceNear, flatFace, flatDry, flatBox, standBox, boxesMeet, BACKED_SLACK, clearOfDeep, spanOf, paintedAs, spunSide, standsLit, standingLightNear, LIGHT_SQUASH, DETAIL_GAP, FACE_TOP, DETAIL_FOOT, BACK_FOOT, BACK_SLACK });
})(typeof window !== 'undefined' ? window : globalThis);
