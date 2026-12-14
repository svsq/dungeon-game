// node tools/measure/floors_game/propslide.cjs [--raw] [--seeds 1-8]
// How walking against props feels with the sim's escape from them (SIMX.propEscape) or without it (--raw): a walk diagonally along every
// long prop of the looks run's floors (how far it slides in 1.5 s, how many walks stop under 20 px), and walks pushed into each prop body
// from six ways (how many go back and forth over 5 px in their last half second, the worst).
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
require(path.join(ROOT, 'live/sim.js'));
const SX = globalThis.SIMX, DG = require(path.join(ROOT, 'live/dungeon.js')), TILE = SX.TILE, R = SX.K.R, V = SX.K.RUN * SX.DT;
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; }, RAW = process.argv.includes('--raw');
const [a, b] = arg('seeds', '1-8').split('-').map(Number), SLIDE_TICKS = 180, STOPPED = 20, PUSH_TICKS = 180, LAST = 60, JITTER = 5;
const PUSHES = [[16, 50, 0, -1], [16, -40, 0, 1], [0, 50, 0, -1], [45, 0, -1, 0], [-45, 0, 1, 0], [30, 40, -0.6, -0.8]];
const walk = (m, sol, p, ux, uy, ticks) => { const track = []; for (let t = 0; t < ticks; t++) { const from = { x: p.x, y: p.y }; SX.move(m, p, ux * V, uy * V, R); SX.shove(m, p, R, false, sol);
  if (!RAW) { const x0 = p.x, y0 = p.y; SX.propEscape(p, R, sol, (x, y) => !SX.boxHit(m, x, y, R, undefined, true) && SX.losClear(m, x0, y0, x, y), from); } track.push([p.x, p.y]); } return track; };
let slides = 0, slid = 0, stopped = 0, pushes = 0, jitters = 0, worst = 0;
for (let seed = a; seed <= b; seed++) for (const f of [1, 2, 3, 4]) {
  const m = DG.genFloor((seed * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed: seed, from: 1, town: 0 }), sol = SX.solids({ chests: [], pots: [], shrines: [], captives: {}, map: m });
  const clear = (p) => !SX.boxHit(m, p.x, p.y, R, undefined, true) && !sol.some((s) => SX.inSolid(p.x, p.y, R, s));
  for (const d of m.decor.filter((o) => o.solid && o.span >= 1)) for (const [sy, dir] of [[1, -1], [-1, 1]]) for (const sx of [-1, 1]) {
    const p = { x: d.x - sx * (d.span + 1) * TILE, y: d.y + sy * 24 }; if (!clear(p)) continue; const x0 = p.x;
    walk(m, sol, p, sx * Math.SQRT1_2, dir * Math.SQRT1_2, SLIDE_TICKS); const gone = (p.x - x0) * sx; slides++; slid += gone; if (gone < STOPPED) stopped++; }
  for (const s0 of sol) for (const [ox, oy, ux, uy] of PUSHES) { const p = { x: s0.x + ox, y: s0.y + oy }; if (!clear(p)) continue; pushes++;
    const tr = walk(m, sol, p, ux, uy, PUSH_TICKS); let way = 0; for (let i = PUSH_TICKS - LAST + 1; i < PUSH_TICKS; i++) way += Math.hypot(tr[i][0] - tr[i - 1][0], tr[i][1] - tr[i - 1][1]);
    const back = way - Math.hypot(tr[PUSH_TICKS - 1][0] - tr[PUSH_TICKS - LAST][0], tr[PUSH_TICKS - 1][1] - tr[PUSH_TICKS - LAST][1]); if (back > JITTER) jitters++; worst = Math.max(worst, back); } }
console.log(`${RAW ? 'raw' : 'escape'}: slide along ${slides} long props, mean ${(slid / slides).toFixed(1)} px, stopped under ${STOPPED} px ${stopped}; pushes ${pushes}, back and forth over ${JITTER} px ${jitters}, worst ${worst.toFixed(1)} px`);
