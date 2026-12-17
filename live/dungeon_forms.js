// live/dungeon_forms.js — the forms a hewn room's box is cut to (a look's halls, its cavern's forms, data_looks.js), by kind: each
// kind's shaper reads the room's box and its form and says which cells of the box are floor, and names the knobs its form record
// carries. A new kind of hall is a shaper here and a form record of that kind in the data; a record with no kind is an oval.
(function (root) {
  const DGX = root.DGX, { HEWN } = DGX, TAU = 2 * Math.PI;
  // a blob's edge: how far past its radii it reaches before its waves, and the four waves' least amplitude, spread and fall-off by order
  const EDGE_REACH = 1.1, WAVE_LEAST = 0.04, WAVE_SPREAD = 0.1, WAVE_FALL = 0.5, WAVES = [0, 1, 2, 3], WAVE_ORDER_LEAST = 2;
  // the directions a lobe reaches out from a hall's middle, as shares of the box's half sides (never straight up: the main blob holds
  // the back wall's middle)
  const LOBE_WAYS = [[-1, 0], [1, 0], [-1, 1], [1, 1], [0, 1], [-1, -0.6], [1, -0.6]];
  // the cells of floor a tongue or a column keeps off the hall's clear middle; a column's ring of floor, cells, and the points round
  // it the ring is looked for at
  const CLEAR_MARGIN = 1, RING = 3, RING_POINTS = 16;
  const drawIn = (rng, [lo, hi]) => lo + rng() * (hi - lo);
  const countIn = (rng, [lo, hi]) => lo + Math.floor(rng() * (hi - lo + 1));
  const shuffled = (list, rng) => { const out = list.slice(); for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; } return out; };

  // a blob: the superellipse round (cx, cy) with radii (rx, ry) and the form's corners' exponent, its edge pushed in and out by four
  // waves of the form's rag and by the floor's edge noise ([inset, swing] cells). A form's `reach` is how far past its radii the edge
  // reaches before its waves, [across, down] (none: EDGE_REACH both ways; the box cuts straight what reaches past it, so a blob that
  // reaches farther down than across keeps a level back and front wall between pointed ends); its `ripple` is one more wave, short
  // and counted in cells: order, how many of them go round the blob, and cells, how deep each bites
  const blobOf = (form, cx, cy, rx, ry) => { const rnd = form.rng, span = Math.min(rx, ry), { reach: [reachAcross, reachDown] = [EDGE_REACH, EDGE_REACH], ripple } = form.spec;
    const waves = WAVES.map((k) => ({ order: k + WAVE_ORDER_LEAST, phase: rnd() * TAU })); for (const wave of waves) wave.amp = (WAVE_LEAST + WAVE_SPREAD * rnd()) / (1 + WAVE_FALL * (wave.order - WAVE_ORDER_LEAST)) * form.rag;
    if (ripple) waves.push({ order: countIn(rnd, ripple.order), phase: rnd() * TAU, amp: drawIn(rnd, ripple.cells) / 2 / span });
    const [inset, swing] = form.edge, rd = form.round;
    return (x, y) => { const u = (x + 0.5 - cx) / rx / reachAcross * EDGE_REACH, v = (y + 0.5 - cy) / ry / reachDown * EDGE_REACH, a = Math.atan2(v, u); let reach = EDGE_REACH;
      for (const wave of waves) reach -= wave.amp * (1 + Math.cos(wave.order * a + wave.phase));
      return Math.pow(Math.abs(u) ** rd + Math.abs(v) ** rd, 1 / rd) < reach + ((form.nz(x, y) - 0.5) * 2 * swing + inset) / span; }; };
  const union = (parts) => (x, y) => parts.some((inside) => inside(x, y));
  const without = (base, rock) => (x, y) => base(x, y) && !rock(x, y);
  // the box a hall keeps open in its middle (dungeon_hewn.js keptBoxes): x0, x1, y0, y1, edges included
  const clearOf = (r) => { const cw = Math.min(HEWN.CLEAR, r.w - 2), ch = Math.min(HEWN.CLEAR, r.h - 2), x0 = r.cx - (cw >> 1), y0 = r.cy - (ch >> 1); return [x0, x0 + cw - 1, y0, y0 + ch - 1]; };
  // the cells within `half` of the segment from (ax, ay) to (bx, by), its ends rounded
  const capsule = (ax, ay, bx, by, half) => { const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
    return (x, y) => { const px = x + 0.5 - ax, py = y + 0.5 - ay, t = Math.max(0, Math.min(1, (px * dx + py * dy) / L2)); return Math.hypot(px - t * dx, py - t * dy) <= half; }; };
  const oval = (r, form) => blobOf(form, r.x + r.w / 2, r.y + r.h / 2, r.w / 2, r.h / 2);

  // each kind: knobs, the form record's fields it reads (ranges: [least, most]; pairs: [[x range], [y range]]; shares: 0..1), and cut
  const SHAPERS = {
    // one blob filling the box
    oval: { knobs: {}, cut: oval },
    // a main blob hanging from the box's back wall and `n` - 1 lobes reaching out to its sides and corners, `main` and `lobe` their
    // radii as shares of the box's half sides: bays of rock between them
    lobes: { knobs: { ranges: ['n'], pairs: ['main', 'lobe'] },
      cut: (r, form) => { const S = form.spec, rnd = form.rng, hw = r.w / 2, hh = r.h / 2, n = countIn(rnd, S.n), mx = hw * drawIn(rnd, S.main[0]), my = hh * drawIn(rnd, S.main[1]);
        const parts = [blobOf(form, r.x + hw, r.y + my, mx, my)];
        for (const [dx, dy] of shuffled(LOBE_WAYS, rnd).slice(0, n - 1)) { const lx = hw * drawIn(rnd, S.lobe[0]), ly = hh * drawIn(rnd, S.lobe[1]);
          parts.push(blobOf(form, r.x + hw + dx * (hw - lx), r.y + hh + dy * (hh - ly), lx, ly)); }
        return union(parts); } },
    // `n` blobs strung along the box's long side on a bow `bend` of the room the width leaves (`blob`: their radii along, as a share of
    // the length each takes, and across, of the half width): across the map its middle rises to the back wall, down it the bow swings
    // to a side; the bow keeps the clear middle inside the gallery
    gallery: { knobs: { ranges: ['n', 'bend'], pairs: ['blob'] },
      cut: (r, form) => { const S = form.spec, rnd = form.rng, across = r.w >= r.h, long = across ? r.w : r.h, short = across ? r.h : r.w, n = countIn(rnd, S.n), bend = drawIn(rnd, S.bend), side = rnd() < 0.5 ? -1 : 1;
        const [cx0, cx1, cy0, cy1] = clearOf(r), clearHalf = (across ? cy1 - cy0 + 1 : cx1 - cx0 + 1) / 2, parts = [];
        for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, along = long / n * drawIn(rnd, S.blob[0]), half = short / 2 * drawIn(rnd, S.blob[1]);
          const sway = Math.min((short / 2 - half) * bend, Math.max(0, half - clearHalf - CLEAR_MARGIN)), bow = Math.sin(Math.PI * t);
          parts.push(across ? blobOf(form, r.x + t * long, r.y + short / 2 + sway * (1 - 2 * bow), along, half) : blobOf(form, r.x + short / 2 + side * sway * bow, r.y + t * long, half, along)); }
        return union(parts); } },
    // an oval with a tongue of rock `width` cells thick pushed `len` cells in past the clear middle: from the front (the share `front`
    // of the tongues) or from a side below the middle, two bays round its tip (a box with no room for it keeps the oval whole)
    tongue: { knobs: { ranges: ['len', 'width'], shares: ['front'] },
      cut: (r, form) => { const S = form.spec, rnd = form.rng, base = oval(r, form), [cx0, cx1, , cy1] = clearOf(r), half = drawIn(rnd, S.width) / 2, len = drawIn(rnd, S.len), left = rnd() < 0.5;
        const x = left ? cx0 - CLEAR_MARGIN - half : cx1 + 1 + CLEAR_MARGIN + half, y = cy1 + 1 + CLEAR_MARGIN + half;
        const rock = rnd() < S.front ? (x - half > r.x + 1 && x + half < r.x + r.w - 1 ? capsule(x, r.y + r.h, x, r.y + r.h - len, half) : null)
          : (y + half < r.y + r.h - 1 ? capsule(left ? r.x : r.x + r.w, y, left ? r.x + len : r.x + r.w - len, y, half) : null);
        return rock ? without(base, rock) : base; } },
    // an oval round a column of rock beside its clear middle, `column` its radii, RING cells of the oval's floor all round it (a box
    // with no room for that keeps the oval whole)
    pillar: { knobs: { pairs: ['column'] },
      cut: (r, form) => { const S = form.spec, rnd = form.rng, base = oval(r, form), [cx0, cx1] = clearOf(r), rx = drawIn(rnd, S.column[0]), ry = drawIn(rnd, S.column[1]);
        const px = rnd() < 0.5 ? cx0 - CLEAR_MARGIN - rx : cx1 + 1 + CLEAR_MARGIN + rx, py = r.y + r.h / 2;
        const ringed = Array.from({ length: RING_POINTS }, (_, i) => (i / RING_POINTS) * TAU).every((a) => base(Math.floor(px + (rx + RING) * Math.cos(a)), Math.floor(py + (ry + RING) * Math.sin(a))));
        return ringed ? without(base, blobOf({ ...form, edge: [0, 0] }, px, py, rx, ry)) : base; } },
  };
  // the test (x, y) => whether that cell of room r's box is floor under its form
  const formFloorTest = (r, form) => SHAPERS[form.kind || 'oval'].cut(r, form);
  // what a form record gets wrong for its kind's shaper, as lines for a check
  const isRange = (a) => Array.isArray(a) && a.length === 2 && a.every((v) => typeof v === 'number' && v >= 0) && a[0] <= a[1];
  const formIssues = (form) => { const S = SHAPERS[form.kind || 'oval']; if (!S) return [`is of no kind a shaper cuts (${form.kind})`];
    const { ranges = [], pairs = [], shares = [] } = S.knobs;
    const ripple = form.ripple, edge = [...(form.reach === undefined || (Array.isArray(form.reach) && form.reach.length === 2 && form.reach.every((v) => v > 0)) ? [] : ['has no reach across and down']), ...(!ripple || (isRange(ripple.order) && ripple.order.every(Number.isInteger) && isRange(ripple.cells)) ? [] : ['has a ripple with no whole order range or no range of cells'])];
    return [...edge, ...ranges.filter((k) => !isRange(form[k])).map((k) => `has no range ${k}`), ...pairs.filter((k) => !(Array.isArray(form[k]) && form[k].length === 2 && form[k].every(isRange))).map((k) => `has no pair of ranges ${k}`),
      ...shares.filter((k) => !(form[k] >= 0 && form[k] <= 1)).map((k) => `has no share ${k}`)]; };

  Object.assign(DGX, { formFloorTest, formIssues });
})(typeof window !== 'undefined' ? window : globalThis);
