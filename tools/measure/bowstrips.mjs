// side-by-side strips of the archer's bow holds: each named transition rendered once per hold (A: the bow passes from hand to hand on
// a shot, B: SCENE.BOW_HELD.far, kept in the far hand from rest on), A_<name>.png and B_<name>.png, plus compare.png with A over B per name
//   node tools/measure/bowstrips.mjs [--names a,b] [--n 16] [--from 0] [--to 30] [--box 180] [--zoom 2] [--out frames/review/bow]
import fs from 'node:fs';
import path from 'node:path';
import { openGame } from '../gamepage.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const NAMES = opt('names', 'hero_archer_shoot_r,hero_archer_shoot_l,hero_archer_shoot_ul,hero_archer_shoot_d,hero_archer_shoot_turn,hero_archer_turn').split(',');
const N = +opt('n', 16), F0 = +opt('from', 0), F1 = +opt('to', 30), BOX = +opt('box', 180), ZOOM = +opt('zoom', 2), out = opt('out', 'frames/review/bow');
const HOLDS = [['A', false], ['B', true]], LABEL = 22;
fs.mkdirSync(out, { recursive: true });
const save = (f, url) => fs.writeFileSync(path.join(out, f), Buffer.from(url.split(',')[1], 'base64'));

const G = await openGame();
try {
  await G.page.evaluate((names) => { window.__Q = SCENE.QA((n) => names.includes(n)); }, NAMES);
  for (const name of NAMES) for (const [tag, far] of HOLDS) {
    const url = await G.page.evaluate(([name, far, N, F0, F1, BOX, Z, LABEL, tag]) => {
      const list = (__Q.transitions || {})[name]; if (!list) return null;
      const id = __Q.subject[name] || 'hero', last = Math.min(list.length - 1, F1), cv = document.createElement('canvas'), g = cv.getContext('2d');
      cv.width = N * BOX * Z; cv.height = BOX * Z + LABEL; g.fillStyle = '#222'; g.fillRect(0, 0, cv.width, cv.height); g.imageSmoothingEnabled = false;
      SCENE.BOW_HELD.far = far;
      try {
        for (let i = 0; i < N; i++) { const f = Math.round(F0 + (i * (last - F0)) / Math.max(1, N - 1)), st = list[f]; LIB.TRACE = {}; SCENE.state = st; SCENE.render(st.t + 0.01);
          const j = LIB.TRACE[id], c = j && j.ground ? j.ground : [960, 540];
          g.drawImage(document.getElementById('c'), c[0] - BOX / 2, c[1] - BOX * 0.7, BOX, BOX, i * BOX * Z, LABEL, BOX * Z, BOX * Z);
          g.fillStyle = '#ddd'; g.font = '14px monospace'; g.fillText((i ? '' : tag + ' ' + name + '  ') + 'f' + f, i * BOX * Z + 4, 16); }
      } finally { SCENE.BOW_HELD.far = false; }
      return cv.toDataURL('image/png'); }, [name, far, N, F0, F1, BOX, ZOOM, LABEL, tag]);
    if (!url) { console.log('no transition', name); continue; }
    save(`${tag}_${name}.png`, url); console.log(tag, name);
  }
  const files = NAMES.flatMap((n) => HOLDS.map(([t]) => `${t}_${n}.png`)).filter((f) => fs.existsSync(path.join(out, f)));
  const sheet = await G.page.evaluate(async (pngs) => { const imgs = await Promise.all(pngs.map((b64) => new Promise((ok) => { const im = new Image(); im.onload = () => ok(im); im.src = 'data:image/png;base64,' + b64; })));
    const cv = document.createElement('canvas'), gap = 8; cv.width = Math.max(...imgs.map((i) => i.width)); cv.height = imgs.reduce((h, i, k) => h + i.height + (k % 2 ? gap * 2 : 0), 0);
    const g = cv.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, cv.width, cv.height); let y = 0; imgs.forEach((im, k) => { g.drawImage(im, 0, y); y += im.height + (k % 2 ? gap * 2 : 0); });
    return cv.toDataURL('image/png'); }, files.map((f) => fs.readFileSync(path.join(out, f)).toString('base64')));
  save('compare.png', sheet); console.log('compare', files.length / 2, 'pairs');
  if (G.errors.length) console.log('errors:', G.errors.slice(0, 5).join(' | '));
} finally { await G.close(); }
