// live/sim_slants.js — a floor's slanted walls as its bodies meet them (dungeon_slants.js reads them off the cells; a look's wall band says
// whether its walls slant, data_looks.js): the rock a slant cuts off is floor up to the slant's line for whoever walks, flies or looks
// across it. One of the sim's files (ARCHITECTURE.md §4.2), loaded before sim_core.js; the scene draws the same columns.
(function (root) {
  const SIMX = (root.SIMX = root.SIMX || {}), { rev } = SIMX;
  const D = root.DATA || require('./data.js'), DG = root.DUNGEON || require('./dungeon.js'), { TILE } = D;
  const ROCK = 0, FLOOR = 1, SECRET_WALL = 4;
  // a door's frame stands upright: the walls this many rows over and under a door's cell, a column either side, keep their whole cells
  const FIXTURE_ROWS = 2, FIXTURE_COLUMNS = 1;
  const NONE = { columns: [], cut: new Map() }, KEPT = new WeakMap();
  // the floor's slanted columns (wallSlants' records, each with `back`: whether its wall stands over its floor) and `cut`, the column
  // by the cell of rock it gives to the floor. An unfound cache is rock, a column whose floor is no plain floor (a pit, water) or
  // that stands by a door keeps its whole cells, and so does one whose cut would open a cache's fake wall
  const wallSlantsOf = (m) => { const spec = (D.floorLookOf(m).wallBand || {}).slant; if (!spec || !m.cells) return NONE;
    const key = rev(m), kept = KEPT.get(m); if (kept && kept.key === key) return kept.slants;
    const W = m.W, hid = SIMX.secretMask(m), pits = new Set(m.pits || []), at = (x, y) => (x < 0 || y < 0 || x >= W || y >= m.H ? ROCK : m.cells[y * W + x]);
    const open = (x, y) => { const v = at(x, y); return v !== ROCK && v !== SECRET_WALL && !hid.has(y * W + x); }, plain = (x, y) => at(x, y) === FLOOR && !pits.has(y * W + x);
    const upright = new Set();
    for (const d of m.doors || []) for (const [x, y] of d.cells) for (let j = -FIXTURE_ROWS; j <= FIXTURE_ROWS; j++) for (let i = -FIXTURE_COLUMNS; i <= FIXTURE_COLUMNS; i++) upright.add((y + j) * W + x + i);
    const slants = { columns: [], cut: new Map() };
    for (const q of DG.wallSlants(open, W, m.H, spec)) { const back = q.wall === 'back', cells = DG.slantCutCells(q);
      if (!plain(...DG.slantFloorCell(q)) || upright.has(cells[0][1] * W + q.x) || cells.some(([x, y]) => at(x, y) !== ROCK)) continue;
      const column = { ...q, back }; slants.columns.push(column);
      for (const [x, y] of cells) slants.cut.set(y * W + x, column); }
    KEPT.set(m, { key, slants }); return slants; };
  // the slant whose cut-off rock the world px (x, y) lies in, on the floor's side of its line (none: undefined)
  const slantFloorAt = (m, x, y) => { const column = wallSlantsOf(m).cut.get(Math.floor(y / TILE) * m.W + Math.floor(x / TILE));
    return column && DG.slantFloorSide(column, x / TILE, y / TILE) ? column : undefined; };
  // the cell a body at the world px (x, y) stands on, [x, y]: the point's own, or the floor cell a slant's cut-off rock opens onto, so
  // what is kept by cell (a way field, the fog, a room) finds a body that stands by a slanted wall
  const footCell = (m, x, y) => { const column = slantFloorAt(m, x, y); return column ? DG.slantFloorCell(column) : [Math.floor(x / TILE), Math.floor(y / TILE)]; };
  const footKey = (m, x, y) => { const [tx, ty] = footCell(m, x, y); return ty * m.W + tx; };
  Object.assign(SIMX, { wallSlantsOf, slantFloorAt, footCell, footKey });
})(typeof window !== 'undefined' ? window : globalThis);
