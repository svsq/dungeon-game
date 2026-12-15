// node tools/measure/floors_game/stuckpeek.cjs [seed] [profile] [radius] [look run id]
// The bot plays one look run; if it ends stuck, the map round the hero is printed: . floor, # a prop's blocked cell, ~ deep water,
// D a door (L locked, shut), = a crossing, @ the hero, X the bot's goal, E foes alive, space wall.
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const SIM = require(path.join(ROOT, 'live/sim.js')), D = require(path.join(ROOT, 'live/data.js')), { play } = require(path.join(ROOT, 'tools/bot.cjs'));
const seed = +(process.argv[2] || 5), profile = process.argv[3] || 'average', RAD = +(process.argv[4] || 14), runId = process.argv[5] || D.LOOK_RUN_IDS[0];
let last = null; const step = SIM.step; SIM.step = (S, inp) => { const o = step(S, inp); last = S; return o; };
const [run] = play({ seed, profile, mode: runId, runs: 1 }), res = run.result;
console.log(JSON.stringify({ how: res.how, why: res.why, floor: res.floor, at: res.at, goal: res.goal, near: res.near }));
const R = last.run; if (!R || !R.map) process.exit(0);
const m = R.map, W = m.W, T = D.TILE, h = R.hero, hx = Math.floor(h.x / T), hy = Math.floor(h.y / T), blk = new Set(m.block);
const doors = new Map(); for (const d of m.doors || []) for (const [x, y] of d.cells) doors.set(y * W + x, d);
const cross = new Set((m.crossings || []).flatMap((c) => c.cells)), foes = new Set(R.en.filter((e) => e.deadT < 0).map((e) => Math.floor(e.y / T) * W + Math.floor(e.x / T)));
const g = res.goal ? res.goal.slice(-2).map(Number) : [];
console.log('hero', hx, hy, 'hp', Math.round(h.hp), 'doors near', (m.doors || []).filter((d) => d.cells.some(([x, y]) => Math.abs(x - hx) < RAD && Math.abs(y - hy) < RAD)).map((d) => JSON.stringify({ c: d.cells[0], open: d.open, lock: d.lock, kind: d.kind })).join(' '));
for (let y = hy - RAD; y <= hy + RAD; y++) { let s = String(y).padStart(3) + ' ';
  for (let x = hx - RAD * 2; x <= hx + RAD * 2; x++) { const k = y * W + x, c = x < 0 || x >= W ? undefined : m.cells[k];
    s += x === hx && y === hy ? '@' : x === g[0] && y === g[1] ? 'X' : foes.has(k) ? 'E' : doors.has(k) ? (doors.get(k).open ? 'd' : 'D') : cross.has(k) ? '=' : c === 1 ? (blk.has(k) ? '#' : '.') : c === 6 ? '~' : c === undefined ? ' ' : c === 0 ? ' ' : String(c % 10); }
  console.log(s); }
console.log('run seed', R.seed, 'look', m.look, 'room', JSON.stringify((({ id, type, plan, x, y, w, h }) => ({ id, type, plan, x, y, w, h }))(m.rooms[require(path.join(ROOT, 'live/dungeon.js')).roomAt(m, h.x, h.y)] || {})));
for (const d of m.decor) if (!d.wall && Math.abs(d.x / T - hx) < 5 && Math.abs(d.y / T - hy) < 4) console.log(' ', d.alt || d.n, (d.x / T).toFixed(1), (d.y / T).toFixed(1), d.solid ? 'solid' : '', d.broken ? 'broken' : '');
