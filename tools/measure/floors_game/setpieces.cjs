// node tools/measure/floors_game/setpieces.cjs [--seeds 1-40]   (CASES=N lists N cases, 40 by default)
// The big set pieces of the looks run's floors (the hearth with its cauldron, the stove, the long tables, the cage fences, the dais,
// the camp ring) against the ways out of their hall: for each, the hall's openings whose cells lie under the piece's drawn box widened
// by a cell, or straight above it within two rows (a way up seen behind it), and the stairs within its box.
const path = require('path');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js')), D = require(path.join(ROOT, 'live/data.js')), { openings } = require('./mapaudit.cjs');
const TILE = D.TILE, arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [a, b] = arg('seeds', '1-40').split('-').map(Number);
const BIG = /hearth_ring|stove|cauldron|long_table|cage_fence|dais|campring|forge|grindstone|sarcophagus|rack_/;
const ABOVE_ROWS = 2;
const layFloor = (runSeed, f) => DG.genFloor((runSeed * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed, from: 1, town: 0 });
const tally = {}, cases = [];
for (let seed = a; seed <= b; seed++) for (const f of [1, 2, 3, 4]) { const m = layFloor(seed, f), W = m.W;
  for (const d of m.decor) { const n = d.alt || d.n; if (!d.solid || d.wall || !BIG.test(n)) continue;
    const w = (D.PROP_W[n] || TILE) * (d.s || 1), h = (D.PROP_H[n] || TILE) * (d.s || 1);
    const x0 = Math.floor((d.x - w / 2) / TILE), x1 = Math.floor((d.x + w / 2 - 1) / TILE), yFoot = Math.floor((d.y - 1) / TILE), yTop = Math.floor((d.y - h) / TILE);
    const t = tally[n] = tally[n] || { n: 0, wayBehind: 0, stairs: 0, blockedCells: 0, drawnCells: 0 }; t.n++;
    // the cells it blocks against the cells its painting covers on the floor rows
    const blockedHere = new Set(m.block); let blk = 0, drawn = 0; for (let x = x0; x <= x1; x++) { drawn++; if (blockedHere.has(yFoot * W + x)) blk++; } t.blockedCells += blk; t.drawnCells += drawn;
    // a way out behind it: an opening of its own hall within its columns, from its drawn top less ABOVE_ROWS down to its foot
    const hall = m.rooms[DG.roomAt(m, d.x, d.y - 1)], ways = hall ? openings(m, hall).flatMap((o) => o.cells) : [];
    const behindCell = ways.find((k) => { const x = k % W, y = Math.floor(k / W); return x >= x0 && x <= x1 && y >= yTop - ABOVE_ROWS && y <= yFoot; });
    const behind = behindCell === undefined ? null : [behindCell % W, Math.floor(behindCell / W)];
    if (behind) t.wayBehind++;
    const stairs = m.exit.tx >= x0 - 1 && m.exit.tx <= x1 + 1 && m.exit.ty >= yTop - 1 && m.exit.ty <= yFoot + 1; if (stairs) t.stairs++;
    if (behind || stairs) cases.push(`s${seed} f${f} ${n} ${Math.round(w)}x${Math.round(h)}px foot (${(d.x / TILE).toFixed(1)},${(d.y / TILE).toFixed(1)}) cells ${x0}-${x1} rows ${yTop}-${yFoot}: ${behind ? 'way behind at ' + behind : ''}${stairs ? ' stairs at ' + m.exit.tx + ',' + m.exit.ty : ''}`); } }
for (const [n, t] of Object.entries(tally).sort((p, q) => q[1].n - p[1].n)) console.log(`${n}: ${t.n} laid, a way out behind ${t.wayBehind}, by the stairs ${t.stairs}, blocks ${t.blockedCells}/${t.drawnCells} of its drawn foot-row cells`);
console.log(cases.length + ' cases'); for (const c of cases.slice(0, +(process.env.CASES || 40))) console.log('  ' + c);
