// setup for tools/measure/frame/shot.mjs: the looks' spike plates at the player's zoom, fog lifted, the camera on the first plates of
// each floor (TRAPS_PER_FLOOR of them), so a plate is judged against the floor it lies on.
// node tools/measure/frame/shot.mjs tools/measure/floors_frame/trap_shots.js frames/traps/shots
// SHOT_ARGS='{"seeds":1,"floors":[1]}' takes only the first seeds of each run and the floors named
(() => {
  const VIEW_W = 1920, VIEW_H = 1080, PLAY_ZOOM = 1, TRAPS_PER_FLOOR = 2;
  const ARGS = window.__ARGS || {}, ALL_SEEDS = { looks_redbrick: [7349273, 1, 3, 5], looks_glacier: [8064031, 1, 3, 5] }, FLOORS = ARGS.floors || [1, 2];
  const shots = [], info = [];
  const start = (mode, seed, floor) => { const S = SIM.spawn(0, {}); S.meta.shards = 9999; SIM.step(S, { keys: [] });
    S.run = SIM.newRun(S, mode, seed); S.screen = 'play'; SIM.enterFloor(S, S.run, floor); S.meta.zoom = PLAY_ZOOM; S.run.zoom = PLAY_ZOOM;
    const R = S.run; R.seen = R.seen.map(() => 1); R.rseen = R.rseen.map(() => 1); R.msg = null; return S; };
  for (const mode of Object.keys(ALL_SEEDS)) for (const seed of ALL_SEEDS[mode].slice(0, ARGS.seeds || Infinity)) for (const floor of FLOORS) {
    const traps = start(mode, seed, floor).run.map.traps.slice(0, TRAPS_PER_FLOOR);
    traps.forEach((t, i) => { const S = start(mode, seed, floor), R = S.run; R.cam = [t.x - VIEW_W / 2, t.y - VIEW_H / 2]; S.ev = [];
      const name = `${mode.replace('looks_', '')}_s${seed}_f${floor}_trap${i}`; shots.push([name, S]); info.push({ name, zoom: PLAY_ZOOM }); });
  }
  window.__SHOTS = shots; window.__INFO = info;
})();
