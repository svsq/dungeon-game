// node tools/measure/floors_game/cacheplates.cjs [--seeds 1-40] — the looks run's caches whose plate (the flagstone that opens them)
// lies in another cache's room: a cache dug on from a first (its parent) by design, any other a cache found by chance inside another
const path = require('path'), ROOT = path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js'));
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [a, b] = arg('seeds', '1-40').split('-').map(Number), out = { caches: 0, plates: 0, inParent: 0, inOther: [] };
for (let sd = a; sd <= b; sd++) for (const f of [1, 2, 3, 4]) { const m = DG.genFloor((sd * 31 + f * 1013) >>> 0, f, { mode: 'looks', runSeed: sd, from: 1, town: 0 });
  m.secrets.forEach((q, i) => { out.caches++; const P = q.trig; if (!P || P.k !== 'plate') return; out.plates++;
    m.secrets.forEach((o, j) => { if (j === i) return; const r = m.rooms[o.room]; if (P.cx < r.x || P.cx >= r.x + r.w || P.cy < r.y || P.cy >= r.y + r.h) return;
      if (q.parent === j) out.inParent++; else out.inOther.push(`${sd}/${f}: cache ${i}'s plate ${P.cx},${P.cy} in cache ${j}'s room`); }); }); }
console.log(JSON.stringify({ ...out, inOtherN: out.inOther.length }, null, 1));
