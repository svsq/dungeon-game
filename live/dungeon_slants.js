// live/dungeon_slants.js — the slanted stretches of a floor's walls: where the edge of the floor steps along a wall that runs across
// the screen, the rock that sticks out is cut on a slant from step to step, so the wall runs obliquely instead of in a staircase of
// whole cells. A pure reading of the cells: the sim walks its bodies and flies its shots along it (sim_slants.js), the scene draws the
// wall along it.
(function (root) {
  const DGX = root.DGX;
  // a wall across the screen by the side of the floor it stands on: `back` over the floor (its face seen), `front` under it (its top
  // seen). `out` is the way its rock sticks out into the floor, in rows; the line of a column is the row its rock ends on
  const WALLS = {
    back: { out: 1, line: (open, x, y) => open(x, y) && !open(x, y - 1) },
    front: { out: -1, line: (open, x, y) => !open(x, y) && open(x, y - 1) },
  };
  const LEFT = -1, RIGHT = 1;

  // how far the wall beside a stretch's end lies back from it, in rows: 0 when it lies level or sticks out farther, Infinity when
  // the floor beside the end runs off the map
  const recessOf = (open, H, wall, x, row, side) => { const { out } = WALLS[wall], beside = x + side, first = out > 0 ? row - 1 : row;
    if (!open(beside, first)) return 0;
    let y = first; while (y >= 0 && y < H && open(beside, y)) y -= out;
    return y < 0 || y >= H ? Infinity : Math.abs(y - first); };
  // whether the wall beside a stretch's end sticks out farther than it, so the staircase runs on
  const runsOn = (open, x, row, side) => !open(x + side, row - 1) && !open(x + side, row);

  // the slanted columns of a floor: { wall, x, row, from, to, cut } — the column x of the wall `wall` whose line lies on `row`, its
  // line moved `from` rows at its left edge and `to` at its right (against the way its rock sticks out: up for a back wall, down for
  // a front one), `cut` whole cells of its rock given to the floor's drawing.
  // open(x, y): whether a cell is no rock; spec: rise, the tallest step a slant takes, in rows; run, the longest level stretch a
  // slant runs across between two steps, in columns (a longer one is cut over its first column only); deep, the rows of rock a
  // column keeps behind its cut for its wall to be drawn on, by wall; end (none: no bay's end is cut), the tallest end of a bay
  // cut to a point, in rows (endSlants)
  const wallSlants = (open, W, H, spec) => { const out = [];
    for (const wall of Object.keys(WALLS)) { const { out: way, line } = WALLS[wall], deep = spec.deep[wall];
      const sound = (x, row, cut) => { for (let n = 0; n < cut + deep; n++) if (open(x, way > 0 ? row - 1 - n : row + n)) return false; return true; };
      for (let row = 1; row < H; row++) for (let x0 = 0; x0 < W; x0++) { if (!line(open, x0, row) || (x0 > 0 && line(open, x0 - 1, row))) continue;
        let x1 = x0; while (x1 + 1 < W && line(open, x1 + 1, row)) x1++;
        const n = x1 - x0 + 1, steps = { [LEFT]: recessOf(open, H, wall, x0, row, LEFT), [RIGHT]: recessOf(open, H, wall, x1, row, RIGHT) };
        const taken = (side) => steps[side] >= 1 && steps[side] <= spec.rise;
        if (taken(LEFT) && taken(RIGHT) && n < 2) continue;
        for (const side of [LEFT, RIGHT]) { if (!taken(side)) continue;
          const end = side === LEFT ? x0 : x1, far = side === LEFT ? x1 : x0, across = !taken(-side) && n <= spec.run && runsOn(open, far, row, -side) ? n : 1;
          for (let i = 0; i < across; i++) { const x = end - side * i, near = -way * steps[side] * (1 - i / across), off = -way * steps[side] * (1 - (i + 1) / across);
            const cut = Math.ceil(Math.max(Math.abs(near), Math.abs(off)));
            if (sound(x, row, cut)) out.push({ wall, x, row, from: side === LEFT ? near : off, to: side === LEFT ? off : near, cut }); } } } }
    return spec.end ? out.concat(endSlants(open, W, H, spec)) : out; };

  // the end of a bay: an upright run of floor END_LEAST to spec.end rows tall where a side wall turns round, rock over it, under it
  // and all down the column beyond it and the next (the wall the end is drawn in). The column beyond is cut to a point: its back
  // wall's line and its front wall's meet at its far edge on the run's middle row and open to the run's whole height at the run,
  // so the bay ends in a wedge and no upright wall
  // (`end`: the side of the run the column lies on; `onto`: the run's cell its cut-off rock opens onto)
  const END_LEAST = 2, END_WALL = 2;
  const uprightRuns = (open, W, H) => { const out = [];
    for (let x = 1; x < W - 1; x++) for (let top = 1; top < H; top++) { if (!open(x, top) || open(x, top - 1)) continue;
      let foot = top; while (foot + 1 < H && open(x, foot + 1)) foot++;
      out.push({ x, top, foot, tall: foot - top + 1 }); }
    return out; };
  const rockDown = (open, W, H, x, y0, y1) => { if (x < 0 || x >= W) return false; for (let y = y0; y <= y1; y++) if (y < 0 || y >= H || open(x, y)) return false; return true; };
  // the upright runs of floor that end a bay, each with the `side` its rock lies on: `wall` columns of rock beyond it from `over`
  // rows above its top to `under` rows below its foot
  const bayEnds = (open, W, H, over, under, wall = END_WALL) => uprightRuns(open, W, H).flatMap((run) => [LEFT, RIGHT]
    .filter((side) => Array.from({ length: wall }, (_, i) => run.x + side * (i + 1)).every((x) => rockDown(open, W, H, x, run.top - over, run.foot + under)))
    .map((side) => ({ ...run, side })));
  const endSlants = (open, W, H, spec) => { const out = [];
    for (const { x, top, tall, side } of bayEnds(open, W, H, spec.deep.back, spec.deep.front)) { if (tall < END_LEAST || tall > spec.end) continue;
      const up = Math.ceil(tall / 2), down = tall - up, row = top + up, line = (rows) => (side === LEFT ? { from: 0, to: rows } : { from: rows, to: 0 });
      out.push({ wall: 'back', x: x + side, row, ...line(-up), cut: up, end: side, onto: [x, row - 1] }, { wall: 'front', x: x + side, row, ...line(down), cut: down, end: side, onto: [x, row] }); }
    return out; };

  // what a list of slants gets wrong on its floor, as lines for a check: a cut cell that is no rock, a column whose wall has no rock
  // to stand on, a line that moves the wrong way or farther than a step may rise
  const slantIssues = (open, W, H, spec, slants) => { const out = [];
    for (const s of slants) { const { out: way } = WALLS[s.wall], where = `the ${s.wall} wall's column ${s.x} on row ${s.row}`;
      if ([s.from, s.to].some((v) => v * way > 0 || Math.abs(v) > spec.rise)) out.push(`${where} moves its line ${s.from}..${s.to} rows`);
      for (let n = 0; n < s.cut + spec.deep[s.wall]; n++) if (open(s.x, way > 0 ? s.row - 1 - n : s.row + n)) { out.push(`${where} is cut where there is no rock ${n} rows in`); break; } }
    return out; };

  // a slant as its floor reads it: how far its line is moved at the share `along` of its column's width, in rows; the cells of rock
  // it gives to the floor and the floor cell they open onto, [x, y] each; whether a point (x, y in cells) lies on the floor's side
  // of its line
  const slantRowsAt = (slant, along) => slant.from + (slant.to - slant.from) * along;
  const slantCutCells = (slant) => { const way = WALLS[slant.wall].out; return Array.from({ length: slant.cut }, (_, n) => [slant.x, way > 0 ? slant.row - 1 - n : slant.row + n]); };
  const slantFloorCell = (slant) => slant.onto || [slant.x, WALLS[slant.wall].out > 0 ? slant.row : slant.row - 1];
  const slantFloorSide = (slant, x, y) => { const line = slant.row + slantRowsAt(slant, x - slant.x); return WALLS[slant.wall].out > 0 ? y >= line : y < line; };

  Object.assign(DGX, { bayEnds, wallSlants, slantIssues, slantRowsAt, slantCutCells, slantFloorCell, slantFloorSide, SLANT_WALLS: Object.keys(WALLS) });
})(typeof window !== 'undefined' ? window : globalThis);
