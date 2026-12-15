// node tools/measure/floors_game/breaklive.mjs [--out frames/critic_floors_game_r2/break] [--seed 7]
// The look's breakable props in the real page: the look runs (floors 1 and 3 of the sequence, red brick 1–2, glacier 3–4), the hero set under the nearest breakable of each kind,
// struck with mouse clicks toward it as a player would; before/after frames, the prop's state and the events of the blows.
import fs from 'node:fs';
import path from 'node:path';
import { openLive } from '../game/live.mjs';
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const out = opt('out', 'frames/critic_floors_game_r2/break'), seed = +opt('seed', 7);
// rows under the prop the hero stands on, clicks and the wall-clock gap between them
const BELOW = 1.3, CLICKS = 4, GAP_MS = 450, SETTLE_MS = 3000;
fs.mkdirSync(out, { recursive: true });
const G = await openLive();
try {
  for (const f of [1, 3]) {
    const kinds = await G.ev(({ seed, f }) => { const S = SCENE.state, at = DATA.lookFloorAt(f); S.run = SIM.newRun(S, at.mode, seed, {}); S.run.test = 1; S.screen = 'play'; if (at.floor > 1) SIM.enterFloor(S, S.run, at.floor);
      const m = S.run.map, B = DATA.FLOOR_LOOKS[m.look].breaks, seen = {}; m.decor.forEach((d, i) => { if (!d.wall && B[d.n] && !(d.n in seen)) seen[d.n] = i; }); for (const e of S.run.en) e.hp = 0, e.deadT = 0; return seen; }, { seed, f });
    for (const [n, i] of Object.entries(kinds).slice(0, 3)) {
      const at = await G.ev(({ i, BELOW }) => { const R = SCENE.state.run, d = R.map.decor[i], h = R.hero, T = DATA.TILE; h.x = d.x; h.y = d.y + BELOW * T; h.fx = h.fy = null; R.seen && R.seen.fill(1); return { x: d.x, y: d.y }; }, { i, BELOW });
      await G.wait(SETTLE_MS); await G.shot(path.join(out, `f${f}_${n}_before.png`));
      const vp = G.page.viewportSize(); let evs = [];
      for (let c = 0; c < CLICKS; c++) { await G.page.mouse.move(vp.width / 2, vp.height / 2 - 70); await G.page.mouse.down(); await G.wait(60); await G.page.mouse.up(); await G.wait(GAP_MS);
        evs = evs.concat(await G.ev(() => (SCENE.state.ev || []).filter((e) => ['prop', 'break', 'drop', 'gold', 'swing'].includes(e.k)).map((e) => e.k + (e.kind ? ':' + e.kind : '')))); }
      const st = await G.ev((i) => { const d = SCENE.state.run.map.decor[i]; return { broken: !!d.broken, solid: !!d.solid, drops: SCENE.state.run.drops.length }; }, i);
      await G.shot(path.join(out, `f${f}_${n}_after.png`));
      console.log(`f${f} ${n}`, JSON.stringify(st), [...new Set(evs)].join(','));
    }
  }
  if (G.errors.length) console.log('page errors: ' + G.errors.slice(0, 5).join(' | '));
} finally { await G.close(); }
