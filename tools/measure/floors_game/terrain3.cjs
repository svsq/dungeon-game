// node tools/measure/floors_game/terrain3.cjs [--seeds 1-40] [--out frames/critic_floors_game_r3/terrain3.json]
// The look floors after the water went small (round 3): per look, the small waters (leak puddles, streams with their dry ford,
// fountains) against the ways, the pits and the glacier's rift with its bridge, the choice of route left once the lakes are gone, the
// traps against the ways, the doors, the caches' openers, the shop and the boss hall. Ways are walked over the floor cells, props'
// blocked cells and pots shut, small water open (it is waded), unless a measure says otherwise.
const { layLookFloor, SEQUENCE_FLOORS } = require('../../lib/lookfloors.cjs');
const path = require('path'), fs = require('fs');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const DG = require(path.join(ROOT, 'live/dungeon.js')), D = require(path.join(ROOT, 'live/data.js'));
const { openings, roomCells } = require('./mapaudit.cjs');
const TILE = D.TILE, FLOOR = 1, PIT = 6;
const arg = (k, d) => { const i = process.argv.indexOf('--' + k); return i > 0 ? process.argv[i + 1] : d; };
const [a, b] = arg('seeds', '1-40').split('-').map(Number), OUT = arg('out', path.join(ROOT, 'frames/critic_floors_game_r3/terrain3.json'));
// the main way's own cells this close to the spawn or the stairs stay open when the way is shut to look for another
const END_KEEP = 3;
// a goal this many steps or more off the main way is a reason to leave it
const OFF_WAY = 8;
// a second way counts as a real choice when it is no longer than this many times the first
const CHOICE = 1.5;

const cellOf = (m, o) => Math.floor(o.y / TILE) * m.W + Math.floor(o.x / TILE);
function bfs(m, from, ok) { const dist = new Int32Array(m.W * m.H).fill(-1), q = [from]; dist[from] = 0;
  for (let i = 0; i < q.length; i++) { const k = q[i]; for (const d of [1, -1, m.W, -m.W]) { const n = k + d; if (n >= 0 && n < dist.length && dist[n] < 0 && ok(n)) { dist[n] = dist[k] + 1; q.push(n); } } }
  return dist; }
const pathTo = (m, dist, to) => { const out = [to]; let k = to; while (dist[k] > 0) { k = [1, -1, m.W, -m.W].map((d) => k + d).find((n) => dist[n] === dist[k] - 1); out.push(k); } return out; };
const reachOf = (m, dist, k) => { let best = -1; for (const o of [0, 1, -1, m.W, -m.W]) { const v = dist[k + o]; if (v >= 0 && (best < 0 || v < best)) best = v; } return best; };

