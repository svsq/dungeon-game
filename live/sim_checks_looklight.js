// live/sim_checks_looklight.js — selfCheck's part for a look's light rule (data_looks.js `light`, dungeon_fill.js lightRoom): on the
// floors of the looks run whose look leaves the dark between its lights, the lights to its floor stay within the rule's range, its
// rooms keep their share of floor within the rule's reach, a chest outside a cache lies within a light's whole reach, a standing light
// is painted as one of the look's own, no dark room keeps a standing light burning, no wall torch hangs on a look whose sconces stand as something else, and the daylight of a ceiling grate falls on free dry floor. The campaign's floors light every
// corner as before and carry no daylight. Node only, like sim_checks.js.
(function (root) {
  const SIMX = root.SIMX, { D, DG, TILE } = SIMX, DGX = root.DGX;
  const SEEDS = [1, 77, 4242, 5, 9, 12];
  // over the floors checked: the lights to every 1000 cells of a floor's floor [least, most] (a bigger floor carries more of them), the
  // rooms left wholly out of reach a floor at most, the share of the chests out of a cache left out of every light's reach at most
  const LIGHTS_SPAN = [8, 24], LIGHTS_PER = 1000, DARK_ROOMS = 0.5, DARK_CHESTS = 0.15;
  // a light's pool is an ellipse, its height this share of its width (dungeon_fill.js lightRoom)
  const SQUASH = 0.8;
  const layFloor = (mode, runSeed, f) => DG.genFloor((runSeed * 31 + f * 1013) >>> 0, f, { mode, runSeed, from: 1, town: 0 });
  const mean = (list) => list.reduce((a, v) => a + v, 0) / Math.max(1, list.length);
  const lightsOf = (m, look) => { const LR = DGX.LIGHT_R, shaft = look.light.shaft;
    return [...m.torches.map((t) => [t.x, t.y, LR[t.kind]]), ...m.decor.filter((d) => LR[d.n]).map((d) => [d.x, d.y, LR[d.n]]), ...m.shrines.map((s) => [s.x, s.y, LR.shrine]),
      ...(m.shafts || []).map((q) => [q.x, q.y, shaft.reach]), ...(m.shop ? [...m.shop.lanterns.map((q) => [q.x, q.y, LR.wall]), [m.shop.x, m.shop.y, LR.fire]] : [])]; };
  const reaches = (lights, px, py, k) => lights.some(([x, y, r]) => Math.hypot(x - px, (y - py) / SQUASH) <= r * k * TILE);
  const roomShare = (m, r, lights, k) => { let n = 0, lit = 0;
    for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) { if (m.cells[y * m.W + x] !== 1) continue; n++; if (reaches(lights, (x + 0.5) * TILE, (y + 0.5) * TILE + 6, k)) lit++; }
    return n ? lit / n : 1; };
  const roomOf = (m, px, py) => { const x = Math.floor(px / TILE), y = Math.floor((py - 1) / TILE); return m.rooms.find((r) => x >= r.x && x < r.x + r.w && y >= r.y && y < r.y + r.h); };

  function shaftIssues(m, tag, out) {
    const block = new Set(m.block), plates = new Set(m.traps.flatMap((t) => [[-1, -1], [0, -1], [-1, 0], [0, 0]].map(([i, j]) => (t.y / TILE + j) * m.W + t.x / TILE + i)));
    if ((m.shafts || []).length !== 1) out.push(`${tag}: ${(m.shafts || []).length} ceiling grates' daylight, not one`);
    for (const q of m.shafts || []) { const k = Math.floor(q.y / TILE) * m.W + Math.floor(q.x / TILE);
      if (m.cells[k] !== 1 || block.has(k) || plates.has(k)) out.push(`${tag}: the daylight falls on no free floor at ${k % m.W},${Math.floor(k / m.W)}`); }
  }

  function lookLightCheck(out) {
    const byLook = {};
    for (const sd of SEEDS) for (const [mode, f, campaignFloor] of D.LOOK_FLOORS) { const m = layFloor(mode, sd, f), L = D.floorLookOf(m), rule = D.lightRuleOf(L), tag = `light ${L.id} ${sd}/${f}`;
      if (rule.cover >= 1) { if (m.shafts) out.push(`${tag}: a floor lit to every corner carries daylight`); continue; }
      const lights = lightsOf(m, L), rooms = m.rooms.filter((r) => r.type !== 'secret'), chests = m.chests.filter((c) => (roomOf(m, c.x, c.y) || {}).type !== 'secret');
      const stat = (byLook[L.id] = byLook[L.id] || { lights: [], dark: [], chests: 0, darkChests: 0, share: [], cover: rule.cover });
      stat.lights.push(lights.length * LIGHTS_PER / Math.max(1, m.cells.filter((c) => c === 1).length)); stat.dark.push(rooms.filter((r) => roomShare(m, r, lights, 1) === 0).length); stat.share.push(mean(rooms.map((r) => roomShare(m, r, lights, rule.reach))));
      stat.chests += chests.length; stat.darkChests += chests.filter((c) => !reaches(lights, c.x, c.y, 1)).length;
      for (const d of m.decor) if (DGX.LIGHT_R[d.n] && L.alt[d.n] && !d.alt) out.push(`${tag}: a ${d.n} is drawn in the old paint, not as one of its look's`);
      const standing = m.decor.filter((d) => DGX.standsLit(L, d));
      for (const [i, a] of standing.entries()) for (const b of standing.slice(i + 1)) if (Math.hypot(a.x - b.x, a.y - b.y) < rule.standGap * TILE)
        out.push(`${tag}: standing lights ${a.alt || a.n} at ${a.x},${a.y} and ${b.alt || b.n} at ${b.x},${b.y} closer than ${rule.standGap} cells`);
      if (rule.sconceAs !== 'torch') for (const t of m.torches.filter((q) => q.kind === 'wall')) out.push(`${tag}: a wall torch hangs at ${t.x},${t.y} where the look stands ${rule.sconceAs}`);
      for (const e of (m.events || []).filter((q) => q.id === 'dark')) { const r = m.rooms[e.room];
        for (const d of standing.filter((q) => !q.unlit && DG.inRm(r, Math.floor(q.x / TILE), Math.floor(q.y / TILE), 1))) out.push(`${tag}: the dark room ${r.id} keeps the standing light ${d.alt || d.n} at ${d.x},${d.y} burning`); }
      if (L.light.shaft) shaftIssues(m, tag, out);
      if (layFloor('campaign', sd, campaignFloor).shafts) out.push(`campaign ${sd}/${campaignFloor}: a floor of the campaign carries daylight`); }
    for (const [id, q] of Object.entries(byLook)) { const n = mean(q.lights), dark = mean(q.dark), share = mean(q.share);
      if (n < LIGHTS_SPAN[0] || n > LIGHTS_SPAN[1]) out.push(`light ${id}: ${n.toFixed(1)} lights to ${LIGHTS_PER} cells of floor, not ${LIGHTS_SPAN[0]}–${LIGHTS_SPAN[1]}`);
      if (dark > DARK_ROOMS) out.push(`light ${id}: ${dark.toFixed(2)} rooms a floor out of every light's reach`);
      if (share < q.cover) out.push(`light ${id}: a room keeps ${share.toFixed(2)} of its floor within the rule's reach, under its cover ${q.cover}`);
      if (q.darkChests > DARK_CHESTS * q.chests) out.push(`light ${id}: ${q.darkChests} of ${q.chests} chests out of every light's reach`); }
  }

  SIMX.checks.add('lookLightCheck', lookLightCheck, { slow: true });
})(typeof window !== 'undefined' ? window : globalThis);
