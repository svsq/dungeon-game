// The looks' brightness in play (data_looks.js `bright`): frames of a look's floors as play shows them (SCENE.QA.playFrame: the fog
// as the hero opened it walking in, his lamp, no foes), drawn without the HUD, each pixel read by the map cell under it. Shared by
// tools/floorcheck.mjs (the look's bands) and tools/measure/floors_frame/lookbright.mjs (the full table against the concept frames).
// Luma is Rec. 601 on 0..255 (tools/measure/detail_gap.py); the world is drawn on a 2×2 pixel grid, so every `step`-th pixel is read.
//
// place: the cells the fog has opened and the rock within `reach` cells of their floor (walls, wall tops, the low rim), the abyss past
// them left out; floor: the dry floor seen (no water), the props' and the hero's drawings left out; face: the back wall's face (a
// wall cell with floor right under it, or a wall cell over another and floor under that), its floor seen, the props before it left
// out; pool: the floor the fires' light reaches by `lit` of a brazier's pool (the scene's own HERO.kAt, read `kAtLift` view px under
// the point it is given, as it weighs the hero's body, once a `litCell` view px square); unlit: the floor of the rooms the dark room's
// event puts out (its room's box and its wings), kept out of floor and pool; dark: luma under `shadow`; white: luma from `white`; hot:
// a channel from `hot`, where the bloom's bright pass starts taking light (lib.js BRIGHT); clip: a channel from `clip`
export const CLASSES = ['frame', 'place', 'floor', 'face', 'pool', 'unlit'];
export const MEASURE = { step: 2, reach: 2, shadow: 20, white: 250, hot: 230, clip: 254, lit: 0.5, kAtLift: 40, litCell: 8, heroBox: [64, 110], propFoot: 4, bins: 256,
  classes: CLASSES, counts: ['sat', 'n', 'white', 'hot', 'clip'] };

