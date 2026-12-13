// body for tools/measure/motion/evalq.mjs: brightness of the seen floor in the looks' QA states, from the map itself rather than a
// guessed void mask: pixels of floor cells (cell 1) the hero has seen, inside the play area between the HUD panels (CROP).
// Wall face: pixels of wall cells (0) with floor one or two cells below them (the back wall's 64 view px face).
// Luma is Rec. 601 on 0..255 as in detail_gap.py; SHADOW is its shadow line.
const NAMES = (typeof __NAMES !== 'undefined' && __NAMES) || null, CROP = [160, 90, 1500, 900], SHADOW = 20, T = DATA.TILE;
const Q = SCENE.QA(), cv = document.getElementById('c'), out = {};
const states = Q.states.filter((s) => NAMES ? NAMES.includes(s[0]) : /^(zone_)?(redbrick|glacier)/.test(s[0]));
const pct = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
for (const [name, mk] of states) { const S = typeof mk === 'function' ? mk() : mk; SCENE.state = S; SCENE.render(S.t + 0.01);
  const g = cv.getContext('webgl2'), w = cv.width, h = cv.height, b = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b);
  const R = S.run, m = R.map, cam = R.cam, kx = w / 1920, ky = h / 1080, lum = [], rgb = [0, 0, 0], face = [];
  for (let py = CROP[1]; py < CROP[3]; py += 2) for (let px = CROP[0]; px < CROP[2]; px += 2) {
    const cx = Math.floor((px + cam[0]) / T), cy = Math.floor((py + cam[1]) / T); if (cx < 0 || cy < 0 || cx >= m.W || cy >= m.H) continue;
    const k = cy * m.W + cx, i = ((h - 1 - Math.floor(py * ky)) * w + Math.floor(px * kx)) * 4, l = 0.299 * b[i] + 0.587 * b[i + 1] + 0.114 * b[i + 2];
    if (m.cells[k] === 0) { const below = [1, 2].find((d) => cy + d < m.H && m.cells[(cy + d) * m.W + cx] === 1); const fk = below && (cy + below) * m.W + cx;
      if (below && (below === 1 || m.cells[(cy + 1) * m.W + cx] === 0) && (!R.seen || R.seen[fk])) face.push(l); continue; }
    if (m.cells[k] !== 1 || (R.seen && !R.seen[k])) continue;
    lum.push(l); rgb[0] += b[i]; rgb[1] += b[i + 1]; rgb[2] += b[i + 2]; }
  lum.sort((a, c) => a - c); const n = lum.length;
  out[name] = n ? { look: m.look, floorShareOfCrop: +(n / ((CROP[2] - CROP[0]) * (CROP[3] - CROP[1]) / 4)).toFixed(2), p10: Math.round(pct(lum, 0.1)), p25: Math.round(pct(lum, 0.25)), p50: Math.round(pct(lum, 0.5)),
    p75: Math.round(pct(lum, 0.75)), p90: Math.round(pct(lum, 0.9)), shadow: +(lum.filter((l) => l < SHADOW).length / n).toFixed(2), meanRGB: rgb.map((c) => Math.round(c / n)), faceP50: face.length ? Math.round(face.sort((a, c) => a - c)[face.length >> 1]) : null } : 'no floor'; }
return out;
