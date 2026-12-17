// The density of the floors of the looks run (red brick on floors 1–2, glacier on 3–4), as data under Node:
//   node tools/floordensitycheck.cjs --save     take the counts and means of the current generator (tools/golden/floordensity.json)
//   node tools/floordensitycheck.cjs            the counts of every floor and the means of every look against the saved ones, each mean against its target
//                                               band, and the back-wall props and doors left open (SIM.selfCheck backWallPropCheck); exit 1 without a golden, 2 on a failure
// The measures are tools/measure/floorrich.cjs's. A target band is its look's elements study's table «итоговые плотности»
// (study/floors18/redbrick_elements.md, glacier_elements.md §11) and the edge numbers of its §5; a measure may stand a tenth outside it.
const assert = require('node:assert/strict'), fs = require('node:fs');
const { METRICS, SEED_RUNS, generateFloors, measureAll, LOOKS_MODE, LOOKS_FLOORS } = require('./measure/floorrich.cjs');
const FILE = 'tools/golden/floordensity.json', TOLERANCE = 0.1, MEAN_DIGITS = 3;
// [least, most]; null leaves a side open. Two bands stand off the studies' tables:
// litCoreShare: the studies asked 0.40–0.50 as «well under the old floors' 0.57» before the looks' light was laid. With 8–12 lights a
// screen that core needs a light's reach of about 8.5 cells, where the scene's lantern pools are 6.7 cells and the ref's 2.7; the
// frames at a core of 0.25 already measure a shadow share of 0.28 against the ref's 0.24 (tools/measure/lightkey.py), so the band is
// the one those frames hold. lightsPerScreen of the glacier: a room no lamp could light takes candles (no room left wholly dark,
// tools/measure/darkrooms.cjs, where the brick leaves half a room a floor dark), and the necromancer's hall lights itself with its
// braziers, altar and candles: about three lights a screen over the brick's, so its band runs three over the brick's.
const LIT_CORE = [0.2, 0.35];
// propsOnWayShare: the floor critics' bar (study/critique/floors_game_r1.md, defect 5) for the props on the lines between a hall's ways in
const WAY_SHARE = 0.05;
// decals: the author's norm of 18.12.2026, the concept's at most 60 a screen at play zoom (its frames lay 25–40); the band to 100 cells
// of floor is the dressing's own `floor` (data_looks.js), that norm read through the looks' screens. The small things a screen follow
// it: the decals' 40–60 with the small props by them
const DECALS_SCREEN = [40, 60], SMALL_THINGS_SCREEN = [70, null], decalsPer100 = (look) => require('../live/data.js').FLOOR_LOOKS[look].dress.decals.floor;
const TARGETS = {
  redbrick: {
    propsPerScreen: [45, 50], propsPerRoom: [6, 8], propKindsPerScreen: [20, null], sameNeighbourShare: [null, 0.1], propsOnWayShare: [null, WAY_SHARE], decalsPer100Tiles: decalsPer100('redbrick'), decalsPerScreen: DECALS_SCREEN, smallThingsPerScreen: SMALL_THINGS_SCREEN,
    smallThingKinds: [20, null], wallDetailKinds: [7, null], wallDetailsPer8Face: [5, null], lightsPerScreen: [8, 12], litCoreShare: LIT_CORE, straightWallShare: [0.25, 0.45],
    cornersPer100Edges: [37.5, 62.5], terrainFeatures: [4, null], setHalls: [2, null],
  },
  glacier: {
    propsPerScreen: [45, 50], propsPerRoom: [6, 8], propKindsPerScreen: [22, null], sameNeighbourShare: [null, 0.1], propsOnWayShare: [null, WAY_SHARE], decalsPer100Tiles: decalsPer100('glacier'), decalsPerScreen: DECALS_SCREEN, smallThingsPerScreen: SMALL_THINGS_SCREEN,
    smallThingKinds: [20, null], wallDetailKinds: [7, null], wallDetailsPer8Face: [5, null], lightsPerScreen: [8, 15], litCoreShare: LIT_CORE, straightWallShare: [0.2, 0.4],
    cornersPer100Edges: [41.25, 68.75], terrainFeatures: [4, null], setHalls: [2, null],
  },
};
const LOOKS = Object.keys(TARGETS), round = (v, d) => +v.toFixed(d);
const reliefDetails = (m) => m.waterFeatures.length + (m.streams || []).length + m.crossings.length + m.rooms.filter((r) => r.shape === 'pit').length;
const countsOf = (m) => ({ decor: m.decor.length, wallDetails: m.decor.filter((d) => d.wall).length, decals: m.decals.length, torches: m.torches.length, relief: reliefDetails(m), setHalls: m.rooms.filter((r) => r.set).length, rim: (m.rim || []).length, trim: (m.trim || []).length, chests: m.chests.length, doors: m.doors.length });

const maps = generateFloors(LOOKS_MODE, LOOKS_FLOORS), rows = measureAll(maps), counts = {}, means = {};
maps.forEach((m, i) => { const run = SEED_RUNS[Math.floor(i / LOOKS_FLOORS.length)]; counts[`${m.look}/${run.seed}${run.town ? 't' : ''}/${m.floor}`] = countsOf(m); });
for (const look of LOOKS) { const mine = rows.filter((r) => r.look === look); assert.ok(mine.length, `no floor of ${look} laid`);
  means[look] = Object.fromEntries(METRICS.map(({ id }) => [id, round(mine.reduce((a, r) => a + r.values[id], 0) / mine.length, MEAN_DIGITS)])); }

if (process.argv.includes('--save')) { fs.writeFileSync(FILE, JSON.stringify({ counts, means }, null, 1) + '\n'); console.log(`floordensitycheck: counts of ${Object.keys(counts).length} floors and means of ${LOOKS.length} looks saved to ${FILE}`); return; }

const failures = [];
for (const look of LOOKS) for (const [id, [least, most]] of Object.entries(TARGETS[look])) { const v = means[look][id];
  if ((least !== null && v < least * (1 - TOLERANCE)) || (most !== null && v > most * (1 + TOLERANCE))) failures.push(`${look}: ${id} ${v} against ${least === null ? '' : least}–${most === null ? '' : most}`); }
const selfFailures = require('../live/sim.js').selfCheck(['backWallPropCheck']);
failures.push(...selfFailures);
if (!fs.existsSync(FILE)) { console.log(`floordensitycheck: no golden ${FILE}, the counts are not checked (--save takes them)`); process.exitCode = 1; }
else { const golden = JSON.parse(fs.readFileSync(FILE, 'utf8'));
  for (const key of new Set([...Object.keys(golden.counts), ...Object.keys(counts)])) try { assert.deepEqual(counts[key], golden.counts[key]); } catch (e) { failures.push(`${key}: counts ${JSON.stringify(counts[key])} against saved ${JSON.stringify(golden.counts[key])}`); }
  try { assert.deepEqual(means, golden.means); } catch (e) { failures.push('the means of the looks differ from the saved ones'); } }
for (const look of LOOKS) console.log(`${look}: ` + Object.entries(TARGETS[look]).map(([id]) => `${id} ${means[look][id]}`).join(', '));
console.log(failures.length ? failures.join('\n') : 'floordensitycheck: ok, counts as saved, every mean in its band');
if (failures.length) process.exitCode = 2;