// the current SCENE.state drawn without the HUD and measured (runs in the page): each class's luma histogram, colour sums and counts
export const frameBrightness = (M) => {
  const S = SCENE.state, R = S.run, m = R.map, T = DATA.TILE, W = m.W, H = m.H, N = W * H, SCX = window.SCX, cv = document.getElementById('c');
  const hud = window.HUD; window.HUD = null;
  try { SCENE.render(S.t + 0.01); } finally { window.HUD = hud; }
  const g = cv.getContext('webgl2'), w = cv.width, h = cv.height, px = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, px);
  const Z = R.zoom || DATA.ZOOM || 1, cx = Math.round(R.cam[0] / SCX.PIX) * SCX.PIX, cy = Math.round(R.cam[1] / SCX.PIX) * SCX.PIX, kx = w / 1920, ky = h / 1080;
  const wet = SIM.Q.waterSet(m), dry = (k) => m.cells[k] === 1 && !wet.has(k), opened = (k) => m.cells[k] !== 0 && !!R.seen[k];
  const place = new Uint8Array(N), face = new Int32Array(N).fill(-1), unlit = new Uint8Array(N);
  for (const E of R.events || []) { if (E.id !== 'dark') continue; const r = m.rooms[E.room];
    for (const [bx, by, bw, bh] of [[r.x, r.y, r.w, r.h], ...(r.wings || [])]) for (let y = by; y < by + bh; y++) unlit.fill(1, y * W + bx, y * W + bx + bw); }
  for (let k = 0; k < N; k++) { const x = k % W, y = Math.floor(k / W);
    if (m.cells[k] !== 0) { place[k] = opened(k) ? 1 : 0; continue; }
    for (let j = -M.reach; j <= M.reach && !place[k]; j++) for (let i = -M.reach; i <= M.reach; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H && opened(Y * W + X)) { place[k] = 1; break; } }
    const under = y + 1 < H ? k + W : -1, under2 = y + 2 < H ? k + 2 * W : -1;
    face[k] = under >= 0 && dry(under) ? under : under2 >= 0 && m.cells[under] === 0 && dry(under2) ? under2 : -1; }
  const SW = Math.ceil(1920 / M.step), SH = Math.ceil(1080 / M.step), covered = new Uint8Array(SW * SH);
  const cover = (x0, y0, x1, y1) => { const a = Math.max(0, Math.floor((x0 - cx) * Z / M.step)), b = Math.max(0, Math.floor((y0 - cy) * Z / M.step)), c = Math.min(SW, Math.ceil((x1 - cx) * Z / M.step)), d = Math.min(SH, Math.ceil((y1 - cy) * Z / M.step));
    for (let v = b; v < d; v++) covered.fill(1, v * SW + a, Math.max(v * SW + a, v * SW + c)); };
  for (const d of m.decor) { if (d.wall || d.dark || SIM.Q.hidden(m, d)) continue; const n = [d.alt, d.n].find((q) => q && window.ASSETS[q]); if (!n) continue;
    const [bw, bh] = SCX.SZ(n), foot = d.y - (d.lift || 0) + M.propFoot; cover(d.x - bw / 2, foot - bh, d.x + bw / 2, foot); }
  { const hx = R.hero.x, hy = R.hero.y, [bw, bh] = M.heroBox; cover(hx - bw / 2, hy - bh + M.propFoot, hx + bw / 2, hy + M.propFoot); }
  const out = {}; for (const c of M.classes) out[c] = { hist: new Array(M.bins).fill(0), rgb: [0, 0, 0], ...Object.fromEntries(M.counts.map((k) => [k, 0])) };
  const litAt = new Map(), lit = (wx, wy) => { const key = Math.floor(wx / M.litCell) + ':' + Math.floor(wy / M.litCell);
    if (!litAt.has(key)) litAt.set(key, SCX.HERO.kAt((Math.floor(wx / M.litCell) + 0.5) * M.litCell, (Math.floor(wy / M.litCell) + 0.5) * M.litCell + M.kAtLift) >= M.lit); return litAt.get(key); };
  const add = (c, r, gr, b, l) => { const o = out[c], mx = Math.max(r, gr, b); o.hist[Math.min(M.bins - 1, Math.round(l))]++; o.rgb[0] += r; o.rgb[1] += gr; o.rgb[2] += b; o.n++;
    o.sat += mx ? (mx - Math.min(r, gr, b)) / mx : 0; if (l >= M.white) o.white++; if (mx >= M.hot) o.hot++; if (mx >= M.clip) o.clip++; };
  for (let v = 0; v < SH; v++) for (let u = 0; u < SW; u++) {
    const sxp = u * M.step, syp = v * M.step, i = ((h - 1 - Math.floor(syp * ky)) * w + Math.floor(sxp * kx)) * 4, r = px[i], gr = px[i + 1], b = px[i + 2], l = 0.299 * r + 0.587 * gr + 0.114 * b;
    add('frame', r, gr, b, l);
    const wx = sxp / Z + cx, wy = syp / Z + cy, x = Math.floor(wx / T), y = Math.floor(wy / T);
    if (x < 0 || y < 0 || x >= W || y >= H || !place[y * W + x]) continue;
    add('place', r, gr, b, l);
    if (covered[v * SW + u]) continue;
    const k = y * W + x;
    if (dry(k) && unlit[k]) add('unlit', r, gr, b, l);
    else if (dry(k)) { add('floor', r, gr, b, l); if (lit(wx, wy)) add('pool', r, gr, b, l); }
    else if (face[k] >= 0 && R.seen[face[k]]) add('face', r, gr, b, l); }
  return { look: m.look, seed: R.seed, floor: R.floor, out };
};

// the frames' classes summed into one (at least one frame)
export const sumFrames = ([first, ...rest]) => { const acc = structuredClone(first.out);
  for (const f of rest) for (const c of CLASSES) { const a = acc[c], o = f.out[c];
    o.hist.forEach((v, i) => { a.hist[i] += v; }); o.rgb.forEach((v, i) => { a.rgb[i] += v; }); for (const k of MEASURE.counts) a[k] += o[k]; }
  return acc; };

export const PERCENTILES = [10, 25, 50, 75, 90];
const percentile = (hist, n, q) => { let run = 0; for (let i = 0; i < hist.length; i++) { run += hist[i]; if (run > q * n) return i; } return hist.length - 1; };
const shareUnder = (hist, n, edge) => hist.slice(0, edge).reduce((a, v) => a + v, 0) / Math.max(1, n);
// the HSV saturation and hue (degrees) of a mean colour
const satOf = (c) => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? (mx - mn) / mx : 0; };
const hueOf = ([r, g, b]) => { const mx = Math.max(r, g, b), d = mx - Math.min(r, g, b); if (!d) return 0;
  const k = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return (k * 60 + 360) % 360; };

