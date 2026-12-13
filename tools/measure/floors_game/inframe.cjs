// node tools/measure/floors_game/inframe.cjs [--seeds 1-40]
// What a frame of the looks run's floors holds round each hall's middle (the default zoom's 60×34 cells window): the standing props
// a blow only shakes, the breakable pots, the chests, and the share of the props in view that do something when touched.
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js')), D = require(path.join(ROOT, 'live/data.js'));
const TILE = D.TILE, arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [a, b] = arg('seeds', '1-40').split('-').map(Number), VIEW = { w: 1920 / D.ZOOM / TILE, h: 1080 / D.ZOOM / TILE };
const USES = new Set(['bones', 'skel_cv', 'skel_mg', 'candles', 'coffin', 'wreck_cv']);
const q = (l, p) => { const s = [...l].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
for (const look of ['redbrick', 'glacier']) { const dead = [], pots = [], live = [], share = [];
  for (let seed = a; seed <= b; seed++) for (const f of look === 'redbrick' ? [1, 2] : [3, 4]) { const m = DG.genFloor((seed * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed: seed, from: 1, town: 0 });
    for (const r of m.rooms) { if (r.type === 'shop' || r.type === 'secret') continue; const inV = (o) => Math.abs(o.x / TILE - (r.x + r.w / 2)) < VIEW.w / 2 && Math.abs(o.y / TILE - (r.y + r.h / 2)) < VIEW.h / 2;
      const standing = m.decor.filter((d) => !d.wall && d.solid && inV(d)), useless = standing.filter((d) => !USES.has(d.n) && !d.n.startsWith('shop_') && d.secret === undefined);
      const p = m.pots.filter(inV).length, c = m.chests.filter(inV).length; dead.push(useless.length); pots.push(p); live.push(p + c);
      share.push((p + c) / Math.max(1, p + c + useless.length)); } }
  console.log(`${look}: a frame round a hall's middle holds standing props that only shake: median ${q(dead, 0.5)}, p90 ${q(dead, 0.9)}; breakable pots median ${q(pots, 0.5)}; pots+chests median ${q(live, 0.5)}; share of the things in view that do something: median ${(100 * q(share, 0.5)).toFixed(0)}%`); }
