// The looks run's crossings over water, floor by floor: how many a floor, of which kind and look, whether both ends of each land on
// walked floor that leads on (not a sliver under a wall), whether a bridge and a ford meet into one crossing, and the ford's stones a
// cell. Usage: node tools/measure/floors_crossings/crossings.cjs [seeds 1-40] [--list]
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const { genFloor, bridgeLands } = require(path.join(ROOT, 'live/dungeon.js'));
const D = require(path.join(ROOT, 'live/data.js'));
const arg = process.argv.slice(2), range = (arg.find((a) => /^\d+-\d+$/.test(a)) || '1-40').split('-').map(Number), list = arg.includes('--list');
const FLOORS = [1, 2, 3, 4], WALKED = new Set([1, 5]), LEADS_ON = 12;
const stat = {};
for (let sd = range[0]; sd <= range[1]; sd++) for (const f of FLOORS) {
  const t0 = Date.now(), m = genFloor((sd * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed: sd, from: 1, town: 0 }), W = m.W, wet = new Set(m.water);
  const S = (stat[m.look] = stat[m.look] || { floors: 0, crossings: 0, kinds: {}, deadEnds: 0, joined: 0, wide: 0, none: 0, water: 0, ms: 0 });
  S.floors++; S.ms += Date.now() - t0; S.water += m.water.length + m.cells.filter((c) => c === 6).length;
  const real = m.crossings.filter((c) => !c.rift && !c.chasm && c.kind !== 'neck');
  S.crossings += real.length; if (!real.length) S.none++;
  const all = new Set(real.flatMap((c) => c.cells));
  for (const c of real) {
    const dry = new Set(real.filter((o) => o.kind === 'bridge' || o.kind === 'ford').flatMap((o) => o.cells));
    const key = c.kind + (c.look ? '/' + c.look : '') + (c.kind === 'bridge' && !bridgeLands(m, c, wet, dry) ? '/on stones' : ''); S.kinds[key] = (S.kinds[key] || 0) + 1;
    const own = new Set(c.cells), hor = c.axis === 'x', U = (k) => (hor ? k % W : Math.floor(k / W)), V = (k) => (hor ? Math.floor(k / W) : k % W);
    const us = c.cells.map(U), vs = c.cells.map(V), u0 = Math.min(...us), u1 = Math.max(...us), at = (u, v) => (hor ? v * W + u : u * W + v);
    const lanes = [...new Set(vs)];
    // the floor walked off one end, crossing cells and deep water left out: how many cells it leads to, and how many of them dry
    const leads = (u) => { const start = lanes.map((v) => at(u, v)).filter((k) => WALKED.has(m.cells[k]) && !all.has(k)); const seen = new Set(start), q = start.slice();
      for (let i = 0; i < q.length && q.length < 400; i++) for (const d of [1, -1, W, -W]) { const n = q[i] + d; if (!seen.has(n) && WALKED.has(m.cells[n]) && !all.has(n)) { seen.add(n); q.push(n); } }
      return { n: q.length, dry: q.filter((k) => !wet.has(k)).length }; };
    const a = leads(u0 - 1), b = leads(u1 + 1), dead = Math.min(a.dry, b.dry) < LEADS_ON;
    if (dead) S.deadEnds++;
    const touches = real.some((o) => o !== c && o.kind !== c.kind && o.cells.some((k) => [1, -1, W, -W].some((d) => own.has(k + d))));
    if (touches) S.joined++;
    if (lanes.length > 2) S.wide++;
    if (list) console.log(`${m.look} ${sd}/${f} ${key} axis ${c.axis} len ${u1 - u0 + 1} lanes ${lanes.length} cells ${c.cells.length} ends ${a.n}/${a.dry} ${b.n}/${b.dry}${dead ? ' DEAD' : ''}${touches ? ' JOINED' : ''} at ${c.cells[0] % W},${Math.floor(c.cells[0] / W)}`);
  }
}
for (const [look, S] of Object.entries(stat)) console.log(`${look}: ${S.floors} floors, ${(S.crossings / S.floors).toFixed(2)} crossings a floor, kinds ${JSON.stringify(S.kinds)}, dead ends ${S.deadEnds}, bridge+ford joined ${S.joined}, wider than 2 lanes ${S.wide}, floors with none ${S.none}, water ${(S.water / S.floors).toFixed(0)} cells a floor, ${(S.ms / S.floors).toFixed(0)} ms a floor`);
