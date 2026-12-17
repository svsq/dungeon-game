// node tools/measure/floors_game/hazards.cjs [--seeds 1-20] [--out frames/critic_floors_game_r4/hazards.json]
// The hazards of the looks run's floors against the way from the spawn to the stairs: pits (cells, how many of the way's cells run
// along a brink), the rift and its bridge, traps and webs on or beside the way, the small water (ice on the glacier) the way crosses,
// and for each kind the first cell of the way that meets it, to stage live shots of the hazard as the hero first comes to it.
const { layLookFloor } = require('../../lib/lookfloors.cjs');
const path = require('path'), fs = require('fs');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const D = require(path.join(ROOT, 'live/data.js'));
const TILE = D.TILE, FLOOR = 1;
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [a, b] = arg('seeds', '1-20').split('-').map(Number), OUT = arg('out', path.join(ROOT, 'frames/critic_floors_game_r4/hazards.json'));
// a hazard this many cells or fewer from a cell of the way is met on the way
const BESIDE = 1;
// how far a let-go walk slides on ice, cells (iceslide.mjs: 56 px)
const SLIDE_CELLS = 2;

const cellOf = (m, o) => Math.floor(o.y / TILE) * m.W + Math.floor(o.x / TILE);
function bfs(m, from, ok) { const dist = new Int32Array(m.W * m.H).fill(-1), q = [from]; dist[from] = 0;
  for (let i = 0; i < q.length; i++) { const k = q[i]; for (const d of [1, -1, m.W, -m.W]) { const n = k + d; if (n >= 0 && n < dist.length && dist[n] < 0 && ok(n)) { dist[n] = dist[k] + 1; q.push(n); } } }
  return dist; }
const pathTo = (m, dist, to) => { const out = [to]; let k = to; while (dist[k] > 0) { k = [1, -1, m.W, -m.W].map((d) => k + d).find((n) => dist[n] === dist[k] - 1); out.push(k); } return out.reverse(); };
const near = (m, set, k, r) => { const x = k % m.W, y = Math.floor(k / m.W); for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (set.has((y + dy) * m.W + x + dx)) return true; return false; };

function audit(seed, f) {
  const m = layLookFloor(seed, f), W = m.W, blocked = new Set(m.block); for (const p of m.pots) blocked.add(cellOf(m, p));
  const pits = new Set(m.pits || []), traps = new Set((m.traps || []).map((t) => cellOf(m, t))), webs = new Set((m.webs || []).map((w) => cellOf(m, w)));
  const wet = new Set(m.water || []), bridge = new Set((m.crossings || []).flatMap((c) => c.cells));
  const walk = (k) => (m.cells[k] === FLOOR || bridge.has(k)) && !blocked.has(k) && !pits.has(k);
  const s0 = cellOf(m, m.spawn), ex = m.exit.ty * W + m.exit.tx, d0 = bfs(m, s0, walk), way = d0[ex] >= 0 ? pathTo(m, d0, ex) : [];
  const kinds = { brink: pits, trap: traps, web: webs, water: wet, bridge };
  const out = { seed, f, look: m.look, wayLen: way.length, pits: pits.size, pitBodies: 0, traps: traps.size, webs: webs.size, water: wet.size, bridges: (m.crossings || []).length };
  const seenPit = new Set(); for (const k of pits) if (!seenPit.has(k)) { out.pitBodies++; const q = [k]; seenPit.add(k); for (const c of q) for (const d of [1, -1, W, -W]) if (pits.has(c + d) && !seenPit.has(c + d)) { seenPit.add(c + d); q.push(c + d); } }
  out.onWay = {}; out.first = {};
  for (const [kind, set] of Object.entries(kinds)) {
    const r = kind === 'water' || kind === 'bridge' || kind === 'trap' ? 0 : BESIDE, hits = way.filter((k) => near(m, set, k, r));
    out.onWay[kind] = hits.length; if (hits.length) out.first[kind] = { tx: hits[0] % W, ty: Math.floor(hits[0] / W), step: way.indexOf(hits[0]) };
  }
  // a brink the way runs along with no wall or prop between: one slip of a dash or knock-back over it
  out.brinkRun = way.filter((k) => [1, -1, W, -W].some((d) => pits.has(k + d))).length;
  // ice (the glacier's small water) with a trap or a brink within a slide's reach: a slide can carry the hero onto the trap
  const iceBodies = (m.waterFeatures || []).map((w) => w.cells);
  out.iceNearTrap = m.look === 'glacier' ? iceBodies.filter((cells) => cells.some((k) => near(m, traps, k, SLIDE_CELLS))).length : 0;
  out.iceNearBrink = m.look === 'glacier' ? iceBodies.filter((cells) => cells.some((k) => near(m, pits, k, SLIDE_CELLS))).length : 0;
  out.iceBodies = m.look === 'glacier' ? iceBodies.length : 0;
  // what lies only past a bridge over the rift: floor cells, chests and foes there (the deck shut, the rest walked as above)
  if (bridge.size) {
    const dShut = bfs(m, s0, (k) => walk(k) && !bridge.has(k)), past = [];
    for (let k = 0; k < d0.length; k++) if (d0[k] >= 0 && dShut[k] < 0 && !bridge.has(k)) past.push(k);
    // (a chest stands on a cell it blocks: it lies past the bridge when the floor round it is walked to only over the deck)
    const pastSet = new Set(past), around = (k) => [1, -1, W, -W].map((d) => k + d), isPast = (k) => pastSet.has(k) || (around(k).some((n) => pastSet.has(n)) && !around(k).some((n) => dShut[n] >= 0));
    const count = (list) => list.filter((o) => isPast(cellOf(m, o))).length;
    out.pastBridge = { cells: past.length, chests: count(m.chests), foes: count(m.enemies), water: past.filter((k) => wet.has(k)).length };
  }
  return out;
}

