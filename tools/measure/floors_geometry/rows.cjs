// Whether the looks' rooms stand in rows: of the pairs of rooms laid side by side (their boxes share rows, NEAR cells of rock or less
// between them; caches aside), the share whose tops or feet lie FLUSH cells or less apart (one level line runs on over both), the
// median step between their middles in cells, and the longest row a floor has (rooms chained by such flush pairs). The same for
// pairs one over the other, by columns.
//
//   node tools/measure/floors_geometry/rows.cjs [--seeds 1-40]
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const { layLookFloor, SEQUENCE_FLOORS } = require(path.join(ROOT, 'tools/lib/lookfloors.cjs'));
const NEAR = 6, FLUSH = 1;
const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const [s0, s1] = opt('seeds', '1-40').split('-').map(Number);
const median = (list) => { const s = [...list].sort((a, b) => a - b); return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0; };
const mean = (list) => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
// a room's box along an axis ('x': side by side, read by rows; 'y': one over the other, read by columns): [start across, size across, start along, size along]
const AXES = { x: (r) => [r.x, r.w, r.y, r.h], y: (r) => [r.y, r.h, r.x, r.w] };
const longestChain = (count, pairs) => { const group = Array.from({ length: count }, (_, i) => i), find = (i) => (group[i] === i ? i : (group[i] = find(group[i])));
  for (const [a, b] of pairs) group[find(a)] = find(b);
  const sizes = {}; for (let i = 0; i < count; i++) sizes[find(i)] = (sizes[find(i)] || 0) + 1;
  return Math.max(1, ...Object.values(sizes)); };
const perLook = {};
for (let seed = s0; seed <= (s1 || s0); seed++) for (const sequenceFloor of SEQUENCE_FLOORS) { const m = layLookFloor(seed, sequenceFloor), rooms = m.rooms.filter((r) => r.type !== 'secret');
  const L = perLook[m.look] = perLook[m.look] || { x: { pairs: 0, flush: 0, steps: [], chains: [] }, y: { pairs: 0, flush: 0, steps: [], chains: [] } };
  for (const [axis, boxOf] of Object.entries(AXES)) { const flushPairs = [];
    rooms.forEach((a, i) => rooms.slice(i + 1).forEach((b, j) => { const [ax, aw, ay, ah] = boxOf(a), [bx, bw, by, bh] = boxOf(b), gap = Math.max(bx - (ax + aw), ax - (bx + bw));
      if (gap < 0 || gap > NEAR || Math.min(ay + ah, by + bh) <= Math.max(ay, by)) return;
      L[axis].pairs++; L[axis].steps.push(Math.abs(ay + ah / 2 - by - bh / 2));
      if (Math.abs(ay - by) <= FLUSH || Math.abs(ay + ah - by - bh) <= FLUSH) { L[axis].flush++; flushPairs.push([i, i + 1 + j]); } }));
    L[axis].chains.push(longestChain(rooms.length, flushPairs)); } }
for (const [look, L] of Object.entries(perLook)) for (const [axis, name] of [['x', 'rows'], ['y', 'columns']]) { const A = L[axis];
  console.log(`${look} ${name}: pairs ${A.pairs}, flush (${FLUSH} cell or less) ${(A.flush / Math.max(1, A.pairs)).toFixed(2)}, median step between middles ${median(A.steps).toFixed(1)} cells, longest flush chain a floor ${mean(A.chains).toFixed(2)} rooms (most ${Math.max(...A.chains)})`); }
