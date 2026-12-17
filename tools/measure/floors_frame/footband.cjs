// The looks' wall feet: the share of the floor cells along the walls (a floor cell with the rock right above or under it, a top or
// bottom wall's foot, and with it at a side) that the dressing's foot pieces (its pools `foot` and `row`) cover, by each piece's drawn
// width (live/sizes.js DECAL_LONG times its scale), and the decals by where they lie: at a wall's foot, in the rest of the floor.
//   node tools/measure/floors_frame/footband.cjs
const fs = require('node:fs'), vm = require('node:vm'), path = require('node:path');
const { generateFloors, LOOKS_MODE, LOOKS_FLOORS } = require('../floorrich.cjs');
const { D } = { D: require('../../../live/data.js') };

const box = { window: {} }; vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../../../live/sizes.js'), 'utf8'), box);
const { DECAL_LONG, DECAL_LONG_DEFAULT } = box.window.SIZE_TABLES;
const TILE = D.TILE, N4 = [[0, -1], [0, 1], [-1, 0], [1, 0]];
const widthOf = (d) => (DECAL_LONG[d.n] ?? DECAL_LONG_DEFAULT) * d.s;

const maps = generateFloors(LOOKS_MODE, LOOKS_FLOORS);
for (const look of ['redbrick', 'glacier']) {
  const mine = maps.filter((m) => m.look === look), pools = D.FLOOR_LOOKS[look].dress.pools, footNames = new Set([...pools.foot, ...(pools.row || [])]);
  let cells = 0, covered = 0, rowCells = 0, rowCovered = 0, atFoot = 0, elsewhere = 0, decals = 0;
  for (const m of mine) {
    const floor = (x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && m.cells[y * m.W + x] === 1;
    const rock = (x, y) => x < 0 || y < 0 || x >= m.W || y >= m.H || m.cells[y * m.W + x] === 0;
    const foot = new Set(), rowFoot = new Set();
    for (let y = 0; y < m.H; y++) for (let x = 0; x < m.W; x++) if (floor(x, y) && N4.some(([dx, dy]) => rock(x + dx, y + dy))) {
      foot.add(y * m.W + x); if (rock(x, y - 1) || rock(x, y + 1)) rowFoot.add(y * m.W + x); }
    const hit = new Set();
    for (const d of m.decals) { decals++;
      const cx = Math.floor(d.x / TILE), cy = Math.floor(d.y / TILE);
      if (foot.has(cy * m.W + cx)) atFoot++; else elsewhere++;
      if (!footNames.has(d.n)) continue;
      const half = widthOf(d) / 2;
      for (let x = Math.floor((d.x - half) / TILE); x <= Math.floor((d.x + half - 0.01) / TILE); x++) if (foot.has(cy * m.W + x)) hit.add(cy * m.W + x); }
    cells += foot.size; covered += [...hit].length; rowCells += rowFoot.size; rowCovered += [...hit].filter((k) => rowFoot.has(k)).length;
  }
  const f = (v) => v.toFixed(2);
  console.log(`${look}: ${mine.length} floors, foot cells covered ${f(covered / cells)} (top and bottom walls ${f(rowCovered / rowCells)}), decals ${(decals / mine.length).toFixed(1)} a floor, at a wall's foot ${f(atFoot / decals)} of them`);
}
