// node tools/measure/caches/caches.cjs [--seeds 1-40] — the caches (secret rooms) a look floor lays, per floor of the look runs, against
// how many it wanted, and where they sit: off a hall's outer edge or in rock enclosed between halls
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const D = require(path.join(ROOT, 'live/data.js'));
const { SEQUENCE_FLOORS, layLookFloor } = require('../../lib/lookfloors.cjs');
const args = process.argv.slice(2), [s0, s1] = (args.includes('--seeds') ? args[args.indexOf('--seeds') + 1] : '1-40').split('-').map(Number);
// rock that reaches the map's edge without crossing open floor is outer; rock walled in by halls is a pocket
const outerRock = (m) => { const W = m.W, H = m.H, out = new Uint8Array(W * H), q = [];
  const rock = (k) => m.cells[k] === 0; for (let x = 0; x < W; x++) for (const y of [0, H - 1]) if (rock(y * W + x)) { out[y * W + x] = 1; q.push(y * W + x); }
  for (let y = 0; y < H; y++) for (const x of [0, W - 1]) if (rock(y * W + x) && !out[y * W + x]) { out[y * W + x] = 1; q.push(y * W + x); }
  for (let i = 0; i < q.length; i++) { const k = q[i], x = k % W; for (const n of [x > 0 ? k - 1 : -1, x < W - 1 ? k + 1 : -1, k - W, k + W]) if (n >= 0 && n < W * H && !out[n] && rock(n)) { out[n] = 1; q.push(n); } }
  return out; };
for (const sf of SEQUENCE_FLOORS) { const look = D.LOOK_ENTRIES.find((e) => e.run === D.lookFloorAt(sf).mode).look; let n = 0, floors = 0, wanted = 0, pocket = 0, inner = 0;
  for (let seed = s0; seed <= s1; seed++) { const m = layLookFloor(seed, sf); floors++; n += m.secrets.length; wanted += m.secretsWanted || 0;
  }
  console.log(`${look} floor ${sf}: caches ${(n / floors).toFixed(2)} a floor (wanted ${(wanted / floors).toFixed(2)})`); }
