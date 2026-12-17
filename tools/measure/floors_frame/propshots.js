// body for tools/measure/motion/evalq.mjs: the looks' props and lights before and after a change. Per look, seed and floor the hall
// at play view and wide, and the boss hall of the look's last floor wide. ROOT picks the tree:
//   ROOT=$PWD nice -n 20 node tools/measure/motion/evalq.mjs tools/measure/floors_frame/propshots.js frames/<out>/out.json
const SEEDS = [1, 2, 3], WIDE = 0.5;
const cv = document.getElementById('c'), png = {}, D = DATA, list = [];
const grab = (name, S) => { if (!S || !S.run) { list.push('missing ' + name); return; } SCENE.state = S; SCENE.render(S.t + 0.01); SCENE.render(S.t + 0.02);
  const g = cv.getContext('webgl2'), w = cv.width, h = cv.height, b = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b);
  const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const x = c2.getContext('2d'), im = x.createImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); x.putImageData(im, 0, 0); png[name] = c2.toDataURL('image/png'); list.push(name); };
const widen = (S) => { const R = S.run, h = R.hero; R.zoom = WIDE; const vw = cv.width / WIDE, vh = cv.height / WIDE; R.cam = [h.x - vw / 2, h.y - vh / 2]; return S; };
for (const entry of D.LOOK_ENTRIES) for (const seed of SEEDS) for (let f = entry.from; f <= entry.to; f++) {
  const S = SCENE.QA.playFrame(entry, seed, f, 'hall', 0); if (!S) continue; grab(`play_${entry.look}_s${seed}_f${f}_hall`, S);
  const W = SCENE.QA.playFrame(entry, seed, f, 'hall', 0); if (W) grab(`wide_${entry.look}_s${seed}_f${f}_hall`, widen(W)); }
// the boss hall of each look's last floor, the hero at its middle
const toBoss = (S) => { const R = S.run, b = R.map.rooms.find((r) => r.type === 'boss'); if (!b) return null; const T = D.TILE;
  R.hero.x = (b.x + b.w / 2) * T; R.hero.y = (b.y + b.h / 2) * T; R.en = []; R.seen = R.seen.map(() => 1); R.rseen = R.rseen.map(() => 1); return S; };
for (const entry of D.LOOK_ENTRIES) for (const seed of SEEDS) { const S = SCENE.QA.playFrame(entry, seed, entry.to, 'hall', 0); if (S && toBoss(S)) grab(`wide_${entry.look}_s${seed}_boss`, widen(S)); }
return { png, list, n: list.length };
