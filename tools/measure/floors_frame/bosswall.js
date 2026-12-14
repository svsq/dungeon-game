// body for tools/measure/motion/evalq.mjs: the walls of the boss hall in the looks' `*_boss` and `*_bossfire` states: the mean colour
// and hue of the wall faces in view (rock cells with the hall's floor one or two cells below), apart for the dark stone and for the
// pale snow and icicles on it (PALE luma and up), and the share of their pixels warmer than COOL_SLACK (R − B over it), the fire's tint
// the critics saw as olive; `nearFire` the same for the faces within FIRE_NEAR cells of the hall's burning pieces (a glow with `fire`)
const NAMES = (typeof __NAMES !== 'undefined' && __NAMES) || ['glacier_boss', 'redbrick_boss', 'glacier_bossfire', 'redbrick_bossfire'], T = DATA.TILE, PALE = 60, COOL_SLACK = 10, FIRE_NEAR = 4;
const Q = SCENE.QA(), cv = document.getElementById('c'), out = {};
const hueOf = (c) => { const [r, g, b] = c, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0;
  const hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return Math.round((hh * 60 + 360) % 360); };
const tally = () => ({ stone: [0, 0, 0, 0], pale: [0, 0, 0, 0], warm: 0, all: 0 });
const mean = (a) => (a[3] ? a.slice(0, 3).map((c) => Math.round(c / a[3])) : null);
const report = (q) => ({ stoneRGB: mean(q.stone), stoneHue: q.stone[3] ? hueOf(mean(q.stone)) : null, paleRGB: mean(q.pale), paleHue: q.pale[3] ? hueOf(mean(q.pale)) : null, warmShare: q.all ? +(q.warm / q.all).toFixed(2) : null, px: q.all });
for (const name of NAMES) { const q = Q.states.find((s) => s[0] === name); if (!q) { out[name] = 'missing'; continue; }
  const S = typeof q[1] === 'function' ? q[1]() : q[1]; SCENE.state = S; SCENE.render(S.t + 0.01);
  const g = cv.getContext('webgl2'), w = cv.width, h = cv.height, b = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b);
  const R = S.run, m = R.map, cam = R.cam, kx = w / 1920, ky = h / 1080, r = m.rooms.find((o) => o.type === 'boss'), LK = DATA.FLOOR_LOOKS[m.look];
  const fires = m.decor.filter((d) => ((LK.light.glow || {})[d.n] || {}).fire && DUNGEON.roomAt(m, d.x, d.y) === r.id);
  const hall = tally(), near = tally(), inHall = (x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
  for (let cy = r.y - 2; cy < r.y + r.h; cy++) for (let cx = r.x - 1; cx <= r.x + r.w; cx++) { if (m.cells[cy * m.W + cx] !== 0 || ![1, 2].some((d) => inHall(cx, cy + d) && m.cells[(cy + d) * m.W + cx] === 1)) continue;
    const byFire = fires.some((d) => Math.hypot(d.x - (cx + 0.5) * T, d.y - (cy + 0.5) * T) < FIRE_NEAR * T);
    for (let py = cy * T; py < (cy + 1) * T; py += 2) for (let px = cx * T; px < (cx + 1) * T; px += 2) { const sx = px - cam[0], sy = py - cam[1]; if (sx < 0 || sy < 0 || sx >= 1920 || sy >= 1080) continue;
      const i = ((h - 1 - Math.floor(sy * ky)) * w + Math.floor(sx * kx)) * 4, l = 0.299 * b[i] + 0.587 * b[i + 1] + 0.114 * b[i + 2];
      for (const t of byFire ? [hall, near] : [hall]) { const a = l >= PALE ? t.pale : t.stone; a[0] += b[i]; a[1] += b[i + 1]; a[2] += b[i + 2]; a[3]++; t.all++; if (b[i] - b[i + 2] > COOL_SLACK) t.warm++; } } }
  out[name] = { fires: fires.length, ...report(hall), nearFire: report(near) }; }
return out;
