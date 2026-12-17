// node tools/measure/shots/qashots.mjs NAME[,NAME…] --out DIR — the named SCENE.QA() states rendered as qa.mjs draws them, each saved
// as DIR/NAME.png; only those states are built
import fs from 'node:fs';
import path from 'node:path';
import { openQaPage } from '../../lib/qapage.mjs';
const args = process.argv.slice(2), names = args[0].split(','), out = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'frames/qashots';
fs.mkdirSync(out, { recursive: true });
const { page, errors, close } = await openQaPage();
try {
  const shots = await page.evaluate((names) => { const qa = SCENE.QA((n) => names.includes(n)), c = document.getElementById('c');
    return qa.states.map(([n, S0]) => { const S = structuredClone(S0); SCENE.state = S; SCENE.render(S.t + 0.01); return [n, c.toDataURL(), S.run && [S.run.map.seed, S.run.floor, S.run.cam.map(Math.round)]]; }); }, names);
  for (const [n, url, at] of shots) { fs.writeFileSync(path.join(out, n + '.png'), Buffer.from(url.split(',')[1], 'base64')); console.log(n, JSON.stringify(at)); }
  for (const n of names) if (!shots.some(([q]) => q === n)) console.log('missing', n);
} finally { await close(); }
if (errors.length) console.log(errors.join('\n'));
