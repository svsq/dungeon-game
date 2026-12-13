// body for tools/measure/motion/evalq.mjs: every standing light of the looks' overview states, the art it is painted with, its height
// against the flame height the scene gives it (STAND), and the props and chests standing in front of it (lower on screen, overlapping)
const NAMES = ['zone_glacier', 'zone_redbrick', 'glacier_light', 'redbrick_light'];
const Q = SCENE.QA(), out = {}, H = (n) => (window.SIZES && (SIZES.HEIGHT || SIZES)[n]) || null;
for (const name of NAMES) { const q = Q.states.find((s) => s[0] === name); if (!q) continue;
  const S = typeof q[1] === 'function' ? q[1]() : q[1], R = S.run, m = R.map, cam = R.cam;
  const fronts = [...m.decor.map((d) => ({ n: d.alt || d.n, x: d.x, y: d.y })), ...R.chests.map((c) => ({ n: 'chest:' + (c.kind || ''), x: c.x, y: c.y }))];
  out[name] = { kinds: m.torches.map((t) => t.kind).join(','), stands: m.decor.filter((d) => d.n === 'torch_stand').map((d) => {
    const front = fronts.filter((f) => f.y > d.y && f.y - d.y < 40 && Math.abs(f.x - d.x) < 30).map((f) => `${f.n}@${Math.round(f.x - d.x)},${Math.round(f.y - d.y)}`);
    return { at: [Math.round(d.x - cam[0]), Math.round(d.y - cam[1])], art: d.alt || d.n, h: H(d.alt || d.n), front }; }) }; }
return out;
