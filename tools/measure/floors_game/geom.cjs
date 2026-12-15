// node tools/measure/floors_game/geom.cjs [--seeds 1-40]
// How a floor of the look runs is built, against the flooded caves (campaign floors 9–10) as the author's model: room shapes, the share
// of the floor in the rooms' boxes and outside them (corridors), the 1–2 cell wide floor (a cell with walls on both sides of an axis),
// and how much of the floor lies in a straight-walled box.
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js')), { SEQUENCE_FLOORS, layLookFloor } = require(path.join(ROOT, 'tools/lib/lookfloors.cjs'));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [a, b] = arg('seeds', '1-40').split('-').map(Number);
const sets = { looks: { floors: SEQUENCE_FLOORS, lay: layLookFloor }, caves: { floors: [9, 10], lay: (seed, f) => DG.genFloor((seed * 31 + f * 1013) >>> 0, f, { mode: 'campaign', runSeed: seed, from: 1, town: 0 }) } };
for (const [name, S] of Object.entries(sets)) { const shapes = {}; let floor = 0, inRooms = 0, narrow = 0, n = 0, rooms = 0;
  for (let seed = a; seed <= b; seed++) for (const f of S.floors) { const m = S.lay(seed, f), W = m.W; n++;
    const boxed = new Set(); for (const r of m.rooms) { rooms++; shapes[r.shape || r.form || 'none'] = (shapes[r.shape || r.form || 'none'] || 0) + 1; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) boxed.add(y * W + x); }
    for (let k = 0; k < m.cells.length; k++) { if (m.cells[k] !== 1) continue; floor++; if (boxed.has(k)) inRooms++;
      const wall = (d) => m.cells[k + d] !== 1 && m.cells[k + d] !== 6; if ((wall(1) && wall(-1)) || (wall(W) && wall(-W)) || (wall(1) && wall(-2 + 0) && false)) narrow++; } }
  console.log(`${name}: ${n} floors, rooms a floor ${(rooms / n).toFixed(1)}, floor in room boxes ${(100 * inRooms / floor).toFixed(1)}%, one-cell-wide floor ${(100 * narrow / floor).toFixed(1)}%, shapes ${JSON.stringify(shapes)}`); }
