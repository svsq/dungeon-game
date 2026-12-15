// node tools/botlookscheck.cjs [--seeds 1,2,3] [--profile average] [--cls warrior] [--floors-limit 4]
// The bot on the floors of every look run (DATA.LOOK_RUN_IDS, the test runs): plays each run once a seed and says, for every floor, which terrain
// details the generator laid (tools/lib/looksterrain.cjs: crossings, water sources, shaped rooms, set-piece halls, doors) and which of
// them its steps met. Fails (exit 2) on a run that ends stuck or by the clock, on a detail the bot's side does not know
// (HOW_THE_BOT_MEETS), and on a floor the run began that it never left alive without dying there. Balance (deaths, HP) is not judged.
const SIM = require('../live/sim.js'), D = require('../live/data.js'), { play } = require('./bot.cjs'), { HOW_THE_BOT_MEETS, detailsOf, unknownKeys } = require('./lib/looksterrain.cjs');
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const seeds = arg('seeds', '1,2,3').split(',').map(Number), profile = arg('profile', 'average'), cls = arg('cls', 'warrior');
const ENDS_WELL = new Set(['win', 'dead']);

// the steps of every run, watched: which cells of each floor's details the hero stood in
const floorsSeen = new Map();
const watched = (run) => { const R = run.run; if (!R || !R.map) return; const m = R.map;
  if (!floorsSeen.has(m)) { const details = detailsOf(m), index = new Map();
    details.forEach((d, i) => { d.met = 0; for (const k of d.cells) (index.get(k) || index.set(k, []).get(k)).push(i); });
    floorsSeen.set(m, { floor: R.floor, details, index, seed: R.seed }); }
  const f = floorsSeen.get(m), h = R.hero, k = Math.floor(h.y / D.TILE) * m.W + Math.floor(h.x / D.TILE);
  for (const i of f.index.get(k) || []) f.details[i].met = 1; };
const step = SIM.step; SIM.step = (S, inp) => { const out = step(S, inp); watched(S); return out; };

const failures = [], met = {}, laid = {};
for (const mode of D.LOOK_RUN_IDS) for (const seed of seeds) {
  floorsSeen.clear();
  const [run] = play({ seed, profile, cls, mode, runs: 1 }), R = run.result;
  const floors = [...floorsSeen.values()].sort((a, b) => a.floor - b.floor);
  console.log(`${mode} seed ${seed}: ${R.how} f${R.floor}${R.why ? ` (${R.why} at ${R.at} goal ${R.goal} by ${(R.near || []).join(' ')})` : ''}`);
  if (!ENDS_WELL.has(R.how)) failures.push(`${mode} seed ${seed}: the run ended ${R.how}${R.why ? ' (' + R.why + ')' : ''} on floor ${R.floor}`);
  for (const f of floors) {
    const byKey = {}; for (const d of f.details) { const q = byKey[d.key] = byKey[d.key] || [0, 0]; q[0] += d.met; q[1]++; laid[d.key] = (laid[d.key] || 0) + 1; met[d.key] = (met[d.key] || 0) + d.met; }
    console.log(`  floor ${f.floor}: ` + Object.entries(byKey).filter(([k]) => !k.startsWith('room:') && !k.startsWith('secret:')).map(([k, [a, b]]) => `${k.replace('crossing:', 'x:')} ${a}/${b}`).join(', '));
    for (const key of unknownKeys(f.details)) failures.push(`${mode} seed ${seed} floor ${f.floor}: the bot's side does not know «${key}»`); }
  const reached = new Set(floors.map((f) => f.floor)); if (ENDS_WELL.has(R.how) && R.how === 'win') for (let f = 1; f <= D.RUNS[mode].floors; f++) if (!reached.has(f)) failures.push(`${mode} seed ${seed}: floor ${f} never entered`);
}
const unmet = Object.keys(laid).filter((k) => !met[k] && !k.startsWith('secret:') && !k.startsWith('room:'));
console.log('never met by any run: ' + (unmet.join(', ') || 'none'));
console.log(failures.length ? failures.join('\n') : `botlookscheck: ok (${seeds.length} runs, ${Object.keys(HOW_THE_BOT_MEETS).length} kinds known)`);
if (failures.length) process.exitCode = 2;
