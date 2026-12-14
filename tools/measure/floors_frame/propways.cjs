// node tools/measure/floors_frame/propways.cjs [--seeds 20] [--floors 1,2,3,4] [--top 12]
// How the looks floors' standing props sit against the ways through a room:
//  mouth  — a floor cell just outside a room's rectangle that leads on (corridor or next room); its inner cell is the room cell next to it
//  coverTop — a mouth in the top wall whose opening (one cell wide, WALL_H high above the room's top line) is hidden by a prop's
//    painted box by COVER_SHARE or more: the way up reads as shut although the cells are free
//  nearMouth — a solid prop on a mouth's inner cell or the cell in front of it
//  centre — a solid prop at CENTRE_GAP cells or more from every non-floor cell of its room (stands in the middle, off the walls)
//  plug — a solid prop BIG_W view px wide or wider whose cells touch, above or below, a narrow way (a walkable run NARROW cells wide or
//    less across, for WAY.length cells straight away from the prop, so gaps between props do not count); plugView — such a way above the prop that the prop's painted box hides by COVER_SHARE of a cell or more
//    (counted with the prop cells narrowing the way); plugsHidingWayUpByRule — the generator's own rule for it (dungeon_ways.js
//    `hidesWayUp`, the way's rock only), pieces of the rooms that keep their own layout (a look's `ways.skip`, the shop) left out
//  blockedCellShare — the share of the rooms' floor cells that props block
//  detour — the walk between a room's mouths with props against without, (blocked path / free path), over rooms with 2+ mouths
const vm = require('vm'), fs = require('fs'), path = require('path');
const ROOT = path.resolve(__dirname, '../../..');
const sandbox = { window: {} }; vm.createContext(sandbox);
for (const f of ['assets.js', 'sizes.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, 'live', f), 'utf8'), sandbox);
const SIZES = sandbox.window.SIZES;
const DG = require(path.join(ROOT, 'live/dungeon.js')), D = require(path.join(ROOT, 'live/data.js')), DGX = globalThis.DGX, TILE = D.TILE;
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1]; };
const SEEDS = +arg('--seeds', 20), FLOORS = arg('--floors', '1,2,3,4').split(',').map(Number), TOP = +arg('--top', 12);
const WALL_H = 64, COVER_SHARE = 0.4, CENTRE_GAP = +arg('--gap', 2), BIG_W = 48, NARROW = 3, WAY = [1, 2, 3];
const layFloor = (runSeed, f) => DG.genFloor((runSeed * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed, from: 1, town: 0 });
const SZ = (n) => SIZES[n] || null;
const bfs = (m, from, blocked) => { const dist = new Int32Array(m.W * m.H).fill(-1), q = [from]; dist[from] = 0;
  for (let i = 0; i < q.length; i++) { const k = q[i], x = k % m.W, y = (k / m.W) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const nx = x + dx, ny = y + dy, nk = ny * m.W + nx;
      if (nx < 0 || ny < 0 || nx >= m.W || ny >= m.H || dist[nk] >= 0 || m.cells[nk] !== 1 || blocked.has(nk)) continue; dist[nk] = dist[k] + 1; q.push(nk); } }
  return dist; };
