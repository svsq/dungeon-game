// live/dungeon_hewn.js — the hewn floors' own pieces: the form a plain room's box is cut to, the cells kept whole whatever the
// form, the walls the roughening leaves straight, and the low rim along the edges the camera looks down on.
// A floor is hewn when its look lists halls of its own (data_looks.js); the stages call these only for such a floor.
(function (root) {
  const DGX = root.DGX, { mul32, noise2 } = DGX;
  // the middle of a room's back wall stays whole for what stands against it (the merchant's counter and shelves, a row of racks,
  // a fountain's source): BACK_HALF cells either side of the room's middle, BACK_ROWS rows deep
  const BACK_HALF = 3, BACK_ROWS = 2;
  // a hall's middle stays open, a square CLEAR cells a side (or the room less a cell all round): the hero's fights need the room
  const CLEAR = 6;
  // a way into a room as wide as a door's leaves keeps its straight walls DOOR_REACH cells round it: a door needs them
  const DOOR_REACH = 2, DOOR_LEAVES = 2;
  // the longest dead end of floor one cell wide a thing must not shut off by standing at its mouth
  const SPUR_REACH = 3, N4 = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // a pit room's chasm keeps PIT_BACK rows of floor under its back wall and PIT_RING cells of floor round its other sides; a form
  // that leaves it fewer than PIT_LEAST cells digs none
  const PIT_BACK = 3, PIT_RING = 2, PIT_LEAST = 6;
  // the edge noise's grain in cells, and the streams the forms and the noise are drawn from, apart from the floor's own
  const EDGE_GRAIN = 3, FORM_SEED = 0x6b31c7, EDGE_SEED = 0x6b31d9, PIT_SEED = 0x6b31e3;
  // the shapes whose box is cut: a plain room (the boss's has none), a long or a small one; a shaped room keeps its wings, pit or tier
  const CUT_SHAPES = new Set(['rect', 'hall', 'gallery', 'closet', 'colonnade']);
  // the shapes whose inside is terrain of their own, a ring of floor round a chasm or a gallery over a drop: a knob in their walls
  // would narrow the ring or the gallery to a cell a thing then shuts
  const WHOLE_SHAPES = new Set(['pit', 'tier']);

  const hewnLook = (look, cave) => (!cave && look.halls.length ? look : null);
  const cutsBox = (r) => !r.wings && !r.pocket && (!r.shape || CUT_SHAPES.has(r.shape));
  const pickWeighted = (list, rng) => { let t = rng() * list.reduce((a, q) => a + q.p, 0); for (const q of list) { t -= q.p; if (t < 0) return q; } return list[list.length - 1]; };
  // the floor's forms: each cut room's drawn by weight from its list (formsOf: the look's halls, unless a floor of caves gives its
  // rooms their own; an empty list leaves the room square), its corners' exponent from the form's range, its kind's knobs the form
  // record's own (dungeon_forms.js); the boss's room, when its look gives it a hall, takes that hall's form
  const hallForms = (look, rooms, seed, bossRoom, bossForm, formsOf = () => look.halls) => { const rng = mul32(seed ^ FORM_SEED), nz = noise2(mul32(seed ^ EDGE_SEED), EDGE_GRAIN), out = new Map();
    for (const r of rooms) if (cutsBox(r) && (r === bossRoom || formsOf(r).length)) { const h = r === bossRoom ? bossForm : pickWeighted(formsOf(r), rng);
      out.set(r, { id: h.id, kind: h.kind, spec: h, round: h.round[0] + rng() * (h.round[1] - h.round[0]), rag: h.rag, edge: h.edge, nz, rng }); }
    return out; };
  // the halls a hewn floor's relief gives a pit (a pit room: the terrain stage lays its chasm, or keeps a room of another role whole):
  // plain rooms of at least the relief's size, n of them drawn
  const pitHalls = (rooms, spec, seed, boss) => { if (!spec) return; const rng = mul32(seed ^ PIT_SEED), n = spec.n[0] + Math.floor(rng() * (spec.n[1] - spec.n[0] + 1));
    const cand = rooms.filter((r) => r.shape === 'rect' && !r.pocket && !(boss && r.id === 0) && r.w >= spec.size[0] && r.h >= spec.size[1]);
    for (let i = 0; i < n && cand.length; i++) cand.splice(Math.floor(rng() * cand.length), 1)[0].shape = 'pit'; };
  // the boxes a cut room keeps open: the middle of its back wall, where a merchant's counter and shelves stand whatever his room's
  // form, and its middle square (a pit room's middle is its chasm)
  const keptBoxes = (r) => { const half = Math.min(BACK_HALF, (r.w >> 1) - 1), cw = Math.min(CLEAR, r.w - 2), ch = Math.min(CLEAR, r.h - 2), back = [r.cx - half, r.y, 2 * half + 1, Math.min(BACK_ROWS, r.h)];
    return r.shape === 'pit' ? [back] : [back, [r.cx - (cw >> 1), r.cy - (ch >> 1), cw, ch]]; };
  // a pit room's chasm (the terrain stage digs it): the cells of its box PIT_RING cells off its sides and PIT_BACK rows under its top,
  // where the back wall's things stand; a room cut to a form takes only the floor PIT_RING cells off its rock all round, so the chasm
  // follows the form's edge
  const pitCells = (r, at) => { const out = [];
    const ringed = (x, y) => { for (let j = -PIT_RING; j <= PIT_RING; j++) for (let i = -PIT_RING; i <= PIT_RING; i++) if (at(x + i, y + j) !== 1) return false; return true; };
    for (let y = r.y + PIT_BACK; y < r.y + r.h - PIT_RING; y++) for (let x = r.x + PIT_RING; x < r.x + r.w - PIT_RING; x++) if (!r.form || ringed(x, y)) out.push([x, y]);
    return r.form && out.length < PIT_LEAST ? [] : out; };
  // the cells of a cut room's kept boxes
  const keptCells = (r) => DGX.keptBoxes(r).flatMap(([bx, by, bw, bh]) => Array.from({ length: bw * bh }, (_, i) => [bx + (i % bw), by + Math.floor(i / bw)]));
  const inBox = ([bx, by, bw, bh], x, y) => x >= bx && x < bx + bw && y >= by && y < by + bh;
  // the roughening of a hewn floor's walls (breakRuns, dungeon_links.js): skip, the cells it leaves be (every room's kept boxes, a room
  // of WHOLE_SHAPES whole, and DOOR_REACH cells all round each way into a room narrow enough for a door); dig, the rock it may dig a
  // niche into: a room's own, or rock a cell and more off every box (a niche out of a box or beside one would be a way in no door fits)
  const roughPlan = (rooms, cells, W, H) => { const hold = new Uint8Array(W * H), boxes = rooms.map((r) => [r.x, r.y, r.w, r.h]), inside = (x, y) => boxes.some((b) => inBox(b, x, y));
    const holdBox = (bx, by, bw, bh) => { for (let y = Math.max(0, by); y < Math.min(H, by + bh); y++) for (let x = Math.max(0, bx); x < Math.min(W, bx + bw); x++) hold[y * W + x] = 1; };
    for (const r of rooms) for (const b of keptBoxes(r)) holdBox(...b);
    for (const r of rooms) if (WHOLE_SHAPES.has(r.shape)) holdBox(r.x, r.y, r.w, r.h);
    const open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && cells[y * W + x] === 1;
    // a way in: a run of open cells just past a box's side over open cells of the box, as wide as a door's two leaves at most
    const mouth = (x, y, nx, ny) => open(x, y) && open(x + nx, y + ny) && !inside(x + nx, y + ny);
    for (const [bx, by, bw, bh] of boxes) for (const [nx, ny] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const along = ny ? bw : bh, run = [];
      for (let i = 0; i <= along; i++) { const x = ny ? bx + i : nx < 0 ? bx : bx + bw - 1, y = ny ? (ny < 0 ? by : by + bh - 1) : by + i;
        if (i < along && mouth(x, y, nx, ny)) { run.push([x + nx, y + ny]); continue; }
        if (run.length && run.length <= DOOR_LEAVES) for (const [mx, my] of run) holdBox(mx - DOOR_REACH, my - DOOR_REACH, 2 * DOOR_REACH + 1, 2 * DOOR_REACH + 1);
        run.length = 0; } }
    const besideBox = (x, y) => boxes.some(([bx, by, bw, bh]) => x >= bx - 1 && x <= bx + bw && y >= by - 1 && y <= by + bh);
    return { skip: (x, y) => hold[y * W + x] === 1, dig: (x, y) => inside(x, y) || !besideBox(x, y) }; };
  // the cells a hewn floor's water keeps off (the caves' water, dungeon_terrain.js): a cut hall's kept boxes, a shaped room whole (its
  // wings, pit or drop are its own terrain), the ring DOOR_REACH cells wide round every room's box, where its doors stand with
  // rock either side (a cave's wide hall, whose ways in are mouths no door fits, has none: the water may flood its mouths), and
  // the cells `kept` the floor's plan keeps dry
  const hewnDryCells = (rooms, W, H, kept = []) => { const dry = new Uint8Array(W * H), boxes = rooms.map((r) => [r.x, r.y, r.w, r.h]);
    for (const k of kept) dry[k] = 1;
    const mark = ([bx, by, bw, bh], pad, only) => { for (let y = Math.max(0, by - pad); y < Math.min(H, by + bh + pad); y++) for (let x = Math.max(0, bx - pad); x < Math.min(W, bx + bw + pad); x++) if (only(x, y)) dry[y * W + x] = 1; };
    const all = () => true;
    for (const r of rooms) if (r.form) for (const b of keptBoxes(r)) mark(b, 0, all);
    for (const r of rooms) if (r.wings || r.pit || r.tier) for (const b of [[r.x, r.y, r.w, r.h], ...(r.wings || [])]) mark(b, 0, all);
    const outside = (x, y) => !boxes.some((b) => inBox(b, x, y));
    for (const r of rooms) if (!r.wide) mark([r.x, r.y, r.w, r.h], DOOR_REACH, outside);
    return dry; };
  // whether a thing standing on floor cell (x, y) would shut off a dead end behind it: a run of floor one cell wide, SPUR_REACH cells
  // long at most, that leads on from it to nowhere (a hewn hall's rough edge leaves niches a prop at their mouth would seal)
  const shutsSpur = (at, x, y) => { const open = (u, v) => at(u, v) === 1;
    for (const [dx, dy] of N4) { if (!open(x + dx, y + dy)) continue; let px = x, py = y, cx = x + dx, cy = y + dy;
      for (let step = 0; step < SPUR_REACH; step++) { const on = N4.filter(([ex, ey]) => open(cx + ex, cy + ey) && (cx + ex !== px || cy + ey !== py));
        if (!on.length) return true; if (on.length > 1) break; [px, py, cx, cy] = [cx, cy, cx + on[0][0], cy + on[0][1]]; } }
    return false; };
  // the low rim: the rock by the open floor that carries no wall face (the face stands on rock with floor right under it, its upper
  // course on rock with floor two cells under). A fake wall is rock here, so the rim runs on past a cache unbroken
  const rimCells = (cells, W, H) => { const rock = (x, y) => x < 0 || y < 0 || x >= W || y >= H || cells[y * W + x] === 0 || cells[y * W + x] === 4, out = [];
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { if (!rock(x, y) || !rock(x, y + 1) || !rock(x, y + 2)) continue;
      let open = false; for (let j = -1; j <= 1 && !open; j++) for (let i = -1; i <= 1 && !open; i++) open = (i !== 0 || j !== 0) && !rock(x + i, y + j);
      if (open) out.push(y * W + x); }
    return out; };

  Object.assign(DGX, { hewnLook, cutsBox, pickWeighted, hallForms, pitHalls, keptBoxes, keptCells, pitCells, roughPlan, hewnDryCells, shutsSpur, rimCells, HEWN: { BACK_HALF, BACK_ROWS, CLEAR, DOOR_REACH } });
})(typeof window !== 'undefined' ? window : globalThis);
