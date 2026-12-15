// node tools/measure/floors_frame/r3probe.cjs [--seeds 20] — per look floor, the things the third frame round looked at:
//  pits    — chasm cells (cell 6) per floor, how many of them lie inside the rock (a rock cell left and right, or above and below:
//            the rift drawn through a wall mass), how many have a rock cell straight above them (drawn over a back wall's face),
//            and the pit groups that touch a door's cell or the cell in front of it
//  webs    — the hung webs (m.webs) and the web decals (dc_web*), and the share of them FLOOR_WEB cells or more from any rock cell
//            (a web spun over open floor, not in a corner)
//  waters  — the small waters by kind (leak, stream, fountain) per floor
//  shared  — the shared old-art pieces: breakable barrels and crates (m.pots) and chests, per floor
const { layLookFloor, SEQUENCE_FLOORS } = require('../../lib/lookfloors.cjs');
const arg = (n, d) => { const i = process.argv.indexOf(n); return i < 0 ? d : process.argv[i + 1]; };
const SEEDS = +arg('--seeds', 20), TILE = 32, ROCK = 0, CHASM = 6, FLOOR_WEB = 2;
const per = (v) => +(v / SEEDS).toFixed(2);
const out = {};
for (const f of SEQUENCE_FLOORS) {
  const t = { pits: 0, pitInRock: 0, pitUnderFace: 0, pitGroups: 0, pitGroupsAtDoor: 0, webs: 0, websOpen: 0, webDecals: 0, webDecalsOpen: 0, waters: {}, pots: {}, chests: 0 }; let look;
  for (let sd = 1; sd <= SEEDS; sd++) {
    const m = layLookFloor(sd, f), W = m.W, at = (x, y) => (x < 0 || y < 0 || x >= W || y >= m.H ? ROCK : m.cells[y * W + x]); look = m.look;
    const rockDist = (px, py) => { const cx = Math.floor(px / TILE), cy = Math.floor(py / TILE); for (let r = 0; r <= 6; r++) for (let dy = -r; dy <= r; dy++) for (let dx = -r; dx <= r; dx++) if (Math.max(Math.abs(dx), Math.abs(dy)) === r && at(cx + dx, cy + dy) === ROCK) return r; return 7; };
    const doorCells = new Set(); for (const d of m.doors) for (const [x, y] of d.cells) for (const [dx, dy] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) doorCells.add((y + dy) * W + x + dx);
    const pitSet = new Set(m.pits), seen = new Set();
    for (const k of m.pits) { const x = k % W, y = (k - x) / W; t.pits++;
      if ((at(x - 1, y) === ROCK && at(x + 1, y) === ROCK) || (at(x, y - 1) === ROCK && at(x, y + 1) === ROCK)) t.pitInRock++;
      if (at(x, y - 1) === ROCK) t.pitUnderFace++;
      if (seen.has(k)) continue; t.pitGroups++; let door = false; const q = [k]; seen.add(k);
      while (q.length) { const c = q.pop(); if (doorCells.has(c)) door = true; for (const o of [1, -1, W, -W]) if (pitSet.has(c + o) && !seen.has(c + o)) { seen.add(c + o); q.push(c + o); } }
      if (door) t.pitGroupsAtDoor++; }
    for (const w of m.webs) { t.webs++; if (rockDist(w.x, w.y) >= FLOOR_WEB) t.websOpen++; }
    for (const d of m.decals) if (/web/.test(d.n)) { t.webDecals++; if (rockDist(d.x, d.y) >= FLOOR_WEB) t.webDecalsOpen++; }
    for (const w of m.waterFeatures || []) t.waters[w.kind] = (t.waters[w.kind] || 0) + 1;
    for (const p of m.pots) t.pots[p.kind] = (t.pots[p.kind] || 0) + 1;
    t.chests += m.chests.length; }
  out[f] = { look, pitsPerFloor: per(t.pits), pitInRockShare: +(t.pitInRock / Math.max(1, t.pits)).toFixed(2), pitUnderFaceShare: +(t.pitUnderFace / Math.max(1, t.pits)).toFixed(2),
    pitGroupsPerFloor: per(t.pitGroups), pitGroupsAtDoorPerFloor: per(t.pitGroupsAtDoor), websPerFloor: per(t.webs), websOpenShare: +(t.websOpen / Math.max(1, t.webs)).toFixed(2),
    webDecalsPerFloor: per(t.webDecals), webDecalsOpenShare: +(t.webDecalsOpen / Math.max(1, t.webDecals)).toFixed(2),
    watersPerFloor: Object.fromEntries(Object.entries(t.waters).map(([k, v]) => [k, per(v)])), potsPerFloor: Object.fromEntries(Object.entries(t.pots).map(([k, v]) => [k, per(v)])), chestsPerFloor: per(t.chests) }; }
console.log(JSON.stringify(out, null, 1));
