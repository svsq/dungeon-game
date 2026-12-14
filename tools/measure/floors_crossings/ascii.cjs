// One looks floor round a cell as text: # rock, . floor, ~ shallows, D deep water, letters the crossings (B bridge, S stones, P plank
// walk, N neck). Usage: node tools/measure/floors_crossings/ascii.cjs seed floor x y [radius]
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const { genFloor } = require(path.join(ROOT, 'live/dungeon.js'));
const [sd, f, cx, cy, r = 10] = process.argv.slice(2).map(Number);
const m = genFloor((sd * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed: sd, from: 1, town: 0 }), W = m.W, wet = new Set(m.water), mark = new Map();
m.crossings.forEach((c, i) => { const ch = c.kind === 'neck' ? 'N' : c.kind === 'bridge' ? 'B' : c.look === 'walk' ? 'P' : 'S'; for (const k of c.cells) mark.set(k, i % 2 ? ch.toLowerCase() : ch); });
for (let y = cy - r; y <= cy + r; y++) { let s = String(y).padStart(3) + ' ';
  for (let x = cx - r; x <= cx + r; x++) { const k = y * W + x, c = m.cells[k]; s += mark.get(k) || (c === 6 ? 'D' : c === 0 || c === 4 ? '#' : wet.has(k) ? '~' : '.'); }
  console.log(s); }
console.log('    ' + Array.from({ length: 2 * r + 1 }, (_, i) => String((cx - r + i) % 10)).join(''));
