// How much of a looks floor's outline the game draws on a slant, read off the map through the columns the sim's bodies meet and the
// scene draws (SIM.Q.wallSlants, sim_slants.js: dungeon_slants.js wallSlants with the look's wallBand.slant, a door's wall kept
// upright). A wall across the screen slants where the edge steps; a side wall slants where it goes down in a staircase, each step
// of it drawn inside the slanted column beside it (the cells of rock that column gives to the floor). Sets beside silhouette.py's
// axis_share_coarse of the concepts (0.29 brick, 0.34 glacier): here `axisShare` is the outline the game draws along a row or a
// column, a slanted column counted by its line's own length. Also counts the side walls' short straight runs no slant takes (a run
// of SIDE_STEP_MAX cells or less: a staircase the concept would draw as one slant) and the caches the open map shows as a ring of
// rock with no floor beside it (they stay rock until found; the shots lift the fog).
//
//   node tools/measure/floors_geometry/slants.cjs [--seeds 1-20] [--also 7349273,8064031] [--json frames/geometry_r2/slants.json]
const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const SIM = require(path.join(ROOT, 'live/sim.js'));
const { layLookFloor, SEQUENCE_FLOORS } = require(path.join(ROOT, 'tools/lib/lookfloors.cjs'));
const ROCK = 0, SECRET_WALL = 4, SIDE_STEP_MAX = 2;
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const [s0, s1] = opt('seeds', '1-20').split('-').map(Number), also = opt('also', '').split(',').filter(Boolean).map(Number);
const seeds = [...Array.from({ length: (s1 || s0) - s0 + 1 }, (_, i) => s0 + i), ...also];
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0; };
const spread = (list, digits = 2) => `${median(list).toFixed(digits)} (${Math.min(...list).toFixed(digits)}–${Math.max(...list).toFixed(digits)})`;

const hiddenCaches = (m) => { const hid = new Set();
  for (const r of m.rooms.filter((q) => q.type === 'secret')) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) hid.add(y * m.W + x);
  return hid; };

function readFloor(m) {
  const W = m.W, H = m.H, hid = hiddenCaches(m), cell = (x, y) => (x < 0 || y < 0 || x >= W || y >= H ? ROCK : m.cells[y * W + x]);
  const open = (x, y) => { const v = cell(x, y); return v !== ROCK && v !== SECRET_WALL && !hid.has(y * W + x); };
  const { columns, cut } = SIM.Q.wallSlants(m), slanted = new Set(columns.map((q) => `${q.wall}:${q.x}:${q.row}`));
  let across = 0, acrossSlanted = 0;
  for (let y = 0; y <= H; y++) for (let x = 0; x < W; x++) {
    if (open(x, y) && !open(x, y - 1)) { across++; if (slanted.has(`back:${x}:${y}`)) acrossSlanted++; }
    if (!open(x, y) && open(x, y - 1)) { across++; if (slanted.has(`front:${x}:${y}`)) acrossSlanted++; } }
  // a side wall's cell is drawn on a slant when the rock beside it is rock a slanted column gives to the floor
  const sideRuns = [];
  for (const way of [-1, 1]) for (let x = 0; x < W; x++) { let n = 0;
    for (let y = 0; y <= H; y++) { const edge = y < H && open(x, y) && !open(x + way, y) && !cut.has(y * W + x + way); if (edge) n++; else if (n) { sideRuns.push(n); n = 0; } } }
  let side = 0, sideSlanted = 0;
  for (const way of [-1, 1]) for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (open(x, y) && !open(x + way, y)) { side++; if (cut.has(y * W + x + way)) sideSlanted++; }
  const sideSteps = sideRuns.filter((n) => n <= SIDE_STEP_MAX).reduce((a, n) => a + n, 0);
  const diagonal = columns.reduce((a, q) => a + Math.hypot(1, q.from - q.to), 0), axis = across - acrossSlanted + side - sideSlanted;
  const steep = columns.filter((q) => Math.abs(q.from - q.to) > 1).length;
  const cacheRings = m.rooms.filter((q) => q.type === 'secret').length;
  return { across, acrossSlanted, side, sideSlanted, sideSteps, steep, axisShare: axis / (axis + diagonal), slantedShareAcross: acrossSlanted / across, sideSlantedShare: sideSlanted / side,
    sideStepShare: sideSteps / side, sideShare: side / (across + side), cacheRings };
}

const perLook = {};
for (const seed of seeds) for (const sequenceFloor of SEQUENCE_FLOORS) { const m = layLookFloor(seed, sequenceFloor); (perLook[m.look] = perLook[m.look] || []).push({ seed, floor: sequenceFloor, ...readFloor(m) }); }
for (const [look, F] of Object.entries(perLook)) { const col = (k) => F.map((f) => f[k]);
  console.log(`\n${look}: ${F.length} floors`);
  console.log(`  outline drawn along rows and columns (a slant counted diagonal): ${spread(col('axisShare'))}`);
  console.log(`  walls across the screen slanted: ${spread(col('slantedShareAcross'))} of their columns; side walls ${spread(col('sideShare'))} of the outline, ${spread(col('sideSlantedShare'))} of them drawn on a slant (${spread(col('steep'), 0)} steep columns a floor)`);
  console.log(`  side walls in short straight runs no slant takes (${SIDE_STEP_MAX} cells or less): ${spread(col('sideStepShare'))} of the side walls`);
  console.log(`  caches drawn as a ring of rock when the fog is lifted: ${spread(col('cacheRings'), 0)} a floor`); }
const json = opt('json', null);
if (json) { fs.mkdirSync(path.dirname(json), { recursive: true }); fs.writeFileSync(json, JSON.stringify(perLook, null, 1)); }
