// node tools/measure/floors_frame/census.cjs [--seeds 20] — per look floor: decals, props and wall details by name (mean per floor),
// the distinct names seen, and the share of the most frequent one (how much one painting repeats)
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js'));
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1]; };
const SEEDS = +arg('--seeds', 20), TOP = 8;
const out = {};
for (const f of [1, 2, 3, 4]) { const dec = {}, props = {}, wall = {}; let look;
  for (let sd = 1; sd <= SEEDS; sd++) { const m = DG.genFloor((sd * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed: sd, from: 1, town: 0 }); look = m.look;
    for (const d of m.decals) dec[d.n] = (dec[d.n] || 0) + 1;
    for (const d of m.decor) { const n = d.alt || d.n, t = d.wall ? wall : props; t[n] = (t[n] || 0) + 1; } }
  const sum = (t) => Object.values(t).reduce((a, b) => a + b, 0);
  const top = (t) => Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, TOP).map(([n, c]) => `${n} ${(c / SEEDS).toFixed(1)}`);
  out[f] = { look, decalsPerFloor: +(sum(dec) / SEEDS).toFixed(1), decalNames: Object.keys(dec).length, topDecalShare: +(Math.max(...Object.values(dec)) / sum(dec)).toFixed(2), topDecals: top(dec),
    propsPerFloor: +(sum(props) / SEEDS).toFixed(1), propNames: Object.keys(props).length, topProps: top(props), wallPerFloor: +(sum(wall) / SEEDS).toFixed(1), topWall: top(wall) }; }
console.log(JSON.stringify(out, null, 1));