// what summed frames measure: per class its percentiles, dark, white, hot and clipped shares, mean colour with its saturation and hue,
// and the mean of its pixels' saturation; the floor's share in the fires' pools, the pools' median over the floor's and the face's
const over = (a, b) => (a !== null && b ? a / b : null);
export const summary = (acc) => { const s = {};
  for (const c of CLASSES) { const a = acc[c], n = Math.max(1, a.n), mean = a.rgb.map((v) => v / n);
    s[c] = { n: a.n, ...Object.fromEntries(PERCENTILES.map((q) => ['p' + q, a.n ? percentile(a.hist, a.n, q / 100) : null])), dark: shareUnder(a.hist, a.n, MEASURE.shadow),
      white: a.white / n, hot: a.hot / n, clip: a.clip / n, meanRGB: mean.map(Math.round), sat: satOf(mean), hue: hueOf(mean), pixelSat: a.sat / n }; }
  s.floor.lit = acc.pool.n / Math.max(1, acc.floor.n);
  s.poolToFloor = over(s.pool.p50, s.floor.p50);
  s.faceToFloor = over(s.face.p50, s.floor.p50);
  return s; };

// the reads a look's brightness record names (data_looks.js `bright`), each held to its concept value less and plus its tolerance
export const BAND_READS = { floor: (s) => s.floor.p50, face: (s) => s.face.p50, faceToFloor: (s) => s.faceToFloor, pool: (s) => s.poolToFloor,
  floorSat: (s) => s.floor.sat, floorHue: (s) => s.floor.hue, dark: (s) => s.floor.dark, white: (s) => s.frame.white, hot: (s) => s.frame.hot,
  clip: (s) => s.frame.clip };
export const bandOf = (bright, read) => { const v = bright.concept[read], [below, above] = bright.tolerance[read];
  return [below === null ? -Infinity : v - below, above === null ? Infinity : v + above]; };
const shown = (v) => (Number.isFinite(v) ? String(+v.toFixed(4)) : '…');
// each read the record names: [read, its value (undefined: no such read, null: unmeasured), least, most]
const bandRows = (s, bright) => Object.keys(bright.concept).map((k) => (BAND_READS[k] ? [k, BAND_READS[k](s), ...bandOf(bright, k)] : [k, undefined]));
export const outOfBand = (s, bright) => bandRows(s, bright).filter(([, v, lo, hi]) => v === undefined || v === null || v < lo || v > hi)
  .map(([k, v, lo, hi]) => (v === undefined ? `${k}: no such read` : `${k} ${v === null ? 'unmeasured' : shown(v)} out of ${shown(lo)}–${shown(hi)}`));
export const bandLine = (s, bright) => bandRows(s, bright).map(([k, v]) => `${k} ${v === undefined || v === null ? '—' : shown(v)}`).join(', ');

// the spots of each kind measured on a floor (SCENE.QA.PLAY_KINDS): the biggest halls, the narrow way farthest from them, a dark room;
// the kinds a look's bands hold, its floor lit as play shows it (a dark room is put out on purpose); the seeds the bands are held at
export const PLAY_RANKS = { hall: 2, way: 1, dark: 1 };
export const BAND_KINDS = ['hall', 'way'];
export const PLAY_SEEDS = [1, 2, 3, 4, 5, 6];
// every dressed look's floors staged as play shows them, at each seed, floor, kind of spot (all of the page's when none given) and
// rank, and measured; `onFrame` gets each measure as it is taken, the frame still on the page's canvas
export const measurePlayFrames = async (page, { seeds = PLAY_SEEDS, kinds = null } = {}, onFrame = async () => {}) => {
  const { entries, all } = await page.evaluate(() => ({ entries: DATA.LOOK_ENTRIES.filter((e) => DATA.FLOOR_LOOKS[e.look].dress.decals), all: SCENE.QA.PLAY_KINDS }));
  const frames = [];
  for (const entry of entries) for (const seed of seeds) for (let f = entry.from; f <= entry.to; f++) for (const kind of kinds || all) for (let rank = 0; rank < (PLAY_RANKS[kind] || 1); rank++) {
    const staged = await page.evaluate(({ entry, seed, f, kind, rank }) => { const S = SCENE.QA.playFrame(entry, seed, f, kind, rank); if (!S) return false; SCENE.state = S; return true; }, { entry, seed, f, kind, rank });
    if (!staged) continue;
    const frame = { ...(await page.evaluate(frameBrightness, MEASURE)), kind, rank, seed, f }; frames.push(frame); await onFrame(frame);
  }
  return frames; };
// a look's frames of the kinds its bands hold, and what they measure together (null when it has none)
export const bandFrames = (frames, look) => frames.filter((f) => f.look === look && BAND_KINDS.includes(f.kind));
export const lookSummary = (frames, look) => { const list = bandFrames(frames, look); return list.length ? summary(sumFrames(list)) : null; };

// each look's brightness record (data_looks.js `bright`) as the page has it
export const lookBrights = (page) => page.evaluate(() => Object.fromEntries(Object.entries(DATA.FLOOR_LOOKS).filter(([, L]) => L.bright).map(([id, L]) => [id, L.bright])));
