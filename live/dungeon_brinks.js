// live/dungeon_brinks.js — a brink on the way (a hewn look's relief `brink`, data_world.js RELIEF): one pit laid across the walk from
// the spawn to the stairs inside a fighting hall wide enough to go round it. The short way then runs along the pit's edge, where a
// blow may send a body over it, and a way that keeps off the edge is there for a walk no longer than the relief's `bypass` times it.
(function (root) {
  const DGX = root.DGX, FLOOR = 1, STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1]];
  // how far past its half sides a pit's oval reaches: its corners rounded, its middle rows whole
  const OVAL_REACH = 1.15;
  // the steps from `from` over the floor cells not `shut`, -1 where no walk comes
  const stepsFrom = (cells, W, from, shut) => { const steps = new Int32Array(cells.length).fill(-1), queue = [from]; steps[from] = 0;
    for (let i = 0; i < queue.length; i++) for (const o of [1, -1, W, -W]) { const n = queue[i] + o; if (n >= 0 && n < cells.length && steps[n] < 0 && cells[n] === FLOOR && !shut.has(n)) { steps[n] = steps[queue[i]] + 1; queue.push(n); } }
    return steps; };
  // the cells of a shortest walk to `to`, from its far end back
  const walkBack = (steps, W, to) => { const walk = []; for (let k = to; steps[k] > 0; k = [1, -1, W, -W].map((o) => k + o).find((n) => steps[n] === steps[k] - 1)) walk.push(k); return walk; };
  const ovalCells = (cx, cy, w, h) => { const out = [];
    for (let y = cy - (h >> 1); y < cy - (h >> 1) + h; y++) for (let x = cx - (w >> 1); x < cx - (w >> 1) + w; x++) {
      const u = (x + 0.5 - (cx - (w >> 1) + w / 2)) / (w / 2), v = (y + 0.5 - (cy - (h >> 1) + h / 2)) / (h / 2); if (u * u + v * v <= OVAL_REACH) out.push([x, y]); }
    return out; };
  const nearCells = (pit, W, reach) => { const out = new Set(); for (const [x, y] of pit) for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) out.add((y + j) * W + x + i); return out; };
  // whether a walk runs along a pit: a cell of it has a pit's cell on one of its four sides
  const alongBrink = (walk, W, pitKeys) => walk.some((k) => [1, -1, W, -W].some((o) => pitKeys.has(k + o)));
  // the two walks past a pit laid in `cells`: `short`, the steps to the stairs and whether that walk runs along the brink; `safe`,
  // the steps of the walk that keeps a cell off it (-1: none)
  const brinkWalks = (cells, W, from, to, pit) => { const pitKeys = new Set(pit.map(([x, y]) => y * W + x)), steps = stepsFrom(cells, W, from, new Set());
    return { short: steps[to], along: steps[to] >= 0 && alongBrink(walkBack(steps, W, to), W, pitKeys), safe: stepsFrom(cells, W, from, nearCells(pit, W, 1))[to] }; };
  // lays the pit and returns { pit: its cells [[x, y]], hall: the room it lies in }, or null when no place of the walk takes one. `spec`: the relief's knobs (size, the
  // pit's [width range, height range]; ring, the floor kept all round it; ends, the walk's cells left clear at each end; tries;
  // bypass); `halls`: the rooms it may lie in; `keepsOff(k)`: a cell it may not take or stand beside; `whole()`: whether the floor
  // still lets a body through everywhere it did
  DGX.layBrink = ({ cells, W, from, to, spec, halls, keepsOff, whole, rng }) => { const draw = ([lo, hi]) => lo + Math.floor(rng() * (hi - lo + 1));
    const walk = walkBack(stepsFrom(cells, W, from, new Set()), W, to).slice(spec.ends, -spec.ends);
    const hallAt = (x, y) => halls.find((r) => DGX.inRm(r, x, y));
    const spots = walk.filter((k) => hallAt(k % W, Math.floor(k / W))); DGX.shuffleBy(spots, rng);
    for (const k of spots.slice(0, spec.tries)) { const x0 = k % W, y0 = Math.floor(k / W), hall = hallAt(x0, y0), pit = ovalCells(x0, y0, draw(spec.size[0]), draw(spec.size[1]));
      const room = [...nearCells(pit, W, spec.ring)].every((n) => cells[n] === FLOOR && !keepsOff(n) && DGX.inRm(hall, n % W, Math.floor(n / W)));
      if (!room) continue;
      for (const [x, y] of pit) cells[y * W + x] = DGX.DEEP_CELL;
      const walks = brinkWalks(cells, W, from, to, pit);
      if (whole() && walks.along && walks.safe >= 0 && walks.safe <= spec.bypass * walks.short) return { pit, hall };
      for (const [x, y] of pit) cells[y * W + x] = FLOOR; }
    return null; };
  // whether the walk from `from` to `to` has a second way: with the first walk's middle shut (all but `ends` cells at each end), `to`
  // is still walked to within `ratio` times the first walk's steps; `blocked`, the cells no walk takes
  const hasSecondWay = (cells, W, from, to, { ratio, ends }, blocked = new Set()) => { const steps = stepsFrom(cells, W, from, blocked);
    if (steps[to] < 0) return false; const shut = new Set(blocked);
    for (const k of walkBack(steps, W, to)) if (steps[k] > ends && steps[k] < steps[to] - ends) shut.add(k);
    const round = stepsFrom(cells, W, from, shut)[to]; return round >= 0 && round <= ratio * steps[to]; };
  Object.assign(DGX, { brinkWalks, stepsFrom, hasSecondWay });
})(typeof window !== 'undefined' ? window : globalThis);
