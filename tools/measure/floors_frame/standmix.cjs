// node tools/measure/floors_frame/standmix.cjs [--seeds 20] [--near 3] — the standing lights of each looks floor (a floor prop its
// look paints with a flame): per floor, how many, by painting, the share of the most frequent painting, the nearest-neighbour gap in
// cells, the pairs closer than --near cells, and the lights with two of the same painting closer than that (a row of three alike)
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js')), D = require(path.join(ROOT, 'live/data.js'));
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1]; };
const SEEDS = +arg('--seeds', 20), NEAR = +arg('--near', 3), T = D.TILE;
const out = {};
for (const f of [1, 2, 3, 4]) { const by = {}; let look, n = 0, gaps = [], close = 0, rows = 0;
  for (let sd = 1; sd <= SEEDS; sd++) { const m = DG.genFloor((sd * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed: sd, from: 1, town: 0 }); look = m.look;
    const flame = ((D.FLOOR_LOOKS[m.look] || {}).light || {}).flame || {}, lit = m.decor.filter((d) => !d.wall && flame[d.alt || d.n]).map((d) => ({ x: d.x, y: d.y, p: d.alt || d.n }));
    n += lit.length; for (const d of lit) by[d.p] = (by[d.p] || 0) + 1;
    const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y) / T;
    for (const a of lit) { const others = lit.filter((b) => b !== a), near = others.filter((b) => dist(a, b) < NEAR);
      if (others.length) gaps.push(Math.min(...others.map((b) => dist(a, b))));
      close += near.length; if (near.filter((b) => b.p === a.p).length >= 2) rows++; } }
  gaps.sort((a, b) => a - b);
  out[f] = { look, perFloor: +(n / SEEDS).toFixed(1), byPainting: Object.fromEntries(Object.entries(by).map(([k, c]) => [k, +(c / SEEDS).toFixed(1)])),
    topShare: n ? +(Math.max(...Object.values(by)) / n).toFixed(2) : 0, gapP10: gaps.length ? +gaps[Math.floor(gaps.length / 10)].toFixed(1) : null,
    gapMin: gaps.length ? +gaps[0].toFixed(1) : null, pairsCloserPerFloor: +(close / 2 / SEEDS).toFixed(2), rowsOfThreePerFloor: +(rows / SEEDS).toFixed(2) }; }
console.log(JSON.stringify(out, null, 1));