function audit(seed, f) {
  const m = layLookFloor(seed, f), W = m.W, N = W * m.H, blocked = new Set(m.block); for (const p of m.pots) blocked.add(cellOf(m, p));
  const wet = new Set(m.water || []), pits = new Set(m.pits || []), traps = new Set((m.traps || []).map((t) => cellOf(m, t)));
  const ford = new Set(m.waterBridges || []), bridges = new Set((m.crossings || []).flatMap((c) => c.cells));
  const walk = (k) => m.cells[k] === FLOOR && !blocked.has(k);
  const s0 = cellOf(m, m.spawn), ex = m.exit.ty * W + m.exit.tx, out = { seed, f, look: m.look, floorCells: m.cells.filter((c) => c === FLOOR).length };
  const d0 = bfs(m, s0, walk), main = d0[ex] >= 0 ? pathTo(m, d0, ex) : [];
  out.exit = d0[ex];
  // goals: chests, levers, keys, shrines, events, cache openers, the shop's counter front, the boss
  const goals = [];
  m.chests.forEach((c) => goals.push({ kind: c.tier >= 3 ? 'chest3' : 'chest', k: cellOf(m, c) }));
  for (const L of m.locks) if (L.lever) goals.push({ kind: 'lever', k: cellOf(m, { x: L.lever.x, y: L.lever.y + 48 }) });
  m.enemies.forEach((e) => { if (D.BOSSES[e.type]) goals.push({ kind: 'boss', k: cellOf(m, e) }); if (e.key !== undefined) goals.push({ kind: 'key', k: cellOf(m, e) }); });
  for (const s of m.shrines) goals.push({ kind: 'shrine', k: cellOf(m, s) });
  for (const e of m.events || []) goals.push({ kind: 'event', k: cellOf(m, e) });
  for (const q of m.secrets) { if (q.trig) goals.push({ kind: 'opener:' + q.trig.k, k: cellOf(m, q.trig) }); if (q.pz) for (const it of q.pz.items || []) goals.push({ kind: 'opener:' + q.pz.k, k: cellOf(m, { x: it.x, y: it.y + 24 }) }); }
  if (m.shop) goals.push({ kind: 'shop', k: cellOf(m, m.shop.front) });
  // the hidden rooms count only once opened: their cells are walked through when the measure asks for every goal
  const hidden = new Set(m.secrets.flatMap((q) => [...(q.hide || []), ...(q.wall || []).map(([x, y]) => y * W + x)]));
  const walkOpen = (k) => (m.cells[k] === FLOOR || hidden.has(k)) && !blocked.has(k), dOpen = bfs(m, s0, walkOpen);
  const mainSet = new Set(main), dMain = new Int32Array(N).fill(-1); { const q = [...main]; for (const k of q) dMain[k] = 0;
    for (let i = 0; i < q.length; i++) { const k = q[i]; for (const d of [1, -1, W, -W]) { const n = k + d; if (dMain[n] < 0 && (m.cells[n] === FLOOR || hidden.has(n))) { dMain[n] = dMain[k] + 1; q.push(n); } } } }
  out.goals = goals.map((g) => ({ kind: g.kind, reach: reachOf(m, dOpen, g.k), off: reachOf(m, dMain, g.k), x: g.k % W, y: Math.floor(g.k / W) }));
  // a second way: the main way's middle cells shut
  if (main.length) { const shut = new Set(main.filter((k) => d0[k] > END_KEEP && d0[k] < d0[ex] - END_KEEP));
    const d1 = bfs(m, s0, (k) => walk(k) && !shut.has(k)); out.alt = d1[ex] < 0 ? null : d1[ex] / d0[ex]; }
  // halls: openings, dead ends
  out.halls = m.rooms.filter((r) => r.type !== 'secret').map((r) => ({ type: r.type, ops: openings(m, r).length, cells: roomCells(m, r).length }));
  // small water: share, on the main way, forced wading, dry ways round, features' pieces in openings
  const dDry = bfs(m, s0, (k) => walkOpen(k) && (!wet.has(k) || ford.has(k)));
  out.water = { cells: wet.size, share: wet.size / out.floorCells, onMain: main.filter((k) => wet.has(k)).length, mainLen: main.length,
    exitDry: dDry[ex] < 0 ? null : dDry[ex] / Math.max(1, d0[ex]),
    goalsWetOnly: out.goals.filter((g, i) => g.reach >= 0 && reachOf(m, dDry, goals[i].k) < 0).map((g) => g.kind),
    kinds: (m.waterFeatures || []).map((w) => w.kind), sizes: (m.waterFeatures || []).map((w) => (w.cells || []).length),
    blockedWet: [...wet].filter((k) => blocked.has(k)).length };
  // a stream or fountain run: does it split its room (its cells shut, ford open), and is its ford on a way
  out.water.runs = (m.waterFeatures || []).filter((w) => w.kind !== 'leak').map((w) => { const r = m.rooms[w.room], rc = new Set(roomCells(m, r)), cells = new Set(w.cells);
    const inRoom = [...rc].filter((k) => walk(k) && !cells.has(k)); if (!inRoom.length) return { kind: w.kind, split: 0 };
    const dd = bfs(m, inRoom[0], (k) => rc.has(k) && walk(k) && (!cells.has(k) || (w.bridge || []).includes(k)));
    const lost = inRoom.filter((k) => dd[k] < 0).length, dw = bfs(m, inRoom[0], (k) => rc.has(k) && walk(k) && !cells.has(k));
    return { kind: w.kind, len: w.cells.length, ford: (w.bridge || []).length, split: lost / inRoom.length, splitNoFord: inRoom.filter((k) => dw[k] < 0).length / inRoom.length }; });
  // pits and rifts: pit cells, those beside the main way, whether the rift's bridge is the only way
  const brink = main.filter((k) => [1, -1, W, -W].some((d) => pits.has(k + d))).length;
  out.pits = { cells: pits.size, brinkOnMain: brink, bridges: (m.crossings || []).map((c) => c.kind + (c.rift ? ':rift' : '')) };
  if (bridges.size) { const dn = bfs(m, s0, (k) => walkOpen(k) && !bridges.has(k)); out.pits.exitWithoutBridge = dn[ex] < 0 ? null : dn[ex] / d0[ex];
    out.pits.bridgeOnMain = main.some((k) => bridges.has(k)) ? 1 : 0; out.pits.goalsCutWithoutBridge = goals.filter((g) => reachOf(m, dn, g.k) < 0 && reachOf(m, dOpen, g.k) >= 0).length; }
  // traps: on the main way, avoidable (every goal and the stairs reached with the trap cells shut), on a one-cell neck
  const dNoTrap = bfs(m, s0, (k) => walkOpen(k) && !traps.has(k));
  const neck = (k) => { const fl = (n) => m.cells[n] === FLOOR && !blocked.has(n); return (!fl(k + 1) && !fl(k - 1)) || (!fl(k + W) && !fl(k - W)); };
  out.traps = { n: traps.size, onMain: main.filter((k) => traps.has(k)).length, exitAvoid: dNoTrap[ex] < 0 ? null : dNoTrap[ex] / d0[ex],
    goalsForced: goals.filter((g) => reachOf(m, dOpen, g.k) >= 0 && reachOf(m, dNoTrap, g.k) < 0 && !traps.has(g.k)).map((g) => g.kind),
    onNeck: [...traps].filter(neck).length, onWet: [...traps].filter((k) => wet.has(k)).length };
  // doors: sides and the rock on both sides of the opening
  out.doors = m.doors.map((d) => { const [x0, y0] = d.cells[0], [x1, y1] = d.cells[d.cells.length - 1], across = d.dir === 'u' || d.dir === 'd';
    const rock = (x, y) => m.cells[y * W + x] === 0; const sides = across ? [rock(x0 - 1, y0), rock(x1 + 1, y1)] : [rock(x0, y0 - 1), rock(x1, y1 + 1)];
    return { dir: d.dir, lock: d.lock || 0, rocked: sides.every(Boolean), reach: reachOf(m, dOpen, y0 * W + x0) }; });
  out.secrets = m.secrets.map((q) => ({ kind: q.kind, trig: q.trig ? q.trig.k : q.pz ? 'puzzle:' + q.pz.k : 'none', parent: q.parent ?? null }));
  out.boss = m.enemies.filter((e) => D.BOSSES[e.type]).map((e) => e.type);
  // crowding: a screen round each hall's middle (the view at the game's zoom), its solid props, all floor props, foes, and the
  // share of its floor cells the hero's body fits on (a floor cell and its four neighbours free of blocked cells)
  const VW = 1920 / D.ZOOM / TILE, VH = 1080 / D.ZOOM / TILE;
  out.screens = m.rooms.filter((r) => r.type !== 'secret' && r.type !== 'shop').map((r) => { const cx = r.x + r.w / 2, cy = r.y + r.h / 2, inV = (o) => Math.abs(o.x / TILE - cx) < VW / 2 && Math.abs(o.y / TILE - cy) < VH / 2;
    const cells = roomCells(m, r), fits = cells.filter((k) => !blocked.has(k) && [1, -1, W, -W].every((d) => m.cells[k + d] === FLOOR && !blocked.has(k + d))).length;
    return { type: r.type, plan: r.plan || null, props: m.decor.filter((d) => !d.wall && inV(d)).length, solid: m.decor.filter((d) => !d.wall && d.solid && inV(d)).length,
      wall: m.decor.filter((d) => d.wall && inV(d)).length, decals: (m.decals || []).filter(inV).length, foes: m.enemies.filter((e) => e.room === r.id).length,
      blockedShare: cells.filter((k) => blocked.has(k)).length / Math.max(1, cells.length), fits: fits / Math.max(1, cells.length), cells: cells.length }; });
  return out;
}

