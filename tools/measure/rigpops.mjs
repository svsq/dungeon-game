// node tools/measure/rigpops.mjs [regex] [--from n] [--top n]: qa.mjs's pop check (rig, transitions) on the transitions whose name
// matches regex (default ^(hero|mage)_; a joint the rig declares snapping on a frame, <id>_snap, is skipped there as qa.mjs does), one line per transition as it is measured: the largest second difference of a joint
// against the ground point between frames 1/60 s apart, in px and as a share of the subject's height, the joint and frame, and
// the same past frame --from only (a part of the transition the check should judge); --top: the n largest, joint and frame. Exit 0; the lines are the result
import { openGame } from '../gamepage.mjs';

const args = process.argv.slice(2), opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const re = new RegExp(args.find((a, i) => !a.startsWith('--') && !(i && args[i - 1].startsWith('--'))) || '^(hero|mage)_');
const from = +(opt('--from') || 0), detail = +(opt('--top') || 0), POP_MAX = 0.06;   // qa.mjs: a pop past 6 % of the subject's height breaks the motion
const G = await openGame({ timeout: 600000 });
try {
  const names = await G.page.evaluate((src) => { const re = new RegExp(src); window.__QA = SCENE.QA((n) => re.test(n)); return Object.keys(window.__QA.transitions || {}); }, re.source);
  console.log(`${names.length} transitions`);
  for (const name of names) {
    const r = await G.page.evaluate((nm) => { const Q = window.__QA, id = (Q.subject || {})[nm], fr = [];
      for (const st of Q.transitions[nm]) { LIB.TRACE = {}; SCENE.state = st; SCENE.render(st.t + 0.01); fr.push(id && LIB.TRACE[id] ? Object.assign({}, LIB.TRACE[id], { __face: ((LIB.TRACE[id + '_view'] || {}).face || [1])[0], __snap: Object.keys(LIB.TRACE[id + '_snap'] || {}) }) : null); }
      LIB.TRACE = null; return fr; }, name);
    if (r.some((j) => !j)) { console.log(`${name}: no joints`); continue; }
    const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], rel = (f, k) => sub(f[k], f.ground);
    const H = r[0].ground && (r[0].top ? r[0].ground[1] - r[0].top[1] : r[0].head ? (r[0].ground[1] - r[0].head[1]) * 1.15 : 0) || 100;
    const all3 = []; const worst = (lo) => { let jump = 0, at = ''; for (let i = Math.max(2, lo); i < r.length; i++) for (const k of Object.keys(r[i])) {
      if (k === '__face' || k === '__snap' || r[i].__face !== r[i - 1].__face || r[i - 1].__face !== r[i - 2].__face || !r[i - 1][k] || !r[i - 2][k] || k.startsWith('target') || k === 'tip') continue;
      if ([r[i], r[i - 1], r[i - 2]].some((f) => f.__snap.includes(k))) continue;
      const a1 = sub(rel(r[i], k), rel(r[i - 1], k)), a0 = sub(rel(r[i - 1], k), rel(r[i - 2], k)), d = Math.hypot(a1[0] - a0[0], a1[1] - a0[1]); if (lo === 2) all3.push([d, `${k} @${i}`]); if (d > jump) { jump = d; at = `${k} @${i}`; } }
      return { jump, at }; };
    const all = worst(2), tail = from ? worst(from) : null, bad = (w) => (w.jump > POP_MAX * H ? 'FAIL' : 'ok  ');
    if (detail) console.log('   ' + all3.sort((a, b) => b[0] - a[0]).slice(0, detail).map(([d, w]) => `${w} ${d.toFixed(1)}`).join(', '));
    console.log(`${bad(all)} ${name}: ${all.jump.toFixed(1)} px (${(all.jump / H * 100).toFixed(1)} % of H ${H.toFixed(0)}) ${all.at}, ${r.length} frames` + (tail ? `; from ${from}: ${bad(tail)} ${tail.jump.toFixed(1)} px ${tail.at}` : ''));
  }
} finally { await G.close(); }
