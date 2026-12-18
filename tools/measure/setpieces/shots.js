// body for tools/measure/motion/evalq.mjs: the looks' biggest halls as play draws them, for the author's look at their dressing.
// Per look, seed and floor the halls ranked HALLS by size (SCENE.QA.playFrame 'hall'), the whole floor's fog opened, at zoom ZOOM
// so a hall fits the frame. Saved as PNGs next to the out json:
//   ROOT=$PWD nice -n 20 node tools/measure/motion/evalq.mjs tools/measure/setpieces/shots.js frames/d2432/after/out.json
const SEEDS = (typeof __SEEDS !== 'undefined' && __SEEDS) || [1, 2, 3], HALLS = [0, 1, 2], ZOOM = 0.7;
const cv = document.getElementById('c'), png = {}, list = [];
const grab = (name, S) => { SCENE.state = S; SCENE.render(S.t + 0.01); SCENE.render(S.t + 0.02);
  const g = cv.getContext('webgl2'), w = cv.width, h = cv.height, b = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b);
  const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const x = c2.getContext('2d'), im = x.createImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); x.putImageData(im, 0, 0); png[name] = c2.toDataURL('image/png'); list.push(name); };
const frameHall = (S) => { const R = S.run, h = R.hero; R.seen.fill(1); R.zoom = ZOOM; R.cam = [h.x - cv.width / ZOOM / 2, h.y - cv.height / ZOOM / 2]; return S; };
for (const entry of DATA.LOOK_ENTRIES) for (const seed of SEEDS) for (let f = entry.from; f <= entry.to; f++) for (const rank of HALLS) {
  const S = SCENE.QA.playFrame(entry, seed, f, 'hall', rank); if (!S) continue;
  const r = S.run.map.rooms.find((q) => DUNGEON.roomAt(S.run.map, S.run.hero.x, S.run.hero.y) === q.id);
  grab(`${entry.look}_s${seed}_f${f}_hall${rank}_${r ? r.plan : 'none'}`, frameHall(S)); }
return { png, list, n: list.length };
