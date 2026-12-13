// node tools/measure/floors_fidelity/content.cjs [--seeds 1-40] [--json out.json]
// What the looks run's floors 1–4 hold, per look: the map's cells, its big halls and chambers, the time to lay it (ms), rooms, monsters, elites, chests, doors, locked rooms, secrets, shrines, shops,
// water cells and crossings, the mean a floor over the seeds. ROOT=<dir> lays the floors of another checkout (a worktree at the
// commit before a change), so a geometry change's cost in content reads off two runs of this script.
const fs = require('fs'), path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js'));
const args = process.argv.slice(2), flag = (k) => args.indexOf('--' + k);
const seedRange = (spec) => { const [a, b] = spec.split('-').map(Number); return Array.from({ length: (b || a) - a + 1 }, (_, i) => a + i); };
const SEEDS = flag('seeds') >= 0 ? seedRange(args[flag('seeds') + 1]) : [1, 77, 4242, 5];
const FLOORS = [1, 2, 3, 4], lookOf = (f) => (f <= 2 ? 'redbrick' : 'glacier');
const floorSeed = (seed, f) => (seed * 31 + f * 1013) >>> 0;
const COUNTS = {
  cells: (m) => m.W * m.H,
  halls: (m) => m.rooms.filter((r) => r.type !== 'secret' && !r.chamber).length,
  chambers: (m) => m.rooms.filter((r) => r.chamber).length,
  rooms: (m) => m.rooms.filter((r) => r.type !== 'secret').length,
  monsters: (m) => m.enemies.filter((e) => !e.type.startsWith('boss')).length,
  elites: (m) => m.enemies.filter((e) => e.elite && !e.type.startsWith('boss')).length,
  chests: (m) => m.chests.length,
  doors: (m) => m.doors.filter((d) => !d.arena).length,
  locked: (m) => m.rooms.filter((r) => r.locked).length,
  secrets: (m) => m.secrets.length,
  shrines: (m) => m.rooms.filter((r) => r.type === 'shrine').length,
  shops: (m) => m.rooms.filter((r) => r.type === 'shop').length,
  water: (m) => (m.water || []).length + m.cells.filter((c, k) => c === 6 && !(m.pits || []).includes(k)).length,
  crossings: (m) => (m.crossings || []).filter((c) => !c.rift).length,
  rifts: (m) => (m.crossings || []).filter((c) => c.rift).length,
  pits: (m) => m.rooms.filter((r) => r.pit).length,
};
const rows = {};
for (const seed of SEEDS) for (const f of FLOORS) {
  const t0 = process.hrtime.bigint(), m = DG.genFloor(floorSeed(seed, f), f, { mode: 'looks', runSeed: seed, from: 1, town: 0 }), ms = Number(process.hrtime.bigint() - t0) / 1e6, look = lookOf(f);
  const row = rows[look] || (rows[look] = Object.fromEntries([...Object.keys(COUNTS), 'ms'].map((k) => [k, []])));
  for (const [k, count] of Object.entries(COUNTS)) row[k].push(count(m));
  row.ms.push(ms);
}
const mean = (list) => list.reduce((a, v) => a + v, 0) / Math.max(1, list.length);
const table = Object.fromEntries(Object.entries(rows).map(([look, row]) => [look, Object.fromEntries(Object.entries(row).map(([k, list]) => [k, +mean(list).toFixed(2)]))]));
console.log('count'.padEnd(12) + Object.keys(table).map((k) => k.padStart(10)).join(''));
for (const k of [...Object.keys(COUNTS), 'ms']) console.log(k.padEnd(12) + Object.values(table).map((t) => String(t[k]).padStart(10)).join(''));
if (flag('json') >= 0) fs.writeFileSync(args[flag('json') + 1], JSON.stringify(table, null, 1));
