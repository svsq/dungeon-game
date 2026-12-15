// node tools/measure/floors_game/endlog.cjs [seed] [profile] [look run id]
// The bot plays one look run; at the run's end the script reads what the end screen gets: the screen, S.result.log, the journal
// button's state (UI.end) and, after the bot's next steps, whether the result and its log are still there when the screen is drawn.
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const SIM = require(path.join(ROOT, 'live/sim.js')), D = require(path.join(ROOT, 'live/data.js')), { play } = require(path.join(ROOT, 'tools/bot.cjs'));
const seed = +(process.argv[2] || 1), profile = process.argv[3] || 'average', runId = process.argv[4] || D.LOOK_RUN_IDS[0];
const seen = []; let last = null;
const step = SIM.step; SIM.step = (S, inp) => { const was = S.screen, out = step(S, inp);
  if (S.screen !== was) { const r = S.result, b = r ? D.UI.end(r.log, r.town).find((q) => q.id === 'log') : null;
    seen.push({ from: was, to: S.screen, result: !!r, how: r && r.how, test: r && r.test, log: !!(r && r.log), logBtn: b ? b.on : null, run: !!S.run, mode: r && r.mode }); }
  last = S; return out; };
const [run] = play({ seed, profile, mode: runId, runs: 1 });
console.log('bot result', JSON.stringify({ how: run.result.how, floor: run.result.floor }));
for (const s of seen.slice(-8)) console.log(JSON.stringify(s));
