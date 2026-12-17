// How much of a looks floor's outline the game draws on a slant, read off the map the way scene_map.js slantsOf() reads it: the walls
// across the screen (back and front, dungeon_slants.js wallSlants with the look's wallBand.slant) slant where the edge steps; the side
// walls never do. Sets beside silhouette.py's axis_share_coarse of the concepts (0.29 brick, 0.34 glacier): here `axisShare` is the
// outline the game draws along a row or a column, a slanted column counted as a diagonal. Also counts the steps of the side walls
// (a side wall's straight run of SIDE_STEP_MAX cells or less between two turns with no slanted column beside it: a staircase the
// concept would draw as one slant; one beside a slant is drawn inside the slant's face and counted diagonal),
// and the caches the open map shows as a ring of rock with no floor beside it (they stay rock until found; the shots lift the fog).
// Doors keep their walls upright in the scene (FIXTURE_ROWS); that is left out here, so the slanted share reads a little high.
//
//   node tools/measure/floors_geometry/slants.cjs [--seeds 1-20] [--also 7349273,8064031] [--json frames/geometry_r2/slants.json]
const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const D = require(path.join(ROOT, 'live/data.js')), DG = require(path.join(ROOT, 'live/dungeon.js'));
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
  const spec = D.FLOOR_LOOKS[m.look].wallBand.slant, slants = DG.wallSlants(open, W, H, spec), slanted = new Set(slants.map((q) => `${q.wall}:${q.x}:${q.row}`));
  const slantNear = (x, y0, y1) => slants.some((q) => Math.abs(q.x - x) <= 1 && q.row >= y0 - 1 && q.row <= y1 + 2);
  let across = 0, acrossSlanted = 0, side = 0;
  for (let y = 0; y <= H; y++) for (let x = 0; x < W; x++) {
    if (open(x, y) && !open(x, y - 1)) { across++; if (slanted.has(`back:${x}:${y}`)) acrossSlanted++; }
    if (!open(x, y) && open(x, y - 1)) { across++; if (slanted.has(`front:${x}:${y}`)) acrossSlanted++; } }
  const sideRuns = [];
  for (const way of [-1, 1]) for (let x = 0; x < W; x++) { let n = 0;
    for (let y = 0; y <= H; y++) { const edge = y < H && open(x, y) && !open(x + way, y); if (edge) n++; else if (n) { sideRuns.push({ n, x, y0: y - n, y1: y - 1 }); n = 0; } } }
  side = sideRuns.reduce((a, r) => a + r.n, 0);
  // a short side step beside a slanted column is drawn inside that slant's face
  const steps = sideRuns.filter((r) => r.n <= SIDE_STEP_MAX), absorbed = steps.filter((r) => slantNear(r.x, r.y0, r.y1)).reduce((a, r) => a + r.n, 0);
  const sideSteps = steps.reduce((a, r) => a + r.n, 0) - absorbed;
  const diagonal = acrossSlanted * Math.SQRT2 + absorbed, axis = across - acrossSlanted + side - absorbed;
  const cacheRings = m.rooms.filter((q) => q.type === 'secret').length;
  return { across, acrossSlanted, side, sideSteps, axisShare: axis / (axis + diagonal), slantedShareAcross: acrossSlanted / across, sideStepShare: sideSteps / side, sideShare: side / (across + side), cacheRings };
}

const perLook = {};
for (const seed of seeds) for (const sequenceFloor of SEQUENCE_FLOORS) { const m = layLookFloor(seed, sequenceFloor); (perLook[m.look] = perLook[m.look] || []).push({ seed, floor: sequenceFloor, ...readFloor(m) }); }
for (const [look, F] of Object.entries(perLook)) { const col = (k) => F.map((f) => f[k]);
  console.log(`\n${look}: ${F.length} floors`);
  console.log(`  outline drawn along rows and columns (a slant counted diagonal): ${spread(col('axisShare'))}`);
  console.log(`  walls across the screen slanted: ${spread(col('slantedShareAcross'))} of their columns; side walls ${spread(col('sideShare'))} of the outline, never slanted`);
  console.log(`  side walls in stairs (runs of ${SIDE_STEP_MAX} cells or less, no slant beside): ${spread(col('sideStepShare'))} of the side walls`);
  console.log(`  caches drawn as a ring of rock when the fog is lifted: ${spread(col('cacheRings'), 0)} a floor`); }
const json = opt('json', null);
if (json) { fs.mkdirSync(path.dirname(json), { recursive: true }); fs.writeFileSync(json, JSON.stringify(perLook, null, 1)); }
