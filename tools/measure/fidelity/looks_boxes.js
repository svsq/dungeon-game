// setup for tools/measure/frame/shot.mjs: the `ref` frames of floors_geometry/shots.js (the concept's hero scale on the biggest hall,
// fog lifted, no HUD) for the first seed and floor of each look, with the boxes looks_r4.py reads in them laid off the map, not by
// hand, so a new floor plan keeps them on their material: `wall` the back walls' face cells, `rim` the top of the front rims' cells
// (where the floor ends over the abyss), `floor` the floor cells two from any wall, each box inset INSET px in the cell, kept when
// whole in the frame. node tools/measure/frame/shot.mjs tools/measure/fidelity/looks_boxes.js <out> | python3 tools/measure/fidelity/looks_boxes.py <out>
(() => {
  const TILE = 32, VIEW_W = 1920, VIEW_H = 1080, INSET = 4, RIM_DEPTH = 20;
  const REF_ZOOM = { looks_redbrick: 0.75, looks_glacier: 1 }, SEEDS = { looks_redbrick: 7349273, looks_glacier: 8064031 }, FLOOR = 1;
  const shots = [], info = [];
  const drawHud = HUD.draw; HUD.draw = (state, ...rest) => (state.hudOff ? undefined : drawHud(state, ...rest));
  for (const mode of Object.keys(REF_ZOOM)) {
    const S = SIM.spawn(0, {}); S.meta.shards = 9999; SIM.step(S, { keys: [] }); S.run = SIM.newRun(S, mode, SEEDS[mode]); S.screen = 'play'; SIM.enterFloor(S, S.run, FLOOR);
    const R = S.run, m = R.map, z = REF_ZOOM[mode]; S.hudOff = true; S.meta.zoom = z; R.zoom = z; R.seen = R.seen.map(() => 1); R.rseen = R.rseen.map(() => 1); R.msg = null; S.ev = [];
    const hall = m.rooms.filter((q) => q.type !== 'start' && q.type !== 'secret').reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a)), cx = (hall.x + hall.w / 2) * TILE, cy = (hall.y + hall.h / 2) * TILE;
    let best = null, far = Infinity; for (let k = 0; k < m.cells.length; k++) if (m.cells[k] === 1) { const d = Math.hypot((k % m.W + 0.5) * TILE - cx, (Math.floor(k / m.W) + 0.5) * TILE - cy); if (d < far) { far = d; best = k; } }
    R.hero.x = (best % m.W + 0.5) * TILE; R.hero.y = (Math.floor(best / m.W) + 0.5) * TILE; R.cam = [cx - VIEW_W / z / 2, cy - VIEW_H / z / 2];
    // (a cache's cells, hidden till found, are rock as the scene draws them)
    const hid = SIM.Q.secretMask(m), inMap = (x, y) => x >= 0 && y >= 0 && x < m.W && y < m.H && !hid.has(y * m.W + x);
    const open = (x, y) => inMap(x, y) && m.cells[y * m.W + x] !== 0 && m.cells[y * m.W + x] !== 4, floor = (x, y) => inMap(x, y) && m.cells[y * m.W + x] === 1;
    const slanted = new Set(SIM.Q.wallSlants(m).columns.map((q) => q.x));
    const box = (x0, y0, x1, y1) => [x0, y0, x1, y1].map((v, i) => Math.round((v - R.cam[i % 2]) * z));
    const inFrame = (b) => b[0] >= 0 && b[1] >= 0 && b[2] <= VIEW_W && b[3] <= VIEW_H;
    const boxes = { wall: [], rim: [], floor: [] };
    for (let y = 2; y < m.H - 2; y++) for (let x = 2; x < m.W - 2; x++) { const X = x * TILE, Y = y * TILE; if (!inMap(x, y)) continue;
      if (!open(x, y) && (floor(x, y + 1) || floor(x, y + 2)) && !open(x, y - 1) && !slanted.has(x)) boxes.wall.push(box(X + INSET, Y + INSET, X + TILE - INSET, Y + TILE - INSET));
      if (!open(x, y) && floor(x, y - 1) && !open(x, y + 1) && !slanted.has(x)) boxes.rim.push(box(X + INSET, Y + 2, X + TILE - INSET, Y + RIM_DEPTH));
      let inner = floor(x, y); for (let j = -2; j <= 2 && inner; j++) for (let i = -2; i <= 2; i++) if (!floor(x + i, y + j)) { inner = false; break; }
      if (inner) boxes.floor.push(box(X + INSET, Y + INSET, X + TILE - INSET, Y + TILE - INSET)); }
    for (const k of Object.keys(boxes)) boxes[k] = boxes[k].filter(inFrame);
    shots.push([`${mode.replace('looks_', '')}_s${SEEDS[mode]}_f${FLOOR}_ref`, S]); info.push(boxes); }
  window.__SHOTS = shots; window.__INFO = info;
})();
