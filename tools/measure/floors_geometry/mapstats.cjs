// What the looks' floors are laid as, in cells, to set beside the concept frames' rooms (silhouette.py reads those):
// the rooms by kind (hub, halls, boss halls, chambers) with their size in cells, in hero heights and in screens at the default zoom; how the
// floor's outline runs (the share in one-cell jogs); and how the floor is strewn: decals and props per 100 floor cells, the decals
// in the open middle of the halls (OPEN_CELLS and more from rock) against those by the walls, and the props a floor repeats most.
//
//   node tools/measure/floors_geometry/mapstats.cjs [--seeds 1-20] [--also 7349273,8064031] [--json frames/geometry_r1/mapstats.json]
const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const D = require(path.join(ROOT, 'live/data.js')), { layLookFloor, SEQUENCE_FLOORS } = require(path.join(ROOT, 'tools/lib/lookfloors.cjs'));
// the hero's height on screen in view px: live/sizes.js gives [width, height] per sprite from the manifest of live/assets.js
const heroHeight = (() => { const page = {}; for (const file of ['live/assets.js', 'live/sizes.js']) new Function('window', fs.readFileSync(path.join(ROOT, file), 'utf8'))(page); return page.SIZES.hero[1]; })();
const TILE = D.TILE, VIEW = [1920, 1080], HERO_CELLS = heroHeight / TILE, SCREEN_CELLS = [VIEW[0] / TILE, VIEW[1] / TILE];
const OPEN_CELLS = 3, WALL_CELLS = 1, JOG_MAX = 1, SHORT_MAX = 2, TOP_PROPS = 5, ROCK = 0;
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const [s0, s1] = opt('seeds', '1-20').split('-').map(Number), also = opt('also', '').split(',').filter(Boolean).map(Number);
const seeds = [...Array.from({ length: (s1 || s0) - s0 + 1 }, (_, i) => s0 + i), ...also];
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0; };
const spread = (list, digits = 0) => (list.length ? `${median(list).toFixed(digits)} (${Math.min(...list).toFixed(digits)}–${Math.max(...list).toFixed(digits)})` : '–');
// a room's kind by the form it was cut to: the look's cavern names its hub forms and its hall forms, a boss hall has a form of its own
const formIds = (forms) => new Set((forms || []).map((f) => f.id));
const roomKind = (r, cavern) => (r.type === 'secret' ? 'secret' : r.chamber ? 'chamber' : formIds(cavern.hubForms).has(r.form) ? 'hub' : formIds(cavern.forms).has(r.form) ? 'hall' : 'boss');

// cells from the nearest rock, by rows and columns
const rockDistance = (m) => { const dist = new Int16Array(m.W * m.H).fill(-1), queue = [];
  m.cells.forEach((c, k) => { if (c === ROCK) { dist[k] = 0; queue.push(k); } });
  for (let q = 0; q < queue.length; q++) { const k = queue[q], x = k % m.W, y = (k - x) / m.W;
    for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const X = x + i, Y = y + j, n = Y * m.W + X; if (X < 0 || Y < 0 || X >= m.W || Y >= m.H || dist[n] >= 0) continue; dist[n] = dist[k] + 1; queue.push(n); } }
  return dist; };
