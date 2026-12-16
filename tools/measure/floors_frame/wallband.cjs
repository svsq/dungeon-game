// How thick the looks floors' walls are drawn, per side of the floor, against the concept frames' wall ribbons: scene_map.js masonry()
// draws a wall cell as the high face (the two cells over a floor cell, wall_*_tex), the low rim (m.rim, rim_*_tex) or the wall top
// (walltop_*_tex) out to rockDist 3, or as far as the look's wall band reaches (data_looks.js wallBand), and nothing past it. For every floor cell with a wall on a side this counts the drawn wall cells
// outward from it on that side, and sums what each sheet covers. Secret walls and pits are counted as plain wall and floor.
//
//   node tools/measure/floors_frame/wallband.cjs [--seeds 1-6]
const path = require('path');
const { layLookFloor, SEQUENCE_FLOORS } = require('../../lib/lookfloors.cjs');
const D = require('../../../live/data.js');
const TILE = D.TILE, topReach = (look) => (D.FLOOR_LOOKS[look].wallBand ? D.FLOOR_LOOKS[look].wallBand.reach : D.WALL_MASS_REACH);
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const [s0, s1] = opt('seeds', '1-6').split('-').map(Number), seeds = Array.from({ length: (s1 || s0) - s0 + 1 }, (_, i) => s0 + i);
const SIDES = { back: [0, -1], left: [-1, 0], right: [1, 0], front: [0, 1] };

function drawnWalls(m) {
  const reach = topReach(m.look);
  const W = m.W, H = m.H, open = (x, y) => x >= 0 && y >= 0 && x < W && y < H && m.cells[y * W + x] !== 0 && m.cells[y * W + x] !== 4;
  const d = new Float32Array(W * H).fill(99);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (open(x, y) || open(x, y + 1) || open(x, y + 2)) d[y * W + x] = 0;
  for (let pass = 0; pass < 8; pass++) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { let v = d[y * W + x];
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) { const X = x + i, Y = y + j; if (X >= 0 && Y >= 0 && X < W && Y < H) v = Math.min(v, d[Y * W + X] + 1); } d[y * W + x] = v; }
  const rim = new Set(m.rim || []);
  const kind = (x, y) => { if (x < 0 || y < 0 || x >= W || y >= H || open(x, y)) return null;
    if (open(x, y + 1) || open(x, y + 2)) return 'face'; if (rim.has(y * W + x)) return 'rim'; return d[y * W + x] <= reach ? 'top' : null; };
  return { open, kind };
}

const med = (a) => { if (!a.length) return null; const s = [...a].sort((p, q) => p - q); return s[Math.floor(s.length / 2)]; };
const out = {};
for (const f of SEQUENCE_FLOORS) for (const seed of seeds) {
  const m = layLookFloor(seed, f), { open, kind } = drawnWalls(m), r = out[m.look] || (out[m.look] = { floors: 0, band: {}, cover: { face: 0, rim: 0, top: 0 }, floorCells: 0 });
  r.floors++;
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { const k = kind(x, y); if (k) r.cover[k]++; if (open(x, y)) r.floorCells++; }
  for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) { if (!open(x, y)) continue;
    for (const [side, [dx, dy]] of Object.entries(SIDES)) { if (open(x + dx, y + dy)) continue; let n = 0, kinds = [];
      while (kind(x + dx * (n + 1), y + dy * (n + 1))) { kinds.push(kind(x + dx * (n + 1), y + dy * (n + 1))); n++; }
      (r.band[side] || (r.band[side] = [])).push({ n, first: kinds[0] }); } }
}
for (const [look, r] of Object.entries(out)) {
  console.log(`\n${look}: ${r.floors} floors, seeds ${seeds.join(',')}`);
  console.log('| side | runs | drawn wall px, median | p10 | p90 | first cell: face / rim / top |');
  console.log('|:--|--:|--:|--:|--:|:--|');
  for (const [side, list] of Object.entries(r.band)) { const px = list.map((b) => b.n * TILE).sort((a, b) => a - b), share = (k) => (list.filter((b) => b.first === k).length / list.length).toFixed(2);
    console.log(`| ${side} | ${list.length} | ${med(px)} | ${px[Math.floor(px.length * 0.1)]} | ${px[Math.floor(px.length * 0.9)]} | ${share('face')} / ${share('rim')} / ${share('top')} |`); }
  const all = r.cover.face + r.cover.rim + r.cover.top;
  console.log(`drawn wall cells per floor cell: ${(all / r.floorCells).toFixed(2)}; of them face ${(r.cover.face / all).toFixed(2)}, rim ${(r.cover.rim / all).toFixed(2)}, top ${(r.cover.top / all).toFixed(2)}`);
}