const all = [];
for (let seed = a; seed <= b; seed++) for (const f of SEQUENCE_FLOORS) { try { all.push(audit(seed, f)); } catch (e) { all.push({ seed, f, error: e.stack.split('\n').slice(0, 2).join(' ') }); } }
fs.mkdirSync(path.dirname(OUT), { recursive: true }); fs.writeFileSync(OUT, JSON.stringify(all));
const q = (l, p) => { const s = l.filter(Number.isFinite).sort((x, y) => x - y); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
const f2 = (v) => Number.isFinite(v) ? (+v).toFixed(2) : String(v), pct = (x, n) => n ? (100 * x / n).toFixed(1) + '%' : '-', mean = (l) => l.length ? l.reduce((s, v) => s + v, 0) / l.length : NaN;
const errs = all.filter((x) => x.error); if (errs.length) console.log('errors', errs.length, errs[0].error);
for (const look of ['redbrick', 'glacier']) { const F = all.filter((x) => x.look === look); console.log(`\n=== ${look}: ${F.length} floors`);
  console.log(`exit unreachable ${F.filter((x) => x.exit < 0).length}; way length median ${q(F.map((x) => x.exit), 0.5)}`);
  const G = F.flatMap((x) => x.goals.map((g) => ({ ...g, seed: x.seed, f: x.f })));
  const un = G.filter((g) => g.reach < 0); console.log(`goals ${G.length}, unreachable (caches opened) ${un.length}: ${un.slice(0, 10).map((g) => `${g.kind}@s${g.seed}f${g.f}(${g.x},${g.y})`).join(' ')}`);
  const offG = G.filter((g) => g.off >= OFF_WAY && !/opener/.test(g.kind)); console.log(`goals ${OFF_WAY}+ steps off the main way: ${pct(offG.length, G.length)}; by kind ${JSON.stringify(offG.reduce((o, g) => (o[g.kind] = (o[g.kind] || 0) + 1, o), {}))}`);
  const alt = F.map((x) => x.alt); console.log(`second way to the stairs (main way's middle shut): none ${alt.filter((v) => v === null).length}/${F.length}; ≤${CHOICE}× ${alt.filter((v) => v !== null && v <= CHOICE).length}; median ${f2(q(alt.filter((v) => v !== null), 0.5))}`);
  const H = F.flatMap((x) => x.halls); console.log(`halls ${H.length}: one opening (dead end) ${pct(H.filter((h) => h.ops === 1).length, H.length)}, 3+ openings ${pct(H.filter((h) => h.ops >= 3).length, H.length)}`);
  const Wt = F.map((x) => x.water); console.log(`water share of floor median ${f2(q(Wt.map((w) => w.share), 0.5))} max ${f2(Math.max(...Wt.map((w) => w.share)))}; wet cells on the main way median ${q(Wt.map((w) => w.onMain), 0.5)} of ${q(Wt.map((w) => w.mainLen), 0.5)}; floors whose stairs need wading ${Wt.filter((w) => w.exitDry === null).length}; dry way to stairs ≥1.2× ${Wt.filter((w) => w.exitDry !== null && w.exitDry >= 1.2).length}`);
  console.log(`goals reached only through water ${Wt.reduce((s, w) => s + w.goalsWetOnly.length, 0)} ${JSON.stringify(Wt.flatMap((w) => w.goalsWetOnly))}; wet cells under a blocked prop ${Wt.reduce((s, w) => s + w.blockedWet, 0)}`);
  const kinds = {}; Wt.forEach((w) => w.kinds.forEach((k) => kinds[k] = (kinds[k] || 0) + 1)); console.log(`small waters a floor ${JSON.stringify(Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, (v / F.length).toFixed(2)])))}; floors with none ${Wt.filter((w) => !w.kinds.length).length}`);
  const runs = Wt.flatMap((w) => w.runs); console.log(`streams/fountains ${runs.length}: split their hall with the ford ${runs.filter((r) => r.split > 0).length}, without the ford ${runs.filter((r) => r.splitNoFord > 0).length}; ford cells median ${q(runs.map((r) => r.ford), 0.5)}, runs with no ford ${runs.filter((r) => !r.ford).length}`);
  const P = F.map((x) => x.pits); console.log(`pit cells a floor mean ${f2(mean(P.map((p) => p.cells)))}; floors with pits ${P.filter((p) => p.cells).length}; main-way cells on a brink median ${q(P.map((p) => p.brinkOnMain), 0.5)} max ${Math.max(...P.map((p) => p.brinkOnMain))}`);
  const B = P.filter((p) => p.bridges.length); console.log(`floors with a bridge ${B.length}: on the main way ${B.filter((p) => p.bridgeOnMain).length}; stairs cut without it ${B.filter((p) => p.exitWithoutBridge === null).length}; way round without it median ${f2(q(B.map((p) => p.exitWithoutBridge).filter((v) => v !== null), 0.5))}; goals cut without it ${B.reduce((s, p) => s + p.goalsCutWithoutBridge, 0)}`);
  const T = F.map((x) => x.traps); console.log(`traps a floor mean ${f2(mean(T.map((t) => t.n)))}; on the main way ${f2(mean(T.map((t) => t.onMain)))} a floor; stairs forced over a trap ${T.filter((t) => t.exitAvoid === null).length}; goals forced over a trap ${T.reduce((s, t) => s + t.goalsForced.length, 0)} ${JSON.stringify(T.flatMap((t) => t.goalsForced).slice(0, 8))}; on a one-cell neck ${T.reduce((s, t) => s + t.onNeck, 0)}; on water ${T.reduce((s, t) => s + t.onWet, 0)}`);
  const Dr = F.flatMap((x) => x.doors); console.log(`doors ${Dr.length} (${f2(Dr.length / F.length)} a floor): sides ${JSON.stringify(Dr.reduce((o, d) => (o[d.dir] = (o[d.dir] || 0) + 1, o), {}))}, without rock both sides ${Dr.filter((d) => !d.rocked).length}, unreachable ${Dr.filter((d) => d.reach < 0).length}`);
  const S = F.flatMap((x) => x.secrets); console.log(`caches ${S.length} (${f2(S.length / F.length)} a floor): openers ${JSON.stringify(S.reduce((o, s) => (o[s.kind + '/' + s.trig] = (o[s.kind + '/' + s.trig] || 0) + 1, o), {}))}`);
  console.log(`bosses ${JSON.stringify(F.flatMap((x) => x.boss.map((t) => 'f' + x.f + ':' + t)).reduce((o, k) => (o[k] = (o[k] || 0) + 1, o), {}))}`);
  const Sc = F.flatMap((x) => x.screens); console.log(`hall screens ${Sc.length}: floor props median ${q(Sc.map((s) => s.props), 0.5)} p90 ${q(Sc.map((s) => s.props), 0.9)}; solid median ${q(Sc.map((s) => s.solid), 0.5)} p90 ${q(Sc.map((s) => s.solid), 0.9)}; wall pieces median ${q(Sc.map((s) => s.wall), 0.5)}; decals median ${q(Sc.map((s) => s.decals), 0.5)}; foes a hall median ${q(Sc.map((s) => s.foes), 0.5)} p90 ${q(Sc.map((s) => s.foes), 0.9)}`);
  console.log(`  hall floor blocked by props median ${f2(q(Sc.map((s) => s.blockedShare), 0.5))} p90 ${f2(q(Sc.map((s) => s.blockedShare), 0.9))}; body-fit share median ${f2(q(Sc.map((s) => s.fits), 0.5))} p10 ${f2(q(Sc.map((s) => s.fits), 0.1))} min ${f2(Math.min(...Sc.map((s) => s.fits)))}`);
  const worst = [...F.flatMap((x) => x.screens.map((s) => ({ ...s, seed: x.seed, f: x.f })))].sort((p, r) => p.fits - r.fits).slice(0, 4);
  console.log(`  tightest halls: ${worst.map((s) => `s${s.seed}f${s.f} ${s.type}/${s.plan} fits ${f2(s.fits)} blocked ${f2(s.blockedShare)} solid ${s.solid} foes ${s.foes}`).join('; ')}`); }
