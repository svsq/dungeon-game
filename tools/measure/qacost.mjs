// node tools/measure/qacost.mjs [--page] : (--page: the page loaded and nothing built, for Chrome's own share) what SCENE.QA() costs before qa.mjs draws anything: its build time, the page's JS heap after it,
// the count of each kind of entry and of the sim states they hold, and the time of one full-HD toDataURL against a bare render
import http from 'node:http'; import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os'; import { createRequire } from 'node:module';
const skill = path.join(os.homedir(), '.claude/skills/ref2game/scripts');
const { chromium } = createRequire(path.join(skill, 'qa.mjs'))(path.join(skill, 'node_modules/playwright'));
const root = process.cwd(), srv = http.createServer((q, r) => { const f = path.join(root, decodeURIComponent(q.url.split('?')[0]));
  fs.readFile(f, (e, b) => { if (e) { r.writeHead(404); r.end(); return; } r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : f.endsWith('.png') ? 'image/png' : 'text/html'); r.end(b); }); });
await new Promise((ok) => srv.listen(0, '127.0.0.1', ok));
const browser = await chromium.launch({ args: ['--use-angle=' + (process.platform === 'darwin' ? 'metal' : 'default'), '--enable-gpu', '--ignore-gpu-blocklist', '--enable-precise-memory-info'] });
const p = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
await p.goto(`http://127.0.0.1:${srv.address().port}/live/index.html?render=1`); await p.waitForFunction(() => window.__ready, null, { timeout: 120000 });
if (process.argv.includes('--page')) { const m = await p.evaluate(() => Math.round(performance.memory.usedJSHeapSize / 1e6)); console.log('page heap MB', m); await new Promise((ok) => setTimeout(ok, 8000)); await browser.close(); srv.close(); process.exit(0); }
const r = await p.evaluate(() => { const h0 = performance.memory.usedJSHeapSize, t0 = performance.now(), Q = SCENE.QA(), t1 = performance.now();
  const count = (o) => (Array.isArray(o) ? o.length : Object.keys(o || {}).length), states = (o) => Object.values(o || {}).reduce((n, v) => n + (Array.isArray(v) ? v.length : Object.values(v).reduce((m, w) => m + (Array.isArray(w) ? w.length : 0), 0)), 0);
  const kinds = {}; for (const k of ['cycles', 'loops', 'transitions', 'attacks', 'anim', 'ramps']) kinds[k] = { entries: count(Q[k]), states: states(Q[k]) };
  const st = Q.states[0][1]; SCENE.state = st; const r0 = performance.now(); for (let i = 0; i < 5; i++) SCENE.render(st.t + 0.01); const r1 = performance.now();
  for (let i = 0; i < 5; i++) { SCENE.render(st.t + 0.01); document.getElementById('c').toDataURL('image/png'); } const r2 = performance.now();
  const tr = Object.values(Q.transitions || {}).find((l) => l.length >= 20) || [], seq = (only) => { LIB.ONLY = only; const a = performance.now(); for (const s of tr.slice(0, 20)) { LIB.TRACE = {}; SCENE.state = s; SCENE.render(s.t + 0.01); } LIB.TRACE = null; LIB.ONLY = []; return +((performance.now() - a) / 20).toFixed(1); };
  const sameMap = tr.length > 1 && tr[0].run && tr[1].run && tr[0].run.map === tr[1].run.map;
  const trace = { framesMs: seq([]), noSpritesMs: seq(['__none__']), sameMapObject: sameMap };
  return { trace, buildS: +((t1 - t0) / 1000).toFixed(1), heapMB: Math.round((performance.memory.usedJSHeapSize - h0) / 1e6), hudStates: Q.states.length, kinds,
    renderMs: +((r1 - r0) / 5).toFixed(1), renderPngMs: +((r2 - r1) / 5).toFixed(1), stateKB: Math.round(JSON.stringify(st).length / 1000) }; });
console.log(JSON.stringify(r, null, 1));
await browser.close(); srv.close();
