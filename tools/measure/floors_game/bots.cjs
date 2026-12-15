// node tools/measure/floors_game/bots.cjs [--seeds 1-20] [--profiles novice,average,expert,mage] [--out frames/critic_floors_game_r3/bots.json]
// The bot profiles on every look run (DATA.LOOK_RUN_IDS), one run a seed: how each run ends (win, death, stuck, clock), on which floor,
// what killed the hero, the lowest health, potions drunk, seconds per floor, and for a stuck run where and why. The mage profile plays
// the mage class. Run one process at a time (night quiet mode: under nice -n 20).
const path = require('path'), fs = require('fs');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const D = require(path.join(ROOT, 'live/data.js')), { play } = require(path.join(ROOT, 'tools/bot.cjs'));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [a, b] = arg('seeds', '1-20').split('-').map(Number), PROFILES = arg('profiles', 'novice,average,expert,mage').split(',');
const OUT = arg('out', path.join(ROOT, 'frames/critic_floors_game_r3/bots.json'));
const CLASS_OF = { mage: 'mage' };
const rows = [];
for (const mode of D.LOOK_RUN_IDS) for (const profile of PROFILES) for (let seed = a; seed <= b; seed++) {
  const [run] = play({ seed, profile, mode, runs: 1, cls: CLASS_OF[profile] || 'warrior' }), R = run.result;
  rows.push({ mode, profile, seed, how: R.how, floor: R.floor, why: R.why, at: R.at, goal: R.goal, killer: run.killer || null, minhp: +(run.minhp ?? 1).toFixed(2),
    potions: run.hp_potion || 0, floors: (run.floors || []).map((f) => ({ floor: f.floor, time: f.time, foes: f.foes, killed: f.killed, sec: f.sec, secN: f.secN, lvl: f.lvl, minhp: f.minhp })) });
  process.stdout.write(`${mode} ${profile} ${seed}: ${R.how} f${R.floor}${run.killer ? ' by ' + run.killer : ''}${R.why ? ' (' + R.why + ')' : ''}\n`); }
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(rows));
const q = (l, p) => { const s = [...l].sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
for (const mode of D.LOOK_RUN_IDS) for (const profile of PROFILES) { const L = rows.filter((r) => r.mode === mode && r.profile === profile), by = {};
  for (const r of L) by[r.how] = (by[r.how] || 0) + 1;
  const deaths = L.filter((r) => r.how === 'dead'), killers = {}; for (const r of deaths) { const k = (r.killer || '?').split(' ')[0]; killers[k] = (killers[k] || 0) + 1; }
  const t = L.flatMap((r) => r.floors.map((f) => f.time));
  console.log(`${mode} ${profile}: ${JSON.stringify(by)}; deaths by floor ${JSON.stringify(deaths.reduce((o, r) => (o[r.floor] = (o[r.floor] || 0) + 1, o), {}))}; killers ${JSON.stringify(killers)}; min hp median ${q(L.map((r) => r.minhp), 0.5)}; potions median ${q(L.map((r) => r.potions), 0.5)}; floor time median ${q(t, 0.5)} s p90 ${q(t, 0.9)} s`); }
