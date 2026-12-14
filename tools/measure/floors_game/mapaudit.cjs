// node tools/measure/floors_game/mapaudit.cjs [--seeds 1-40] [--out frames/critic_floors_game/mapaudit.json]
// The looks run's floors 1–4 read as maps: ways from the spawn to the stairs and to every goal (with the props, without them, and
// through the deep water as if it were floor), how much longer the water makes a way round, the crossings, the free width of every
// opening of a hall, the props standing on the lines between a hall's ways in, the set pieces drawn over an opening or the stairs,
// what the locked and secret rooms hold, and which props answer a blow.
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js')), D = require(path.join(ROOT, 'live/data.js'));
const fs = require('fs');
const TILE = D.TILE;
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const range = (s) => s.includes('-') ? (([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i))(s.split('-').map(Number)) : s.split(',').map(Number);
const SEEDS = range(arg('seeds', '1-40')), FLOORS = [1, 2, 3, 4];
const OUT = arg('out', path.join(ROOT, 'frames/critic_floors_game/mapaudit.json'));
const FLOOR = 1, DEEP = 6;
// a way round water counts as a detour when it is this many times the way straight over
const DETOUR_FLAG = 2;
// shore cell pairs no farther apart over the water than this (cells) are compared
const SHORE_REACH = 12;
// a piece drawn over an opening: its foot this many rows in from the opening at most, covering this share of the opening's width
const OVER_ROWS = 4, OVER_SHARE = 0.5;
// the sim's props that answer a blow (sim_world.js hitProps / BREAKABLE): break, open or wake
const BREAKS = new Set(['wreck_cv']);
const ANSWERS = (d) => d.n === 'bones' || d.n === 'skel_cv' || d.n === 'skel_mg' ? 'bones' : d.n === 'candles' ? 'snuff' : BREAKS.has(d.n) ? 'break' : d.n === 'bookshelf' && d.secret !== undefined ? 'secret' : d.n === 'coffin' ? 'wake' : d.solid && !d.wall ? 'shake' : d.wall && d.n === 'banner' ? 'shake' : 'none';

const layFloor = (runSeed, f) => DG.genFloor((runSeed * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed, from: 1, town: 0 });
const cellOf = (m, o) => Math.floor(o.y / TILE) * m.W + Math.floor(o.x / TILE);
function bfs(m, from, ok) { const dist = new Int32Array(m.W * m.H).fill(-1), q = [from]; dist[from] = 0;
  for (let i = 0; i < q.length; i++) { const k = q[i]; for (const d of [1, -1, m.W, -m.W]) { const n = k + d; if (n >= 0 && n < dist.length && dist[n] < 0 && ok(n)) { dist[n] = dist[k] + 1; q.push(n); } } }
  return dist; }
function blockedSet(m) { const b = new Set(m.block); for (const p of m.pots) b.add(cellOf(m, p)); return b; }
const roomCells = (m, r) => { const out = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (m.cells[y * m.W + x] === FLOOR) out.push(y * m.W + x); return out; };
const inBox = (r, x, y) => x >= r.x && y >= r.y && x < r.x + r.w && y < r.y + r.h;
const visualName = (d) => d.alt || d.n;
const visualW = (d) => (D.PROP_W[visualName(d)] || D.PROP_W[d.n] || TILE) * (d.s || 1);

// a hall's openings: runs of its floor cells next to floor outside its box, grouped by side
function openings(m, r) { const W = m.W, out = [];
  const side = (x, y) => { for (const [dx, dy, s] of [[0, -1, 'u'], [0, 1, 'd'], [-1, 0, 'l'], [1, 0, 'r']]) { const nx = x + dx, ny = y + dy; if (!inBox(r, nx, ny) && m.cells[ny * W + nx] === FLOOR) return s; } return null; };
  const seen = new Set();
  for (const k of roomCells(m, r)) { if (seen.has(k)) continue; const x = k % W, y = Math.floor(k / W), s = side(x, y); if (!s) continue;
    const run = [k]; seen.add(k); for (let i = 0; i < run.length; i++) { const j = run[i]; for (const d of s === 'u' || s === 'd' ? [1, -1] : [W, -W]) { const n = j + d; if (!seen.has(n) && m.cells[n] === FLOOR && inBox(r, n % W, Math.floor(n / W)) && side(n % W, Math.floor(n / W)) === s) { seen.add(n); run.push(n); } } }
    out.push({ side: s, cells: run }); }
  return out; }

function auditFloor(seed, f) {
  const m = layFloor(seed, f), W = m.W, blocked = blockedSet(m), N = W * m.H, out = { seed, f, look: m.look, W, H: m.H };
  const doorCells = new Set(m.doors.flatMap((d) => d.cells.map(([x, y]) => y * W + x)));
  const walk = (k) => m.cells[k] === FLOOR, walkProps = (k) => walk(k) && !blocked.has(k), wet = (k) => walk(k) || m.cells[k] === DEEP;
  const s0 = cellOf(m, m.spawn), ex = m.exit.ty * W + m.exit.tx;
  const dProps = bfs(m, s0, walkProps), dFloor = bfs(m, s0, walk), dWet = bfs(m, s0, wet);
  out.exit = { props: dProps[ex], floor: dFloor[ex], wet: dWet[ex] };
  // goals
  const goals = [];
  m.chests.forEach((c, i) => goals.push({ kind: 'chest' + (c.tier >= 3 ? '3' : ''), at: c }));
  for (const L of m.locks) if (L.lever) goals.push({ kind: 'lever', at: { x: L.lever.x, y: L.lever.y + 48 } });
  m.enemies.forEach((e) => { if (D.BOSSES[e.type]) goals.push({ kind: 'boss', at: e }); if (e.key !== undefined) goals.push({ kind: 'key', at: e }); });
  for (const s of m.shrines) goals.push({ kind: 'shrine', at: s });
  for (const e of m.events || []) goals.push({ kind: 'event:' + e.id, at: e });
  for (const q of m.secrets) if (q.trig && q.trig.k === 'plate') goals.push({ kind: 'secret-plate', at: { x: q.trig.x, y: q.trig.y } });
  const reachOf = (dist, k) => Math.min(...[0, 1, -1, W, -W].map((o) => dist[k + o] >= 0 ? dist[k + o] : 1e9));
  out.goals = goals.map((g) => { const k = cellOf(m, g.at); const p = reachOf(dProps, k), fl = reachOf(dFloor, k), w = reachOf(dWet, k);
    return { kind: g.kind, tx: k % W, ty: Math.floor(k / W), props: p >= 1e9 ? -1 : p, floor: fl >= 1e9 ? -1 : fl, wet: w >= 1e9 ? -1 : w }; });
  // water bodies and their detours: shore pairs compared walking round against straight over the deep water
  const bodyOf = new Int32Array(N).fill(-1), bodies = [];
  for (let k = 0; k < N; k++) { if (m.cells[k] !== DEEP || bodyOf[k] >= 0) continue; const id = bodies.length, cells = [k]; bodyOf[k] = id;
    for (let i = 0; i < cells.length; i++) for (const d of [1, -1, W, -W]) { const n = cells[i] + d; if (m.cells[n] === DEEP && bodyOf[n] < 0) { bodyOf[n] = id; cells.push(n); } }
    bodies.push({ id, cells }); }
  const crossCells = new Set((m.crossings || []).flatMap((c) => c.cells));
  out.water = bodies.map((b) => {
    const shore = [...new Set(b.cells.flatMap((k) => [1, -1, W, -W].map((d) => k + d)).filter((n) => walk(n)))];
    let worst = { ratio: 1 }, pairs = 0, cut = 0; const ratios = [];
    for (const a of shore) { const dw = bfs(m, a, (k) => wet(k)), dwalk = bfs(m, a, walk);
      for (const b2 of shore) { if (b2 <= a) continue; const over = dw[b2]; if (over < 0 || over > SHORE_REACH || over < 3) continue; const round = dwalk[b2]; pairs++;
        const ratio = round < 0 ? Infinity : round / over; ratios.push(ratio); if (ratio >= DETOUR_FLAG) cut++;
        if (ratio > worst.ratio) worst = { ratio, from: [a % W, Math.floor(a / W)], to: [b2 % W, Math.floor(b2 / W)], over, round }; } }
    ratios.sort((x, y) => x - y);
    const bx = b.cells.map((k) => k % W), by = b.cells.map((k) => Math.floor(k / W));
    const crossed = (m.crossings || []).some((c) => c.cells.some((k) => [1, -1, W, -W].some((d) => bodyOf[k + d] === b.id)));
    return { n: b.cells.length, box: [Math.min(...bx), Math.min(...by), Math.max(...bx), Math.max(...by)], pairs, cutShare: pairs ? cut / pairs : 0, median: ratios.length ? ratios[ratios.length >> 1] : 1, worst, crossed }; });
  out.crossings = (m.crossings || []).map((c) => c.kind);
  out.waterFeatures = (m.waterFeatures || []).map((w) => w.kind);
  // halls: openings, their free width, props on the lines between them, set pieces drawn over an opening
  const solidDecor = m.decor.filter((d) => d.solid && !d.wall);
  out.rooms = m.rooms.map((r) => {
    const ops = openings(m, r), cells = new Set(roomCells(m, r));
    const opInfo = ops.map((o) => { const inward = o.side === 'u' ? W : o.side === 'd' ? -W : o.side === 'l' ? 1 : -1;
      const free = o.cells.filter((k) => !blocked.has(k) && !blocked.has(k + inward) && !blocked.has(k + 2 * inward)).length;
      const xs = o.cells.map((k) => k % W), ys = o.cells.map((k) => Math.floor(k / W));
      // pieces drawn over the opening: their sprite spans its width and their foot stands within OVER_ROWS rows inside
      const over = solidDecor.filter((d) => { const dx = d.x / TILE, dy = d.y / TILE, hw = visualW(d) / 2 / TILE;
        if (o.side === 'u') { const lo = Math.min(...xs), hi = Math.max(...xs) + 1, cov = Math.max(0, Math.min(hi, dx + hw) - Math.max(lo, dx - hw)) / (hi - lo); return dy - ys[0] > 0 && dy - ys[0] <= OVER_ROWS && cov >= OVER_SHARE; }
        if (o.side === 'd') { const lo = Math.min(...xs), hi = Math.max(...xs) + 1, cov = Math.max(0, Math.min(hi, dx + hw) - Math.max(lo, dx - hw)) / (hi - lo); return ys[0] - dy >= -1 && ys[0] - dy <= OVER_ROWS - 2 && cov >= OVER_SHARE; }
        const lo = Math.min(...ys), hi = Math.max(...ys) + 1; return dy >= lo && dy <= hi + 1 && Math.abs(dx - (xs[0] + 0.5)) <= OVER_ROWS && Math.abs(dx - (xs[0] + 0.5)) - hw <= 1.5; })
        .map((d) => ({ n: visualName(d), w: Math.round(visualW(d)), x: Math.round(d.x / TILE * 10) / 10, y: Math.round(d.y / TILE * 10) / 10 }));
      return { side: o.side, w: o.cells.length, free, at: [xs[0], ys[0]], door: o.cells.some((k) => doorCells.has(k)), over }; });
    // the lines between the ways in: shortest ways inside the hall over bare floor, widened by nothing
    const axial = new Set();
    const mids = ops.map((o) => o.cells[o.cells.length >> 1]);
    for (let i = 0; i < mids.length; i++) { const dist = bfs(m, mids[i], (k) => cells.has(k));
      for (let j = i + 1; j < mids.length; j++) { let k = mids[j]; if (dist[k] < 0) continue; axial.add(k);
        while (dist[k] > 0) { k = [1, -1, W, -W].map((d) => k + d).find((n) => dist[n] === dist[k] - 1); axial.add(k); } } }
    // longest way between two openings with the props against without
    let worstDetour = 1;
    for (let i = 0; i < mids.length; i++) { const a = bfs(m, mids[i], (k) => cells.has(k)), b = bfs(m, mids[i], (k) => cells.has(k) && !blocked.has(k));
      for (let j = i + 1; j < mids.length; j++) { if (a[mids[j]] > 0) worstDetour = Math.max(worstDetour, b[mids[j]] < 0 ? Infinity : b[mids[j]] / a[mids[j]]); } }
    const roomProps = [...blocked].filter((k) => cells.has(k)), onAxis = roomProps.filter((k) => axial.has(k));
    const things = { chests: m.chests.filter((c) => inBox(r, Math.floor(c.x / TILE), Math.floor(c.y / TILE))).length,
      gold: m.pots.filter((p) => (p.kind === 'gold' || p.kind === 'goldpile') && inBox(r, Math.floor(p.x / TILE), Math.floor(p.y / TILE))).length,
      pots: m.pots.filter((p) => p.kind !== 'gold' && p.kind !== 'goldpile' && inBox(r, Math.floor(p.x / TILE), Math.floor(p.y / TILE))).length,
      foes: m.enemies.filter((e) => e.room === r.id).length, shrines: m.shrines.filter((s) => inBox(r, Math.floor(s.x / TILE), Math.floor(s.y / TILE))).length,
      events: (m.events || []).filter((e) => e.room === r.id).length, props: solidDecor.filter((d) => inBox(r, Math.floor(d.x / TILE), Math.floor(d.y / TILE))).length };
    return { id: r.id, type: r.type, plan: r.plan, set: r.set ? 1 : 0, locked: r.locked ? 1 : 0, box: [r.x, r.y, r.w, r.h], floorCells: cells.size, openings: opInfo, props: roomProps.length, onAxis: onAxis.length, axial: axial.size, worstDetour, things }; });
  // what stands drawn over the stairs
  const exitOver = solidDecor.filter((d) => { const dx = d.x / TILE - (m.exit.tx + 0.5), dy = d.y / TILE - m.exit.ty; return Math.abs(dx) <= visualW(d) / 2 / TILE + 0.5 && dy > 0 && dy <= 3; })
    .map((d) => visualName(d));
  out.exitOver = exitOver;
  // locked and secret rooms
  out.locks = m.locks.map((L) => ({ room: L.room, kind: L.kind || 'none', lever: L.lever ? [Math.floor(L.lever.x / TILE), Math.floor(L.lever.y / TILE)] : null }));
  out.secrets = m.secrets.map((q) => ({ room: q.room, kind: q.kind, trig: q.trig ? q.trig.k : null }));
  // props and how they answer a blow
  const answer = {}; for (const d of m.decor) { if (d.wall) continue; const a = ANSWERS(d), n = visualName(d); (answer[n] = answer[n] || { n: 0, how: a, solid: d.solid ? 1 : 0 }).n++; }
  out.props = answer; out.pots = m.pots.length; out.solidDecor = solidDecor.length;
  return out;
}

module.exports = { openings, roomCells };
if (require.main !== module) return;
const all = [];
for (const seed of SEEDS) for (const f of FLOORS) { try { all.push(auditFloor(seed, f)); } catch (e) { all.push({ seed, f, error: e.message }); } }
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(all));
console.log(`mapaudit: ${all.length} floors → ${path.relative(ROOT, OUT)}; errors ${all.filter((a) => a.error).length}`);
