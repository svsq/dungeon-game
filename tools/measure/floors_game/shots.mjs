// node tools/measure/floors_game/shots.mjs [--out frames/critic_floors_game/shots] [--seen 0|1] spec...
// spec: name:seed:floor:tx:ty — the look run laying that floor of the sequence (red brick 1–2, glacier 3–4), of that seed, in the real page (its own loop), the hero set on cell
// (tx, ty), the floor shown whole when --seen 1 (else the fog as the hero would have it), one full-size frame each after the camera settles.
import fs from 'node:fs';
import path from 'node:path';
import { openLive } from '../game/live.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const out = opt('out', 'frames/critic_floors_game/shots'), seen = opt('seen', '0') === '1';
const specs = args.filter((a, i) => !a.startsWith('--') && !args[i - 1]?.startsWith('--'));
// the camera's ease after a jump, wall-clock ms
const SETTLE_MS = +opt("settle", 6000);
fs.mkdirSync(out, { recursive: true });
const G = await openLive();
try {
  for (const spec of specs) {
    const [name, seed, floor, tx, ty] = spec.split(':'); const s = +seed, f = +floor;
    const info = await G.ev(({ s, f, tx, ty, seen }) => {
      const S = SCENE.state, at = DATA.lookFloorAt(f); S.run = SIM.newRun(S, at.mode, s, {}); S.run.test = 1; S.screen = 'play';
      if (at.floor > 1) SIM.enterFloor(S, S.run, at.floor);
      const R = S.run, h = R.hero, T = DATA.TILE; h.x = (tx + 0.5) * T; h.y = (ty + 0.5) * T; h.fx = h.fy = null;
      for (const e of R.en) if (Math.hypot(e.x - h.x, e.y - h.y) < 900) e.st = 'idle';
      if (seen) R.seen.fill(1);
      return { floor: R.floor, look: R.map.look, W: R.map.W, H: R.map.H };
    }, { s, f, tx: +tx, ty: +ty, seen });
    await G.wait(SETTLE_MS);
    await G.ev(() => { const R = SCENE.state.run; for (const e of R.en) e.hp = e.max; });
    await G.shot(path.join(out, name + '.png'));
    console.log(name, JSON.stringify(info));
  }
  if (G.errors.length) console.log('page errors: ' + G.errors.slice(0, 5).join(' | '));
} finally { await G.close(); }
