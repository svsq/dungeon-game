// body for tools/measure/motion/evalq.mjs: brightness of the seen floor in the looks' QA states, from the map itself rather than a
// guessed void mask: pixels of floor cells (cell 1) the hero has seen, inside the play area between the HUD panels (CROP).
// Wall face: pixels of wall cells (0) with floor one or two cells below them (the back wall's 64 view px face).
// Water: the shallows (m.water, cells 1 the sim wades) and the deep water (cell 6) apart, each against the dry floor (`toFloor`, the
// ratio of medians), and against the dry floor within NEAR cells of any water (`toNear`, so a pool under a lamp or in a wall's shade is
// set against the light it lies in, not the frame's); the void: rock cells VOID_REACH cells or more from any open cell, where only the abyss shows. V is HSV value
// (max channel) on 0..255, the critics' `waterread.py` measure; `deepV / voidV` is how far the deep water stands off the void.
// Luma is Rec. 601 on 0..255 as in detail_gap.py; SHADOW is its shadow line.
const NAMES = (typeof __NAMES !== 'undefined' && __NAMES) || null, CROP = [160, 90, 1500, 900], SHADOW = 20, VOID_REACH = 3, NEAR = 2, T = DATA.TILE;
const Q = SCENE.QA(), cv = document.getElementById('c'), out = {};
const states = Q.states.filter((s) => NAMES ? NAMES.includes(s[0]) : /^(zone_)?(redbrick|glacier)/.test(s[0]));
const pct = (a, p) => a[Math.min(a.length - 1, Math.floor(p * a.length))];
const median = (a) => (a.length ? Math.round(a.sort((x, y) => x - y)[a.length >> 1]) : null);
// HSV saturation and hue (degrees) of a mean colour, B − R its coolness
const satOf = (c) => { const mx = Math.max(...c), mn = Math.min(...c); return mx ? +((mx - mn) / mx).toFixed(2) : 0; };
const hueOf = (c) => { const [r, g, b] = c, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn; if (!d) return 0;
  const hh = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; return Math.round((hh * 60 + 360) % 360); };
const ratio = (a, b) => (a !== null && b ? +(a / b).toFixed(2) : null);
for (const [name, mk] of states) { const S = typeof mk === 'function' ? mk() : mk; SCENE.state = S; SCENE.render(S.t + 0.01);
  const g = cv.getContext('webgl2'), w = cv.width, h = cv.height, b = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b);
  const R = S.run, m = R.map, cam = R.cam, kx = w / 1920, ky = h / 1080, lum = [], rgb = [0, 0, 0], face = [], faceRGB = [0, 0, 0], wet = new Set(m.water || []);
  const shallow = [], deep = [], deepV = [], voidV = [], deepRGB = [0, 0, 0], near = [];
  const byWater = (x, y) => { for (let j = -NEAR; j <= NEAR; j++) for (let i = -NEAR; i <= NEAR; i++) if (wet.has((y + j) * m.W + x + i)) return true; return false; };
  const open = (x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && m.cells[y * m.W + x] !== 0;
  const farRock = (x, y) => { for (let j = -VOID_REACH; j <= VOID_REACH; j++) for (let i = -VOID_REACH; i <= VOID_REACH; i++) if (open(x + i, y + j)) return false; return true; };
  for (let py = CROP[1]; py < CROP[3]; py += 2) for (let px = CROP[0]; px < CROP[2]; px += 2) {
    const cx = Math.floor((px + cam[0]) / T), cy = Math.floor((py + cam[1]) / T); if (cx < 0 || cy < 0 || cx >= m.W || cy >= m.H) continue;
    const k = cy * m.W + cx, i = ((h - 1 - Math.floor(py * ky)) * w + Math.floor(px * kx)) * 4, l = 0.299 * b[i] + 0.587 * b[i + 1] + 0.114 * b[i + 2], v = Math.max(b[i], b[i + 1], b[i + 2]);
    if (m.cells[k] === 0) { if (farRock(cx, cy)) voidV.push(v); const below = [1, 2].find((d) => cy + d < m.H && m.cells[(cy + d) * m.W + cx] === 1); const fk = below && (cy + below) * m.W + cx;
      if (below && (below === 1 || m.cells[(cy + 1) * m.W + cx] === 0) && (!R.seen || R.seen[fk])) { face.push(l); faceRGB[0] += b[i]; faceRGB[1] += b[i + 1]; faceRGB[2] += b[i + 2]; } continue; }
    if (R.seen && !R.seen[k]) continue;
    if (m.cells[k] === 6) { deep.push(l); deepV.push(v); deepRGB[0] += b[i]; deepRGB[1] += b[i + 1]; deepRGB[2] += b[i + 2]; continue; }
    if (m.cells[k] !== 1) continue;
    if (wet.has(k)) { shallow.push(l); continue; }
    if (byWater(cx, cy)) near.push(l);
    lum.push(l); rgb[0] += b[i]; rgb[1] += b[i + 1]; rgb[2] += b[i + 2]; }
  lum.sort((a, c) => a - c); const n = lum.length, p50 = n ? Math.round(pct(lum, 0.5)) : null, sh = median(shallow), dp = median(deep), dV = median(deepV), vV = median(voidV);
  out[name] = n ? { look: m.look, floorShareOfCrop: +(n / ((CROP[2] - CROP[0]) * (CROP[3] - CROP[1]) / 4)).toFixed(2), p10: Math.round(pct(lum, 0.1)), p25: Math.round(pct(lum, 0.25)), p50,
    p75: Math.round(pct(lum, 0.75)), p90: Math.round(pct(lum, 0.9)), shadow: +(lum.filter((l) => l < SHADOW).length / n).toFixed(2), meanRGB: rgb.map((c) => Math.round(c / n)), floorS: satOf(rgb), floorBminusR: Math.round((rgb[2] - rgb[0]) / n), faceRGB: face.length ? faceRGB.map((c) => Math.round(c / face.length)) : null, faceHue: face.length ? hueOf(faceRGB) : null, faceP50: face.length ? Math.round(face.sort((a, c) => a - c)[face.length >> 1]) : null,
    shallowP50: sh, shallowToFloor: ratio(sh, p50), nearP50: median(near), shallowToNear: ratio(sh, median(near)), deepP50: dp, deepToFloor: ratio(dp, p50), deepRGB: deep.length ? deepRGB.map((c) => Math.round(c / deep.length)) : null,
    deepV: dV, voidV: vV, deepToVoidV: ratio(dV, vV), waterPx: [shallow.length, deep.length] } : 'no floor'; }
return out;
