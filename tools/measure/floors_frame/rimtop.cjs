// node tools/measure/floors_frame/rimtop.cjs [--seeds 20] — per look: the rock cells with floor straight over them (a rock mass's top
// edge, a room's bottom wall) and the share of them the low rim covers (the brick or ice rim drawn over the mass's top)
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js'));
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1]; };
const SEEDS = +arg('--seeds', 20), out = {};
for (const f of [1, 2, 3, 4]) for (let sd = 1; sd <= SEEDS; sd++) { const m = DG.genFloor((sd * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed: sd, from: 1, town: 0 }), rim = new Set(m.rim || []), W = m.W;
  const t = out[m.look] = out[m.look] || { edge: 0, rimmed: 0 };
  for (let k = W; k < m.cells.length; k++) if (m.cells[k] === 0 && m.cells[k - W] === 1) { t.edge++; if (rim.has(k)) t.rimmed++; } }
for (const t of Object.values(out)) t.share = +(t.rimmed / t.edge).toFixed(3);
console.log(JSON.stringify(out));
