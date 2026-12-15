// The looks runs' water, floor by floor: the share of the open floor under water (shallows, ice and deep water), the deep water's own
// share, the bodies of water a floor falls into (four ways) and the biggest of them, the water features by kind, the crossings, and
// whether every way is still walked: the stairs and every room but a secret one reached from the spawn, no floor cut off.
// Usage: node tools/measure/floors_water/water.cjs [seeds 1-40] [--list] [--json out.json]
const path = require('path'), fs = require('fs');
const { SEQUENCE_FLOORS, layLookFloor } = require('../../lib/lookfloors.cjs');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const { TILE } = require(path.join(ROOT, 'live/data.js'));
const arg = process.argv.slice(2), range = (arg.find((a) => /^\d+-\d+$/.test(a)) || '1-40').split('-').map(Number), list = arg.includes('--list');
const jsonAt = arg.indexOf('--json'), jsonOut = jsonAt >= 0 ? arg[jsonAt + 1] : null;
const WALKED = new Set([1, 4, 5]), DEEP = 6;
const quantile = (xs, q) => { const s = xs.slice().sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(q * s.length))] : 0; };
const mean = (xs) => xs.reduce((a, v) => a + v, 0) / Math.max(1, xs.length);
const bodiesOf = (m, wet) => { const seen = new Uint8Array(m.W * m.H), out = [];
  for (const k0 of wet) { if (seen[k0]) continue; const part = [k0]; seen[k0] = 1;
    for (let i = 0; i < part.length; i++) for (const d of [1, -1, m.W, -m.W]) { const n = part[i] + d; if (wet.has(n) && !seen[n]) { seen[n] = 1; part.push(n); } }
    out.push(part.length); }
  return out; };
const walkedFrom = (m) => { const seen = new Uint8Array(m.W * m.H), s0 = Math.floor(m.spawn.y / TILE) * m.W + Math.floor(m.spawn.x / TILE), q = [s0]; seen[s0] = 1;
  for (let i = 0; i < q.length; i++) for (const d of [1, -1, m.W, -m.W]) { const n = q[i] + d; if (!seen[n] && WALKED.has(m.cells[n])) { seen[n] = 1; q.push(n); } }
  return seen; };
const stat = {};
for (let sd = range[0]; sd <= range[1]; sd++) for (const f of SEQUENCE_FLOORS) {
  const t0 = Date.now(), m = layLookFloor(sd, f), ms = Date.now() - t0, pits = new Set(m.pits || []);
  const deep = new Set(); m.cells.forEach((c, k) => { if (c === DEEP && !pits.has(k)) deep.add(k); });
  const wet = new Set([...m.water, ...deep]), open = m.cells.filter((c, k) => WALKED.has(c) || deep.has(k)).length;
  const bodies = bodiesOf(m, wet), seen = walkedFrom(m), kinds = {};
  for (const q of m.waterFeatures) kinds[q.kind] = (kinds[q.kind] || 0) + 1;
  const lost = m.cells.filter((c, k) => c === 1 && !seen[k]).length, stairs = !!seen[m.exit.ty * m.W + m.exit.tx];
  const roomsLost = m.rooms.filter((r) => r.type !== 'secret' && !Array.from({ length: r.w * r.h }, (_, i) => (r.y + Math.floor(i / r.w)) * m.W + r.x + (i % r.w)).some((k) => seen[k])).length;
  const crossings = m.crossings.filter((c) => !c.rift && !c.chasm);
  const S = (stat[m.look] = stat[m.look] || { floors: [], kinds: {}, crossingKinds: {} });
  S.floors.push({ seed: sd, floor: f, share: wet.size / Math.max(1, open), deep: deep.size / Math.max(1, open), cells: wet.size, bodies: bodies.length,
    biggest: Math.max(0, ...bodies), biggestShare: Math.max(0, ...bodies) / Math.max(1, open), features: m.waterFeatures.length, crossings: crossings.length, lost, stairs, roomsLost, ms });
  for (const [k, n] of Object.entries(kinds)) S.kinds[k] = (S.kinds[k] || 0) + n;
  for (const c of crossings) { const key = c.kind + (c.look ? '/' + c.look : ''); S.crossingKinds[key] = (S.crossingKinds[key] || 0) + 1; }
  if (list) console.log(`${m.look} ${sd}/${f}: water ${(wet.size / open * 100).toFixed(1)} % (${wet.size} cells, deep ${deep.size}), ${bodies.length} bodies, biggest ${Math.max(0, ...bodies)}, features ${JSON.stringify(kinds)}, crossings ${crossings.length}${lost ? `, ${lost} floor cells cut off` : ''}${stairs ? '' : ', STAIRS CUT OFF'}${roomsLost ? `, ${roomsLost} rooms cut off` : ''}`);
}
const report = {};
for (const [look, S] of Object.entries(stat)) { const F = S.floors, n = F.length, of = (k) => F.map((q) => q[k]);
  report[look] = { floors: n, shareMean: mean(of('share')), shareMedian: quantile(of('share'), 0.5), shareP90: quantile(of('share'), 0.9), shareMax: Math.max(...of('share')),
    deepMean: mean(of('deep')), cellsMean: mean(of('cells')), bodiesMean: mean(of('bodies')), biggestMean: mean(of('biggest')), biggestMax: Math.max(...of('biggest')), biggestShareMax: Math.max(...of('biggestShare')),
    featuresMean: mean(of('features')), kindsPerFloor: Object.fromEntries(Object.entries(S.kinds).map(([k, v]) => [k, +(v / n).toFixed(2)])),
    crossingsMean: mean(of('crossings')), crossingKinds: S.crossingKinds, floorsCutOff: F.filter((q) => q.lost || !q.stairs || q.roomsLost).length, msMean: mean(of('ms')) };
  const R = report[look];
  console.log(`${look}: ${n} floors; water ${(R.shareMean * 100).toFixed(1)} % of the open floor (median ${(R.shareMedian * 100).toFixed(1)}, p90 ${(R.shareP90 * 100).toFixed(1)}, max ${(R.shareMax * 100).toFixed(1)}), deep ${(R.deepMean * 100).toFixed(1)} %, ${R.cellsMean.toFixed(0)} cells a floor;`
    + ` ${R.bodiesMean.toFixed(1)} bodies a floor, the biggest ${R.biggestMean.toFixed(0)} cells (max ${R.biggestMax}, ${(R.biggestShareMax * 100).toFixed(1)} % of a floor at most);`
    + ` features ${R.featuresMean.toFixed(1)} a floor ${JSON.stringify(R.kindsPerFloor)}; crossings ${R.crossingsMean.toFixed(2)} a floor ${JSON.stringify(R.crossingKinds)}; floors with a way cut off ${R.floorsCutOff}; ${R.msMean.toFixed(0)} ms a floor`); }
if (jsonOut) { fs.mkdirSync(path.dirname(jsonOut), { recursive: true }); fs.writeFileSync(jsonOut, JSON.stringify({ range, report, floors: Object.fromEntries(Object.entries(stat).map(([k, S]) => [k, S.floors])) }, null, 1)); }
