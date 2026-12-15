// node tools/measure/floors_frame/traps.cjs [--seeds 20] — floor spike traps on the look runs' floors: per floor, the most in one room,
// and how many of a room's traps sit on a regular grid (same row or column step), the pattern that reads as a laid-out board
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const SIM = require(path.join(ROOT, 'live/sim.js')), D = require(path.join(ROOT, 'live/data.js'));
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1]; };
const SEEDS = +arg('--seeds', 20), T = D.TILE, out = {};
for (const [mode, f] of D.LOOK_FLOORS) { let n = 0, maxRoom = 0, rooms = 0, grid = 0;
  for (let sd = 1; sd <= SEEDS; sd++) { const S = SIM.create(); S.run = SIM.newRun(S, mode, sd); if (f > 1) SIM.enterFloor(S, S.run, f); const m = S.run.map, by = {};
    for (const t of m.traps || []) { if (t.cor) continue; n++; const k = (m.rooms.findIndex((r) => t.x / T >= r.x && t.x / T < r.x + r.w && t.y / T >= r.y && t.y / T < r.y + r.h)); (by[k] = by[k] || []).push(t); }
    for (const ts of Object.values(by)) { rooms++; maxRoom = Math.max(maxRoom, ts.length); const xs = new Set(ts.map((t) => Math.round(t.x))), ys = new Set(ts.map((t) => Math.round(t.y))); if (ts.length >= 4 && xs.size * ys.size <= ts.length * 1.5) grid++; } }
  out[mode + ' f' + f] = { look: (D.RUNS[mode].looks.find((e) => f >= e.from && f <= e.to) || {}).look, trapsPerFloor: +(n / SEEDS).toFixed(1), roomsWithTraps: +(rooms / SEEDS).toFixed(1), mostInOneRoom: maxRoom, gridRoomsPerFloor: +(grid / SEEDS).toFixed(2) }; }
console.log(JSON.stringify(out, null, 1));
