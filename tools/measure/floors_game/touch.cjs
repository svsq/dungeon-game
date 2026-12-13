// node tools/measure/floors_game/touch.cjs [seed]
// The interaction audit in the sim: on the looks run's floors 1 and 3 every kind of standing prop is struck once (SIM.hitProps at
// its foot, as a swing lands) and walked into; what the blow leaves (the events, whether it still stands and blocks) is listed by kind.
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const SIM = require(path.join(ROOT, 'live/sim.js')), D = require(path.join(ROOT, 'live/data.js'));
const seed = +(process.argv[2] || 3), SWING_R = 40;
const out = {};
for (const f of [1, 3]) {
  const S = SIM.create(); S.run = SIM.newRun(S, 'looks', seed, {}); S.run.test = 1; S.screen = 'play'; if (f > 1) SIM.enterFloor(S, S.run, f);
  const R = S.run, m = R.map, kinds = new Map();
  for (const d of m.decor) if (!d.wall && !kinds.has(d.alt || d.n)) kinds.set(d.alt || d.n, d);
  for (const [n, d] of kinds) { S.ev = []; const was = { solid: d.solid, block: m.block.length };
    S.t += 1; SIM.hitProps(S, R, d.x, d.y + 12, SWING_R, -Math.PI / 2, Math.PI * 2);
    const evs = [...new Set(S.ev.map((e) => e.k + (e.kind ? ':' + e.kind : '')))];
    out[n] = { floor: f, solid: was.solid ? 1 : 0, after: d.solid ? 1 : 0, freed: m.block.length < was.block ? 1 : 0, events: evs.join(',') || 'none' }; }
}
const rows = Object.entries(out).sort((a, b) => a[1].events.localeCompare(b[1].events));
for (const [n, r] of rows) console.log(`${n.padEnd(22)} f${r.floor} solid ${r.solid}→${r.after} ${r.freed ? 'freed' : ''} ${r.events}`);
const dead = rows.filter(([, r]) => r.solid && !/break|summon|secret|snuff/.test(r.events));
console.log(`standing kinds ${rows.filter(([, r]) => r.solid).length}, of them a blow only shakes or does nothing: ${dead.length}`);
