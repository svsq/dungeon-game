// live/dungeon_caverns.js — a hewn look's floor of caves (the look's `cavern`, data_looks.js): a big middle hall and halls round it,
// most set flush against the hall they hang off and open to it by a wide mouth, lobes of one cave; a neck or two narrower and longer,
// a gate a door wide; small chambers off the halls, some open by a mouth, the rest by a passage a door wide; every hall and chamber
// cut to a form of its own (dungeon_forms.js), and the dark between the halls no way joins. The rooms and links stages hand a floor
// whose look has one here; the terrain stage lays its crossings over the water by the helpers here, and the scene its fords' stones.
// Stages of tryGen (ARCHITECTURE.md §4.2): they read the floor's shared values from GF and leave there what later stages use; null rerolls.
(function (root) {
  const DGX = root.DGX, { D } = DGX;
  // the map's margin no box crosses, as the rooms floors' (rock all round for the walls, their tops and the rim)
  const MARGIN = { left: 3, top: 4, right: 3, bottom: 3 };
  // a way through the rock keeps this many cells off the corners of the side its two boxes share
  const WAY_MARGIN = 2;
  // a door's width: the passage into a chamber, and the neck the boss's hall hangs off by
  const DOOR_W = 2;
  // a mouth's oval reaches this many cells into each of its boxes past the rock between them, and its middle rows (this many either
  // side of its middle) are dug on through each box to the floor, so the two always meet
  const MOUTH_REACH = 3, MOUTH_CORE = 1;
  // rock this many cells thick at most between two floors, across a row or down a column, is a partition no cave has
  const THIN_WALL = 2;
  // tries at a whole plan, and at one box of it; a loose try (past the floor's strict ones) takes LOOSE_FEWER halls and chambers
  // fewer than its cavern's least, before the floor falls back to the plain rooms
  const PLAN_TRIES = 24, BOX_TRIES = 160, LOOSE_FEWER = 1;
  // how much likelier a new hall is set beside the middle one than beside another, so the halls ring it; how far off the map's
  // middle the middle hall may stand, a share of the map's size
  const HUB_PULL = 3, HUB_JITTER = 0.12;
  const SIDES = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // a chamber is never set below its hall: its way in would come through its back wall, where a built room's things stand (the
  // merchant's counter, an altar, racks)
  const CHAMBER_SIDES = SIDES.filter(([, sy]) => sy <= 0);
  const span = (ri, range) => ri(range[0], range[1]);
  // the ways a hall is joined to the one it is set beside, by kind: its box's range, the rock between and the way's width. A neck runs
  // long and narrow (to a hall of its own size), a gate is a door's width over a short gap, a mouth opens the halls wide to each other
  const JOINS = {
    neck: (C) => ({ size: C.neck.hall, gap: C.neck.gap, w: C.neck.w }),
    gate: (C) => ({ size: C.hall, gap: C.gate.gap, w: [DOOR_W, DOOR_W] }),
    mouth: (C) => ({ size: C.hall, gap: C.gap, w: C.mouth }),
  };
  // two boxes across the rock: `gap` the rock between them (the larger axis's; below 0 they overlap); facing each other across one
  // axis, that axis and the stretch [lo, hi) of the other they share
  const facing = (a, b) => { const gx = Math.max(b.x - (a.x + a.w), a.x - (b.x + b.w)), gy = Math.max(b.y - (a.y + a.h), a.y - (b.y + b.h));
    if (gx >= 0 && gy < 0) return { gap: gx, axis: 'x', lo: Math.max(a.y, b.y), hi: Math.min(a.y + a.h, b.y + b.h) };
    if (gy >= 0 && gx < 0) return { gap: gy, axis: 'y', lo: Math.max(a.x, b.x), hi: Math.min(a.x + a.w, b.x + b.w) };
    return { gap: Math.max(gx, gy), axis: null, lo: 0, hi: 0 }; };

  // a floor's plan: its halls' and chambers' boxes, each with the form it is cut to, and the ways between them, or null when a try
  // lays too few
  const layPlan = (GF, C, bossBox) => {
    const { H, R, W, ri, strict } = GF, halls = [], chambers = [], ways = [], fewer = strict ? 0 : LOOSE_FEWER;
    const inMap = (b) => b.x >= MARGIN.left && b.y >= MARGIN.top && b.x + b.w <= W - MARGIN.right && b.y + b.h <= H - MARGIN.bottom;
    // a box w × h on side (sx, sy) of `a`, `gap` cells of rock off it, sharing `share` cells of that side at least
    const beside = (a, w, h, [sx, sy], gap, share) => { if (sx) { const lo = a.y - h + share, hi = a.y + a.h - share; return hi < lo ? null : { x: sx > 0 ? a.x + a.w + gap : a.x - gap - w, y: ri(lo, hi), w, h }; }
      const lo = a.x - w + share, hi = a.x + a.w - share; return hi < lo ? null : { x: ri(lo, hi), y: sy > 0 ? a.y + a.h + gap : a.y - gap - h, w, h }; };
    // a form drawn by weight and the box it is laid in: its own box when it has one (one that may `turn` stands either way), else `size`
    const formBox = (forms, size) => { const form = DGX.pickWeighted(forms, R), [ws, hs] = form.box || size, w = span(ri, ws), h = span(ri, hs);
      return { form, size: form.turn && R() < 0.5 ? [h, w] : [w, h] }; };
    const mouthShare = C.mouth[0] + 2 * WAY_MARGIN;
    // (two halls set a mouth's gap apart side by side, sharing enough of the side for one: they are joined by a mouth)
    const joinable = (f) => !!f.axis && f.gap >= C.gap[0] && f.gap <= C.gap[1] && f.hi - f.lo >= mouthShare;
    // a hall keeps `gulf` cells of dark off every box but its anchor's, unless both are halls (not the boss's) and joinable; a chamber
    // its own gulf: rock nearer than that between two boxes is a wall a mouth opens
    const fits = (b, anchor, hall) => inMap(b) && [...halls, ...chambers].every((q) => { const f = facing(b, q);
      if (q === anchor) return f.gap >= 0; return f.gap >= (hall ? C.gulf : C.chamber.gulf) || (hall && q !== bossBox && halls.includes(q) && joinable(f)); });
    // a way `width` cells wide across the rock between two facing boxes, along the stretch they share (at `at` when given, else drawn)
    const way = (a, b, kind, width, at) => { const f = facing(a, b), room = f.hi - f.lo - 2 * WAY_MARGIN, w = Math.min(width, room);
      if (!f.axis || w < Math.min(width, DOOR_W)) return null;
      const lo = at === undefined ? f.lo + WAY_MARGIN + ri(0, room - w) : at; return { a, b, kind, axis: f.axis, lo, hi: lo + w - 1 }; };
    let hub = null;
    if (bossBox) { halls.push(bossBox);
      for (let t = 0; t < BOX_TRIES && !hub; t++) { const { form, size } = formBox(C.hubForms, C.hub), b = beside(bossBox, ...size, bossBox.inward, span(ri, C.neck.gap), DOOR_W + 2 * WAY_MARGIN);
        const w = b && fits(b, bossBox, true) && way(bossBox, b, 'neck', DOOR_W); if (w) { hub = Object.assign(b, { form }); halls.push(b); ways.push(w); } } }
    else for (let t = 0; t < BOX_TRIES && !hub; t++) { const { form, size: [w, h] } = formBox(C.hubForms, C.hub), jx = Math.round(W * HUB_JITTER), jy = Math.round(H * HUB_JITTER);
      const b = { x: ((W - w) >> 1) + ri(-jx, jx), y: ((H - h) >> 1) + ri(-jy, jy), w, h, form }; if (fits(b, null, true)) { hub = b; halls.push(b); } }
    if (!hub) return null;
    // the other halls, each beside one laid before (the middle one likelier): first those joined by a neck (a hall a neck's length off
    // needs the room an open map has), then by a gate, then by a mouth
    const want = span(ri, C.halls);
    const anchors = () => halls.filter((q) => q !== bossBox).flatMap((q) => (q === hub ? Array(HUB_PULL).fill(q) : [q]));
    const layHall = (kind) => { const pool = anchors(), anchor = pool[Math.floor(R() * pool.length)], J = JOINS[kind](C), { form, size } = formBox(C.forms, J.size);
      const b = beside(anchor, ...size, SIDES[ri(0, 3)], span(ri, J.gap), J.w[0] + 2 * WAY_MARGIN);
      const w = b && fits(b, anchor, true) && way(anchor, b, kind, span(ri, J.w));
      if (w) { halls.push(Object.assign(b, { form })); ways.push(w); } return !!w; };
    let necks = span(ri, C.neck.n) - (bossBox ? 1 : 0), gates = span(ri, C.gate.n);
    for (let t = 0; t < BOX_TRIES && necks > 0 && halls.length < want; t++) if (layHall('neck')) necks--;
    for (let t = 0; t < BOX_TRIES && gates > 0 && halls.length < want; t++) if (layHall('gate')) gates--;
    for (let t = 0; t < BOX_TRIES * want && halls.length < want; t++) layHall('mouth');
    if (halls.length < C.halls[0] - fewer) return null;
    const joined = (a, b) => ways.some((w) => (w.a === a && w.b === b) || (w.a === b && w.b === a));
    // (a neck no hall found room for joins two halls laid a neck's length apart face to face, when two are)
    const neckPairs = halls.flatMap((a, i) => halls.slice(i + 1).map((b) => [a, b])).filter(([a, b]) => { const f = facing(a, b);
      return a !== bossBox && b !== bossBox && !joined(a, b) && f.axis && f.gap >= C.neck.gap[0] && f.gap <= C.neck.gap[1] && f.hi - f.lo >= C.neck.w[0] + 2 * WAY_MARGIN; });
    while (necks > 0 && neckPairs.length) { const [a, b] = neckPairs.splice(Math.floor(R() * neckPairs.length), 1)[0], w = way(a, b, 'neck', span(ri, C.neck.w)); if (w) { ways.push(w); necks--; } }
    // (two halls laid side by side against each other are opened to each other: the rock between them is no wall left standing)
    for (let i = 0; i < halls.length; i++) for (let j = i + 1; j < halls.length; j++) { const a = halls[i], b = halls[j];
      if (a === bossBox || b === bossBox || joined(a, b) || !joinable(facing(a, b))) continue;
      const w = way(a, b, 'mouth', span(ri, C.mouth)); if (w) ways.push(w); }
    // the chambers, each off a hall (not the boss's): `shut` of them off it by a passage a door wide through its middle, the rest set
    // against it and open to it by a mouth. Those off a passage are laid first: a door wants one, so the room a crowded floor has left
    // goes to them before the open ones
    const Ch = C.chamber, wantCh = span(ri, Ch.n), shut = Math.min(wantCh, span(ri, Ch.shut)), open = halls.filter((q) => q !== bossBox);
    const layChamber = (byMouth) => { const anchor = open[Math.floor(R() * open.length)], { form, size } = formBox(Ch.forms, Ch.box);
      const b = beside(anchor, ...size, CHAMBER_SIDES[ri(0, CHAMBER_SIDES.length - 1)], byMouth ? 0 : span(ri, Ch.passage), (byMouth ? Ch.mouth[0] : DOOR_W) + 2 * WAY_MARGIN);
      if (!b || !fits(b, anchor, false)) return;
      const f = facing(anchor, b), mid = f.axis === 'x' ? b.y + (b.h >> 1) : b.x + (b.w >> 1);
      if (!byMouth && (mid < f.lo + WAY_MARGIN || mid + DOOR_W > f.hi - WAY_MARGIN)) return;
      const w = byMouth ? way(anchor, b, 'mouth', span(ri, Ch.mouth)) : way(anchor, b, 'passage', DOOR_W, mid); if (!w) return;
      chambers.push(Object.assign(b, { form })); ways.push(w); };
    for (let t = 0; t < BOX_TRIES * wantCh && chambers.length < shut; t++) layChamber(false);
    for (let t = 0; t < BOX_TRIES * wantCh && chambers.length < wantCh; t++) layChamber(true);
    if (chambers.length < Ch.n[0] - fewer) return null;
    return { halls, chambers, ways };
  };

  DGX.cavernRooms = (GF) => {
    const { AR, ST, W, H, boss, bossType, hewn, ri, seed, set } = GF, C = hewn.cavern, bossHall = boss ? D.bossHallOf(hewn, bossType) : null;
    let plan = null;
    for (let t = 0; t < PLAN_TRIES && !plan; t++) {
      // the boss's hall stands against a side of the map, as a rooms floor's (the walk to it crosses the floor), the floor inward of it
      let bossBox = null;
      if (boss) { const [w, h] = bossHall ? bossHall.box : DGX.BOSS_BOX, edge = ri(0, 3);
        bossBox = { x: edge === 0 ? MARGIN.left : edge === 1 ? W - MARGIN.right - w : ri(MARGIN.left, W - MARGIN.right - w), y: edge === 2 ? MARGIN.top : edge === 3 ? H - MARGIN.bottom - h : ri(MARGIN.top, H - MARGIN.bottom - h), w, h, inward: SIDES[edge] }; }
      plan = layPlan(GF, C, bossBox); }
    if (!plan) return null;
    // (a chamber off a passage is marked `passage`: the roles stage gives its built rooms the open ones first, so this one keeps its door)
    const boxes = [...plan.halls, ...plan.chambers], idOf = (b) => boxes.indexOf(b), shutOff = new Set(plan.ways.filter((w) => w.kind === 'passage').map((w) => w.b));
    const rooms = boxes.map((b, id) => ({ x: b.x, y: b.y, w: b.w, h: b.h, cx: b.x + (b.w >> 1), cy: b.y + (b.h >> 1), type: 'combat', id,
      ...(plan.chambers.includes(b) ? { chamber: 1, shape: 'rect', ...(shutOff.has(b) ? { passage: 1 } : {}) } : b.inward ? {} : { wide: 1 }) }));
    const ways = plan.ways.map((w) => ({ ...w, a: idOf(w.a), b: idOf(w.b) }));
    // every hall and chamber takes the form its box was laid for, the boss's hall its own (a boss with none, the cavern's); a pit room
    // (a chamber big enough, the relief's) keeps its form, the terrain stage digs its chasm inside it
    const keep = new Set();
    const forms = DGX.hallForms(hewn, rooms, seed, bossHall && rooms[0], bossHall && bossHall.form, (r) => (boxes[r.id].form ? [boxes[r.id].form] : C.forms));
    DGX.pitHalls(rooms, D.reliefOf(hewn, 'pit'), seed, boss);
    for (const r of rooms) { const form = forms.get(r);
      if (!form) { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) set(x, y, 1); continue; }
      r.form = form.id; DGX.cutToForm(r, form, set, keep, W); DGX.digCore(r, boss, true, set, keep, W);
      // (a ragged hall's back wall may bow away from its kept middle: the two stay joined down the hall's middle)
      for (let y = r.y; y <= r.cy; y++) for (let x = r.cx - 1; x <= r.cx; x++) { set(x, y, 1); keep.add(y * W + x); } }
    const LY = { ...D.ARCH[ST.lay || 'rooms'], pop: C.pop, chest: C.chest, rough: C.rough };
    Object.assign(GF, {
      LY, MIX: null, MX: false, TY: { ...AR }, apart: () => true, blob: null, fig: null, figAt: [], figHit: () => false, ftype: null, ftype2: null,
      holdHit: () => false, keep, lc: false, main: rooms.length, pl: false, riverB: [], riverY: [], rooms, shareOf: null, side: () => 0, terr: null,
      cavern: C, cavernWays: ways });
  };

  // a way's band across the rock between its two boxes, rows (or columns) lo..hi along their shared side, each dug from the first
  // box's floor to the second's (into a box only as far as its floor, never past its middle); a neck's and a passage's are kept
  // through the smoothing, so they keep their width
  const wayEnds = (GF, w) => { const A = GF.rooms[w.a], B = GF.rooms[w.b], hor = w.axis === 'x', [P, Q] = (hor ? A.x < B.x : A.y < B.y) ? [A, B] : [B, A];
    return { hor, xy: (u, t) => (hor ? [u, t] : [t, u]), pEnd: hor ? P.x + P.w : P.y + P.h, qStart: hor ? Q.x : Q.y, pMid: hor ? P.cx : P.cy, qMid: hor ? Q.cx : Q.cy }; };
  // (`banded`: the cells of the bands kept, whose rock either side holds a door or a neck's width)
  const digBand = (GF, w, t, banded) => { const { at, keep, set, W } = GF, { xy, pEnd, qStart, pMid, qMid } = wayEnds(GF, w);
    const dig = (u) => { const [x, y] = xy(u, t); set(x, y, 1); if (banded) { keep.add(y * W + x); banded.add(y * W + x); } };
    for (let u = pEnd - 1; u > pMid && !at(...xy(u, t)); u--) dig(u);
    for (let u = pEnd; u < qStart; u++) dig(u);
    for (let u = qStart; u < qMid && !at(...xy(u, t)); u++) dig(u); };
  // a mouth: an oval across the seam of its two boxes, as long as the way along it and MOUTH_REACH cells into each box past the rock
  // between (never past either's middle), its middle rows dug on to the floor; the halls' forms and the smoothing round it off
  const digMouth = (GF, w) => { const { set } = GF, { xy, pEnd, qStart, pMid, qMid } = wayEnds(GF, w), mid = (w.lo + w.hi + 1) / 2, half = (w.hi - w.lo + 1) / 2;
    const seam = (pEnd + qStart) / 2, reach = (qStart - pEnd) / 2 + MOUTH_REACH;
    for (let t = w.lo; t <= w.hi; t++) { const s = (t + 0.5 - mid) / half, depth = reach * Math.sqrt(Math.max(0, 1 - s * s));
      for (let u = Math.max(pMid + 1, Math.floor(seam - depth)); u < Math.min(qMid, Math.ceil(seam + depth)); u++) set(...xy(u, t), 1);
      if (Math.abs(t + 0.5 - mid) <= MOUTH_CORE + 0.5) digBand(GF, w, t, null); } };
  // a neck's, a gate's and a passage's band keeps its width through the smoothing; a mouth is the halls' to round off
  const digWay = (GF, w, banded) => { if (w.kind === 'mouth') { digMouth(GF, w); return; } for (let t = w.lo; t <= w.hi; t++) digBand(GF, w, t, banded); };
  // a partition of rock THIN_WALL thick (two halls set against each other leave it where their forms meet past their mouth) is dug
  // out and the floors merge, unless it stands beside a kept band
  const openThinWalls = (GF, banded) => { const { W, H, cells, set } = GF, thin = [];
    const byBand = (k) => [1, -1, W, -W].some((d) => banded.has(k + d));
    for (const step of [1, W]) for (let k = W + 1; k < W * (H - 1) - 1; k++) { if (cells[k] !== 0 || cells[k - step] !== 1) continue;
      const run = []; for (let j = k; run.length <= THIN_WALL && cells[j] === 0 && j % W > 0 && j % W < W - 1 && j < W * (H - 1); j += step) run.push(j);
      if (run.length <= THIN_WALL && cells[k + run.length * step] === 1 && !run.some(byBand)) thin.push(...run); }
    for (const k of thin) set(k % W, Math.floor(k / W), 1); };
  // a way's cells across the rock between its two boxes
  const wayCells = (GF, w) => { const { xy, pEnd, qStart } = wayEnds(GF, w), out = [];
    for (let t = w.lo; t <= w.hi; t++) for (let u = pEnd; u < qStart; u++) { const [x, y] = xy(u, t); out.push(y * GF.W + x); }
    return out; };
  // the cells of the rock inside the floor (pieces no part of the map's rim reaches) under `most` cells: a crumb or a stub of wall
  // standing in a hall reads as rubble, not as the cave's rock
  DGX.enclosedRock = (cells, W, H, most) => { const seen = new Uint8Array(W * H), out = [];
    for (let k0 = 0; k0 < W * H; k0++) { if (cells[k0] !== 0 || seen[k0]) continue; const part = [k0]; seen[k0] = 1; let outer = false;
      for (let i = 0; i < part.length; i++) { const k = part[i]; if (DGX.onRim(k % W, Math.floor(k / W), W, H)) outer = true;
        for (const d of [1, -1, W, -W]) { const n = k + d; if (n >= 0 && n < W * H && cells[n] === 0 && !seen[n]) { seen[n] = 1; part.push(n); } } }
      if (!outer && part.length < most) out.push(...part); }
    return out; };
  const fillIslets = (GF, most) => { for (const k of DGX.enclosedRock(GF.cells, GF.W, GF.H, most)) GF.set(k % GF.W, Math.floor(k / GF.W), 1); };

  // ---- a floor of caves' crossings over its deep water (its relief's water `cross`): each one straight and two cells wide, both
  // lanes landing on walked floor `landing` cells deep at either end and `apart` cells off every other crossing, so a crossing never
  // runs into a wall, into the water or into another one, and one crossing is one kind
  const D4_OF = (W) => [1, -1, W, -W];
  // the cells within `reach` steps (four ways) of `cells`
  const grown = (W, H, cells, reach) => { const out = new Set(cells); let edge = [...cells];
    for (let r = 0; r < reach; r++) { const next = []; for (const k of edge) for (const d of D4_OF(W)) { const n = k + d; if (n >= 0 && n < W * H && !out.has(n)) { out.add(n); next.push(n); } } edge = next; }
    return out; };
  // the steps from `from` over the cells `go` takes, `most` steps at most (-1 where it never comes)
  const stepsFrom = (W, H, from, go, most) => { const d = new Int32Array(W * H).fill(-1), q = [from]; d[from] = 0;
    for (let i = 0; i < q.length; i++) { const k = q[i]; if (d[k] >= most) continue; for (const o of D4_OF(W)) { const n = k + o; if (d[n] < 0 && go(n)) { d[n] = d[k] + 1; q.push(n); } } }
    return d; };
  // the straight spans over the water: along either axis, on a pair of lanes, a run of cells each over the water or walked, the water
  // in at least one lane of each step, `most` steps at most, both lanes landing on walked floor past either end. Each { hor, v0, u0,
  // u1, cells (the water's), ends: [a landing cell before u0, one past u1] }; `blocked` cells take no part of one
  DGX.crossingSpans = (W, H, over, walked, rule, most, blocked) => { const out = [];
    for (const hor of [true, false]) { const U = hor ? W : H, V = hor ? H : W, at = (u, v) => (hor ? v * W + u : u * W + v);
      const lands = (u, v0, dir) => { for (let i = 0; i < rule.landing; i++) { const uu = u + dir * i; if (uu <= 0 || uu >= U - 1) return false;
        for (const v of [v0, v0 + 1]) { const k = at(uu, v); if (!walked(k) || blocked.has(k)) return false; } } return true; };
      for (let v0 = 1; v0 < V - 2; v0++) for (let u0 = 1; u0 < U - 1; u0++) {
        if (!(over(at(u0, v0)) || over(at(u0, v0 + 1))) || !lands(u0 - 1, v0, -1)) continue;
        const cells = [];
        for (let u = u0; u < U - 1 && u - u0 <= most; u++) { const a = at(u, v0), b = at(u, v0 + 1);
          if (blocked.has(a) || blocked.has(b) || !(over(a) || walked(a)) || !(over(b) || walked(b))) break;
          if (!over(a) && !over(b)) { if (lands(u, v0, 1)) out.push({ hor, v0, u0, u1: u - 1, cells: cells.slice(), ends: [at(u0 - 1, v0), a] }); break; }
          for (const k of [a, b]) if (over(k)) cells.push(k); } } }
    return out; };
  // a span laid: its water taken (take(k, kind)), its kind by its length (kindOf), its record in `out`; the cells round it blocked
  const laySpan = (W, H, s, take, kindOf, rule, blocked, out) => { const kind = kindOf(s.u1 - s.u0 + 1);
    for (const k of s.cells) take(k, kind); out.push({ kind, cells: s.cells.slice(), axis: s.hor ? 'x' : 'y', clean: 1 });
    for (const k of grown(W, H, s.cells, rule.apart)) blocked.add(k); };
  // the walked floor a walk from `from` reaches (four ways, 1), and the rest of it in pieces, each a list of cells
  const reachOf = (W, H, from, walk) => { const seen = new Uint8Array(W * H), parts = [];
    const fill = (k0) => { const part = [k0]; seen[k0] = 1; for (let i = 0; i < part.length; i++) for (const d of D4_OF(W)) { const n = part[i] + d; if (!seen[n] && walk(n)) { seen[n] = 1; part.push(n); } } return part; };
    fill(from); const reached = seen.slice(); for (let k = 0; k < W * H; k++) if (walk(k) && !seen[k]) parts.push(fill(k));
    return { reached, parts }; };
  // the pieces of floor the water cut off under `sliver` cells, none of them kept dry (keep(k)): a strip of floor left under a wall
  // goes under the water rather than take a crossing that leads nowhere
  DGX.cutSlivers = (W, H, from, walk, keep, rule) => reachOf(W, H, from, walk).parts.filter((part) => part.length < rule.sliver && !part.some(keep));
  // a crossing over the water to every piece of floor it cuts off: the shortest straight span from the floor reached to one, until
  // none is left; false when none takes one
  DGX.crossCutsStraight = (W, H, from, walk, over, take, kindOf, rule, out) => { const blocked = new Set();
    for (const c of out) for (const k of grown(W, H, c.cells, rule.apart)) blocked.add(k);
    for (let pass = 0; ; pass++) { const { reached, parts } = reachOf(W, H, from, walk); if (!parts.length) return true; if (pass >= rule.passes) return false;
      const joins = DGX.crossingSpans(W, H, over, walk, rule, rule.most, blocked).filter((s) => reached[s.ends[0]] !== reached[s.ends[1]]);
      if (!joins.length) return false;
      laySpan(W, H, joins.reduce((a, s) => (s.u1 - s.u0 < a.u1 - a.u0 ? s : a)), take, kindOf, rule, blocked, out); } };
  // a crossing where the walk round the water is worst (worstDetour's `worst` by the relief's `detour`): of the spans over the water,
  // the one that walks from worst.a to worst.b shortest, if shorter than the walk round; false when none does
  DGX.crossDetour = (W, H, worst, walk, over, take, kindOf, rule, detour, out) => { const blocked = new Set();
    for (const c of out) for (const k of grown(W, H, c.cells, rule.apart)) blocked.add(k);
    const most = Math.ceil(detour.reach * detour.most), fromA = stepsFrom(W, H, worst.a, walk, most), fromB = stepsFrom(W, H, worst.b, walk, most);
    const via = (s, [p, q]) => (fromA[p] < 0 || fromB[q] < 0 ? Infinity : fromA[p] + s.u1 - s.u0 + 2 + fromB[q]);
    const round = worst.round < 0 ? Infinity : worst.round;
    let best = null, bestWalk = round;
    for (const s of DGX.crossingSpans(W, H, over, walk, rule, detour.reach, blocked)) { const w = Math.min(via(s, s.ends), via(s, [s.ends[1], s.ends[0]]));
      if (w < bestWalk) { best = s; bestWalk = w; } }
    if (!best) return false;
    laySpan(W, H, best, take, kindOf, rule, blocked, out); return true; };

  // a ford's stepping stones (its look's water `ford`): rows `pitch` px apart along it, two stones a row on its lanes' middles and one
  // on its middle in every other row, each of one of `widths`, turned up to `turn`, off its place up to `jitter` px; one that comes
  // nearer than `gap` px to a stone laid before takes a smaller width (`widths` go from small to big), or is left out. Only over the crossing's own cells, so no row
  // is wider than the way. Each { n, x, y (its middle, view px), w, h, rot, flip }; the same stones for a crossing every time
  const ART_PX = 2, onArtGrid = (v) => Math.round(v / ART_PX) * ART_PX;
  // how far a stone w × h turned by rot reaches from its middle along x and y
  const stoneReach = (w, h, rot) => { const c = Math.abs(Math.cos(rot)), s = Math.abs(Math.sin(rot)); return [(w * c + h * s) / 2, (w * s + h * c) / 2]; };
  DGX.stoneGap = (a, b) => { const [ax, ay] = stoneReach(a.w, a.h, a.rot), [bx, by] = stoneReach(b.w, b.h, b.rot);
    return Math.max(Math.abs(a.x - b.x) - ax - bx, Math.abs(a.y - b.y) - ay - by); };
  const FORD_LANES = [[0.5, 1.5], [1]];
  const FORDS = new WeakMap();
  DGX.fordStones = (m, c, F) => { const kept = FORDS.get(c); if (kept && kept.F === F) return kept.stones; const stones = layFordStones(m, c, F); FORDS.set(c, { F, stones }); return stones; };
  const layFordStones = (m, c, F) => { const { W } = m, T = D.TILE, hor = c.axis === 'x', own = new Set(c.cells), R = D.mul32(c.cells[0]);
    const us = c.cells.map((k) => (hor ? k % W : Math.floor(k / W))), vs = c.cells.map((k) => (hor ? Math.floor(k / W) : k % W));
    const u0 = Math.min(...us), v0 = Math.min(...vs), len = (Math.max(...us) - u0 + 1) * T, rows = Math.max(1, Math.floor(len / F.pitch)), lead = (len - (rows - 1) * F.pitch) / 2;
    const pick = (list) => list[Math.floor(R() * list.length)], swing = (most) => (R() * 2 - 1) * most, out = [];
    for (let r = 0; r < rows; r++) for (const lane of FORD_LANES[r % FORD_LANES.length]) {
      const a = onArtGrid(u0 * T + lead + r * F.pitch + swing(F.jitter)), b = onArtGrid((v0 + lane) * T + swing(F.jitter)), [x, y] = hor ? [a, b] : [b, a];
      const n = pick(F.names), rot = swing(F.turn), flip = R() < 0.5, wide = Math.floor(R() * F.widths.length);
      if (!own.has(Math.floor(y / T) * W + Math.floor(x / T))) continue;
      for (let i = wide; i >= 0; i--) { const s = { n, x, y, w: F.widths[i], h: onArtGrid(F.widths[i] * F.aspect), rot, flip };
        if (out.every((o) => DGX.stoneGap(o, s) >= F.gap)) { out.push(s); break; } } }
    return out; };

  DGX.cavernLinks = (GF) => {
    const { H, W, cells, rooms, cavern: C, cavernWays } = GF, rock = DGX.rockTools(GF), banded = new Set();
    for (const w of cavernWays) digWay(GF, w, banded);
    openThinWalls(GF, banded);
    rock.smooth(C.smooth); rock.dropUnreached(); fillIslets(GF, C.islet); rock.tidy();
    const P = DGX.roughPlan(rooms, cells, W, H); rock.breakRuns(P.skip, C.rough, P.dig);
    fillIslets(GF, C.islet); rock.tidy(); rock.dropUnreached();
    // (no way it lays is narrower than a door: a pinch the rounding of the rock left one cell wide lays the floor again)
    if (DGX.narrowTo(cells, W, H, rooms[0].cy * W + rooms[0].cx, rooms.map((r) => r.cy * W + r.cx)).length) return null;
    const edges = cavernWays.map((w) => [w.a, w.b, DGX.roomDist(rooms[w.a], rooms[w.b])]), adj = rooms.map(() => []);
    for (const [a, b] of edges) { adj[a].push(b); adj[b].push(a); }
    // (the water keeps `dry` cells off a neck and a gate, as its look sets: a neck is where its rift crosses the way, into the rock
    // either side; a gate's door wants dry floor under it and its rock either side whole)
    const dryWays = [];
    for (const w of cavernWays) { const dry = C[w.kind] && C[w.kind].dry; if (dry === undefined) continue;
      for (const k of wayCells(GF, w)) for (let j = -dry; j <= dry; j++) for (let i = -dry; i <= dry; i++) { const x = k % W + i, y = Math.floor(k / W) + j; if (x >= 0 && y >= 0 && x < W && y < H) dryWays.push(y * W + x); } }
    Object.assign(GF, {
      adj, breakRuns: rock.breakRuns, court: null, dist: DGX.roomDist, dryWays, edges, lakeEnds: null, lines: [], ridgeLen: () => 0, tidy: rock.tidy });
  };
})(typeof window !== 'undefined' ? window : globalThis);