const out = {}, worst = [];
for (const f of FLOORS) { const acc = { rooms: 0, mouths: 0, topMouths: 0, coverTop: 0, nearMouth: 0, solids: 0, centre: 0, detourSum: 0, detourN: 0, detourBad: 0, cut: 0 };
  let lookId; acc.big = 0; acc.plug = 0; acc.plugView = 0; acc.byRule = 0; const plugs = [];
  for (let sd = 1; sd <= SEEDS; sd++) { const m = layFloor(sd, f); lookId = m.look; const at = (x, y) => (x < 0 || y < 0 || x >= m.W || y >= m.H ? 0 : m.cells[y * m.W + x]);
    const blocked = new Set(m.block || []), solids = m.decor.filter((d) => d.solid && !d.wall);
    const walk = (x, y) => at(x, y) === 1 && !blocked.has(y * m.W + x);
    const runAcross = (x, y, horizontal) => { let n = 1; for (const s of [-1, 1]) for (let i = 1; i <= NARROW; i++) { if (!(horizontal ? walk(x + s * i, y) : walk(x, y + s * i))) break; n++; } return n; };
    const L = D.floorLookOf(m), keeper = DGX.wayKeeper({ look: L, W: m.W, at, rooms: m.rooms, exit: m.exit }), ownLayout = (d) => d.r !== undefined && L.dress.ways && L.dress.ways.skip.includes(m.rooms[d.r].type);
    for (const d of solids) if (!ownLayout(d) && keeper.hidesWayUp(d.alt || d.n, d.x, d.y)) acc.byRule++;
    for (const d of solids) { const sz = SZ(d.alt || d.n); if (!sz || sz[0] < BIG_W) continue; acc.big++;
      const y = Math.floor(d.y / TILE), x0 = Math.floor((d.x - sz[0] / 2 + 4) / TILE), x1 = Math.floor((d.x + sz[0] / 2 - 4) / TILE); let plug = false, view = false;
      for (let x = x0; x <= x1; x++) for (const dy of [-1, 1]) { if (!WAY.every((i) => walk(x, y + dy * i) && runAcross(x, y + dy * i, true) <= NARROW)) continue; plug = true;
        if (dy < 0) { const top = d.y + 4 - sz[1], cy0 = (y - 1) * TILE; if (Math.max(0, Math.min(cy0 + TILE, d.y + 4) - Math.max(cy0, top)) / TILE >= COVER_SHARE) view = true; } }
      if (plug) { acc.plug++; plugs.push({ floor: f, seed: sd, prop: d.alt || d.n, cell: [Math.floor(d.x / TILE), y], hidesWayUp: view }); } if (view) acc.plugView++; }
    for (const r of m.rooms) { if (r.type === 'secret') continue; acc.rooms++;
      const inR = (x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h, mouths = [];
      for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { if (at(x, y) !== 1) continue;
        for (const [dx, dy, side] of [[0, -1, 'top'], [0, 1, 'bottom'], [-1, 0, 'left'], [1, 0, 'right']]) if (!inR(x + dx, y + dy) && at(x + dx, y + dy) === 1) mouths.push({ x, y, ox: x + dx, oy: y + dy, side }); }
      acc.mouths += mouths.length;
      for (const mo of mouths) { const ins = [[mo.x, mo.y], [mo.x - (mo.ox - mo.x), mo.y - (mo.oy - mo.y)]];
        if (ins.some(([x, y]) => blocked.has(y * m.W + x))) acc.nearMouth++;
        if (mo.side !== 'top') continue; acc.topMouths++;
        const ox0 = mo.x * TILE, ox1 = ox0 + TILE, oy1 = r.y * TILE, oy0 = oy1 - WALL_H; let hid = 0, by = null;
        for (const d of m.decor) { const s = SZ(d.alt || d.n); if (!s || d.wall) continue; const [w, h] = s, bx0 = d.x - w / 2, bx1 = d.x + w / 2, by0 = d.y + 4 - h, by1 = d.y + 4;
          const a = Math.max(0, Math.min(ox1, bx1) - Math.max(ox0, bx0)) * Math.max(0, Math.min(oy1, by1) - Math.max(oy0, by0)) / (TILE * WALL_H);
          if (a > hid) { hid = a; by = d.alt || d.n; } }
        if (hid >= COVER_SHARE) { acc.coverTop++; worst.push({ floor: f, seed: sd, room: r.id, plan: r.plan || r.type, mouth: [mo.x, mo.y], prop: by, hidden: +hid.toFixed(2) }); } }
      const near = (x, y) => { for (let dy = -CENTRE_GAP; dy <= CENTRE_GAP; dy++) for (let dx = -CENTRE_GAP; dx <= CENTRE_GAP; dx++) if (at(x + dx, y + dy) !== 1) return true; return false; };
      for (const d of solids) { const x = Math.floor(d.x / TILE), y = Math.floor(d.y / TILE); if (!inR(x, y)) continue; acc.solids++; if (!near(x, y)) acc.centre++; }
      let cellsN = 0, blockedN = 0; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) if (at(x, y) === 1) { cellsN++; if (blocked.has(y * m.W + x)) blockedN++; }
      acc.cellsN = (acc.cellsN || 0) + cellsN; acc.blockedN = (acc.blockedN || 0) + blockedN;
      const ends = [...new Map(mouths.map((mo) => [mo.y * m.W + mo.x, mo])).values()];
      for (let i = 0; i + 1 < ends.length; i++) { const a = ends[i], b = ends[i + 1]; if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) < 3) continue;
        const ka = a.y * m.W + a.x, kb = b.y * m.W + b.x, free = bfs(m, ka, new Set())[kb], withP = bfs(m, ka, blocked)[kb];
        if (free <= 0) continue; if (withP < 0 || blocked.has(ka) || blocked.has(kb)) { acc.cut++; continue; }
        const k = withP / free; acc.detourSum += k; acc.detourN++; if (k > 1.5) acc.detourBad++; } } }
  out[f] = { look: lookId, roomsPerFloor: +(acc.rooms / SEEDS).toFixed(1), mouthsPerFloor: +(acc.mouths / SEEDS).toFixed(1),
    topMouthsCoveredPerFloor: +(acc.coverTop / SEEDS).toFixed(2), topMouthCoveredShare: +(acc.coverTop / Math.max(1, acc.topMouths)).toFixed(3),
    mouthsWithSolidInFront: +(acc.nearMouth / Math.max(1, acc.mouths)).toFixed(3), solidPropsInRoomsPerFloor: +(acc.solids / SEEDS).toFixed(1),
    centreShare: +(acc.centre / Math.max(1, acc.solids)).toFixed(3), meanDetour: +(acc.detourSum / Math.max(1, acc.detourN)).toFixed(3),
    detourOver1_5: acc.detourBad, mouthPairsCut: acc.cut, blockedCellShare: +((acc.blockedN || 0) / Math.max(1, acc.cellsN || 0)).toFixed(3), bigSolidsPerFloor: +(acc.big / SEEDS).toFixed(1), plugsPerFloor: +(acc.plug / SEEDS).toFixed(2),
    plugsHidingWayUpPerFloor: +(acc.plugView / SEEDS).toFixed(2), plugsHidingWayUpByRulePerFloor: +(acc.byRule / SEEDS).toFixed(2) };
  const byP = {}; for (const q of plugs) byP[q.prop] = (byP[q.prop] || 0) + 1; out[f].plugByProp = Object.entries(byP).sort((a, b) => b[1] - a[1]).slice(0, 14);
  out[f].plugExamples = plugs.filter((q) => q.hidesWayUp).slice(0, 4); }
const byProp = {}; for (const w of worst) byProp[w.prop] = (byProp[w.prop] || 0) + 1;
console.log(JSON.stringify({ floors: out, coverTopByProp: Object.entries(byProp).sort((a, b) => b[1] - a[1]), examples: worst.slice(0, TOP) }, null, 1));
