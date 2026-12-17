// node tools/measure/grates/overlap.cjs [--seeds 1-20] — on the look floors: the pieces lying flat in the floor (grates, hatches) whose
// drawn boxes overlap each other, a standing piece's foot or a chest; and the drawn sizes the flat pieces take
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const D = require(path.join(ROOT, 'live/data.js'));
const { SEQUENCE_FLOORS, layLookFloor } = require('../../lib/lookfloors.cjs');
const args = process.argv.slice(2), [s0, s1] = (args.includes('--seeds') ? args[args.indexOf('--seeds') + 1] : '1-20').split('-').map(Number);

const box = (n, x, y, s = 1) => { const w = (D.PROP_W[n] || D.TILE) * s, h = (D.PROP_H[n] || D.TILE) * s; return [x - w / 2, y - h / 2, x + w / 2, y + h / 2]; };
const hit = (a, b) => Math.min(a[2], b[2]) - Math.max(a[0], b[0]) > 0 && Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0;
for (const sf of SEQUENCE_FLOORS) { const look = D.LOOK_ENTRIES.find((e) => e.run === D.lookFloorAt(sf).mode).look, LK = D.FLOOR_LOOKS[look] || {}, flat = new Set((LK.dress || {}).flat || []);
  let floors = 0, flats = 0, flatFlat = 0, flatProp = 0, flatChest = 0; const ex = [], scales = {};
  for (let seed = s0; seed <= s1; seed++) { const m = layLookFloor(seed, sf); floors++;
    const fl = m.decals.filter((d) => flat.has(d.n)); flats += fl.length;
    for (const d of fl) (scales[d.n] = scales[d.n] || []).push(d.s);
    for (let i = 0; i < fl.length; i++) { const a = box(fl[i].n, fl[i].x, fl[i].y, fl[i].s);
      for (let j = i + 1; j < fl.length; j++) if (hit(a, box(fl[j].n, fl[j].x, fl[j].y, fl[j].s))) { flatFlat++; if (ex.length < 6) ex.push(`seed ${seed}: ${fl[i].n} (${fl[i].x},${fl[i].y}) over ${fl[j].n} (${fl[j].x},${fl[j].y})`); }
      for (const p of m.decor.filter((q) => !q.wall && q.solid)) { const w = D.PROP_W[p.n] || D.TILE, b = [p.x - w / 2, p.y - D.TILE, p.x + w / 2, p.y]; if (hit(a, b)) { flatProp++; if (ex.length < 12) ex.push(`seed ${seed}: ${fl[i].n} (${fl[i].x},${fl[i].y}) under ${p.n} (${p.x},${p.y})`); } }
      for (const c of m.chests || []) if (hit(a, [c.x - 20, c.y - 30, c.x + 20, c.y])) { flatChest++; if (ex.length < 14) ex.push(`seed ${seed}: ${fl[i].n} (${fl[i].x},${fl[i].y}) under a chest (${c.x},${c.y})`); } } }
  console.log(`${look} (floor ${sf}): ${floors} floors, flat pieces ${(flats / floors).toFixed(2)}/floor, overlapping each other ${flatFlat}, a standing piece ${flatProp}, a chest ${flatChest}`);
  for (const [n, s] of Object.entries(scales)) console.log(`  ${n}: ${s.length}, scale ${Math.min(...s).toFixed(2)}–${Math.max(...s).toFixed(2)}, table ${D.PROP_W[n]}×${D.PROP_H[n]}, sizes.js ${JSON.stringify((globalThis.SIZES || {})[n])}`);
  for (const e of ex) console.log('  ' + e); }
