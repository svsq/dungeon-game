// body for tools/measure/motion/evalq.mjs: the cells round the hero in the looks' web QA states (# rock, . floor, other digits as
// the map has them, H the hero), to see whether the floor he stands on is a pocket the rock's drawing covers
const NAMES = ['redbrick_web', 'glacier_web'], T = DATA.TILE, Q = SCENE.QA(), out = {}, R0 = 6;
for (const name of NAMES) { const q = Q.states.find((s) => s[0] === name); if (!q) continue; const S = typeof q[1] === 'function' ? q[1]() : q[1], R = S.run, m = R.map;
  const hx = Math.floor(R.hero.x / T), hy = Math.floor(R.hero.y / T), rows = [];
  for (let y = hy - R0; y <= hy + R0; y++) { let s = ''; for (let x = hx - R0; x <= hx + R0; x++) { const c = x < 0 || y < 0 || x >= m.W || y >= m.H ? ' ' : m.cells[y * m.W + x];
    s += x === hx && y === hy ? 'H' : c === 0 ? '#' : c === 1 ? '.' : String(c); } rows.push(s); }
  out[name] = { cell: [hx, hy], W: m.W, H: m.H, room: (m.rooms.find((r) => hx >= r.x && hx < r.x + r.w && hy >= r.y && hy < r.y + r.h) || {}).type || null, rows }; }
return out;
