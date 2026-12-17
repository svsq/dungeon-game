// body for tools/measure/motion/evalq.mjs: the looks' frames for a frame critic round. Play view (zoom 1) of SCENE.QA.playFrame at
// every kind of spot (hall, narrow way, dark room) per look, seed and floor, the hall again in a wide view (zoom WIDE), and the
// look's named QA states (STATES suffixes) as they are. Saved as PNGs next to the out json:
//   ROOT=$PWD nice -n 20 node tools/measure/motion/evalq.mjs tools/measure/floors_frame/r4shots.js frames/frame_r4/shots/out.json
const SEEDS = (typeof __SEEDS !== 'undefined' && __SEEDS) || [1, 2, 3], WIDE = 0.5;
const STATES = ['', '_rim', '_light', '_arrival', '_wall', '_backwall', '_boss', '_rift', '_leak', '_stream', '_fountain', '_pit', '_lamp', '_flat', '_broken'];
const cv = document.getElementById('c'), png = {}, D = DATA, list = [];
const grab = (name, S) => { SCENE.state = S; SCENE.render(S.t + 0.01); SCENE.render(S.t + 0.02);
  const g = cv.getContext('webgl2'), w = cv.width, h = cv.height, b = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b);
  const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const x = c2.getContext('2d'), im = x.createImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); x.putImageData(im, 0, 0); png[name] = c2.toDataURL('image/png'); list.push(name); };
const widen = (S) => { const R = S.run, h = R.hero; R.zoom = WIDE; const vw = cv.width / WIDE, vh = cv.height / WIDE; R.cam = [h.x - vw / 2, h.y - vh / 2]; return S; };
for (const entry of D.LOOK_ENTRIES) for (const seed of SEEDS) for (let f = entry.from; f <= entry.to; f++) for (const kind of SCENE.QA.PLAY_KINDS) {
  const S = SCENE.QA.playFrame(entry, seed, f, kind, 0); if (!S) continue; grab(`play_${entry.look}_s${seed}_f${f}_${kind}`, S);
  if (kind === 'hall') { const W = SCENE.QA.playFrame(entry, seed, f, kind, 0); grab(`wide_${entry.look}_s${seed}_f${f}_hall`, widen(W)); } }
const want = new Set(D.LOOK_ENTRIES.flatMap((e) => STATES.map((s) => (s === '' || s === '_rim' ? 'zone_' + e.look + s : e.look + s))));
const Q = SCENE.QA((name, kind) => kind === 'states' && want.has(name));
for (const [name, q] of Q.states) if (want.has(name)) grab('qa_' + name, typeof q === 'function' ? q() : q);
return { png, list, n: list.length };
