// node tools/measure/floors_game/summary.cjs [frames/critic_floors_game/mapaudit.json]
// Sums mapaudit.json by look: the ways and their detours, the water, the openings, the props on the hall lines, the locked rooms'
// contents and the props that answer a blow.
const path = require('path'), fs = require('fs');
const ROOT = process.env.ROOT || path.resolve(__dirname, '../../..');
const all = JSON.parse(fs.readFileSync(process.argv[2] || path.join(ROOT, 'frames/critic_floors_game/mapaudit.json'), 'utf8'));
const pct = (a, b) => b ? (100 * a / b).toFixed(1) + '%' : '-';
const q = (list, p) => { const s = [...list].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(p * s.length))] : NaN; };
const f2 = (v) => Number.isFinite(v) ? v.toFixed(2) : String(v);
for (const look of ['redbrick', 'glacier']) {
  const F = all.filter((a) => a.look === look); console.log(`\n=== ${look}: ${F.length} floors`);
  const exitR = F.map((a) => a.exit.props / a.exit.wet), exitP = F.map((a) => a.exit.props / a.exit.floor);
  console.log(`spawn→stairs: props/wet median ${f2(q(exitR, 0.5))} p90 ${f2(q(exitR, 0.9))} max ${f2(Math.max(...exitR))}; props/bare median ${f2(q(exitP, 0.5))} max ${f2(Math.max(...exitP))}; unreachable ${F.filter((a) => a.exit.props < 0).length}`);
  const goals = F.flatMap((a) => a.goals.map((g) => ({ ...g, seed: a.seed, f: a.f })));
  const unreached = goals.filter((g) => g.props < 0);
  console.log(`goals ${goals.length}, unreached with props ${unreached.length}: ${unreached.slice(0, 8).map((g) => `${g.kind}@s${g.seed}f${g.f}(${g.tx},${g.ty})`).join(' ')}`);
  const wetR = goals.filter((g) => g.props > 0 && g.wet > 0).map((g) => ({ ...g, r: g.props / g.wet })); wetR.sort((a, b) => b.r - a.r);
  console.log(`goal way / way over water: median ${f2(q(wetR.map((g) => g.r), 0.5))} p90 ${f2(q(wetR.map((g) => g.r), 0.9))}; ≥1.5× ${pct(wetR.filter((g) => g.r >= 1.5).length, wetR.length)}; worst ${wetR.slice(0, 5).map((g) => `${g.kind} s${g.seed}f${g.f}(${g.tx},${g.ty}) ${g.props}/${g.wet}`).join('; ')}`);
  const propR = goals.filter((g) => g.props > 0 && g.floor > 0).map((g) => ({ ...g, r: g.props / g.floor })); propR.sort((a, b) => b.r - a.r);
  console.log(`goal way with props / bare floor: p90 ${f2(q(propR.map((g) => g.r), 0.9))}; worst ${propR.slice(0, 4).map((g) => `${g.kind} s${g.seed}f${g.f}(${g.tx},${g.ty}) ${g.props}/${g.floor}`).join('; ')}`);
  // water
  const bodies = F.flatMap((a) => a.water.map((w) => ({ ...w, seed: a.seed, f: a.f })));
  const big = bodies.filter((b) => b.pairs > 0);
  console.log(`deep water bodies ${bodies.length} (${F.filter((a) => a.water.length).length}/${F.length} floors), with shore pairs ${big.length}; crossed by a crossing ${big.filter((b) => b.crossed).length}`);
  const cutting = big.filter((b) => b.worst.ratio >= 2); cutting.sort((a, b) => b.worst.ratio - a.worst.ratio);
  console.log(`bodies whose way round is ≥2× the way over for some shore pair: ${cutting.length}/${big.length}; ≥3×: ${big.filter((b) => b.worst.ratio >= 3).length}; median of worst ${f2(q(big.map((b) => b.worst.ratio), 0.5))}`);
  for (const b of cutting.slice(0, 6)) console.log(`  s${b.seed} f${b.f} body ${b.n} cells box ${b.box}: ${b.worst.from}→${b.worst.to} over ${b.worst.over} round ${b.worst.round} (${f2(b.worst.ratio)}×), crossed ${b.crossed}`);
  const cx = {}; F.forEach((a) => a.crossings.forEach((k) => cx[k] = (cx[k] || 0) + 1)); console.log(`crossings laid: ${JSON.stringify(cx)}; floors with none ${F.filter((a) => !a.crossings.length).length}/${F.length}`);
  const wf = {}; F.forEach((a) => a.waterFeatures.forEach((k) => wf[k] = (wf[k] || 0) + 1)); console.log(`water features: ${JSON.stringify(wf)}`);
  // openings
  const rooms = F.flatMap((a) => a.rooms.map((r) => ({ ...r, seed: a.seed, f: a.f })));
  const ops = rooms.flatMap((r) => r.openings.map((o) => ({ ...o, r })));
  const narrowed = ops.filter((o) => o.free < o.w), shut = ops.filter((o) => o.free === 0);
  console.log(`openings ${ops.length}: width median ${q(ops.map((o) => o.w), 0.5)}, 1-cell ${pct(ops.filter((o) => o.w === 1).length, ops.length)}; narrowed by props within 2 cells ${pct(narrowed.length, ops.length)}; free 0 ${shut.length}`);
  const over = ops.filter((o) => o.over.length);
  const overN = {}; over.forEach((o) => o.over.forEach((d) => overN[d.n] = (overN[d.n] || 0) + 1));
  console.log(`openings with a piece drawn over them: ${over.length} (${pct(over.length, ops.length)}), top-side ones ${over.filter((o) => o.side === 'u').length}; by piece ${JSON.stringify(Object.entries(overN).sort((a, b) => b[1] - a[1]).slice(0, 12))}`);
  for (const o of over.filter((o) => o.side === 'u').slice(0, 5)) console.log(`  s${o.r.seed} f${o.r.f} room ${o.r.id} ${o.r.plan} opening u at ${o.at} w${o.w} free ${o.free}: ${o.over.map((d) => `${d.n}(${d.w}px @${d.x},${d.y})`).join(', ')}`);
  const exitOver = F.filter((a) => a.exitOver.length); console.log(`stairs with a piece drawn over them: ${exitOver.length}/${F.length} ${exitOver.slice(0, 4).map((a) => `s${a.seed}f${a.f}:${a.exitOver}`).join(' ')}`);
  // props on axes
  const withAx = rooms.filter((r) => r.axial > 0 && r.type !== 'shop');
  const P = withAx.reduce((s, r) => s + r.props, 0), A = withAx.reduce((s, r) => s + r.onAxis, 0);
  console.log(`hall props (blocking cells) ${P}, on the lines between ways in ${A} (${pct(A, P)}); halls with ≥1 on a line ${pct(withAx.filter((r) => r.onAxis).length, withAx.length)}`);
  const det = withAx.map((r) => r.worstDetour).filter(Number.isFinite);
  console.log(`hall way between openings with props / bare: median ${f2(q(det, 0.5))} p90 ${f2(q(det, 0.9))}; ≥1.3× ${pct(det.filter((v) => v >= 1.3).length, det.length)}; cut off ${withAx.filter((r) => !Number.isFinite(r.worstDetour)).length}`);
  const setR = withAx.filter((r) => r.set); console.log(`set halls ${setR.length}: on-line share ${pct(setR.reduce((s, r) => s + r.onAxis, 0), setR.reduce((s, r) => s + r.props, 0))}`);
  // locked and secret rooms
  const lockedRooms = F.flatMap((a) => a.locks.map((L) => ({ L, r: a.rooms[L.room], seed: a.seed, f: a.f })));
  const empty = (t) => !t.chests && !t.gold && !t.foes && !t.shrines && !t.events;
  console.log(`locked rooms ${lockedRooms.length} (kinds ${JSON.stringify(lockedRooms.reduce((o, x) => (o[x.L.kind] = (o[x.L.kind] || 0) + 1, o), {}))}); empty ${lockedRooms.filter((x) => empty(x.r.things)).length}; no chest ${lockedRooms.filter((x) => !x.r.things.chests).length}`);
  for (const x of lockedRooms.filter((x) => empty(x.r.things) || !x.r.things.chests).slice(0, 6)) console.log(`  s${x.seed} f${x.f} room ${x.r.id} ${x.r.type}/${x.r.plan} box ${x.r.box} ${x.L.kind}: ${JSON.stringify(x.r.things)}`);
  const sec = F.flatMap((a) => a.secrets.map((s) => ({ s, r: a.rooms[s.room], seed: a.seed, f: a.f })));
  console.log(`secret rooms ${sec.length}; empty ${sec.filter((x) => empty(x.r.things)).length}; kinds ${JSON.stringify(sec.reduce((o, x) => (o[x.s.kind] = (o[x.s.kind] || 0) + 1, o), {}))}`);
  const lockedFlag = rooms.filter((r) => r.locked); console.log(`rooms flagged locked ${lockedFlag.length}, empty ${lockedFlag.filter((r) => empty(r.things)).length}`);
  const types = {}; rooms.forEach((r) => { const k = r.type; const t = types[k] = types[k] || { n: 0, empty: 0 }; t.n++; if (empty(r.things) && !['start', 'shop', 'exit'].includes(k)) t.empty++; });
  console.log(`room types (empty = no chest, gold, foe, shrine or event): ${JSON.stringify(types)}`);
  const plans = {}; rooms.forEach((r) => { plans[r.plan || '-'] = (plans[r.plan || '-'] || 0) + 1; }); console.log(`plans: ${JSON.stringify(plans)}`);
  // interaction
  const props = {}; F.forEach((a) => { for (const [n, v] of Object.entries(a.props)) { const p = props[n] = props[n] || { n: 0, how: v.how, solid: v.solid }; p.n += v.n; } });
  const byHow = {}; for (const v of Object.values(props)) byHow[v.how] = (byHow[v.how] || 0) + v.n;
  console.log(`floor props (not on walls) by answer to a blow: ${JSON.stringify(byHow)}; pots (breakable) ${F.reduce((s, a) => s + a.pots, 0)}`);
  console.log(`solid props a floor: median ${q(F.map((a) => a.solidDecor), 0.5)}; pots a floor median ${q(F.map((a) => a.pots), 0.5)}`);
  console.log(`top solid props: ${Object.entries(props).filter(([, v]) => v.solid).sort((a, b) => b[1].n - a[1].n).slice(0, 25).map(([n, v]) => `${n}:${v.n}:${v.how}`).join(' ')}`);
}
