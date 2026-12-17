// node tools/measure/floors_game/iceslide.mjs [--out frames/critic_floors_game_r4/ice] [--seed 5] [--floor 3] [--from 30,37] [--ice 24,37] [--dry 30,39]
// The glacier's ice in the real page as a player meets it: the hero walks left with the arrow key, the key is let go over the ice and,
// for a control, over dry floor one row off; how far the hero slides after the key is up (px, and over how long), with frames at the
// release and a beat later, so the slide and the ice under it can be judged by eye.
import fs from 'node:fs';
import path from 'node:path';
import { openLive } from '../game/live.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const out = opt('out', 'frames/critic_floors_game_r4/ice'), seed = +opt('seed', 5), floor = +opt('floor', 3);
const pair = (s) => s.split(',').map(Number), [fx, fy] = pair(opt('from', '30,37')), [ix, iy] = pair(opt('ice', '24,37')), [, dy] = pair(opt('dry', '30,39'));
// the slide is followed this long after the key is up, wall-clock ms, polled this often
const FOLLOW_MS = 1500, POLL_MS = 25;
fs.mkdirSync(out, { recursive: true });
const G = await openLive();
try {
  const run = async (name, row) => {
    await G.ev(({ seed, floor, fx, row }) => {
      const S = SCENE.state, at = DATA.lookFloorAt(floor); S.run = SIM.newRun(S, at.mode, seed, {}); S.run.test = 1; S.screen = 'play';
      if (at.floor > 1) SIM.enterFloor(S, S.run, at.floor);
      const R = S.run, h = R.hero, T = DATA.TILE; h.x = (fx + 0.5) * T; h.y = (row + 0.5) * T; h.fx = h.fy = null; R.en.length = 0;
    }, { seed, floor, fx, row });
    await G.wait(2500);
    const T = 32, target = (ix + 0.5) * T, xs = [];
    await G.page.keyboard.down('ArrowLeft');
    for (let i = 0; i < 200; i++) { const x = await G.ev(() => SCENE.state.run.hero.x); if (x <= target) break; await G.wait(POLL_MS); }
    await G.page.keyboard.up('ArrowLeft');
    const t0 = Date.now(), x0 = await G.ev(() => SCENE.state.run.hero.x);
    await G.shot(path.join(out, name + '_release.png'));
    let last = x0, still = null;
    while (Date.now() - t0 < FOLLOW_MS) { const x = await G.ev(() => SCENE.state.run.hero.x); xs.push(x); if (Math.abs(x - last) > 0.2) still = Date.now() - t0; last = x; await G.wait(POLL_MS); if (xs.length === 10) await G.shot(path.join(out, name + '_slide.png')); }
    const onIce = await G.ev(({ ix }) => { const R = SCENE.state.run, m = R.map, T = DATA.TILE; const k = Math.floor(R.hero.y / T) * m.W + Math.floor(R.hero.x / T); return (m.water || []).includes(k); }, { ix });
    console.log(name, JSON.stringify({ releaseX: +x0.toFixed(1), slidPx: +(x0 - last).toFixed(1), movingForMs: still, endsOnIce: onIce, endCell: Math.floor(last / T) }));
  };
  await run('ice', iy);
  await run('dry', dy);
  if (G.errors.length) console.log('page errors: ' + G.errors.slice(0, 5).join(' | '));
} finally { await G.close(); }
