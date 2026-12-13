// node tools/measure/floors_fidelity/dumpmaps.cjs [out.json]
// Lays the floors the geometry critic compares and writes their cell grids: the looks run's floors 1–4 (red brick 1–2, glacier 3–4)
// and the campaign's floors 1–16 (old rooms 1–8, caves 9–12, magma 13–16), on the seeds of sim_checks_hewn.js and floorrich.cjs.
const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js'));
const SEEDS = [1, 3, 5, 7, 77, 4242, 26837];
const out = process.argv[2] || path.join(ROOT, 'frames/critic_floors_fidelity/maps.json');
const floorSeed = (seed, f) => (seed * 31 + f * 1013) >>> 0;
const kindOf = (mode, f, m) => mode === 'looks' ? (f <= 2 ? 'redbrick' : 'glacier') : f >= 13 ? 'magma' : f >= 9 ? 'cave' : 'old';
const maps = [];
for (const [mode, floors] of [['looks', [1, 2, 3, 4]], ['campaign', Array.from({ length: 16 }, (_, i) => i + 1)]])
  for (const seed of SEEDS) for (const f of floors) {
    const m = DG.genFloor(floorSeed(seed, f), f, { mode, runSeed: seed, from: 1, town: 0 });
    maps.push({ kind: kindOf(mode, f, m), mode, floor: f, seed, W: m.W, H: m.H, cells: Array.from(m.cells).join(''),
      water: m.water || [], pits: m.pits || [], rooms: m.rooms.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, type: r.type, shape: r.shape || null, form: r.form ? (r.form.id || 1) : null })),
      spawn: [Math.floor(m.spawn.x / 32), Math.floor(m.spawn.y / 32)], exit: [m.exit.tx, m.exit.ty], look: m.look || null });
  }
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(maps));
console.log(`dumpmaps: ${maps.length} maps → ${out}`);
