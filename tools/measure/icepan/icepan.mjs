// node tools/measure/icepan/icepan.mjs [state] [--axis x|y] [--steps N] [--out dir] — a look's water state rendered with the camera
// stepped one art pixel at a time: the world under the water's cells compared frame to frame in world place, so anything that jumps
// as the camera moves (an edge, a lip, a glint) shows as pixels that change
import fs from 'node:fs';
import path from 'node:path';
import { openQaPage } from '../../lib/qapage.mjs';
const args = process.argv.slice(2), opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
const walk = args.includes('--walk'), name = args[0] && !args[0].startsWith('--') ? args[0] : 'glacier_leak', axis = opt('--axis', 'x'), steps = +opt('--steps', 16), out = opt('--out', 'frames/icepan');
fs.mkdirSync(out, { recursive: true });
const { page, errors, close } = await openQaPage();
try {
  const r = await page.evaluate(async ({ name, axis, steps, walk, nowater }) => {
    window.NOWATER = nowater; const qa = SCENE.QA((n) => n === name), S0 = qa.states.find(([n]) => n === name)[1], R0 = S0.run, m = R0.map, TILE = DATA.TILE, Z = R0.zoom || DATA.ZOOM || 1;
    const wet = SIM.Q.waterSet(m); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    const view = [R0.cam[0], R0.cam[1], R0.cam[0] + 1920 / Z, R0.cam[1] + 1080 / Z];
    for (const k of wet) { const x = (k % m.W) * TILE, y = Math.floor(k / m.W) * TILE; if (x < view[0] + 80 || y < view[1] + 80 || x > view[2] - 120 || y > view[3] - 120) continue; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x + TILE); y1 = Math.max(y1, y + TILE); }
    const box = [x0 - TILE, y0 - TILE, x1 + TILE, y1 + TILE], c = document.getElementById('c'), frames = [];
    const g = document.createElement('canvas'); g.width = 1920; g.height = 1080; const gx = g.getContext('2d');
    for (let i = 0; i < steps; i++) { const S = structuredClone(S0), R = S.run; const dx = axis === 'x' ? 2 * i : 0, dy = axis === 'y' ? 2 * i : 0; R.cam = [Math.round(R0.cam[0] / 2) * 2 + dx, Math.round(R0.cam[1] / 2) * 2 + dy]; if (walk) { R.hero.x += dx; R.hero.y += dy; }
      window.NOW = !!window.NOWATER; SCENE.state = S; SCENE.render(S.t + 0.01); gx.clearRect(0, 0, 1920, 1080); gx.drawImage(c, 0, 0); const d = gx.getImageData(0, 0, 1920, 1080).data;
      const px = []; for (let y = box[1]; y < box[3]; y += 2) for (let x = box[0]; x < box[2]; x += 2) { const X = Math.round((x + 1 - R.cam[0]) * Z), Y = Math.round((y + 1 - R.cam[1]) * Z), o = (Y * 1920 + X) * 4; px.push(X >= 0 && Y >= 0 && X < 1920 && Y < 1080 ? (d[o] << 16) | (d[o + 1] << 8) | d[o + 2] : -1); }
      frames.push(px); if (i < 10) (window.__shots = window.__shots || [])[i] = c.toDataURL(); }
    const W = (box[2] - box[0]) / 2, diffs = [];
    for (let i = 1; i < frames.length; i++) { let n = 0, big = 0; const at = []; for (let j = 0; j < frames[i].length; j++) { const a = frames[i - 1][j], b = frames[i][j]; if (a < 0 || b < 0) continue; const wx = box[0] + (j % W) * 2, wy = box[1] + Math.floor(j / W) * 2, hx = R0.hero.x + (axis === 'x' && walk ? 2 * i : 0), hy = R0.hero.y + (axis === 'y' && walk ? 2 * i : 0); if (Math.abs(wx - hx) < 60 + 2 * steps && wy > hy - 110 - 2 * steps && wy < hy + 30) continue;
      const dl = Math.max(Math.abs((a >> 16) - (b >> 16)), Math.abs(((a >> 8) & 255) - ((b >> 8) & 255)), Math.abs((a & 255) - (b & 255))); if (dl > 24) { n++; if (at.length < 12) at.push([box[0] + (j % W) * 2, box[1] + Math.floor(j / W) * 2, dl]); } }
      diffs.push({ step: i, changed: n, at }); }
    return { box, Z, cam: R0.cam, hero: [R0.hero.x, R0.hero.y], seed: m.seed, floor: R0.floor, diffs, shots: window.__shots };
  }, { name, axis, steps, walk, nowater: args.includes('--nowater') });
  r.shots.forEach((u, i) => fs.writeFileSync(path.join(out, `${name}_${axis}_${i}.png`), Buffer.from(u.split(',')[1], 'base64'))); delete r.shots;
  console.log(JSON.stringify({ hero: r.hero, box: r.box, Z: r.Z, cam: r.cam, seed: r.seed, floor: r.floor }));
  for (const d of r.diffs) console.log(`step ${d.step}: ${d.changed} art px jumped`, JSON.stringify(d.at.slice(0, 6)));
} finally { await close(); }
if (errors.length) console.log(errors.join('\n'));
