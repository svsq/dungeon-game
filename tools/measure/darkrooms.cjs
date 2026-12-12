// node tools/measure/darkrooms.cjs [--seeds 40] [--floors 3,4] — rooms a looks floor leaves wholly out of every light's reach (the rule lookLightCheck holds to DARK_ROOMS)
const DG = require('../../live/dungeon.js'), D = require('../../live/data.js'), DGX = globalThis.DGX, TILE = D.TILE;
const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i < 0 ? fallback : process.argv[i + 1]; };
const SEEDS = +arg('--seeds', 40), FLOORS = arg('--floors', '1,2,3,4').split(',').map(Number), SQUASH = 0.8;
const layFloor = (runSeed, f) => DG.genFloor((runSeed * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed, from: 1, town: 0 });
const lightsOf = (m, look) => { const LR = DGX.LIGHT_R, shaft = look.light.shaft;
  return [...m.torches.map((t) => [t.x, t.y, LR[t.kind]]), ...m.decor.filter((d) => LR[d.n]).map((d) => [d.x, d.y, LR[d.n]]), ...m.shrines.map((s) => [s.x, s.y, LR.shrine]),
    ...(m.shafts || []).map((q) => [q.x, q.y, shaft.reach]), ...(m.shop ? [...m.shop.lanterns.map((q) => [q.x, q.y, LR.wall]), [m.shop.x, m.shop.y, LR.fire]] : [])]; };
const reaches = (lights, px, py) => lights.some(([x, y, r]) => Math.hypot(x - px, (y - py) / SQUASH) <= r * TILE);
const litCells = (m, r, lights) => { let n = 0, lit = 0;
  for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { if (m.cells[y * m.W + x] !== 1) continue; n++; if (reaches(lights, (x + 0.5) * TILE, (y + 0.5) * TILE + 6)) lit++; } return [n, lit]; };
const rows = {};
for (const f of FLOORS) { let dark = 0, rooms = 0, lights = 0; const sizes = {};
  for (let sd = 1; sd <= SEEDS; sd++) { const m = layFloor(sd, f), L = D.floorLookOf(m), ls = lightsOf(m, L);
    lights += ls.length;
    for (const r of m.rooms.filter((q) => q.type !== 'secret')) { rooms++; const [n, lit] = litCells(m, r, ls);
      if (n && !lit) { dark++; const k = `${r.type} ${r.w}x${r.h}`; sizes[k] = (sizes[k] || 0) + 1; } } }
  rows[f] = { look: D.floorLookOf(layFloor(1, f)).id, darkPerFloor: +(dark / SEEDS).toFixed(2), roomsPerFloor: +(rooms / SEEDS).toFixed(1), lightsPerFloor: +(lights / SEEDS).toFixed(1), darkKinds: sizes }; }
console.log(JSON.stringify(rows, null, 1));
