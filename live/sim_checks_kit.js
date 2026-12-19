// live/sim_checks_kit.js — helpers that checks of more than one domain share. Node only, like sim_checks.js.
(function (root) {
  const SIMX = root.SIMX, {
    D, doorNear, ENEMIES, enterFloor, flow, hand, losClear, newRun, step, TILE, toPx } = SIMX;
  // the checks that start a game from the menu for something else skip the Keeper's welcome (TASKS 1849), which holds the hero
  const noWelcome = (S) => { if (S.run && S.run.greet === 1) { S.run.greet = 'done'; delete S.run.meetKeeper; } };
  const plainRun = (Z) => { for (let sd = 3; sd < 60; sd++) { Z.run = newRun(Z, 'magma', sd); for (let f = 2; f < D.RUNS.magma.floors; f++) { enterFloor(Z, Z.run, f); if (Z.run.map.ftype === 'plain') return Z.run; } } return Z.run; };
  // a run whose townsfolk have no quest business (no offers, the Keeper's chain in hand), for the checks of the talk and the workshops
  const noQuests = (R) => { R.offers = []; R.quests = [{ id: -1, key: 'chapter', f: 99, need: 1, n: 0, st: 'taken', from: 'keeper', rw: {} }]; };
  const swing = (S, R, q) => { const h = R.hero; h.x = q.x; h.y = q.y + 34; h.vx = h.vy = 0; h.cd.atk = 0; const A = { ...toPx(R, q.x, q.y - 30) }; step(S, Object.assign({ press: 1, keys: [] }, A)); for (let j = 0; j < 40; j++) step(S, Object.assign({ keys: [] }, A)); };
  // a plain player's input for a run in play: walk to the nearest monster through the flow field, swing, throw fire, drink low
  const fight = (S) => {
    const inp = { left: 0, right: 0, up: 0, down: 0, press: 0, click: 0, rclick: 0, px: 960, py: 540, keys: [], slot: 0 };
    const R = S.run; if (!R || S.screen !== 'play') return inp; const h = R.hero, m = R.map;
    let tg = null, td = 1e9; for (const e of R.en) { if (e.deadT >= 0) continue; const d = Math.hypot(e.x - h.x, e.y - h.y); if (d < td) { td = d; tg = e; } }
    if (!tg) return inp;
    Object.assign(inp, toPx(R, tg.x, tg.y - 30));
    if (td > 40 + ENEMIES[tg.type].r) {
      const F = flow(m, Math.floor(tg.x / TILE), Math.floor(tg.y / TILE), 1), tx = Math.floor(h.x / TILE), ty = Math.floor(h.y / TILE);
      let gx = tg.x - h.x, gy = tg.y - h.y;
      if (td > 120 || !losClear(m, h.x, h.y - 6, tg.x, tg.y - 6)) { let best = null;
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const v = F[(ty + ay) * m.W + tx + ax]; if (v >= 0 && (!best || v < best[0])) best = [v, ax, ay]; }
        if (best) { gx = (tx + best[1]) * TILE + 16 - h.x; gy = (ty + best[2]) * TILE + 18 - h.y; } }
      if (Math.abs(gx) > 5) inp[gx > 0 ? 'right' : 'left'] = 1; if (Math.abs(gy) > 5) inp[gy > 0 ? 'down' : 'up'] = 1;
    } else inp.press = 1;
    if (td < 330 && td > 140 && h.cd.fireball <= S.t && h.mp > 30) { const [hx, hy] = hand(h); if (losClear(m, hx, hy + 20, tg.x, tg.y - 10)) inp.slot = 2; }
    if (h.hp < 40) inp.keys.push('KeyQ');
    if (doorNear(R, 60)) inp.keys.push('KeyE');
    return inp;
  };
  // the state as tools/samecheck.mjs writes it, sets and typed arrays whole
  const stateJson = (v) => JSON.stringify(v, (k, x) => (x instanceof Set ? [...x] : x instanceof Map ? [...x.entries()] : ArrayBuffer.isView(x) ? [...x] : x));
  // a label's width as the page's canvas measures it: the face UI.kit.face picks, its advances read from the TTF in font_data.js (cmap
  // and hmtx), and bold's one grid pixel between letters. Kerning is left out: the pixel faces set their spacing in the advances
  const FONTS = {};
  const ttf = (name) => { if (FONTS[name]) return FONTS[name]; const src = require('fs').readFileSync(require('path').join(__dirname, 'font_data.js'), 'utf8');
    const m = new RegExp(`\\b${name}: '([A-Za-z0-9+/=]+)'`).exec(src); if (!m) throw new Error(`font_data.js has no ${name}`);
    const b = Buffer.from(m[1], 'base64'), tab = {}; for (let i = 0, n = b.readUInt16BE(4); i < n; i++) tab[b.toString('latin1', 12 + i * 16, 16 + i * 16)] = b.readUInt32BE(20 + i * 16);
    const upm = b.readUInt16BE(tab.head + 18), nh = b.readUInt16BE(tab.hhea + 34), adv = (g) => b.readUInt16BE(tab.hmtx + 4 * Math.min(g, nh - 1)), map = new Map(), c = tab.cmap;
    for (let i = 0, n = b.readUInt16BE(c + 2); i < n; i++) { const o = c + b.readUInt32BE(c + 8 + i * 8), f = b.readUInt16BE(o);
      if (f === 4) { const sx = b.readUInt16BE(o + 6) / 2, ends = o + 14, starts = ends + 2 * sx + 2, dl = starts + 2 * sx, ro = dl + 2 * sx;
        for (let k = 0; k < sx; k++) { const e = b.readUInt16BE(ends + 2 * k), st = b.readUInt16BE(starts + 2 * k), d = b.readInt16BE(dl + 2 * k), r = b.readUInt16BE(ro + 2 * k);
          for (let ch = st; ch <= e && ch !== 0xffff; ch++) { if (map.has(ch)) continue; const g = r ? b.readUInt16BE(ro + 2 * k + r + 2 * (ch - st)) : ch; map.set(ch, g && (g + d) & 0xffff); } } }
      else if (f === 12) for (let k = 0, ng = b.readUInt32BE(o + 12); k < ng; k++) { const q = o + 16 + k * 12, a = b.readUInt32BE(q), e = b.readUInt32BE(q + 4), g0 = b.readUInt32BE(q + 8);
        for (let ch = a; ch <= e; ch++) if (!map.has(ch)) map.set(ch, g0 + ch - a); } }
    return (FONTS[name] = { upm, adv: (ch) => adv(map.get(ch) || 0) }); };
  const fontW = (str, size, bold = false) => { const f = D.UI.kit.face(size, bold), T = ttf(f.name), cs = [...String(str)];
    return cs.reduce((w, ch) => w + T.adv(ch.codePointAt(0)) * f.px / T.upm, 0) + (bold ? f.unit * cs.length : 0); };
  // a label's size and text after the page's fit (lib.js L.fitText): steps down to 20, then the tail goes to «…»
  const fitW = (str, maxW, size, bold = false) => { let s = size; while (s > 20 && fontW(str, s, bold) > maxW) s -= 1; return { size: s, w: fontW(str, s, bold), cut: fontW(str, s, bold) > maxW }; };
  // an 8-bit sRGB channel as linear light
  const linear = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
  // sRGB to CIELab (D65 white), for the checks that hold drawn colours to a ΔE76
  const lab = (r, g, b) => { const R = linear(r), G = linear(g), B = linear(b);
    const h = (t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), X = h((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), Y = h(0.2126 * R + 0.7152 * G + 0.0722 * B), Z = h((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883);
    return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
  // a texel as the sprite's grade uniform draws it: saturation about its luma, gain, then contrast about mid grey
  const graded = (p, u) => { const g = (u && u.grade) || [1, 1, 0, 1], l = 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2];
    return p.map((v) => Math.min(255, Math.max(0, ((l + (v - l) * g[0]) * g[1] - 127.5) * g[3] + 127.5))); };
  // the sandbox's zoom of the hero: the arch draws the 84 px hero 360 px tall, the world at the game's 4 px per world px
  const HERO_ZOOM = { arch: 360 / 84, world: 4 };
  // a texture of live/assets as its own pixels, read once: any 8-bit PNG (RGBA, RGB, grey with alpha, grey), its channels per texel
  // (`bpp`), the pixels row by row (`P`) and the alpha (`A`, 255 where the PNG has none)
  const PNG_BPP = { 6: 4, 2: 3, 4: 2, 0: 1 }, TEXELS = {};
  const readPng = (n) => TEXELS[n] || (TEXELS[n] = (() => { const fs = require('fs'), zlib = require('zlib'), path = require('path');
    const buf = fs.readFileSync(path.join(__dirname, 'assets', n + '.png')), W = buf.readUInt32BE(16), H = buf.readUInt32BE(20), bpp = PNG_BPP[buf[25]];
    if (buf[24] !== 8 || !bpp) throw new Error(n + ': only 8-bit PNGs are read');
    const idat = []; for (let o = 8; o < buf.length;) { const len = buf.readUInt32BE(o); if (buf.toString('ascii', o + 4, o + 8) === 'IDAT') idat.push(buf.subarray(o + 8, o + 8 + len)); o += 12 + len; }
    const raw = zlib.inflateSync(Buffer.concat(idat)), st = W * bpp, P = Buffer.alloc(H * st);
    for (let y = 0; y < H; y++) { const f = raw[y * (st + 1)], r = y * (st + 1) + 1, o = y * st;
      for (let x = 0; x < st; x++) { const a = x >= bpp ? P[o + x - bpp] : 0, b = y ? P[o - st + x] : 0, c = x >= bpp && y ? P[o - st + x - bpp] : 0, p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
        P[o + x] = (raw[r + x] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]) & 255; } }
    const A = new Uint8Array(W * H); for (let i = 0; i < W * H; i++) A[i] = bpp === 4 ? P[i * 4 + 3] : bpp === 2 ? P[i * 2 + 1] : 255;
    return { W, H, bpp, P, A }; })());
  // a plain skeleton to hit and move about, standing at (x, y) with `over` on top
  const DUMMY_HP = 999;
  const dummy = (R, x, y, over = {}) => Object.assign({ id: R.nextId++, type: 'skeleton', x, y, vx: 0, vy: 0, hp: DUMMY_HP, max: DUMMY_HP, dmg: 0, elite: 0, room: -1, st: 'chase', t0: 0, face: 1, aimA: 0, cdT: 99, hitT: -9, deadT: -1, dist: 0, kbx: 0, kby: 0, burn: 0, burnT: 0, seenT: -9 }, over);
  Object.assign(SIMX.checks.kit, { noWelcome, plainRun, noQuests, swing, fight, dummy, stateJson, fontW, fitW, linear, lab, graded, HERO_ZOOM, readPng });
})(typeof window !== 'undefined' ? window : globalThis);
