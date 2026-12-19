// The halls' dressing of the looks' floors as set-pieces read it, under Node:
//   node tools/measure/setpieces/count.cjs [--seeds 1-12] [--json out.json]
// per look over the floors of the look runs (red brick 1–2, glacier 3–4): the lids (hatches and grates lying flat in the floor) a
// floor and a room, the kinds of lid a room holds, the share of the solid things against a wall that stand in a row of LINE_LEAST or
// more along it with no one set-piece holding the row (decor `g`), the rows with two standing lights or more, the same painting side by
// side along a wall (a boss's hall, laid whole to its look's plan, left out), and the set-pieces laid (rooms' `sets`; a floor laid before them counts its plans).
const path = require('path'), fs = require('fs'), ROOT = path.resolve(__dirname, '../../..');
const D = require(path.join(ROOT, 'live/data.js'));
const { SEQUENCE_FLOORS, layLookFloor } = require(path.join(ROOT, 'tools/lib/lookfloors.cjs'));
const { TILE } = D;
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const [lo, hi] = opt('seeds', '1-12').split('-').map(Number), SEEDS = Array.from({ length: (hi || lo) - lo + 1 }, (_, i) => lo + i);
// a row: things by a wall whose drawn edges stand no more than --gap cells apart along it (2), LINE_LEAST of them or more
const LINE_GAP = +opt('gap', 2) * TILE, LINE_LEAST = 3, STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
const LID = /^(hatch|grate)_/;
const mean = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0), round = (v) => +v.toFixed(3);
const rock = (m, x, y) => x < 0 || y < 0 || x >= m.W || y >= m.H || m.cells[y * m.W + x] === 0;
const inBox = (r, x, y) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h;
const roomOf = (m, x, y) => m.rooms.find((r) => inBox(r, x, y) && m.cells[y * m.W + x] === 1);
const widthOf = (d) => D.PROP_W[d.alt || d.n] || D.PROP_W[d.n] || TILE;

function measureFloor(m) {
  const lids = m.decals.filter((d) => LID.test(d.n)), byRoom = new Map();
  for (const d of lids) { const r = roomOf(m, Math.floor(d.x / TILE), Math.floor(d.y / TILE)); const id = r ? r.id : -1; if (!byRoom.has(id)) byRoom.set(id, []); byRoom.get(id).push(d.n); }
  const roomLids = [...byRoom.entries()].filter(([id]) => id >= 0).map(([, ns]) => ns);
  let back = 0, inLine = 0, lanternLines = 0, sameSide = 0;
  const L = D.FLOOR_LOOKS[m.look], standing = (d) => !!L.light.stand[d.alt || d.n] || !!D.STAND_FLAME[d.n];
  for (const r of m.rooms) { if (r.type === 'shop' || r.type === 'secret' || r.type === 'boss') continue;
    const things = m.decor.filter((d) => !d.wall && d.solid && d.r === r.id).map((d) => ({ d, fx: Math.floor(d.x / TILE), fy: Math.floor((d.y - 1) / TILE) }))
      .filter((q) => STEPS.some(([dx, dy]) => rock(m, q.fx + dx, q.fy + dy)));
    back += things.length;
    const gapX = (a, b) => Math.abs(a.d.x - b.d.x) - (widthOf(a.d) + widthOf(b.d)) / 2;
    const along = (a, b) => (Math.abs(a.fy - b.fy) <= 1 && gapX(a, b) <= LINE_GAP) || (Math.abs(a.fx - b.fx) <= 1 && Math.abs(a.fy - b.fy) <= LINE_GAP / TILE + 1);
    const seen = new Set();
    for (let i = 0; i < things.length; i++) for (let j = i + 1; j < things.length; j++) if (along(things[i], things[j]) && (things[i].d.alt || things[i].d.n) === (things[j].d.alt || things[j].d.n)) sameSide++;
    for (const start of things) { if (seen.has(start)) continue; const chain = [start]; seen.add(start);
      for (let i = 0; i < chain.length; i++) for (const q of things) if (!seen.has(q) && along(chain[i], q)) { seen.add(q); chain.push(q); }
      if (chain.length < LINE_LEAST || chain.every((q) => q.d.g !== undefined && q.d.g === chain[0].d.g)) continue;
      inLine += chain.length; if (chain.filter((q) => standing(q.d)).length >= 2) lanternLines++; } }
  const sets = m.rooms.flatMap((r) => r.sets || []), plans = m.rooms.filter((r) => r.plan && r.type !== 'boss').map((r) => r.plan);
  return { lids: lids.length, lidRooms: roomLids.length, lidsPerLidRoom: mean(roomLids.map((ns) => ns.length)), mostLidsInRoom: Math.max(0, ...roomLids.map((ns) => ns.length)),
    kindsPerLidRoom: mean(roomLids.map((ns) => new Set(ns).size)), mixedLidRooms: roomLids.filter((ns) => new Set(ns).size > 1).length,
    back, inLine, lineShare: back ? inLine / back : 0, lanternLines, sameSide, setsLaid: sets.length, setKinds: [...new Set(sets.length ? sets : plans)] };
}

const out = {};
for (const seed of SEEDS) for (const f of SEQUENCE_FLOORS) { const m = layLookFloor(seed, f), q = measureFloor(m);
  (out[m.look] = out[m.look] || []).push({ seed, f, ...q }); }
const summary = {};
for (const [look, rows] of Object.entries(out)) { const kinds = new Set(rows.flatMap((q) => q.setKinds));
  summary[look] = { floors: rows.length, lidsPerFloor: round(mean(rows.map((q) => q.lids))), mostLidsOnFloor: Math.max(...rows.map((q) => q.lids)),
    lidsPerLidRoom: round(mean(rows.filter((q) => q.lidRooms).map((q) => q.lidsPerLidRoom))), mostLidsInRoom: Math.max(...rows.map((q) => q.mostLidsInRoom)),
    kindsPerLidRoom: round(mean(rows.filter((q) => q.lidRooms).map((q) => q.kindsPerLidRoom))), mixedLidRooms: rows.reduce((a, q) => a + q.mixedLidRooms, 0),
    lineShare: round(rows.reduce((a, q) => a + q.inLine, 0) / Math.max(1, rows.reduce((a, q) => a + q.back, 0))), backPerFloor: round(mean(rows.map((q) => q.back))),
    lanternLinesPerFloor: round(mean(rows.map((q) => q.lanternLines))), sameSidePerFloor: round(mean(rows.map((q) => q.sameSide))),
    setsPerFloor: round(mean(rows.map((q) => q.setsLaid))), distinctSetKindsPerFloor: round(mean(rows.map((q) => q.setKinds.length))), distinctSetKinds: kinds.size };
}
console.log(JSON.stringify(summary, null, 1));
if (opt('json')) fs.writeFileSync(opt('json'), JSON.stringify({ summary, floors: out }, null, 1));