const rows = []; for (let s = a; s <= b; s++) for (const f of [1, 2, 3, 4]) rows.push(audit(s, f));
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(rows, null, 1));
for (const look of ['redbrick', 'glacier']) {
  const L = rows.filter((r) => r.look === look), n = L.length, avg = (fn) => (L.reduce((s, r) => s + fn(r), 0) / n).toFixed(1), share = (fn) => `${L.filter(fn).length}/${n}`;
  console.log(`${look}: floors ${n}, way ${avg((r) => r.wayLen)} cells; pits ${avg((r) => r.pits)} cells in ${avg((r) => r.pitBodies)} bodies, floors with pits ${share((r) => r.pits)}; way beside a brink ${avg((r) => r.onWay.brink)} cells (edge-to-edge ${avg((r) => r.brinkRun)}), floors ${share((r) => r.onWay.brink)}`);
  if (look === 'glacier') console.log(`  ice bodies ${avg((r) => r.iceBodies)} a floor; with a trap within ${SLIDE_CELLS} cells ${avg((r) => r.iceNearTrap)} (floors ${share((r) => r.iceNearTrap)}); with a brink within ${SLIDE_CELLS} ${avg((r) => r.iceNearBrink)} (floors ${share((r) => r.iceNearBrink)})`);
  const past = L.filter((r) => r.pastBridge).map((r) => r.pastBridge);
  if (past.length) console.log(`  past a bridge (${past.length} floors): cells ${past.map((p) => p.cells).sort((x, y) => x - y).join(',')}; with a chest ${past.filter((p) => p.chests).length}, with foes ${past.filter((p) => p.foes).length}, with nothing but floor ${past.filter((p) => !p.chests && !p.foes).length}, with ice ${past.filter((p) => p.water).length}`);
  console.log(`  bridges ${avg((r) => r.bridges)}, way over a bridge ${share((r) => r.onWay.bridge)}; traps ${avg((r) => r.traps)}, on the way ${avg((r) => r.onWay.trap)} (${share((r) => r.onWay.trap)}); webs ${avg((r) => r.webs)}, beside the way ${avg((r) => r.onWay.web)} (${share((r) => r.onWay.web)}); water/ice ${avg((r) => r.water)} cells, on the way ${avg((r) => r.onWay.water)} (${share((r) => r.onWay.water)})`);
}
