// body for tools/measure/motion/evalq.mjs: how much of each wall sconce (and standing lantern) shows in the looks' QA states.
// Each state is rendered twice, the second time with the sconce sprite tinted pure green; a sconce pixel that does not change is covered.
// Also lists the standing lights whose flame height (STAND) does not come from their own painting.
const NAMES = ['zone_glacier', 'zone_redbrick', 'zone_glacier_rim', 'zone_redbrick_rim', 'glacier_light', 'redbrick_light'];
const Q = SCENE.QA(), cv = document.getElementById('c'), out = {}, png = {};
const grab = () => { const g = cv.getContext('webgl2') || cv.getContext('webgl'); const w = cv.width, h = cv.height, b = new Uint8Array(w * h * 4); g.readPixels(0, 0, w, h, g.RGBA, g.UNSIGNED_BYTE, b); return { w, h, b }; };
const was = LIB.sprite;
for (const name of NAMES) { const q = Q.states.find((s) => s[0] === name); if (!q) { out[name] = 'missing'; continue; }
  const S = typeof q[1] === 'function' ? q[1]() : q[1], boxes = [];
  SCENE.state = S;
  LIB.sprite = function (n, x, y, o = {}) { if (n === 'torch_sconce' && !o.m) boxes.push([x, y, o.w || 0, o.h || 0]); return was.apply(this, arguments); };
  SCENE.render(S.t + 0.01); const A = grab(); png[name] = cv.toDataURL('image/png');
  LIB.sprite = function (n, x, y, o = {}) { if (n === 'torch_sconce') o = Object.assign({}, o, { u: Object.assign({}, o.u, { tint: [0, 40, 0, 1] }) }); return was.call(this, n, x, y, o); };
  SCENE.render(S.t + 0.01); const B = grab(); LIB.sprite = was;
  const sx = A.w / 1920, sy = A.h / 1080, res = [];
  for (const [x, y, w, h] of boxes) { let n = 0, ch = 0;
    for (let py = Math.max(0, Math.floor(y * sy)); py < Math.min(A.h, (y + h) * sy); py++) for (let px = Math.max(0, Math.floor(x * sx)); px < Math.min(A.w, (x + w) * sx); px++) {
      const i = ((A.h - 1 - py) * A.w + px) * 4; n++; if (Math.abs(A.b[i + 1] - B.b[i + 1]) > 6) ch++; }
    res.push({ box: [x, y, w, h].map(Math.round), shown: n ? +(ch / n).toFixed(3) : null }); }
  const m = S.run.map, look = DATA.floorLookOf ? DATA.floorLookOf(m) : null;
  out[name] = { look: look && look.id, sconces: m.torches.filter((t) => t.kind === 'wall').length, drawn: res,
    stands: [...new Set(m.decor.filter((d) => d.n === 'torch_stand' || d.alt).map((d) => (d.alt || '-') + '<' + d.n))].slice(0, 20) }; }
return { out, png };
