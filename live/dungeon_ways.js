// live/dungeon_ways.js — the ways a dressed floor keeps open (a look's `dress.ways`, data_looks.js). Each hall's openings (the runs
// of its floor next to floor outside its box, by side) and its lanes (the shortest walk over its floor between every two of them,
// with `throat` cells in from each opening) take nothing solid; no piece is drawn over a passage `mouth` cells out from an opening,
// over an opening itself, over the stairs or the `front` rows before them; a piece drawn `wall` view px wide or wider, unless its plan lets it into a hall's middle,
// stands by the rock or the deep water. A stream's ford and the floor `ford` cells off each of its banks take nothing solid. The fill and the dressing ask the one keeper, so every piece of a floor answers to the same rule. Node and page.
(function (root) {
  const DGX = root.DGX, D = root.DATA, { TILE } = D;
  // the four ways out of a cell, the order an opening's side is read in, and the way back into the hall from it
  const SIDES = [[0, -1, 'u'], [0, 1, 'd'], [-1, 0, 'l'], [1, 0, 'r']];
  // deep water: a piece by it stands at the hall's edge as by the rock
  const DEEP = 6;
  // a prop's sprite stands this far under its foot point (scene_world.js drawProp `dy`)
  const FOOT_DROP = 4;
  // the stairs' sprite stands this far over its spot (scene_world.js)
  const STAIRS_LIFT = 4;

  // a hall's openings over its floor cells (`floor(x, y)` inside its box): [{ side, cells: [k…] }], each run in order along its side
  const openingsOf = (r, W, floor) => { const inBox = (x, y) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h, out = [], seen = new Set();
    const sideOf = (x, y) => { for (const [dx, dy, s] of SIDES) if (!inBox(x + dx, y + dy) && floor(x + dx, y + dy)) return s; return null; };
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { const k = y * W + x; if (seen.has(k) || !floor(x, y)) continue; const s = sideOf(x, y); if (!s) continue;
      const run = [k], step = s === 'u' || s === 'd' ? 1 : W; seen.add(k);
      for (let n = k + step; !seen.has(n) && inBox(n % W, Math.floor(n / W)) && floor(n % W, Math.floor(n / W)) && sideOf(n % W, Math.floor(n / W)) === s; n += step) { seen.add(n); run.push(n); }
      out.push({ side: s, cells: run }); }
    return out; };
  // the cells of a hall's lanes: one shortest walk over its floor from the middle of each opening to the middle of every other
  const lanesOf = (r, W, floor, openings) => { const inBox = (k) => { const x = k % W, y = Math.floor(k / W); return x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h && floor(x, y); };
    const steps = [1, -1, W, -W], mids = openings.map((o) => o.cells[o.cells.length >> 1]), out = new Set();
    for (let i = 0; i < mids.length; i++) { const dist = new Map([[mids[i], 0]]), q = [mids[i]];
      for (let h = 0; h < q.length; h++) for (const d of steps) { const n = q[h] + d; if (!dist.has(n) && inBox(n)) { dist.set(n, dist.get(q[h]) + 1); q.push(n); } }
      for (let j = i + 1; j < mids.length; j++) { let k = mids[j]; if (!dist.has(k)) continue; out.add(k);
        while (dist.get(k) > 0) { k = steps.map((d) => k + d).find((n) => dist.get(n) === dist.get(k) - 1); out.add(k); } } }
    return out; };
  // the drawn box of a piece n standing with its foot at (px, py) in view px: [left, top, right, bottom]
  const drawnBox = (n, px, py) => { const w = D.PROP_W[n] || D.PROP_W.chest, h = D.PROP_H[n] || D.PROP_H.chest, foot = py + FOOT_DROP; return [px - w / 2, foot - h, px + w / 2, foot]; };
  const cellBox = (k, W) => [(k % W) * TILE, Math.floor(k / W) * TILE, (k % W + 1) * TILE, (Math.floor(k / W) + 1) * TILE];
  const overlaps = (a, b, pad) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > pad && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > pad;

  // the keeper of a floor: `lane` the cells kept clear of anything solid, `sight` the boxes no drawing may cover, `fits` whether a
  // piece n standing on `cells` with its foot at (px, py) keeps them (`mid`: its plan lets it into a hall's middle), `paintOf` the
  // painting a prop is drawn as at its spot. A look with no `ways` keeps nothing, and its floors are laid as they were
  DGX.wayKeeper = ({ look, W, at, rooms, exit, fords = [] }) => {
    const K = look.dress && look.dress.ways;
    const paintOf = (n, px, py) => (look.alt && look.alt[n] ? DGX.paintedAs(look, { n, x: px, y: py }) : n);
    if (!K) return { lane: new Set(), sight: [], openings: new Map(), fits: () => true, hidesWayUp: () => false, crowdsOpening: () => false, paintOf };
    const floor = (x, y) => at(x, y) === 1, wallAt = (x, y) => { const c = at(x, y); return c === 0 || c === undefined || c === DEEP; };
    const lane = new Set(), sight = [], openings = new Map();
    for (const r of rooms) { if (K.skip.includes(r.type)) continue; const ops = openingsOf(r, W, floor); openings.set(r.id, ops);
      for (const k of lanesOf(r, W, floor, ops)) lane.add(k);
      for (const o of ops) { const [dx, dy] = SIDES.find((s) => s[2] === o.side), out = dy * W + dx;
        for (const k of o.cells) { for (let i = 0; i < K.throat; i++) { const c = k - i * out, x = c % W, y = Math.floor(c / W);
            if (x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h && floor(x, y)) lane.add(c); }
          sight.push(cellBox(k, W));
          for (let i = 1; i <= K.mouth; i++) { const c = k + i * out; if (floor(c % W, Math.floor(c / W))) sight.push(cellBox(c, W)); } } } }
    // a stream's ford and `ford` cells of floor off each of its banks along its row: the way over the water stays open to both sides
    const fordCells = new Set(fords);
    for (const k of fords) for (const s of [-1, 1]) { let c = k + s; while (fordCells.has(c)) c += s; for (let i = 0; i < K.ford && floor(c % W, Math.floor(c / W)); i++, c += s) lane.add(c); }
    for (const k of fords) lane.add(k);
    // (the stairs are drawn round their spot, a little up, and the rows before them are their way in)
    sight.push([exit.x - D.PROP_W.stairs / 2, exit.y - D.PROP_H.stairs / 2 - STAIRS_LIFT, exit.x + D.PROP_W.stairs / 2, (exit.ty + 1 + K.front) * TILE]);
    const byWall = (cells) => cells.some(([x, y]) => { for (let j = -K.near; j <= K.near; j++) for (let i = -K.near; i <= K.near; i++) if (wallAt(x + i, y + j)) return true; return false; });
    // a wide piece drawn over a narrow way up out of the cells under it: the way reads as shut although its cells are free
    const narrowAcross = (x, y) => { let n = 1; for (const s of [-1, 1]) for (let i = 1; i <= K.plug.wide && floor(x + s * i, y); i++) n++; return n <= K.plug.wide; };
    const wayUp = (x, y) => { for (let i = 0; i < K.plug.run; i++) if (!floor(x, y - i) || !narrowAcross(x, y - i)) return false; return true; };
    // the top openings of every room, a skipped one's too: their row and their span [left, right) in view px
    const topOpenings = rooms.flatMap((r) => openings.get(r.id) || openingsOf(r, W, floor)).filter((o) => o.side === 'u').map((o) => { const xs = o.cells.map((k) => k % W);
      return { y: Math.floor(o.cells[0] / W), lo: Math.min(...xs) * TILE, hi: (Math.max(...xs) + 1) * TILE }; });
    const underOpening = (box, py) => { const foot = Math.floor(py / TILE);
      return topOpenings.some((o) => foot > o.y && foot - o.y <= K.plug.rows && Math.min(o.hi, box[2]) - Math.max(o.lo, box[0]) >= K.plug.share * (o.hi - o.lo)); };
    const hidesWayUp = (paint, px, py) => { const box = drawnBox(paint, px, py); if (box[2] - box[0] < K.plug.least) return false;
      if (underOpening(box, py)) return true;
      const y = Math.floor(py / TILE) - 1; if (Math.min((y + 1) * TILE, box[3]) - Math.max(y * TILE, box[1]) < K.plug.cover * TILE) return false;
      for (let x = Math.floor((box[0] + K.plug.edge) / TILE); x <= Math.floor((box[2] - K.plug.edge) / TILE); x++) if (wayUp(x, y)) return true;
      return false; };
    const aloof = new Set(K.aloof.n), byOpening = new Set();
    for (const o of [...openings.values()].flat()) for (const k of o.cells) for (let j = -K.aloof.reach; j <= K.aloof.reach; j++) for (let i = -K.aloof.reach; i <= K.aloof.reach; i++) byOpening.add(k + j * W + i);
    const crowdsOpening = (paint, cells) => aloof.has(paint) && cells.some(([x, y]) => byOpening.has(y * W + x));
    const fits = (n, px, py, cells, mid) => { if (cells.some(([x, y]) => lane.has(y * W + x))) return false;
      const paint = paintOf(n, px, py), box = drawnBox(paint, px, py);
      if (crowdsOpening(paint, cells) || sight.some((q) => overlaps(box, q, K.pad)) || hidesWayUp(paint, px, py)) return false;
      return mid || (D.PROP_W[paint] || 0) < K.wall || byWall(cells); };
    return { lane, sight, openings, fits, hidesWayUp, crowdsOpening, paintOf };
  };
  Object.assign(DGX, { openingsOf, lanesOf, drawnBox, DEEP_CELL: DEEP });
})(typeof window !== 'undefined' ? window : globalThis);
