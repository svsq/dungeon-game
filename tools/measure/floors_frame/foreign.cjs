// node tools/measure/floors_frame/foreign.cjs [--seeds 20] — per look floor: props and wall pieces drawn in a painting the look does
// not own (old art of the biome: a table, a candelabra, a banner with no snow on the glacier), mean per floor, with where each came from
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js')), D = require(path.join(ROOT, 'live/data.js'));
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1]; };
const SEEDS = +arg('--seeds', 20);
const out = {};
for (const f of [1, 2, 3, 4]) { const seen = {}; let lookId;
  for (let sd = 1; sd <= SEEDS; sd++) { const m = DG.genFloor((sd * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed: sd, from: 1, town: 0 }); lookId = m.look;
    const look = D.FLOOR_LOOKS[m.look];
    for (const d of m.decor) { const n = d.alt || d.n; if (D.lookOwns(look, n) || n.startsWith('wd_') || n === 'candles') continue;
      const from = d.secret !== undefined ? 'secret' : d.r !== undefined && m.rooms[d.r] ? (m.rooms[d.r].plan || m.rooms[d.r].type || 'room') : 'other';
      const k = `${n} (${from})`; seen[k] = (seen[k] || 0) + 1; } }
  out[f] = { look: lookId, foreign: Object.fromEntries(Object.entries(seen).sort((a, b) => b[1] - a[1]).map(([k, c]) => [k, +(c / SEEDS).toFixed(2)])) }; }
console.log(JSON.stringify(out, null, 1));