// the straight stretches of the floor's edge, per side, in cells
const edgeRuns = (m) => { const open = (x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && m.cells[y * m.W + x] !== ROCK, runs = [];
  for (const [i, j] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) { const rows = j ? m.H : m.W, len = j ? m.W : m.H;
    for (let a = 0; a < rows; a++) { let n = 0; for (let b = 0; b <= len; b++) { const x = j ? b : a, y = j ? a : b, edge = b < len && open(x, y) && !open(x + i, y + j); if (edge) n++; else if (n) { runs.push(n); n = 0; } } } }
  return runs; };

const perLook = {};
for (const seed of seeds) for (const sequenceFloor of SEQUENCE_FLOORS) {
  const m = layLookFloor(seed, sequenceFloor), L = perLook[m.look] = perLook[m.look] || { floors: [], rooms: { hub: [], hall: [], boss: [], chamber: [], secret: [] }, props: {} };
  const dist = rockDistance(m), floorCells = m.cells.filter((c) => c !== ROCK).length, zone = { open: 0, wall: 0 }, strewn = { open: 0, wall: 0 };
  dist.forEach((d) => { if (d >= OPEN_CELLS) zone.open++; else if (d >= 1 && d <= WALL_CELLS) zone.wall++; });
  for (const d of m.decals) { const k = Math.floor(d.y / TILE) * m.W + Math.floor(d.x / TILE), far = dist[k]; if (far >= OPEN_CELLS) strewn.open++; else if (far >= 0 && far <= WALL_CELLS) strewn.wall++; }
  for (const r of m.rooms) L.rooms[roomKind(r, D.FLOOR_LOOKS[m.look].cavern)].push([r.w, r.h]);
  const count = {}; for (const p of m.decor) if (!p.wall) count[p.n] = (count[p.n] || 0) + 1;
  for (const [n, c] of Object.entries(count)) (L.props[n] = L.props[n] || []).push(c);
  const runs = edgeRuns(m), edge = runs.reduce((a, b) => a + b, 0), share = (max) => runs.filter((r) => r <= max).reduce((a, b) => a + b, 0) / edge;
  const hub = m.rooms[0], inHub = (d) => Math.abs(d.x / TILE - (hub.x + hub.w / 2)) <= SCREEN_CELLS[0] / 2 && Math.abs(d.y / TILE - (hub.y + hub.h / 2)) <= SCREEN_CELLS[1] / 2;
  L.floors.push({ seed, floor: sequenceFloor, size: [m.W, m.H], floorCells, rooms: m.rooms.filter((r) => r.type !== 'secret').length, decals: m.decals.length, decalKinds: new Set(m.decals.map((d) => d.n)).size,
    decalsPer100: 100 * m.decals.length / floorCells, decalsOpenPer100: 100 * strewn.open / Math.max(1, zone.open), decalsWallPer100: 100 * strewn.wall / Math.max(1, zone.wall), openShare: zone.open / floorCells,
    decalsOnHubScreen: m.decals.filter(inHub).length, props: m.decor.filter((p) => !p.wall).length, propsPer100: 100 * m.decor.filter((p) => !p.wall).length / floorCells, propsOnHubScreen: m.decor.filter((p) => !p.wall && inHub(p)).length,
    wallDetails: m.decor.filter((p) => p.wall).length, jogShare: share(JOG_MAX), shortShare: share(SHORT_MAX), runMean: edge / runs.length, edgePer100: 100 * edge / floorCells });
}

for (const [look, L] of Object.entries(perLook)) { const F = L.floors, col = (k) => F.map((f) => f[k]);
  console.log(`\n${look}: ${F.length} floors, map ${F[0].size.join('×')} cells (${(F[0].size[0] / SCREEN_CELLS[0]).toFixed(2)}×${(F[0].size[1] / SCREEN_CELLS[1]).toFixed(2)} screens), floor cells ${spread(col('floorCells'))}, rooms without caches ${spread(col('rooms'))}`);
  for (const [kind, list] of Object.entries(L.rooms)) { if (!list.length) continue; const w = list.map((r) => r[0]), h = list.map((r) => r[1]);
    console.log(`  ${kind.padEnd(8)} n=${String(list.length).padEnd(4)} w ${spread(w)}  h ${spread(h)} cells | w ${(median(w) / HERO_CELLS).toFixed(1)} heroes, ${(median(w) / SCREEN_CELLS[0]).toFixed(2)} of a screen; h ${(median(h) / SCREEN_CELLS[1]).toFixed(2)} of a screen`); }
  const small = Object.entries(L.rooms).filter(([kind]) => kind !== 'secret').flatMap(([, list]) => list).filter(([w, h]) => Math.min(w, h) <= 6).length;
  console.log(`  rooms 6 cells or less across (caches aside): ${small} of ${Object.entries(L.rooms).filter(([kind]) => kind !== 'secret').reduce((a, [, l]) => a + l.length, 0)}`);
  console.log(`  outline: per 100 floor cells ${spread(col('edgePer100'), 1)}, mean straight run ${spread(col('runMean'), 2)} cells, share in runs of 1 cell ${spread(col('jogShare'), 2)}, of 2 and less ${spread(col('shortShare'), 2)}`);
  console.log(`  decals: ${spread(col('decals'))} a floor in ${spread(col('decalKinds'))} kinds, per 100 floor cells ${spread(col('decalsPer100'), 1)}; in the open (${OPEN_CELLS}+ cells from rock, ${spread(col('openShare'), 2)} of the floor) ${spread(col('decalsOpenPer100'), 1)}, by the walls ${spread(col('decalsWallPer100'), 1)}; on one screen over the hub ${spread(col('decalsOnHubScreen'))}`);
  console.log(`  props: ${spread(col('props'))} a floor, per 100 floor cells ${spread(col('propsPer100'), 1)}, on one screen over the hub ${spread(col('propsOnHubScreen'))}; wall details ${spread(col('wallDetails'))}`);
  const top = Object.entries(L.props).map(([n, c]) => [n, c.reduce((a, b) => a + b, 0) / F.length]).sort((a, b) => b[1] - a[1]).slice(0, TOP_PROPS);
  console.log(`  most repeated props, mean a floor: ${top.map(([n, c]) => `${n} ${c.toFixed(1)}`).join(', ')}`); }
const json = opt('json', null);
if (json) { fs.mkdirSync(path.dirname(json), { recursive: true }); fs.writeFileSync(json, JSON.stringify(perLook, null, 1)); }
