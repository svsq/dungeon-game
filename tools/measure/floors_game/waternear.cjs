// node tools/measure/floors_game/waternear.cjs [--seeds 1-40]
// The looks run's big set pieces against the deep water: how many stand with a drawn-foot cell next to a deep-water cell (the
// cauldron over the water of r1), and the share of each hall plan among the planned halls (the store's weight).
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js')), D = require(path.join(ROOT, 'live/data.js'));
const TILE = D.TILE, DEEP = 6, arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [a, b] = arg('seeds', '1-40').split('-').map(Number), BIG = /hearth_ring|stove|long_table|cage_fence|dais|campring|sarcophagus/;
const wet = {}, plans = { redbrick: {}, glacier: {} }, events = { redbrick: {}, glacier: {} };
for (let seed = a; seed <= b; seed++) for (const f of [1, 2, 3, 4]) { const m = DG.genFloor((seed * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed: seed, from: 1, town: 0 }), W = m.W;
  for (const r of m.rooms) if (r.plan) plans[m.look][r.plan] = (plans[m.look][r.plan] || 0) + 1;
  for (const e of m.events || []) events[m.look][e.id] = (events[m.look][e.id] || 0) + 1;
  for (const d of m.decor) { const n = d.alt || d.n; if (!d.solid || d.wall || !BIG.test(n)) continue; const w = (D.PROP_W[n] || TILE) * (d.s || 1);
    const x0 = Math.floor((d.x - w / 2) / TILE), x1 = Math.floor((d.x + w / 2 - 1) / TILE), y = Math.floor((d.y - 1) / TILE);
    let near = false; for (let x = x0 - 1; x <= x1 + 1 && !near; x++) for (let dy = -1; dy <= 1; dy++) if (m.cells[(y + dy) * W + x] === DEEP) near = true;
    const t = wet[n] = wet[n] || [0, 0]; t[1]++; if (near) t[0]++; } }
console.log('big set pieces next to deep water: ' + Object.entries(wet).map(([n, [a2, b2]]) => `${n} ${a2}/${b2}`).join(', '));
for (const look of ['redbrick', 'glacier']) { const tot = Object.values(plans[look]).reduce((s, v) => s + v, 0);
  console.log(`${look} plans (share of planned halls): ` + Object.entries(plans[look]).sort((x, y) => y[1] - x[1]).map(([k, v]) => `${k} ${(100 * v / tot).toFixed(0)}%`).join(', '));
  const ev = Object.values(events[look]).reduce((s, v) => s + v, 0); console.log(`${look} events ${ev} on 80 floors (${(ev / 80).toFixed(2)} a floor), kinds ${Object.keys(events[look]).length}: ${JSON.stringify(events[look])}`); }
