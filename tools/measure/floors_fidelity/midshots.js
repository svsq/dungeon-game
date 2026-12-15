// setup for tools/measure/frame/shot.mjs: game frames at the game's own scale of the looks run's floors 1–4 and of the campaign's
// caves (floors 9–12), the fog lifted and no monsters, to set the looks' floors beside the caves by eye. Per floor two frames: the
// camera on its biggest hall, and on the middle of its floor cells (where the halls meet); a looks floor adds its merchant's room
// and its pit room, when it has them.
// node tools/measure/frame/shot.mjs tools/measure/floors_fidelity/midshots.js frames/<out>
(() => {
  const TILE = 32, VIEW_W = 1920, VIEW_H = 1080, shots = [], info = [];
  const LOOKS_SEEDS = [1, 3, 5], LOOKS_FLOORS = [1, 2, 3, 4], CAVE_SEEDS = [1, 3], CAVE_FLOORS = [9, 11];
  const start = (mode, seed, floor) => { const S = SIM.spawn(0, {}); S.meta.shards = 9999; SIM.step(S, { keys: [] });
    S.run = SIM.newRun(S, mode, seed, mode === 'campaign' ? { town: true } : undefined); S.screen = 'play'; SIM.enterFloor(S, S.run, floor); return S; };
  const floorNear = (m, x, y) => { let best = null, far = Infinity;
    for (let k = 0; k < m.cells.length; k++) if (m.cells[k] === 1) { const d = Math.hypot((k % m.W + 0.5) * TILE - x, (Math.floor(k / m.W) + 0.5) * TILE - y); if (d < far) { far = d; best = [(k % m.W + 0.5) * TILE, (Math.floor(k / m.W) + 0.5) * TILE]; } }
    return best; };
  const frameAt = (S, x, y) => { const R = S.run, h = R.hero; [h.x, h.y] = floorNear(R.map, x, y); R.en = []; R.msg = null; R.seen = R.seen.map(() => 1); R.rseen = R.rseen.map(() => 1);
    R.cam = [x - VIEW_W / 2, y - VIEW_H / 2]; S.ev = []; return S; };
  const biggestHall = (m) => m.rooms.filter((q) => q.type !== 'start' && q.type !== 'secret').reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a));
  const floorMiddle = (m) => { let n = 0, sx = 0, sy = 0; m.cells.forEach((c, k) => { if (c === 1) { n++; sx += k % m.W + 0.5; sy += Math.floor(k / m.W) + 0.5; } }); return [sx / n * TILE, sy / n * TILE]; };
  const add = (name, mode, seed, floor, looked = false) => {
    const hall = biggestHall(start(mode, seed, floor).run.map);
    shots.push([name + '_hall', frameAt(start(mode, seed, floor), (hall.x + hall.w / 2) * TILE, (hall.y + hall.h / 2) * TILE)]);
    const S = start(mode, seed, floor), [mx, my] = floorMiddle(S.run.map);
    shots.push([name + '_middle', frameAt(S, mx, my)]);
    info.push({ name, W: S.run.map.W, H: S.run.map.H }, { name });
    if (!looked) return;
    for (const [part, pick] of [['shop', (r) => r.type === 'shop'], ['pit', (r) => r.pit]]) { const r = start(mode, seed, floor).run.map.rooms.find(pick); if (!r) continue;
      shots.push([name + '_' + part, frameAt(start(mode, seed, floor), (r.x + r.w / 2) * TILE, (r.y + r.h / 2) * TILE)]); info.push({ name, part }); } };
  for (const seed of LOOKS_SEEDS) for (const sequenceFloor of LOOKS_FLOORS) { const at = DATA.lookFloorAt(sequenceFloor); add(`looks_f${sequenceFloor}_s${seed}`, at.mode, seed, at.floor, true); }
  for (const seed of CAVE_SEEDS) for (const floor of CAVE_FLOORS) add(`cave_f${floor}_s${seed}`, 'campaign', seed, floor);
  window.__SHOTS = shots; window.__INFO = info;
})();
