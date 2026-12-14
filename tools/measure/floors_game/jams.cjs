// node tools/measure/floors_game/jams.cjs [--seeds 1-40] [--step 4] [--raw]
// Spots of the looks run's floors where the hero, set down by a charge, dash or knock-back (moves that check walls and the path
// map's cells but not the props' bodies), stays caught inside prop bodies: the sim's shove out of the props (SIMX.shove against
// SIMX.solids) is run SHOVES times and the hero is still inside one. Sampled on a grid round every solid prop; seams between two
// prop rows narrower than the hero's feet are what it finds (seed 5 bot: the charge into a dining hall, table over bench).
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
require(path.join(ROOT, 'live/sim.js'));
const SX = globalThis.SIMX, DG = require(path.join(ROOT, 'live/dungeon.js')), D = require(path.join(ROOT, 'live/data.js'));
const TILE = D.TILE, arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [a, b] = arg('seeds', '1-40').split('-').map(Number), STEP = +arg('step', 4), HERO_R = SX.K.R, SHOVES = 120, NEAR = 64, WALK_TICKS = 120, ESCAPED = 20, WALK_V = SX.K.RUN;
const per = { redbrick: [], glacier: [] }, byPair = {}, cases = [];
// the hero's own way out (SIMX.propEscape after the shove in the play step), where the sim has one; --raw leaves it out
const ESCAPE = !process.argv.includes('--raw') && SX.propEscape;
for (let seed = a; seed <= b; seed++) for (const f of [1, 2, 3, 4]) {
  const m = DG.genFloor((seed * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed: seed, from: 1, town: 0 });
  const sol = SX.solids({ chests: [], pots: [], shrines: [], captives: {}, map: m }).filter((s) => s.tight && s.jamb === undefined);
  const owner = (s) => { const d = m.decor.find((o) => (o.solid || o.role === 'bench') && o.y === s.y && Math.abs(s.x - o.x) <= (o.span || 0) * TILE + 1); return d ? d.alt || d.n : 'torch'; };
  const seen = new Set(); let jams = 0;
  for (const s0 of sol) for (let y = s0.y - 40; y <= s0.y + 40; y += STEP) for (let x = s0.x - 40; x <= s0.x + 40; x += STEP) {
    const key = Math.round(x / STEP) + ',' + Math.round(y / STEP); if (seen.has(key)) continue; seen.add(key);
    if (SX.boxHit(m, x, y, HERO_R, undefined, true)) continue;
    const near = sol.filter((s) => Math.abs(s.x - x) < NEAR && Math.abs(s.y - y) < NEAR); if (!near.some((s) => SX.inSolid(x, y, HERO_R, s))) continue;
    const o = { x, y }; for (let i = 0; i < SHOVES; i++) SX.shove(m, o, HERO_R, false, near);
    const still = near.filter((s) => SX.inSolid(o.x, o.y, HERO_R, s)); if (!still.length) continue;
    // the player's way out: walk any of eight ways for a second, the sim's step (move, then the shove) each tick
    const free = [...Array(8).keys()].some((i) => { const p = { x: o.x, y: o.y }, ux = Math.cos(i * Math.PI / 4), uy = Math.sin(i * Math.PI / 4);
      for (let t = 0; t < WALK_TICKS; t++) { const from = { x: p.x, y: p.y }; SX.move(m, p, ux * WALK_V * SX.DT, uy * WALK_V * SX.DT, HERO_R); SX.shove(m, p, HERO_R, false, near);
        if (ESCAPE) { const x0 = p.x, y0 = p.y; ESCAPE(p, HERO_R, near, (px, py) => !SX.boxHit(m, px, py, HERO_R, undefined, true) && SX.losClear(m, x0, y0, px, py), from); } }
      // (with the sim's escape, a walk ends free unless it is still trapped by the sim's own measure: a body at rest against a row may touch it)
      return ESCAPE ? !SX.trappedInProps(p.x, p.y, HERO_R, near, (px, py) => !SX.boxHit(m, px, py, HERO_R, undefined, true)) : Math.hypot(p.x - o.x, p.y - o.y) > ESCAPED && !near.some((s) => SX.inSolid(p.x, p.y, HERO_R, s)); });
    if (free) continue;
    const cell = Math.floor(o.y / TILE) * m.W + Math.floor(o.x / TILE); if (seen.has('c' + cell)) continue; seen.add('c' + cell); jams++;
    const pair = [...new Set(still.map(owner))].sort().join('+'); byPair[pair] = (byPair[pair] || 0) + 1;
    if (cases.length < 15) cases.push(`s${seed}f${f} at (${(o.x / TILE).toFixed(2)},${(o.y / TILE).toFixed(2)}) caught by ${pair}`); }
  per[m.look].push(jams); }
const q = (l, p) => { const s = [...l].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
for (const [look, l] of Object.entries(per)) console.log(`${look}: jam cells a floor median ${q(l, 0.5)} p90 ${q(l, 0.9)} max ${Math.max(...l)}; floors with any ${l.filter((v) => v).length}/${l.length}`);
console.log('caught by: ' + Object.entries(byPair).sort((x, y) => y[1] - x[1]).slice(0, 15).map(([k, v]) => `${k}:${v}`).join(' '));
for (const c of cases) console.log('  ' + c);
