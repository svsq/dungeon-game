// node tools/lootvis.mjs [--mode campaign|cave|magma|looks] (looks: every look run of DATA.LOOK_RUN_IDS) [--out frames/lootvis] — every item of loot lying on the floor must be seen. On several floors of a few
// campaigns, every secret is opened and every chest emptied; once the items settle, each one is rendered with and without its sprite (its light
// kept) and the change in a box around it is measured. A prop drawn over it, or a dark tinted room it vanishes into, shows as a small change.
// Writes a crop of each failure. Exit 2 when an item changes its box by less than MIN.
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { createRequire } from 'node:module';
const skill = path.join(os.homedir(), '.claude/skills/ref2game/scripts');
const { chromium } = createRequire(path.join(skill, 'qa.mjs'))(path.join(skill, 'node_modules/playwright'));
const args = process.argv.slice(2), out = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'frames/lootvis';
const mode = args.includes('--mode') ? args[args.indexOf('--mode') + 1] : 'campaign';
const MIN = 20000;   // summed RGB change in the 60×60 box: a clearly drawn item gives 40k and more, the hidden ones measured 0–18k
fs.mkdirSync(out, { recursive: true });
const root = process.cwd(), types = { '.html': 'text/html', '.js': 'text/javascript', '.png': 'image/png', '.json': 'application/json' };
const srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  fs.stat(f, (e) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': types[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); }); });
await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const browser = await chromium.launch({ args: ['--use-angle=' + (process.platform === 'darwin' ? 'metal' : 'default'), '--enable-gpu', '--ignore-gpu-blocklist'] });
const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
const errors = []; p.on('pageerror', (e) => errors.push(e.message));
await p.goto(`http://127.0.0.1:${srv.address().port}/live/index.html?render=1`);
await p.waitForFunction(() => window.__ready, null, { timeout: 30000 });
const res = await p.evaluate(({ MIN, mode }) => {
  const out = [], Z = DATA.ZOOM, cv = document.getElementById('c'), g = document.createElement('canvas'); g.width = 1920; g.height = 1080;
  const gx = g.getContext('2d', { willReadFrequently: true });
  const grab = (S, x, y) => { SCENE.state = S; SCENE.render(S.t + 0.01); gx.drawImage(cv, 0, 0); const X = Math.round((x - S.run.cam[0]) * Z), Y = Math.round((y - S.run.cam[1]) * Z);
    return { px: gx.getImageData(X - 30, Y - 50, 60, 60).data, X, Y }; };
  let n = 0;
  const runs = mode === 'looks' ? DATA.LOOK_RUN_IDS : [mode];
  if (runs.some((id) => !DATA.RUNS[id])) throw new Error('unknown mode ' + mode);
  // a run through the town (campaign only) carries a quest's keepsake on the floor (TASKS 1020): in a chest, a cache or the open
  for (const run of runs) for (const town of run === 'campaign' ? [0, 1] : [0]) for (const sd of [1, 2, 3, 4, 5, 6]) for (const f of run === 'campaign' ? [1, 3, 5, 7] : Array.from({ length: DATA.RUNS[run].floors }, (_, i) => i + 1)) {
    const S = SIM.spawn(0, {}); SIM.step(S, { keys: [] }); S.run = SIM.newRun(S, run, sd, town ? { town: 1 } : {});
    if (town) { const R0 = S.run; R0.deepest = f - 1; R0.offers = [{ key: 'fetch', from: ['guard', 'child', 'sweeper'][sd % 3], q: 0 }]; R0.quests = []; SIM.giveQuest(S, R0, R0.offers[0].from); SIM.enterFloor(S, R0, f); }
    else if (f > 1) SIM.enterFloor(S, S.run, f); S.screen = 'play';
    const R = S.run, h = R.hero; R.en = []; h.ifr = 1e9; R.seen = R.seen.map(() => 1); for (const q of R.map.secrets) SIM.openSecret(S, R, q, true);
    for (const c of R.chests) { if (c.hex !== undefined) c.hexOk = 1; SIM.openChest(S, R, c); } h.x = -9999; h.y = -9999; for (let k = 0; k < 150; k++) SIM.step(S, { keys: [], px: 960, py: 540 }); R.msg = null; S.ev = [];
    // (a dark room's loot, TASKS 365, is meant to be lost in the dark until the hero's own light comes to it)
    const darkC = SIM.Q.darkMask(R);
    for (const d of R.drops.filter((o) => (town ? o.kind === 'qitem' : o.kind === 'item') && !o.got && !darkC.has(Math.floor(o.y / 32) * R.map.W + Math.floor(o.x / 32)))) { n++; R.cam = [d.x - 640, d.y - 360];
      const a = grab(S, d.x, d.y), crop = cv.toDataURL(); d.qaHide = 1; const b = grab(S, d.x, d.y); delete d.qaHide;
      let diff = 0; for (let k = 0; k < a.px.length; k += 4) diff += Math.abs(a.px[k] - b.px[k]) + Math.abs(a.px[k + 1] - b.px[k + 1]) + Math.abs(a.px[k + 2] - b.px[k + 2]);
      if (diff < MIN) out.push({ sd, f, x: Math.round(d.x), y: Math.round(d.y), b: d.item ? d.item.b : d.ic, diff, crop, X: a.X, Y: a.Y }); } }
  return { n, out };
}, { MIN, mode });
for (const [i, o] of res.out.entries()) fs.writeFileSync(path.join(out, `seed${o.sd}_f${o.f}_${o.b}_${i}.png`), Buffer.from(o.crop.split(',')[1], 'base64'));
for (const o of res.out) console.log(`hidden: seed ${o.sd} f${o.f} ${o.b} at ${o.x},${o.y} (change ${o.diff}) → ${out}/`);
fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ mode, items: res.n, hidden: res.out.map(({ crop, ...o }) => o), errors }, null, 2));
if (errors.length) console.log('page errors:', errors.join(' | '));
console.log(res.out.length || errors.length ? `lootvis: ${res.out.length} of ${res.n} items hard to see` : `lootvis: ok (${res.n} items seen)`);
await browser.close(); srv.close(); process.exit(res.out.length || errors.length ? 2 : 0);
