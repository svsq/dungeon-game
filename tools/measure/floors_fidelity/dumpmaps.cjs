// node tools/measure/floors_fidelity/dumpmaps.cjs [out.json] [--seeds 1-40] [--looks]
// Lays the floors the geometry critic compares and writes their cell grids: the look runs' floors, numbered as the one sequence they are cut from (1–4: red brick 1–2, glacier 3–4)
// and the campaign's floors 1–16 (old rooms 1–8, caves 9–12, magma 13–16), on the seeds of sim_checks_hewn.js and floorrich.cjs.
// --seeds a-b: the run seeds a to b instead; --looks: the looks run alone (the campaign's floors do not change with the looks' geometry)
const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js')), { SEQUENCE_FLOORS, layLookFloor } = require(path.join(ROOT, 'tools/lib/lookfloors.cjs'));
const args = process.argv.slice(2), flag = (k) => args.indexOf('--' + k);
const seedRange = (spec) => { const [a, b] = spec.split('-').map(Number); return Array.from({ length: (b || a) - a + 1 }, (_, i) => a + i); };
const SEEDS = flag('seeds') >= 0 ? seedRange(args[flag('seeds') + 1]) : [1, 3, 5, 7, 77, 4242, 26837];
const out = args.find((a, i) => !a.startsWith('--') && (i === 0 || !args[i - 1].startsWith('--seeds'))) || path.join(ROOT, 'frames/critic_floors_fidelity/maps.json');
const MODES = [['looks', SEQUENCE_FLOORS], ['campaign', Array.from({ length: 16 }, (_, i) => i + 1)]].filter(([mode]) => flag('looks') < 0 || mode === 'looks');
const floorSeed = (seed, f) => (seed * 31 + f * 1013) >>> 0;
const kindOf = (mode, f, m) => mode === 'looks' ? m.look : f >= 13 ? 'magma' : f >= 9 ? 'cave' : 'old';
const maps = [];
for (const [mode, floors] of MODES)
  for (const seed of SEEDS) for (const f of floors) {
    const m = mode === 'looks' ? layLookFloor(seed, f) : DG.genFloor(floorSeed(seed, f), f, { mode, runSeed: seed, from: 1, town: 0 });
    maps.push({ kind: kindOf(mode, f, m), mode, floor: f, seed, W: m.W, H: m.H, cells: Array.from(m.cells).join(''),
      water: m.water || [], pits: m.pits || [], rooms: m.rooms.map((r) => ({ x: r.x, y: r.y, w: r.w, h: r.h, type: r.type, shape: r.shape || null, chamber: r.chamber ? 1 : 0, form: r.form || null })),
      crossings: (m.crossings || []).map((c) => ({ kind: c.kind, n: c.cells.length, rift: c.rift ? 1 : 0 })),
      spawn: [Math.floor(m.spawn.x / 32), Math.floor(m.spawn.y / 32)], exit: [m.exit.tx, m.exit.ty], look: m.look || null });
  }
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, JSON.stringify(maps));
console.log(`dumpmaps: ${maps.length} maps → ${out}`);
