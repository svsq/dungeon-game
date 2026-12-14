// body for tools/measure/motion/evalq.mjs: renders the named QA states in this page and returns them as PNGs (saved next to the
// out json), to tell a state that is wrong in itself from one that qa.mjs drew wrong
const NAMES = (typeof __NAMES !== 'undefined' && __NAMES) || ['redbrick_web', 'glacier_web', 'redbrick_webpair', 'glacier_webpair'], Q = SCENE.QA(), cv = document.getElementById('c'), png = {};
for (const name of NAMES) { const q = Q.states.find((s) => s[0] === name); if (!q) continue; const S = typeof q[1] === 'function' ? q[1]() : q[1];
  SCENE.state = S; SCENE.render(S.t + 0.01); const g = cv.getContext('webgl2'), w = cv.width, h = cv.height, b = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b);
  const c2 = document.createElement('canvas'); c2.width = w; c2.height = h; const x = c2.getContext('2d'), im = x.createImageData(w, h);
  for (let y = 0; y < h; y++) im.data.set(b.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4); x.putImageData(im, 0, 0); png['shot_' + name] = c2.toDataURL('image/png'); }
return { png, n: Object.keys(png).length };
