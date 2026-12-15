// node tools/measure/floors_game/endlog_live.mjs [--out frames/critic_floors_game/endlog]
// The journal button of a looks run's end screen in the real page: a looks run started, ended as a win and as an abandon (SIMX.endRun),
// the end screen shot, the button's state read from UI.end, the button clicked with the mouse, and whether the page offers a download.
import fs from 'node:fs';
import path from 'node:path';
import { openLive } from '../game/live.mjs';
const args = process.argv.slice(2), out = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'frames/critic_floors_game/endlog';
fs.mkdirSync(out, { recursive: true });
const G = await openLive();
try {
  for (const how of ['win', 'abandon', 'dead']) {
    const st = await G.ev((how) => { const S = SCENE.state; S.run = SIM.newRun(S, DATA.LOOK_RUN_IDS[0], 7, {}); S.run.test = 1; S.screen = 'play';
      if (how === 'abandon') S.run.log.abandon = 1; SIMX.endRun(S, how === 'win' ? 'win' : 'dead');
      const r = S.result, b = DATA.UI.end(r.log, r.town).find((q) => q.id === 'log'); return { screen: S.screen, log: !!r.log, on: b.on, box: [b.x, b.y, b.w, b.h], test: r.test }; }, how);
    await G.wait(1500);
    const vp = G.page.viewportSize(), k = vp.width / 1920, [x, y, w, h] = st.box;
    let got = null; const wait = G.page.waitForEvent('download', { timeout: 4000 }).then((d) => { got = d.suggestedFilename(); }).catch(() => {});
    await G.page.mouse.move((x + w / 2) * k, (y + h / 2) * k); await G.wait(300); await G.page.mouse.down(); await G.wait(80); await G.page.mouse.up();
    await wait;
    const after = await G.ev(() => ({ logReq: SCENE.state.logReq || 0, hover: SCENE.state.hover, screen: SCENE.state.screen }));
    await G.shot(path.join(out, 'end_' + how + '.png'));
    console.log(how, JSON.stringify(st), 'after click', JSON.stringify(after), 'download', got);
  }
  if (G.errors.length) console.log('page errors: ' + G.errors.slice(0, 5).join(' | '));
} finally { await G.close(); }
