// live/dungeon_waters.js — a hewn look's small waters (its `waters`, data_looks.js), the only water its floors lay: leaks (water out
// of a hole in a top wall's face, running down into a puddle at its foot), fountains and streams (a mask or a culvert on a room's top
// wall, its water run down the room's box to a drain). Each kind is a layer of WATER_LAYERS, laid in that order while the floor's
// share of water lasts; none of it is deep, every cell of it is waded. The terrain stage calls it in place of the rooms' streams.
(function (root) {
  const DGX = root.DGX, { TILE, shuffleBy } = root.DATA;
  // a puddle spreads along its wall before it spreads out from it: a step out from the wall costs this many steps along it, and it
  // lies in this many rows under the wall at most, hugging its foot (a foot in a niche too narrow for it takes none)
  const PUDDLE_DEPTH_COST = 1.6, PUDDLE_ROWS = 2;
  // a puddle takes its cells cheapest first, a cell's cost its distance from the foot and up to this much at random: a ragged edge
  const PUDDLE_RAG = 1.2;
  // a room's core (its fire, its stairs, its altar) keeps this many cells round it dry
  const CORE_PAD = 1;
  // the rooms no small water runs in: the start, the merchant's, the boss's and a secret one
  const DRY_ROLES = new Set(['start', 'shop', 'boss', 'secret']);
  const N4 = (W) => [1, -1, W, -W];
  const between = (rng, [lo, hi]) => lo + Math.floor(rng() * (hi - lo + 1));
  const shuffled = (list, rng) => shuffleBy(list.slice(), rng);
  const wetRoom = (r) => !DRY_ROLES.has(r.type) && !r.pocket;

  // the cells a small water keeps off: a room's core and a cell round it, a dry room's box, a shaped room's pit, drop or wings, a cut
  // hall's kept boxes (its middle and its back wall's, where its plan stands its pieces), a corridor's mouth, a secret's front and wall
  const dryCells = (G) => { const { W, H, rooms } = G, dry = new Uint8Array(W * H);
    const mark = ([bx, by, bw, bh], pad = 0) => { for (let y = Math.max(0, by - pad); y < Math.min(H, by + bh + pad); y++) for (let x = Math.max(0, bx - pad); x < Math.min(W, bx + bw + pad); x++) dry[y * W + x] = 1; };
    for (const r of rooms) { const [x0, x1, y0, y1] = DGX.roomCore(r, G.boss); mark([x0, y0, x1 - x0 + 1, y1 - y0 + 1], CORE_PAD);
      if (!wetRoom(r) || r.pit || r.tier) mark([r.x, r.y, r.w, r.h]);
      for (const b of r.wings || []) mark(b);
      if (r.form) for (const b of DGX.keptBoxes(r)) mark(b); }
    for (const k of G.secretFront) dry[k] = 1;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (G.isDoor(x, y)) dry[y * W + x] = 1;
    return dry; };

  // where a source stands: its column and the floor row under the top wall it is on
  const sourceAt = (G, q) => [Math.floor(q.x / TILE), q.wallY ?? G.rooms[q.room].y];
  // whether a source at column x over row y (its run `w` cells wide) keeps the floor's `apart` cells off every source laid
  const apartFromSources = (G, x, y, w = 1) => G.waterFeatures.every((q) => { const [sx, sy] = sourceAt(G, q);
    return Math.abs(sy - y) >= G.spec.apart || (sx < x ? x - sx : Math.max(0, sx - (x + w - 1))) >= G.spec.apart; });

  // a puddle of `size` cells at most round the foot cell (x0, y0), spread along the wall first, on floor neither wet nor kept dry
  const puddleAt = (G, x0, y0, size) => { const { W, at, rng } = G, start = y0 * W + x0, got = [start], seen = new Set(got), edge = new Map();
    const open = (k) => Math.floor(k / W) - y0 < PUDDLE_ROWS && at(k % W, Math.floor(k / W)) === 1 && !G.wet.has(k) && !G.dry[k];
    const grow = (k) => { for (const d of N4(W)) { const n = k + d; if (seen.has(n) || !open(n)) continue; seen.add(n);
      edge.set(n, Math.hypot(n % W - x0, (Math.floor(n / W) - y0) * PUDDLE_DEPTH_COST) + rng() * PUDDLE_RAG); } };
    grow(start);
    while (got.length < size && edge.size) { let best = -1, cost = Infinity; for (const [k, c] of edge) if (c < cost) { cost = c; best = k; } edge.delete(best); got.push(best); grow(best); }
    return got; };

  // leaks, `want` of them: at the foot of a top wall two rows high, its face flat across the hole's width, a puddle at least as big as
  // the kind's least; the hole is hung on the face by the fill stage (waterDecor) and the scene pours the water out of it. A look whose
  // dressing hangs none of the holes lays none
  const layLeaks = (G, kind, want) => { const { W, at, rng } = G, rock = (x, y) => at(x, y) === 0, hung = ((G.look.dress || {}).wall || {}).kinds || {}, feet = [];
    const holes = kind.holes.filter((n) => hung[n]); if (!holes.length) return 0;
    for (const r of G.rooms) if (wetRoom(r)) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++)
      if (at(x, y) === 1 && rock(x, y - 1) && rock(x, y - 2) && !G.dry[y * W + x] && !G.wet.has(y * W + x)) feet.push([x, y, r]);
    let laid = 0;
    for (const [x, y, r] of shuffled(feet, rng)) { if (laid >= want) break;
      const hole = holes[Math.floor(rng() * holes.length)], px = (x + 0.5) * TILE;
      if (G.wet.has(y * W + x) || !apartFromSources(G, x, y) || !DGX.flatFace(at, px, y, hung[hole].w / 2)) continue;
      const cells = puddleAt(G, x, y, between(rng, kind.puddle)); if (cells.length < kind.puddle[0] || !G.fits(cells.length)) continue;
      for (const k of cells) G.addWater(k, -1);
      G.cover(cells.length);
      G.waterFeatures.push({ kind: 'leak', room: r.id, x: px, y: y * TILE, wallY: y, cell: y * W + x, cells, hole, lift: between(rng, kind.lift) });
      laid++; }
    return laid; };

  // whether a stream's course runs on unbroken from its source to its drain, four ways over its own cells
  const unbroken = (W, { path }) => { const own = new Set(path), seen = new Set([path[0]]), todo = [path[0]];
    for (let i = 0; i < todo.length; i++) for (const d of N4(W)) { const n = todo[i] + d; if (own.has(n) && !seen.has(n)) { seen.add(n); todo.push(n); } }
    return seen.size === own.size; };
  // the pieces a room's floor falls into with the cells `bed` shut (a stream's bed but for its fords): a Map of cell → piece
  const dryPieces = (G, r, bed) => { const { W, at } = G, shut = bed instanceof Set ? bed : new Set(bed), piece = new Map(); let n = 0;
    const dry = (k) => { const x = k % W, y = Math.floor(k / W); return DGX.inRm(r, x, y) && at(x, y) === 1 && !shut.has(k); };
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const k0 = y * W + x; if (piece.has(k0) || !dry(k0)) continue;
      const todo = [k0]; piece.set(k0, n); for (let i = 0; i < todo.length; i++) for (const d of N4(W)) { const k = todo[i] + d; if (!piece.has(k) && dry(k)) { piece.set(k, n); todo.push(k); } }
      n++; }
    return piece; };
  // a stream's ford goes across its whole bed wherever the bed cuts its room's dry floor in two: while a piece of the floor is left that
  // only wading reaches, the bed's rows (FORD_ROWS of them, the room's middle first) whose banks lie in two pieces go dry
  const FORD_ROWS = 2;
  const fordsAcross = (G, r, course) => { const { W } = G, byRow = new Map();
    for (const k of course.wade) { const y = Math.floor(k / W); if (!byRow.has(y)) byRow.set(y, []); byRow.get(y).push(k); }
    const mid = r.y + r.h / 2, rows = [...byRow.keys()].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid) || a - b);
    const shut = () => { const dry = new Set(course.bridge); return course.path.filter((k) => !dry.has(k)); };
    for (;;) { const piece = dryPieces(G, r, shut()); if (new Set(piece.values()).size < 2) return;
      const joins = (y) => { const cells = byRow.get(y) || [], xs = cells.map((k) => k % W), sides = [y * W + Math.min(...xs) - 1, y * W + Math.max(...xs) + 1].map((k) => piece.get(k));
        return cells.length && sides.every((p) => p !== undefined) && sides[0] !== sides[1]; };
      const y = rows.find(joins); if (y === undefined) return;
      for (let i = 0; i < FORD_ROWS; i++) { const cells = byRow.get(y + i) || []; course.wade = course.wade.filter((k) => !cells.includes(k)); course.bridge.push(...cells); byRow.delete(y + i); } } };
  // a fountain or a stream, `want` of them, each in a room of its own, `apart` from the sources laid, over no water laid before
  // a fountain's basin stands on its stream's first row: the cells under it stay dry, the water runs out from under its rim
  const BASIN_ROWS = { fountain: 1, stream: 0 };
  const layRoomStreams = (name) => (G, kind, want) => { const { rng } = G; let laid = 0;
    const rooms = G.rooms.filter((r) => G.streamRoom(r) && !r.trap && wetRoom(r) && !G.waterFeatures.some((q) => q.room === r.id));
    for (const r of shuffled(rooms, rng)) { if (laid >= want) break;
      const w = between(rng, kind.width), course = G.streamCourse(r, w, (x) => apartFromSources(G, x, r.y, w));
      if (!course || course.path.length < r.h || course.path.some((k) => G.wet.has(k)) || !unbroken(G.W, course) || !G.fits(course.path.length)) continue;
      course.wade = course.wade.filter((k) => Math.floor(k / G.W) >= r.y + BASIN_ROWS[name]);
      fordsAcross(G, r, course);
      for (const k of course.wade) G.addWater(k, 1);
      G.cover(course.path.length); G.streamFeature(r, name, w, course); laid++; }
    return laid; };

  const WATER_LAYERS = { leak: layLeaks, fountain: layRoomStreams('fountain'), stream: layRoomStreams('stream') };
  // G: the terrain stage's floor (W, H, cells, at, rooms, boss, the waters' rng, wet, addWater, waterFeatures, isDoor, secretFront) and
  // its rooms' streams (streamCourse, streamFeature, streamRoom); the floor's walked cells fix how many cells the share covers, a
  // stream's dry ford among them
  DGX.layLookWaters = (G) => { const spec = G.look.waters; if (!spec) return;
    const walked = G.cells.reduce((n, c) => n + (c === 1 ? 1 : 0), 0), most = Math.floor(spec.share * walked);
    let covered = G.wet.size;
    const L = { ...G, spec, dry: dryCells(G), fits: (n) => covered + n <= most, cover: (n) => { covered += n; } };
    for (const [name, lay] of Object.entries(WATER_LAYERS)) { const kind = spec.kinds[name]; if (kind) lay(L, kind, between(G.rng, kind.n)); } };
  // the pieces the small waters hang on the walls (a leak's hole), as the dressing hangs its wall details
  DGX.waterDecor = (waterFeatures) => waterFeatures.filter((q) => q.hole).map((q) => ({ x: q.x, y: q.wallY * TILE - DGX.DETAIL_FOOT - q.lift, n: q.hole, wall: 1 }));
  // whether a room's dry floor, the cells `shut` left out, falls into more than one piece
  const splitsRoom = (G, r, shut) => new Set(dryPieces(G, r, shut).values()).size > 1;
  Object.assign(DGX, { WATER_LAYERS: Object.keys(WATER_LAYERS), DRY_ROLES, PUDDLE_ROWS, splitsRoom });
})(typeof window !== 'undefined' ? window : globalThis);
