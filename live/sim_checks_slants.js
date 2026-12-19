// live/sim_checks_slants.js — selfCheck's part for the slanted walls as the sim's bodies meet them (sim_slants.js): on the floors of
// every look whose wall band slants, the rock a slant cuts off is floor up to its line and rock past it for a point, a body walks
// into it and stops at the line, a shot flies on to the line, and a body standing there is found by the way fields. Each kind of
// slant is met on the floors checked: a back wall's, a front wall's, a side's (a slant steeper than a row a column, the stretch a
// side wall's staircase is drawn as) and a bay's end (the column past an upright end, cut to a point). Node only, like sim_checks.js.
(function (root) {
  const SIMX = root.SIMX, { D, DG, TILE, K } = SIMX, DGX = root.DGX;
  const SEEDS = [1, 77, 4242, 5];
  // a point is probed this far either side of a slant's line, px; a body walks at a slant in steps of WALK_STEP px over WALK_CELLS cells
  const PROBE = 3, WALK_STEP = 4, WALK_CELLS = 3;
  // a shot is flown at this speed (px a second) for this long (s), at the height of its floor
  const SHOT = { speed: 240, life: 2, over: 0 };
  // the shares of a column's width its line is probed at
  const ALONG = [0.25, 0.5, 0.75];
  const layFloor = (mode, runSeed, f) => DG.genFloor((runSeed * 31 + f * D.FLOOR_SEED_STRIDE) >>> 0, f, { mode, runSeed, from: 1, town: 0 });
  const kindOf = (column) => (column.end ? 'end' : Math.abs(column.from - column.to) > 1 ? 'side' : column.wall);
  const KINDS = [...DGX.SLANT_WALLS, 'side', 'end'];
  const lineY = (column, x) => (column.row + DG.slantRowsAt(column, x / TILE - column.x)) * TILE;
  // +1 down the screen: the way from a column's rock to its floor
  const floorWay = (column) => (column.back ? 1 : -1);

  function pointIssues(m, column) { const out = [], way = floorWay(column);
    for (const along of ALONG) { const x = (column.x + along) * TILE, line = lineY(column, x), [, cutRow] = DG.slantCutCells(column)[column.cut - 1];
      const floorY = line + way * PROBE, rockY = line - way * PROBE;
      // (a probe that leaves the column's cut-off rock reads another cell, not this slant)
      const inCut = (y) => { const row = Math.floor(y / TILE); return column.back ? row >= cutRow && row < column.row : row >= column.row && row <= cutRow; };
      if (inCut(floorY) && SIMX.solidAt(m, x, floorY)) out.push(`the floor ${PROBE} px off its line at ${along} of its width is solid`);
      if (inCut(rockY) && !SIMX.solidAt(m, x, rockY)) out.push(`the rock ${PROBE} px past its line at ${along} of its width is open`);
      if (inCut(floorY)) { const [fx, fy] = SIMX.footCell(m, x, floorY), [cx, cy] = DG.slantFloorCell(column);
        if (fx !== cx || fy !== cy) out.push(`a body on its cut-off rock stands on the cell ${fx},${fy}, not its floor's ${cx},${cy}`);
        else if (!m.block.includes(cy * m.W + cx) && SIMX.flow(m, fx, fy)[cy * m.W + cx] !== 0) out.push('a body on its cut-off rock is not found by the way field'); } }
    return out; }

  // a bay's end is met from its side: a body walked from the end's run into the point on the run's middle row, where it stops and
  // whether it came onto the cut-off rock; a shot flown level from the run's cell at the point stops at the column's line
  function walkAtEnd(m, column) { const [cx] = DG.slantFloorCell(column), body = { x: (cx + 0.5) * TILE, y: column.row * TILE };
    if (SIMX.boxHit(m, body.x, body.y, K.R)) return null;
    for (let step = 0; step < WALK_CELLS * TILE / WALK_STEP; step++) SIMX.move(m, body, column.end * WALK_STEP, 0, K.R, false, false);
    const edge = body.x + column.end * K.R, cellLine = (column.end < 0 ? cx : cx + 1) * TILE;
    return { body, onCut: column.end < 0 ? edge < cellLine : edge >= cellLine, inRock: SIMX.boxHit(m, body.x, body.y, K.R) }; }
  function shotIssueAtEnd(m, column) { const [cx, cy] = DG.slantFloorCell(column), x = (cx + 0.5) * TILE, y = (cy + 0.5) * TILE;
    const along = (y / TILE - column.row - column.from) / (column.to - column.from); if (!(along >= 0 && along <= 1)) return null;
    const toLine = Math.abs((column.x + along) * TILE - x), flown = root.SIM.flightReach(m, x, y, column.end < 0 ? Math.PI : 0, SHOT.speed, SHOT.life, SHOT.over), slack = SHOT.speed * root.SIM.DT + 1;
    return Math.abs(flown - toLine) > slack && flown ? `a shot at it flies ${flown.toFixed(0)} px, its line is ${toLine.toFixed(0)} px off` : null; }

  // a body walked from the column's floor cell at its wall: where it stops, and whether it came onto the cut-off rock
  function walkAt(m, column) { const way = floorWay(column), [cx, cy] = DG.slantFloorCell(column), body = { x: (cx + 0.5) * TILE, y: (cy + 0.5) * TILE };
    if (SIMX.boxHit(m, body.x, body.y, K.R)) return null;
    for (let step = 0; step < WALK_CELLS * TILE / WALK_STEP; step++) SIMX.move(m, body, 0, -way * WALK_STEP, K.R, false, false);
    const edge = column.back ? body.y - K.R * SIMX.BODY.top : body.y + K.R * SIMX.BODY.bottom, cellLine = column.row * TILE;
    return { body, onCut: column.back ? edge < cellLine : edge >= cellLine, inRock: SIMX.boxHit(m, body.x, body.y, K.R) }; }

  // a shot flown from the column's floor cell straight at its wall stops at the line, not at the cell's edge before it
  function shotIssue(m, column) { const way = floorWay(column), [cx, cy] = DG.slantFloorCell(column), x = (cx + 0.5) * TILE, y = (cy + 0.5) * TILE, line = lineY(column, x);
    const fly = (toFloor) => root.SIM.flightReach(m, x, y, toFloor * way * Math.PI / 2, SHOT.speed, SHOT.life, SHOT.over);
    // (a shot that flies nowhere either way starts behind a prop's cover: no reading of the wall)
    const flown = fly(-1), toLine = Math.abs(line - y), slack = SHOT.speed * root.SIM.DT + 1;
    return Math.abs(flown - toLine) > slack && (flown || fly(1)) ? `a shot at it flies ${flown.toFixed(0)} px, its line is ${toLine.toFixed(0)} px off` : null; }

  function slantWalkCheck(out) {
    for (const [id, look] of Object.entries(D.FLOOR_LOOKS)) { if (!(look.wallBand && look.wallBand.slant)) continue;
      const met = Object.fromEntries(KINDS.map((kind) => [kind, { columns: 0, walked: 0 }]));
      for (const sd of SEEDS) for (const [mode, f] of D.LOOK_FLOORS) { const m = layFloor(mode, sd, f); if (m.look !== id) continue;
        const props = new Set(SIMX.wallPropCells(m));
        for (const column of SIMX.wallSlantsOf(m).columns) { const kind = kindOf(column), tag = `slant walk ${mode} ${sd}/${f}: the ${column.wall} wall's column ${column.x} on row ${column.row}`;
          met[kind].columns++;
          for (const issue of pointIssues(m, column)) out.push(`${tag}: ${issue}`);
          const [cx, cy] = DG.slantFloorCell(column); if (props.has(cy * m.W + cx) || m.block.includes(cy * m.W + cx)) continue;
          const shot = (column.end ? shotIssueAtEnd : shotIssue)(m, column); if (shot) out.push(`${tag}: ${shot}`);
          const walk = (column.end ? walkAtEnd : walkAt)(m, column); if (!walk) continue;
          if (walk.inRock) out.push(`${tag}: a body walked at it ends in the rock at ${walk.body.x.toFixed(0)},${walk.body.y.toFixed(0)}`);
          if (walk.onCut) met[kind].walked++; } }
      for (const kind of KINDS) { if (!met[kind].columns) out.push(`slant walk ${id}: no ${kind} slant on the floors checked`);
        else if (!met[kind].walked) out.push(`slant walk ${id}: no body walks onto the rock a ${kind} slant cuts off (${met[kind].columns} columns)`); } }
  }

  // a floor of whole cells keeps them: a look with no slant gives its bodies no slanted column
  function plainWallCheck(out) { const [mode, f] = D.LOOK_FLOORS[0], m = layFloor(mode, SEEDS[0], f), plain = { ...m, look: undefined };
    if ((D.floorLookOf(plain).wallBand || {}).slant) return;
    if (SIMX.wallSlantsOf(plain).columns.length) out.push('slant walk: a floor whose look has no slant gives its bodies slanted columns'); }

  SIMX.checks.add('slantWalkCheck', (out) => { slantWalkCheck(out); plainWallCheck(out); }, { slow: true });
})(typeof window !== 'undefined' ? window : globalThis);
