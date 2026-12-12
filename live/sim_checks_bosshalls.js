// live/sim_checks_bosshalls.js — selfCheck's part for a look's boss halls (data_looks.js bossHalls, dungeon_dress.js): on every floor
// of a run mapping floors to looks whose boss has a hall in its look, over SEEDS runs, the hall is the look's own (its box and form),
// its boss stands on open ground inside it, the stairs, the hall's doors and every open cell of it are reached from where the hero
// comes in, its pieces keep off the doors, the stairs and the boss's ground, its cover is there when it lays some, and the campaign's
// boss floors keep their plain halls. Node only, like sim_checks.js.
(function (root) {
  const SIMX = root.SIMX, { D, DG, TILE } = SIMX;
  const SEEDS = 60, WALKED = new Set([1, 4, 5]), N4 = [1, -1];
  // a door this many cells off a hall's box is one of its ways in
  const DOOR_REACH = 2;
  const layFloor = (mode, runSeed, f) => DG.genFloor((runSeed * 31 + f * 1013) >>> 0, f, { mode, runSeed, from: 1, town: 0 });
  const cellAt = (m, x, y) => Math.floor(y / TILE) * m.W + Math.floor(x / TILE);
  const inBox = (r, k, W) => { const x = k % W, y = Math.floor(k / W); return x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h; };
  const hallNames = (h) => new Set([...h.set.flatMap((e) => e.n), ...(h.litter || [])]);
  const coverLeast = (h) => h.set.filter((e) => e.cover).reduce((a, e) => a + e.k[0], 0);

  // the cells reached from the spawn over walked cells off the solid props
  const reachOf = (m) => { const block = new Set(m.block), seen = new Uint8Array(m.W * m.H), s0 = cellAt(m, m.spawn.x, m.spawn.y), st = [s0]; seen[s0] = 1;
    while (st.length) { const k = st.pop(); for (const d of [...N4, m.W, -m.W]) { const n = k + d; if (!seen[n] && WALKED.has(m.cells[n]) && !block.has(n)) { seen[n] = 1; st.push(n); } } }
    return seen; };

  // the floors a hall stands on: each run's floor whose look gives its boss a hall
  const hallFloors = () => Object.entries(D.RUNS).filter(([, M]) => M.looks).flatMap(([mode, M]) => Array.from({ length: M.floors }, (_, i) => i + 1)
    .map((f) => { const st = D.stageOf(mode, f, 1), look = D.floorLookOf(st); return { mode, f, look, boss: st.boss, hall: D.bossHallOf(look, st.boss) }; }).filter((q) => q.hall));

  function hallIssues(m, q, tag) { const out = [], W = m.W, h = q.hall, names = hallNames(h);
    if (m.look !== q.look.id || m.bossType !== q.boss) return [`${tag}: the floor is ${m.look} with ${m.bossType}, the run lists ${q.look.id} with ${q.boss}`];
    const r = m.rooms.find((o) => o.type === 'boss'); if (!r) return [`${tag}: no boss hall`];
    if (r.w !== h.box[0] || r.h !== h.box[1]) out.push(`${tag}: the hall is ${r.w}×${r.h}, not its look's ${h.box.join('×')}`);
    if (r.form !== h.form.id) out.push(`${tag}: the hall is cut as ${r.form}, not ${h.form.id}`);
    const boss = m.enemies.find((e) => e.type === q.boss), block = new Set(m.block), reach = reachOf(m);
    if (!boss) out.push(`${tag}: no ${q.boss} on the floor`);
    else { const k = cellAt(m, boss.x, boss.y);
      if (boss.room !== r.id || !inBox(r, k, W)) out.push(`${tag}: ${q.boss} is out of its hall`);
      if (m.cells[k] !== 1 || block.has(k)) out.push(`${tag}: ${q.boss} stands on no open floor`);
      if (!reach[k]) out.push(`${tag}: ${q.boss} is not reached from the way in`); }
    const stairs = [m.exit.ty * W + m.exit.tx, m.exit.ty * W + m.exit.tx + 1];
    for (const k of stairs) if (block.has(k) || !reach[k]) out.push(`${tag}: the stairs at ${k % W},${Math.floor(k / W)} are shut`);
    const doors = m.doors.filter((d) => d.cells.some(([x, y]) => x >= r.x - DOOR_REACH && x < r.x + r.w + DOOR_REACH && y >= r.y - DOOR_REACH && y < r.y + r.h + DOOR_REACH));
    for (const d of doors) for (const [x, y] of d.cells) if (block.has(y * W + x)) out.push(`${tag}: a door of the hall at ${x},${y} is blocked`);
    for (let k = 0; k < m.cells.length; k++) if (inBox(r, k, W) && m.cells[k] === 1 && !block.has(k) && !reach[k]) { out.push(`${tag}: the hall's floor at ${k % W},${Math.floor(k / W)} is shut off`); break; }
    const kept = new Set(stairs.concat(doors.flatMap((d) => d.cells.map(([x, y]) => y * W + x)), boss ? [cellAt(m, boss.x, boss.y)] : []));
    const pieces = m.decor.filter((d) => d.r === r.id && !d.wall && names.has(d.n));
    for (const d of pieces) if (kept.has(cellAt(m, d.x, d.y - 1))) out.push(`${tag}: ${d.n} stands on the stairs, a door or the boss`);
    if (!pieces.length) out.push(`${tag}: the hall lays none of its pieces`);
    const cover = m.decor.filter((d) => d.cover && d.r === r.id).length; if (cover < coverLeast(h)) out.push(`${tag}: ${cover} pieces of cover, under its ${coverLeast(h)}`);
    return out; }

  function bossHallCheck(out) { const floors = hallFloors();
    if (!floors.length) out.push('boss halls: no run floor takes a look\'s boss hall');
    for (const q of floors) { let failed = 0; const first = [];
      for (let sd = 1; sd <= SEEDS; sd++) { const issues = hallIssues(layFloor(q.mode, sd, q.f), q, `boss hall ${q.mode} ${q.look.id} ${sd}/${q.f}`); if (issues.length) { failed++; if (first.length < 3) first.push(...issues.slice(0, 2)); } }
      if (failed) out.push(`boss hall ${q.mode} floor ${q.f} (${q.boss}): ${failed} of ${SEEDS} floors fail: ${first.join('; ')}`);
      const camp = layFloor('campaign', 1, D.BOSSES[q.boss].floor), r = camp.rooms.find((o) => o.type === 'boss');
      if (camp.look !== undefined || r.w === q.hall.box[0] && r.h === q.hall.box[1] || camp.decor.some((d) => d.r === r.id && D.lookOwns(q.look, d.n))) out.push(`boss hall: the campaign's floor ${D.BOSSES[q.boss].floor} takes the ${q.look.id} hall of ${q.boss}`); }
  }

  SIMX.checks.add('bossHallCheck', bossHallCheck, { slow: true });
})(typeof window !== 'undefined' ? window : globalThis);
