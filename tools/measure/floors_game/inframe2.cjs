// node tools/measure/floors_game/inframe2.cjs [--seeds 1-40]
// inframe.cjs with the looks' own breakable props (data_looks.js `breaks`) counted as answering a blow: per hall-centred frame the
// standing props that only shake, the breakables (pots + the look's barrels, crates, sacks), the chests, and the share that answer.
// Also: which tier-3 chests the props-aware walk from the spawn cannot reach, and whether they sit in a secret room.
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js')), D = require(path.join(ROOT, 'live/data.js'));
const TILE = D.TILE, arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [a, b] = arg('seeds', '1-40').split('-').map(Number), VIEW = { w: 1920 / D.ZOOM / TILE, h: 1080 / D.ZOOM / TILE };
const USES = new Set(['bones', 'skel_cv', 'skel_mg', 'candles', 'coffin', 'wreck_cv']);
const q = (l, p) => { const s = [...l].sort((x, y) => x - y); return s[Math.min(s.length - 1, Math.floor(p * s.length))]; };
for (const look of ['redbrick', 'glacier']) { const dead = [], brk = [], live = [], share = [], perFloor = { pots: [], breaks: [], chests: [] }; let c3 = 0, c3secret = 0, c3other = [];
  const breaks = D.FLOOR_LOOKS[look].breaks;
  for (let seed = a; seed <= b; seed++) for (const f of look === 'redbrick' ? [1, 2] : [3, 4]) { const m = DG.genFloor((seed * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed: seed, from: 1, town: 0 });
    const lookBreaks = m.decor.filter((d) => !d.wall && breaks[d.n]);
    perFloor.pots.push(m.pots.filter((p) => p.kind !== 'gold' && p.kind !== 'goldpile').length); perFloor.breaks.push(lookBreaks.length); perFloor.chests.push(m.chests.length);
    for (const c of m.chests) if (c.tier >= 3) { c3++; const r = m.rooms[DG.roomAt(m, c.x, c.y)]; if (r && r.type === 'secret') c3secret++; else c3other.push(`s${seed}f${f}:${r ? r.type : '-'}`); }
    for (const r of m.rooms) { if (r.type === 'shop' || r.type === 'secret') continue; const inV = (o) => Math.abs(o.x / TILE - (r.x + r.w / 2)) < VIEW.w / 2 && Math.abs(o.y / TILE - (r.y + r.h / 2)) < VIEW.h / 2;
      const standing = m.decor.filter((d) => !d.wall && d.solid && inV(d)), useless = standing.filter((d) => !USES.has(d.n) && !breaks[d.n] && !d.n.startsWith('shop_') && d.secret === undefined);
      const p = m.pots.filter(inV).length + lookBreaks.filter(inV).length, c = m.chests.filter(inV).length; dead.push(useless.length); brk.push(p); live.push(p + c);
      share.push((p + c) / Math.max(1, p + c + useless.length)); } }
  console.log(`${look}: frame round a hall's middle: only-shake props median ${q(dead, 0.5)} p90 ${q(dead, 0.9)}; breakables median ${q(brk, 0.5)}; +chests median ${q(live, 0.5)}; share that answers median ${(100 * q(share, 0.5)).toFixed(0)}%`);
  console.log(`  a floor: pots median ${q(perFloor.pots, 0.5)}, look breakables median ${q(perFloor.breaks, 0.5)}, chests median ${q(perFloor.chests, 0.5)}; tier-3 chests ${c3}, in secret rooms ${c3secret}, elsewhere ${c3other.slice(0, 8).join(' ')}`); }
