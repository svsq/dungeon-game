// body for tools/measure/motion/evalq.mjs: where the looks' web QA states put the camera, the hero and the web they frame,
// and what cells lie under each (0 rock, 1 floor), so a frame that shows only rock can be told from a dark one
const NAMES = ['redbrick_web', 'glacier_web', 'redbrick_webpair', 'glacier_webpair'], T = DATA.TILE, Q = SCENE.QA(), out = {};
for (const name of NAMES) { const q = Q.states.find((s) => s[0] === name); if (!q) { out[name] = 'missing'; continue; }
  const S = typeof q[1] === 'function' ? q[1]() : q[1], R = S.run, m = R.map, h = R.hero, cell = (x, y) => m.cells[Math.floor(y / T) * m.W + Math.floor(x / T)];
  const mid = [R.cam[0] + 960, R.cam[1] + 540], webs = m.decals.filter((d) => /web/.test(d.n)).map((d) => ({ n: d.n, at: [Math.round(d.x), Math.round(d.y)], f: d.f, d: Math.round(Math.hypot(d.x - mid[0], d.y - mid[1])) })).sort((a, b) => a.d - b.d).slice(0, 3);
  out[name] = { floor: R.floor, cam: R.cam.map(Math.round), mid, cellMid: cell(...mid), hero: [Math.round(h.x), Math.round(h.y)], heroOnScreen: [Math.round(h.x - R.cam[0]), Math.round(h.y - R.cam[1])], cellHero: cell(h.x, h.y), nearestWebs: webs }; }
return out;
