// The terrain details of a hewn floor as the bot meets them: what the generator lays (crossings, water sources, rooms of a shape, the
// halls with a set piece, doors, secrets), each as a key, the cells it covers, and how the bot gets over, round or past it. The sim's
// path field and walls are all the bot goes by, so a deck, a ford or a ring round a pit is a way and the dark either side a wall; a
// detail the generator lays that is not in HOW_THE_BOT_MEETS is a detail nobody has looked at on the bot's side, and the check fails on it.
const HOW_THE_BOT_MEETS = {
  'crossing:bridge:rift:chasm': 'the deck is floor to the path field, the dark either side a wall: it walks the deck',
  'crossing:bridge': 'a plank deck over water, walked as floor',
  'crossing:ford': 'shallow water, walked as floor',
  'crossing:neck': 'a narrow way between two bodies, walked as floor',
  'water:waterfall': 'a source on a top wall: a wall to it, passed by',
  'water:spring': 'a source on a wall: passed by',
  'water:fountain': 'a source on a wall: passed by',
  'water:breach': 'a source on a wall: passed by',
  'water:stream': 'a brook, its water a wall to the hero, its fords floor',
  'room:pit': 'a hall round a chasm: the ring is floor, the chasm a wall',
  'room:rect': 'a hall of straight walls', 'room:L': 'a hall of straight walls', 'room:T': 'a hall of straight walls', 'room:cross': 'a hall of straight walls',
  'room:gallery': 'a hall of straight walls', 'room:closet': 'a hall of straight walls', 'room:round': 'a hall of straight walls',
  'room:colonnade': 'a hall of straight walls', 'room:tier': 'a hall of straight walls',
  'door:open': 'opened by walking into it', 'door:locked': 'a locked door needs its key; the bot picks keys up and walks into it', 'door:arena': 'shut behind the hero in a boss hall until the boss falls', 'door:twin': 'a double door, opened as one',
  'secret:lever': 'left alone: no way the floor needs', 'secret:shelf': 'left alone', 'secret:banner': 'left alone', 'secret:statue': 'left alone', 'secret:puzzle': 'left alone',
  'hall:set': 'the set piece\'s props are blocks and spans the path field goes round',
};
const WATER_REACH = 2;
const crossingKey = (c) => `crossing:${c.kind}${c.rift ? ':rift' : ''}${c.chasm ? ':chasm' : ''}`;
const doorKey = (d) => `door:${d.arena ? 'arena' : d.lock ? 'locked' : d.twin ? 'twin' : 'open'}`;
const boxCells = (m, r) => { const out = []; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) out.push(y * m.W + x); return out; };
const aroundCells = (m, x, y, reach) => { const tx = Math.floor(x / 32), ty = Math.floor(y / 32), out = [];
  for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) if (tx + i >= 0 && ty + j >= 0 && tx + i < m.W && ty + j < m.H) out.push((ty + j) * m.W + tx + i);
  return out; };

// [{ key, cells }]: every detail of the map; a key for each kind laid, one entry for each laid
function detailsOf(m) {
  const out = [];
  for (const c of m.crossings || []) out.push({ key: crossingKey(c), cells: c.cells });
  for (const w of m.waterFeatures || []) out.push({ key: `water:${w.kind}`, cells: aroundCells(m, w.x, w.y, WATER_REACH) });
  for (const r of m.rooms || []) { if (r.shape) out.push({ key: `room:${r.shape}`, cells: boxCells(m, r) }); if (r.set) out.push({ key: 'hall:set', cells: boxCells(m, r) }); }
  for (const d of m.doors || []) out.push({ key: doorKey(d), cells: d.cells.map(([x, y]) => y * m.W + x) });
  for (const s of m.secrets || []) out.push({ key: `secret:${s.kind}`, cells: [] });
  return out;
}
// the keys of the details whose cells lie within `reach` cells of a cell: what a stuck bot is standing by
function near(m, tx, ty, reach = 3) {
  const here = new Set(); for (let j = -reach; j <= reach; j++) for (let i = -reach; i <= reach; i++) here.add((ty + j) * m.W + tx + i);
  return [...new Set(detailsOf(m).filter((d) => d.cells.some((k) => here.has(k))).map((d) => d.key))];
}
const unknownKeys = (details) => [...new Set(details.map((d) => d.key).filter((k) => !HOW_THE_BOT_MEETS[k]))];

module.exports = { HOW_THE_BOT_MEETS, detailsOf, near, unknownKeys };
