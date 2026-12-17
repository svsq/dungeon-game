// setup for tools/measure/frame/shot.mjs: the frames the geometry critic sets beside the looks' concept frames. Per look run, seed
// and floor: `wide` (the whole map in one frame, zoom WIDE_ZOOM, fog lifted), `ref` (the concept's own scale, see REF_ZOOM, on the
// biggest hall, fog lifted, monsters kept) and `play` (the player's default zoom: the spawn as the game shows it on arrival with its
// own fog, the biggest hall and the first chamber with the fog lifted).
// The `wide` and `ref` frames are drawn without the HUD (the pixel measures of silhouette.py read them), the `play` frames with it.
// node tools/measure/frame/shot.mjs tools/measure/floors_geometry/shots.js frames/geometry_r1/shots
// SHOT_ARGS='{"seeds":1,"floors":[1]}' takes only the first seeds of each run and the floors named
(() => {
  const TILE = 32, VIEW_W = 1920, VIEW_H = 1080, WIDE_ZOOM = 0.5, PLAY_ZOOM = 1, ARRIVAL_STEPS = 60;
  // the zoom at which the game's hero (SIZES.hero) is as tall on screen as the concept's hero (61 px on the red brick, 82 on the glacier)
  const REF_ZOOM = { looks_redbrick: 0.75, looks_glacier: 1 };
  // the first seed of a run is the author's saved run of 17.12.2026 (tests/crypt-run-2026-12-17_00-34.json and _00-43.json)
  const ARGS = window.__ARGS || {}, ALL_SEEDS = { looks_redbrick: [7349273, 1, 3, 5], looks_glacier: [8064031, 1, 3, 5] }, FLOORS = ARGS.floors || [1, 2];
  const RUN_SEEDS = Object.fromEntries(Object.entries(ALL_SEEDS).map(([mode, seeds]) => [mode, seeds.slice(0, ARGS.seeds || seeds.length)]));
  const shots = [], info = [];
  const drawHud = HUD.draw; HUD.draw = (state, ...rest) => (state.hudOff ? undefined : drawHud(state, ...rest));
  const hudOff = (S) => { S.hudOff = true; return S; };
  const start = (mode, seed, floor) => { const S = SIM.spawn(0, {}); S.meta.shards = 9999; SIM.step(S, { keys: [] });
    S.run = SIM.newRun(S, mode, seed); S.screen = 'play'; SIM.enterFloor(S, S.run, floor); return S; };
  const zoomTo = (S, zoom) => { S.meta.zoom = zoom; S.run.zoom = zoom; return S; };
  const lookAt = (S, x, y) => { const R = S.run; R.cam = [x - VIEW_W / R.zoom / 2, y - VIEW_H / R.zoom / 2]; S.ev = []; return S; };
  const liftFog = (S) => { const R = S.run; R.seen = R.seen.map(() => 1); R.rseen = R.rseen.map(() => 1); R.msg = null; return S; };
  const floorNear = (m, x, y) => { let best = null, far = Infinity;
    for (let k = 0; k < m.cells.length; k++) if (m.cells[k] === 1) { const cx = (k % m.W + 0.5) * TILE, cy = (Math.floor(k / m.W) + 0.5) * TILE, d = Math.hypot(cx - x, cy - y); if (d < far) { far = d; best = [cx, cy]; } }
    return best; };
  const heroTo = (S, x, y) => { const h = S.run.hero; [h.x, h.y] = floorNear(S.run.map, x, y); return S; };
  const middleOf = (r) => [(r.x + r.w / 2) * TILE, (r.y + r.h / 2) * TILE];
  const biggestHall = (m) => m.rooms.filter((q) => q.type !== 'start' && q.type !== 'secret').reduce((a, b) => (b.w * b.h > a.w * a.h ? b : a));
  const firstChamber = (m) => m.rooms.find((q) => q.chamber) || m.rooms[m.rooms.length - 1];
  for (const mode of Object.keys(RUN_SEEDS)) for (const seed of RUN_SEEDS[mode]) for (const floor of FLOORS) {
    const name = `${mode.replace('looks_', '')}_s${seed}_f${floor}`;
    let S = hudOff(zoomTo(liftFog(start(mode, seed, floor)), WIDE_ZOOM)); const m = S.run.map;
    shots.push([name + '_wide', lookAt(S, m.W * TILE / 2, m.H * TILE / 2)]); info.push({ name, W: m.W, H: m.H, zoom: WIDE_ZOOM });
    const hall = middleOf(biggestHall(m));
    S = hudOff(zoomTo(liftFog(start(mode, seed, floor)), REF_ZOOM[mode]));
    shots.push([name + '_ref', lookAt(heroTo(S, ...hall), ...hall)]); info.push({ name, zoom: REF_ZOOM[mode] });
    S = zoomTo(liftFog(start(mode, seed, floor)), PLAY_ZOOM);
    shots.push([name + '_play_hall', lookAt(heroTo(S, ...hall), ...hall)]); info.push({ name, zoom: PLAY_ZOOM });
    const chamber = middleOf(firstChamber(m));
    S = zoomTo(liftFog(start(mode, seed, floor)), PLAY_ZOOM);
    shots.push([name + '_play_chamber', lookAt(heroTo(S, ...chamber), ...chamber)]); info.push({ name, zoom: PLAY_ZOOM });
    S = zoomTo(start(mode, seed, floor), PLAY_ZOOM); for (let i = 0; i < ARRIVAL_STEPS; i++) SIM.step(S, { keys: [] });
    S.ev = []; shots.push([name + '_play_spawn', S]); info.push({ name, zoom: PLAY_ZOOM, fog: 1 });
  }
  window.__SHOTS = shots; window.__INFO = info;
})();
