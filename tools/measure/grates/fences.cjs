// node tools/measure/grates/fences.cjs [--seeds 1-40] — the prison cells' fences (the `cells` plan's row) on the look floors: whether
// every column under a fence's drawn width has the row's depth of open floor behind it and the back wall right behind that, so it closes a cell
// against the wall, or stands loose in the hall
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const D = require(path.join(ROOT, 'live/data.js'));
const { SEQUENCE_FLOORS, layLookFloor } = require('../../lib/lookfloors.cjs');
const args = process.argv.slice(2), [s0, s1] = (args.includes('--seeds') ? args[args.indexOf('--seeds') + 1] : '1-40').split('-').map(Number);
const FENCES = new Set(['cage_fence_rb_a', 'cage_fence_rb_b']), TILE = D.TILE, ROW = D.ROOM_PLANS.cells.set.find((e) => e.at === 'row').depth;
for (const sf of SEQUENCE_FLOORS.slice(0, 2)) { let n = 0, closed = 0; const loose = [];
  for (let seed = s0; seed <= s1; seed++) { const m = layLookFloor(seed, sf), at = (x, y) => m.cells[y * m.W + x];
    for (const d of m.decor.filter((q) => FENCES.has(q.n))) { n++; const y = Math.floor((d.y - 1) / TILE), hw = D.PROP_W[d.n] / 2;
      const cols = []; for (let x = Math.floor((d.x - hw) / TILE); x <= Math.floor((d.x + hw - 1) / TILE); x++) cols.push(x);
      const shut = cols.filter((x) => Array.from({ length: ROW }, (_, i) => at(x, y - 1 - i)).every((c) => c === 1) && [1, 2].some((k) => at(x, y - k - ROW) === 0)).length;
      if (shut === cols.length) closed++; else loose.push(`seed ${seed}: ${d.n} (${d.x},${d.y}) ${shut}/${cols.length} columns against the wall`); } }
  console.log(`floor ${sf}: fences ${n}, closing a cell against the wall ${closed}`); for (const l of loose.slice(0, 8)) console.log('  ' + l); }
