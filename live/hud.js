// live/hud.js — every screen-space UI: the in-game HUD (portrait, HP/MP/XP, skill bar, stats, minimap, toasts, prompts,
// enemy bars, damage numbers), the hero screen (gear, bag, stats, skills, tooltips), menus, pause, death/victory, the altar of
// souls. Drawn after the grade at full resolution. Panels are sized to their content and registered for qa.mjs (L.uiBox).
(function () {
  const HUD = (window.HUD = {}), L = LIB, D = DATA, TILE = D.TILE;
  // H is the bottom of what is drawn now: the view's in play, the 1920×1080 frame's own past a window's shift (TASKS 1861), so a
  // line kept off the bottom by H stays on the screen's bottom edge; VH is always the view's
  let W = SIM.VIEW.W, H = SIM.VIEW.H, VH = H;
  const framed = (oy, fn) => { const o = G.oy, h = H; G.oy = oy; H = VH - oy; try { fn(); } finally { G.oy = o; H = h; } };
  // the gamepad (R-08, live/pad.js): while it speaks, a text with a «key@pad» twin shows the twin (the pad's buttons for the keys)
  const onPad = () => !!(window.PAD && window.PAD.active), TX0 = globalThis.TXT;
  const PADK = new Map(Object.keys(TEXT.ru).filter((k) => k.endsWith('@pad')).map((k) => [k.slice(0, -4), k]));   // key → its pad twin, once
  const TXT = Object.assign((k, p) => { const kp = onPad() && PADK.get(k); return kp ? TX0(kp, p) : TX0(k, p); }, TX0);
  const msgText = (msg) => SIM.Q.messageText(msg, onPad());
  const PAD_AB = ['Y', 'R1', 'L1'], PAD_POT = { hp_potion: '\u2191', mp_potion: '\u2193', scroll: '\u2190' };
  const SZ = (n) => window.SIZES[n] || [G.tex(n).w, G.tex(n).h];
  const dotHalves = (str, size) => { const p = str.split(' · '), w = (q) => L.labelW(0, q.join(' · '), { size }); let k = 1, b = Infinity; for (let i = 1; i < p.length; i++) { const m = Math.max(w(p.slice(0, i)), w(p.slice(i))); if (m < b) { b = m; k = i; } } return [p.slice(0, k).join(' · '), p.slice(k).join(' · ')].filter(Boolean); };
  const C = { panel0: [0.10, 0.085, 0.10], panel1: [0.055, 0.048, 0.06], rim: [0.42, 0.34, 0.27], rimHi: [0.62, 0.5, 0.36], gold: '#ffd76a', text: '#efe3cc', dim: '#a89a88', red: '#ff6a5a' };
  const MAP = { key: '', rec: null, cv: null, k: 3 }, HURT = new Map();
  // a line of text broken into lines of at most `width` px. **…** in it is a key word (TASKS 1995: a name, a quest's title, its
  // reward), drawn bold and in the key colour; such a line is laid out as runs of one style each, measured run by run. Below 26 the
  // plain face is the smaller one and a bold run would stand taller than its line, so there the key word takes the colour alone
  const wrapLab = (id, s0, x, y, width, size, col, key = col) => { const str = String(s0), lines = []; let line = '';
    if (!str.includes('**')) {
      for (const w of str.split(' ')) { const next = line ? line + ' ' + w : w; if (line && lw(id + '_m', next, { size }) > width) { lines.push(line); line = w; } else line = next; }
      if (line) lines.push(line); lines.forEach((v, i) => lab(id + i, v, x, y + i * (size + 7), { size, col })); return lines.length * (size + 7); }
    const words = [], bold = L.facePx(size, true) === L.facePx(size); let b = false;
    for (const w of str.split(' ')) { const runs = []; w.split('**').forEach((p, i) => { if (i) b = !b; if (p) runs.push({ s: p, b }); }); words.push(runs); }
    // the runs of a line, a word's space going with the style of the word it ends, merged where the style holds
    const merge = (L0) => { const out = []; L0.forEach((runs, i) => runs.forEach((r, j) => { const s = (i && !j ? ' ' : '') + r.s, o = out[out.length - 1]; if (o && o.b === r.b) o.s += s; else out.push({ s, b: r.b }); })); return out; };
    const wOf = (L0) => merge(L0).reduce((a, r) => a + lw(id + '_m', r.s, { size, bold: bold && r.b }), 0);
    let cur = []; const rows = [];
    for (const w of words) { if (!w.length) continue; if (cur.length && wOf(cur.concat([w])) > width) { rows.push(cur); cur = [w]; } else cur.push(w); }
    if (cur.length) rows.push(cur);
    rows.forEach((L0, i) => { let cx = x; merge(L0).forEach((r, k) => { cx += lab(id + i + '_' + k, r.s, cx, y + i * (size + 7), { size, col: r.b ? key : col, bold: bold && r.b }); }); });
    return rows.length * (size + 7); };
  const wrapWords = (s, width, size) => { const out = []; let line = '';
    for (const w of String(s).split(' ')) { const next = line ? line + ' ' + w : w; if (line && L.labelW(0, next, { size }) > width) { out.push(line); line = w; } else line = next; }
    if (line) out.push(line); return out; };
  const hex = (c) => '#' + c.map((v) => Math.round(Math.min(1, v) * 255).toString(16).padStart(2, '0')).join('');
  const lab = (id, s, x, y, o = {}) => L.label(id, String(s), x, y, Object.assign({ size: 26, col: C.text, out: Object.values(INK).includes(o.col) ? '' : '#140c0c' }, o));
  // a class drawn on its own rig has its own portrait (TASKS 1114), and each of its looks (TASKS 2148)
  const portraitOf = (h) => D.lookOf(h).port;
  const PF = D.UI.kit.PORT.frames, portrait = (tex, f, x, y, w, h) => { const P = D.UI.kit.portIn(f, x, y, w, h); L.sprite(tex, P.x, P.y, { w: P.w, h: P.h, src: P.src }); };
  // the last frame's measures that hudZones builds the HUD's parts from: the minimap's panel, legend and all (a fixed 440 px let labels
  // slip under the taller one of a big map), the tracker; KEYP: the windows' key plates drawn this frame
  let MMB = null, TRK = null, KEYP = {};
  // an elite's label slot (TASKS 2032, re-review of PR 62): 32 slots handed out by last use, so up to 32 elites in view keep their
  // textures (on id % 40 two in view re-drew theirs each frame) and the textures stay 64 with the sub-lines, not one per id
  const ELS = new Map(), elSlot = (id) => { let s = ELS.get(id);
    if (s === undefined) { if (ELS.size < 32) s = ELS.size; else { const [old, os] = ELS.entries().next().value; ELS.delete(old); s = os; } } else ELS.delete(id);
    ELS.set(id, s); return s; };
  // the town's own legend (TASKS 1023): its services instead of the dungeon's rooms, bosses and altars
  const TOWN_LEG = [['you', TXT('TOWN_LEG')], ['exit', TXT('TOWN_LEG.2')], ['shop', TXT('TOWN_LEG.3')], ['camp', TXT('TOWN_LEG.4')], ['altar', TXT('TOWN_LEG.5')], ['stash', TXT('TOWN_LEG.6')], ['craft', TXT('TOWN_LEG.7')], ['way', TXT('TOWN_LEG.8')], ['board', TXT('TOWN_LEG.9')], ['give', TXT('TOWN_LEG.give')], ['turn', TXT('TOWN_LEG.turn')]];
  // the quest badge's look over a giver's head, shared by its legend rows: the glow's colour and the glyph's ink per mark, the dark plate behind
  const QMARK_TONE = { '!': { glow: [1, 0.62, 0.18], ink: '#ffb040' }, '?': { glow: [1, 0.86, 0.3], ink: '#ffe070' } }, QMARK_PLATE = [[0.09, 0.06, 0.05], [0.05, 0.035, 0.03]];
  // a quest's goal on this floor (TASKS 1019–1021) adds its own line
  const QUEST_LEG = ['quest', TXT('QUEST_LEG')];
  // an event of the floor not done yet (TASKS 2021, R-12, R-35) has its mark once seen, and its line while one is seen
  const EVENT_LEG = ['event', TXT('EVENT_LEG')], evSeen = (R) => (R.events || []).filter((E) => E.st !== 'done' && !D.EVENTS.pool[E.id].hide && !(D.EVENTS.pool[E.id].lead && E.st === 'on') && R.seen[Math.floor(E.y / TILE) * R.map.W + Math.floor(E.x / TILE)]);
  // (the magma's map is mostly lava and chasm, TASKS 490: the legend named neither)
  const MAGMA_LEG = [['lava', TXT('MAGMA_LEG')], ['chasm', TXT('MAGMA_LEG.2')]];
  // the town's shop shut till its merchant is brought home says so in the legend (TASKS 1863 з)
  const SHOP_SHUT_LEG = ['shop', TXT('TOWN_LEG.shut')], townLeg = (R) => (SIM.Q.shopShut(R) ? TOWN_LEG.map((q) => (q[0] === 'shop' ? SHOP_SHUT_LEG : q)) : TOWN_LEG);
  const legendOf = (R) => (R.map.town ? townLeg(R) : LEGEND.concat(R.map.cliff ? MAGMA_LEG : [], evSeen(R).length ? [EVENT_LEG] : [], SIM.Q.questMarks(R).length ? [QUEST_LEG] : []));
  const LEGEND = [['you', TXT('LEGEND')], ['room', TXT('LEGEND.2')], ['gold', TXT('LEGEND.3')], ['boss', TXT('LEGEND.4')], ['exit', TXT('LEGEND.5')], ['shop', TXT('LEGEND.6')], ['camp', TXT('LEGEND.7')], ['altar', TXT('LEGEND.8')], ['altar_used', TXT('LEGEND.9')]];
  // where world labels keep off: the top-left block (portrait, level, its bar, every row of effects, so a long list does not run under
  // labels; the stats under the portrait), the bottom panel and the key hints over it
  let BPG = null, BFB = 0, BFL = null, ZN = null, MKB = [];
  // a label tests its box at a dozen points against every part of the HUD: the parts are measured once a frame in world(), not
  // per point (review of PR 63); a screen drawn without the world measures them where it asks
  const bp = (S, R) => BPG || bpGeo(S, R), bfList = (R, GT) => BFL || buffList(R, GT);
  // the key hints show for the first seconds on a floor, then fade (TASKS 1951 б): a standing plate over the panel's right end hid
  // whoever stood at the bottom edge there; how much of them is up
  const KEYS_T = 8, keysA = (S) => (S && S.screen === 'play' && S.run ? 1 - L.SS(KEYS_T - 1, KEYS_T, S.t - (S.run.enteredT ?? -1e9)) : 0);
  // a long line (a gift's name and its whole effect, TASKS 1829) breaks in two instead of shrinking past the 20 px floor, and
  // stays narrow enough to clear the HUD panel and the map; a line the message breaks itself ('\n', the death's way down, TASKS 2126)
  // keeps whole up to the one-line width
  const msgLines = (s) => { const T = D.TOAST, parts = s.split('\n'), one = parts.length === 1 && lw('msg_m', s, { size: T.size }) <= T.one, size = one ? T.size : T.size2;
    return { size, ls: one ? [s] : parts.length > 1 ? parts.flatMap((q) => (lw('msg_m', q, { size }) <= T.one ? [q] : wrapWords(q, T.wrap, size))) : wrapWords(s, T.wrap, size) }; };
  // the floor's card while it is up (TASKS 1951 в): an elite's plate under it gives way, its own name read over the card's
  const toastLayout = (s) => { const { size, ls } = msgLines(s), w = Math.max(...ls.map((q, k) => lw('msg' + (k || ''), q, { size }))) + 60;
    return { size, ls, lineHeight: size + 8, box: [W / 2 - w / 2, 148, w, 56 + (ls.length - 1) * (size + 8)] }; };
  const toastBox = (s) => toastLayout(s).box;
  const fellRetryShown = SIM.Q.fellRetryShown;
  const fellRetryText = (S, R) => fellRetryShown(S, R) ? msgText(SIM.Q.fellRetryHint()) : null;
  const msgBox = (S) => { const R = S && S.run; const retryText = R && fellRetryText(S, R); if (retryText) return toastBox(retryText); if (!R || !R.msg || S.screen !== 'play') return null; const a = S.t - R.msg.t, d = R.msg.d || 3.5; if (a < 0 || a >= d || (R.msg.outT && S.t >= R.msg.outT + 0.3)) return null;
    const boss = R.en.find((e) => !!D.BOSSES[e.type] && e.deadT < 0 && e.st !== 'idle'); if (boss && R.msg.chapter === D.ENEMIES[boss.type].name) return null;
    if (R.msg.chapter) { const w = Math.max(lw('msg_c', R.msg.chapter, { size: 46 }), lw('msg', R.msg.s, { size: 24 })) + 90; return [W / 2 - w / 2, 142, w, 104]; }
    return toastBox(msgText(R.msg)); };
  // the feed: pickups, trades and refusals, newest at the bottom, over the panel's left end; each row's text and plate, for the
  // drawing and for the HUD's zone alike
  const FEED = { x: 14, lift: 47, row: 34, h: 34, pad: 32, text: 16, size: 19 };
  const feedText = (e) => (e.k === 'trade' ? TXT('hud.hud.s', { p1: e.s + (e.n > 0 ? '  +' : '  −') + Math.abs(e.n) }) : e.k === 'pickup' ? (e.worn ? TXT('hud.hud.s.2') : TXT('hud.hud.s.3')) + e.s
    : e.k === 'lvl' ? TXT('hud.hud.s.4', { lvl: e.lvl }) : e.k === 'unlock' ? TXT('hud.hud.s.5', { name: D.ABILITIES.find((A) => A.id === e.id).name }) : e.s);
  const feedRows = (S, B) => { const feed = D.feedOf(S.ev, S.t);
    return feed.map((e, i) => { const s = feedText(e); return { e, s, box: [FEED.x, B.y - FEED.lift - (feed.length - 1 - i) * FEED.row, lw('feed' + i, s, { size: FEED.size }) + FEED.pad, FEED.h] }; }); };
  const KEYS_LIFT = 54, keysBox = () => { const kw = lw('keys', TXT('hud.hud.k.mute'), { size: 26 }) + 24; return [W - 12 - kw, BPG.y - KEYS_LIFT, kw, 42]; };
  // the parts of the HUD that world labels and quest marks keep off: the effects and the stats sheet by the portrait, the boss bar's
  // strip at the top, the minimap, the tracker, the message card, the bottom panel; in play also the key hints, the crossed-out speaker
  // and the feed's plates, which are drawn only there (on the pause a world label is free to sit where they would be)
  const hudZones = (S) => { const I = Infinity, z = [[-I, -I, TLX + BF.per * BF.dx + 10, Math.max(BF.y + BF.dy, BFB) + 8, 'effects'], [-I, -I, TLX + 16, STS.y + STS.n * STS.row + STS.pad + 8, 'stats'],
    [500, -I, 1420, 150, 'top'], MMB ? [MMB[0] - 4, -I, I, MMB[1] + MMB[3] + 4, 'minimap'] : [W - 260, -I, I, 440, 'minimap']];
    if (TRK) z.push([TRK[0] - 4, TRK[1] - 4, I, TRK[1] + TRK[3] + 4, 'tracker']);
    const play = !S || S.screen === 'play', kb = BPG && keysBox(), mb = msgBox(S);
    if (mb) z.push([mb[0] - 4, mb[1] - 4, mb[0] + mb[2] + 4, mb[1] + mb[3] + 4, 'card']);
    if (BPG) [[BPG.x, BPG.y, BPG.w, BPG.h, 'panel']].concat(play && (!S || keysA(S) > 0) ? [kb.concat('keys')] : [], play && S && S.meta.mute ? [[kb[0] - 60, BPG.y - 55, 52, 44, 'mute']] : [],
      play && S ? feedRows(S, BPG).map((q) => q.box.concat('feed')) : [])
      .forEach((b) => z.push([b[0] - 4, b[1] - 4, b[0] + b[2] + 4, b[1] + b[3] + 4, b[4]]));
    return z; };
  const underHud = (x, y) => (ZN || hudZones()).some((z) => x > z[0] && x < z[2] && y > z[1] && y < z[3]);
  // a label's whole box against the HUD, not only its corners: a plate wider than a panel's part could straddle it (TASKS 1872)
  const boxUnderHud = (x, y, w, h) => { for (let i = 0; i <= 4; i++) { const px = x + w * i / 4; if (underHud(px, y) || underHud(px, y + h)) return true; } return underHud(x, y + h / 2) || underHud(x + w, y + h / 2); };
  const lw = (id, s, o = {}) => L.labelW(id, String(s), Object.assign({ size: 26 }, o));
  // ink on paper for the talk, the journal, the board and the notes (TASKS 1329, on kit B's parchment since 2176), not the panels' light text on dark
  const INK = { t: '#2a1a10', d: '#4a2e1b', r: '#7d1e12', g: '#4d2c08', off: KIT.INK.off };
  function panel(id, x, y, w, h, o = {}) {
    L.rrect(x - 3, y - 3, w + 6, h + 6, (o.r || 8) + 3, o.rim || C.rim, o.rim2 || [0.2, 0.16, 0.13], o.a ?? 0.95);
    L.rrect(x, y, w, h, o.r || 8, o.c0 || C.panel0, o.c1 || C.panel1, o.a ?? 0.94);
    L.uiBox(id, x, y, w, h, o.pad === undefined ? 4 : o.pad);
  }
  const icon = (n, x, y, s, u) => { const [w, h] = SZ(n), k = s / Math.max(w, h); L.sprite(n, x + (s - w * k) / 2, y + (s - h * k) / 2, { w: w * k, h: h * k, u }); };
  // b.lit: the one Enter presses stands out of its row by a lighter tone and pale gold letters (TASKS 1883), no glow (TASKS 1894)
  function button(id, b, hover) {
    const on = b.on !== false, hv = hover === b.id && on, li = hv && b.lit;
    panel(id, b.x, b.y, b.w, b.h, { c0: li ? [0.42, 0.29, 0.18] : hv ? [0.24, 0.16, 0.1] : [0.13, 0.1, 0.11], c1: li ? [0.26, 0.16, 0.09] : hv ? [0.13, 0.08, 0.06] : [0.06, 0.05, 0.06], rim: li ? [0.86, 0.68, 0.42] : hv ? C.rimHi : C.rim });
    const col = on ? (li ? '#ffe7a3' : hv ? '#fff2c8' : C.text) : '#6d6258', sg = KIT.signOf(b.label);
    if (sg !== undefined) KIT.sign(id + '_l', b.x + b.w / 2, b.y + b.h / 2, Math.min(b.w, b.h), sg, col);
    else lab(id + '_l', b.label, b.x + b.w / 2, b.y + b.h / 2 + 1, { size: 30, fit: b.w - 8, al: 0.5, col });
  }
  const dim = (a = 0.62) => L.solid(0, -G.oy, W, VH, [0, 0, 0], 0, 0, 0, a);
  const fmtT = (s) => { s = Math.floor(s); const p2 = (n) => String(n).padStart(2, '0'); return Math.floor(s / 3600) + ':' + p2(Math.floor(s / 60) % 60) + ':' + p2(s % 60); };

  // what a number or a cell is, under the pointer in the pause and on the hero's page (TASKS 1862): rects [x, y, w, h, title, line]
  // in the pause the note hangs under the HUD's left column and left of the pause window, so it covers none of their lines
  let TIPS = [], TIPY = 0;
  // line: one line or several (TASKS 1857: what a point or a rank gives, a line a change); over the hero's page the stats' and the
  // skills' notes show under a lit «+» or card, an item's own card under a cell. A line dear to work out is a function, asked only
  // of the note under the pointer (review of PR 57): a stat's gain is two whole recounts of the hero, eight a frame for the four
  // up: the top of the bottom panel, where a note of its numbers hangs above it (TASKS 1872)
  const tipAt = (x, y, w, h, title, line, up, at) => TIPS.push([x, y, w, h, title, line || '', up, at]);
  function drawTip(S) { if (!S.ptr || !(S.screen === 'pause' || S.screen === 'inv') || (S.screen === 'inv' && /^(bag|eq):/.test(S.hover || ''))) return; if (S.screen === 'inv') { framed(D.uiDy('inv', VH), () => tipIn(S, (S.uiPtr || S.ptr)[0], S.uiPtr ? S.uiPtr[1] : S.ptr[1] - G.oy)); return; } tipIn(S, S.ptr[0], S.ptr[1]); }
  function tipIn(S, px, py) { const T = TIPS.find(([x, y, w, h]) => px >= x && px < x + w && py >= y && py < y + h); if (!T) return;
    const [, , , , title, ln, up, at] = T, line = typeof ln === 'function' ? ln() : ln, ls = [].concat(line).filter(Boolean), w = Math.max(lw('tip_t', title, { size: 24 }), ...ls.map((q, i) => lw('tip_l' + i, q, { size: 20 }))) + 32, h = 46 + 28 * ls.length, inPause = S.screen === 'pause',
      x = at ? Math.min(W - w - 8, at[0]) : up !== undefined ? Math.max(8, Math.min(W - w - 8, px - w / 2)) : Math.max(8, Math.min((inPause ? 650 : W) - w - 8, px + 20)), y = at ? Math.max(8, Math.min(H - h - 8, at[1])) : up !== undefined ? up - h - 10 : inPause ? TIPY : Math.max(8, Math.min(H - h - 8, py + 22));
    L.uiCover('hud_tipc', x, y, w, h); plate('hud_tip', x, y, w, h, { k: 0.3, grade: [1, 0.8, 0, 1.02] }); lab('tip_t', title, x + 16, y + 23, { size: 24, col: C.gold }); ls.forEach((q, i) => lab('tip_l' + i, q, x + 16, y + 52 + 28 * i, { size: 20, col: C.text })); }
  HUD.draw = (S, t, V) => {
    G.bind(null); G.blend(); KEYP = {}; MMB = null; TRK = null; TRK_FOLD = TRK_HIDE = null; BPG = null; BFB = 0; BFL = null; ZN = null; MKB = []; TIPS = []; W = SIM.VIEW.W; VH = H = SIM.VIEW.H; G.oy = 0;
    const R = S.run;
    if (R && V) world(S, R, t, V);
    if (R && (S.screen === 'play' || S.screen === 'pause')) hud(S, R, t);
    if (R && V && S.screen === 'play') souls(S, R, V);
    framed(D.uiDy(S.screen, VH), () => windows(S, R, t, V));
    if (R && S.debug && S.screen === 'play') { if (S.dbgLoot && V) lootMarks(R, t, V); for (const b of D.UI.debug(R, S)) button('dbg_' + b.id, b, S.hover); lab('dbg_tag', TXT('hud.draw'), W / 2, 92, { size: 20, al: 0.5, col: C.text }); if (S.dbgLoot) lootBooks(R); }
    muteNote(S);
    if (onPad()) padCursor(S);
    drawTip(S);
  };
  function windows(S, R, t) {
    if (S.screen === 'menu') menu(S, t);
    if (S.screen === 'uikit') KIT.sheet();
    if (S.screen === 'settings') settings(S, t);
    if (S.screen === 'stats') stats(S, t);
    if (S.screen === 'load') load(S, t);
    if (S.screen === 'tests') tests(S, t);
    if (S.screen === 'classes') classes(S, t);
    if (S.screen === 'codex') codex(S, t);
    if (S.screen === 'fork' && R) fork(S, R, t);
    if (S.screen === 'news') news(S, t);
    if (S.screen === 'meta') meta(S, t);
    if (S.screen === 'pause') pause(S);
    if (S.screen === 'inv' && R) inv(S, R, t);
    if (S.screen === 'shop' && R) shop(S, R, t);
    if (S.screen === 'altar' && R) altar(S, R, t);
    if (S.screen === 'gate' && R) gate(S, R, t);
    if (S.screen === 'leave' && R) leave(S, R);
    if (S.screen === 'event' && R) eventAsk(S, R);
    if (S.screen === 'stash' && R) stash(S, R, t);
    if (S.screen === 'craft' && R) craft(S, R, t);
    if (S.screen === 'talk' && R && S.talk) talk(S, R, t);
    if (S.screen === 'journal' && R) journal(S, R, t);
    if (S.screen === 'note' && S.note) note(S);
    if (S.screen === 'notes') notes(S);
    if (S.screen === 'board' && R) board(S, R, t);
    if (S.screen === 'dead' || S.screen === 'win') end(S, t);
  }

  // M's answer (TASKS 1863 а): a plate for a few seconds on whatever screen it was pressed, and while muted a speaker crossed out by
  // the key hints in play, so a silent game is never a mystery
  function muteNote(S) {
    const a = S.t - (S.muteT ?? -1e9);
    if (a < 2.6) { const s = S.meta.mute ? TXT('hud.mute.off') : TXT('hud.mute.on'), al = 1 - L.SS(2, 2.6, a), w = lw('mute_n', s, { size: 24 }) + 48;
      const y = S.run && (S.screen === 'play' || S.screen === 'pause') ? bp(S, S.run).y - 124 : H - 170;
      plate('mute_box', W / 2 - w / 2, y, w, 50, { a: 0.92 * al }); lab('mute_n', s, W / 2, y + 25, { size: 24, al: 0.5, col: S.meta.mute ? '#ffb0a0' : C.gold, a: al }); }
    if (S.meta.mute && S.screen === 'play' && S.run) { const kw = lw('keys', TXT('hud.hud.k.mute'), { size: 26 }) + 24; speakerOff(W - 12 - kw - 34, bp(S, S.run).y - 33); } }
  function speakerOff(x, y) { plate('mute_ic', x - 26, y - 22, 52, 44, { a: 0.85 }); const c = [0.85, 0.78, 0.66];
    L.solid(x - 14, y - 5, 7, 10, c); for (let i = 0; i < 7; i++) L.solid(x - 7 + i, y - 5 - i, 1, 10 + i * 2, c);
    for (let i = 0; i < 13; i++) { L.solid(x + 3 + i * 0.9, y - 6 + i, 3, 2, [0.95, 0.42, 0.35]); L.solid(x + 3 + i * 0.9, y + 6 - i, 3, 2, [0.95, 0.42, 0.35]); } }
  // the pad's pointer (pad.js): a ring on the screens it points on, the aim mark in play; none on the keyboard-walked menus
  function padCursor(S) {
    const P = window.PAD, x = P.px, y = P.py, play = S.screen === 'play'; if (x == null || P.focusScreen) return;
    if (play && !S.run) return; const r = play ? 12 : 10, gold = [1, 0.84, 0.42];
    L.ring(x, y, r + 2, r + 2, [0.05, 0.03, 0.02], 0.8, 0.2); L.ring(x, y, r, r, gold, 0.95, play ? 0.12 : 0.16);
    if (!play) L.solid(x - 2, y - 2, 4, 4, gold, 0, 0, 0, 0.95);
  }

  // ---------------- world-space overlays: monster bars, damage numbers, prompts ----------------
  // the concept's enemy bar: a capsule with a pale rim and a red heart ball on its left end
  function capsule(x, y, w, f, elite, quiet = false) {
    const x0 = x - w / 2, fill = elite ? [[1, 0.62, 0.16], [0.66, 0.28, 0.04]] : [[0.88, 0.1, 0.06], [0.54, 0.04, 0.03]];
    if (quiet) {
      L.rrect(x0, y + 2, w, 8, 3, [0.05, 0.04, 0.05], [0.03, 0.025, 0.03], 0.6);
      const fw = Math.max(0, Math.min(1, f)) * (w - 4);
      if (fw > 1) L.rrect(x0 + 2, y + 4, fw, 4, 2, ...fill, 0.6);
      return;
    }
    L.rrect(x0 - 2, y - 2, w + 4, 16, 8, [0.79, 0.77, 0.75], [0.46, 0.43, 0.42], 0.95);
    L.rrect(x0, y, w, 12, 6, [0.05, 0.04, 0.05], [0.03, 0.025, 0.03]);
    const fw = Math.max(0, Math.min(1, f)) * (w - 14); if (fw > 1) L.rrect(x0 + 10, y + 3, fw, 6, 3, ...fill);
    L.rrect(x0 - 5, y - 3, 18, 18, 9, [0.12, 0.05, 0.04], [0.12, 0.05, 0.04]);
    L.rrect(x0 - 3, y - 1, 14, 14, 7, [1, 0.3, 0.18], [0.62, 0.04, 0.03]);
    L.rrect(x0, y + 1, 4, 4, 2, [1, 0.9, 0.85], [1, 0.9, 0.85], 0.85);
  }
  function measureHud(S, R) { MMB = mmBox(S, R); TRK = trkBox(S, R); BPG = bpGeo(S, R); BFL = buffList(R, S.t); BFB = bfPlace(BFL).bot; ZN = hudZones(S); }
  function world(S, R, t, V) {
    measureHud(S, R); MKB = [];
    const GT = S.t, h = R.hero, m = R.map, seen = (x, y) => R.seen[Math.floor(y / TILE) * m.W + Math.floor(x / TILE)];
    const k = V.k || 1, actorZones = [{ x: V.sx(h.x) - 30 * k, y: V.sy(h.y) - 84 * k, w: 60 * k, h: 90 * k }];
    for (const e of R.en) if (e.deadT < 0 && e.st !== 'lurk' && !D.under(e) && seen(e.x, e.y)) {
      const [w, hh] = SZ(D.BOSSES[e.type] ? 'en_' + (D.BOSSES[e.type].rig || 'brute') : D.ENEMIES[e.type].tex || 'en_' + e.type), scale = (D.BOSSES[e.type] ? (D.BOSSES[e.type].scale || 1.6) : e.elite ? 1.3 : 1) * k;
      actorZones.push({ x: V.sx(e.x) - w * scale / 2, y: V.sy(e.y) - hh * scale, w: w * scale, h: hh * scale + 6 });
    }
    const occupied = [], nameZones = [], overlaps = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
    const place = (x, y, w, hh, extra = []) => {
      const b = { x: Math.round(Math.max(4, Math.min(W - w - 4, x - w / 2))), y, w, h: hh };
      for (let i = 0; i <= occupied.length + extra.length; i++) {
        const hits = occupied.concat(extra).filter((o) => overlaps(b, o));
        if (!hits.length) {
          if (b.y < 4 || b.y + b.h > H - 4 || boxUnderHud(b.x, b.y, w, hh)) return null;
          occupied.push(b); return b;
        }
        b.y = Math.min(...hits.map((o) => o.y)) - hh - 4;
      }
      return null;
    };
    const float = (id, s, x, y, o) => {
      const w = lw(id, s, o) + 8, hh = Math.max(20, o.size) * 1.24 + 8, b = place(x, y - hh / 2, w, hh, nameZones.concat(actorZones));
      if (b) lab(id, s, b.x + w / 2, b.y + hh / 2, { ...o, al: 0.5 });
    };
    if (m.shop && R.shop && GT >= R.shop.hitT && GT - R.shop.hitT < 2.5 && seen(m.shop.x, m.shop.y) && S.screen === 'play') {
      const s = (R.shop.wander ? D.SHOP.wander.hit : D.SHOP.hitLines)[R.shop.hitLine || 0], size = 22, w = lw('merchant_hit', s, { size }) + 28;
      const b = place(V.sx(m.shop.x), V.sy(m.shop.y) - SZ('merchant')[1] * k - 60, w, 42, actorZones);
      if (b) { plate('merchant_bubble', b.x, b.y, w, 42); lab('merchant_hit', s, b.x + w / 2, b.y + 22, { size, al: 0.5, col: C.gold }); }
    }
    // a townsman's quest business over his head (TASKS 1018): ! a quest to take, ? one to turn in; his lines keep above it
    // the one the hero stands by shows his prompt in its place (TASKS 1026: the prompt, pushed off his own mark, landed by the Keeper's)
    const talkTo = S.screen === 'play' ? SIM.Q.folkNear(R) : null;
    // the mark is bound to its giver alone and stands over his head, however much else is there (TASKS 2105, over the review of PR 63);
    // a giver off the screen has a small one at its edge, the map shows his mark either way; the HUD is drawn over the world, so a mark
    // that would lie under one of its parts is small and slid out of it (TASKS 2125)
    if (m.town && R.folk && (S.screen === 'play' || S.screen === 'pause')) for (const f of R.folk) { const mk = SIM.Q.questMark(R, f.role); if (!mk || f === talkTo) continue;
      const Q = D.QMARK, at = D.questMarkAt(V.sx(f.x), V.sy(f.y), SZ(D.folkSprite(f))[1], k, W, H, markZones()), sc = at.small ? Q.small : 1, bob = (at.small ? Q.bobSmall : Q.bob) * Math.sin(GT * 3 + f.i);
      const x = at.x, y = at.y + bob, col = QMARK_TONE[mk].glow, bw = Q.box[0] * sc, bh = Q.box[1] * sc;
      const box = { i: f.i, x: x - bw / 2, y: at.y - bh / 2, w: bw, h: bh }; MKB.push(box); occupied.push(box);
      G.blend('add'); L.glow(x, y, Q.glow * sc, col, 0.35 + 0.1 * Math.sin(GT * 4 + f.i)); G.blend();
      L.rrect(x - Q.w * sc / 2, y - Q.h * sc / 2, Q.w * sc, Q.h * sc, 12 * sc, QMARK_PLATE[0], QMARK_PLATE[1], 0.82);
      lab('qmk' + f.i, mk, x, y + sc, { size: Q.label * sc, al: 0.5, col: QMARK_TONE[mk].ink });
      actorZones.push({ x: x - bw / 2, y: y - bh / 2, w: bw, h: bh }); nameZones.push({ x: x - bw / 2 - 2, y: y - bh / 2 - 2, w: bw + 4, h: bh + 4 }); }
    // the townsfolk's lines (TASKS 1015): a pair, the first line then the second, over the speaker's head; the merchant's call
    const bubble = (id, s, x, y) => { const size = 20, w = lw(id, s, { size }) + 28, b = place(x, y, w, 40, actorZones);
      if (b) { plate(id + '_b', b.x, b.y, w, 40); lab(id, s, b.x + w / 2, b.y + 21, { size, al: 0.5, col: '#fff2c8' }); nameZones.push({ x: b.x, y: b.y, w, h: 40 }); } };   // the prompt keeps off a line being said (TASKS 1013)
    if (m.town && R.folk && S.screen === 'play') for (const f of R.folk) { const FD = D.FOLK[f.role]; if (!FD.lines || !f.near || GT < f.sayT || GT - f.sayT >= D.FOLK_SAY) continue;
      bubble('folk' + f.i, (f.sayS || FD.lines[f.sayN])[GT - f.sayT < D.FOLK_SAY / 2 ? 0 : 1], V.sx(f.x), V.sy(f.y) - SZ(D.folkSprite(f))[1] * k - 48); }
    // a townsman struck by the hero's blow says so (TASKS 1033), over whatever he was saying
    if (m.town && R.folk && S.screen === 'play') for (const f of R.folk) if (f.role !== 'hen' && GT - (f.hitT ?? -9) < 1.6) bubble('ouch' + f.i, SIM.FOLK_OUCH[f.ouch || 0], V.sx(f.x), V.sy(f.y) - SZ(D.folkSprite(f))[1] * k - 92);
    if (!R.town && S.screen === 'play') for (const C of Object.values(R.captives || {})) { if (C.x === undefined || R.floor !== D.CAPTIVES[C.who].f || (R.freed && R.freed[C.who]) || Math.hypot(C.x - h.x, C.y - h.y) > 320 || !seen(C.x, C.y)) continue; const cg = D.CAPTIVES[C.who].caged; bubble('cap_' + C.who, cg[Math.floor(GT / 5) % cg.length], V.sx(C.x), V.sy(C.y) - 150 * k); }
    if (m.town && m.shop && R.shop && GT - (R.shop.callT ?? -99) < 3 && S.screen === 'play') bubble('merchant_call', D.SHOP.calls[R.shop.callN || 0], V.sx(m.shop.x), V.sy(m.shop.y) - SZ('merchant')[1] * k - 60);
    const bars = [], fadeIn = S.ev.some((v) => v.k === 'floor' && GT - v.t < 0.9);
    // in rock a body is void: no label over nothing; nor over the black a new floor fades in from (TASKS 1724)
    const labelAt = (e) => { if (fadeIn || e.deadT >= 0 || e.st === 'lurk' || D.under(e) || !!D.BOSSES[e.type] || !seen(e.x, e.y) || !SIM.Q.cell(m, Math.floor(e.x / TILE), Math.floor(e.y / TILE))) return null;
      const x = V.sx(e.x), y = V.sy(e.y) - (SZ(D.ENEMIES[e.type].tex || 'en_' + e.type)[1] * (e.elite ? 1.3 : 1) + 16) * (V.k || 1); return x < -50 || x > W + 50 || y < -50 || y > H + 50 ? null : [x, y]; };
    const plated = (o) => S.screen !== 'shop' && o.elite && (o.title || (o.mods && o.mods.length)), plates = R.en.filter((o) => plated(o) && labelAt(o));
    for (const e of R.en) { const at = labelAt(e); if (!at) continue; const [x, y] = at;
      let named = false;
      // an elite's name, its powers first, in the colour of its first power
      // (elites standing within 60 px of each other, TASKS 1934: their plates stacked four rows over the taller one's head) share the
      // group's top as their anchor and fold their powers away until the pointer is over one
      const near = plated(e) ? plates.filter((o) => Math.hypot(V.sx(o.x) - x, V.sy(o.y) - V.sy(e.y)) < 60) : [], crowd = near.length > 1;
      const hov = crowd && !!S.ptr && Math.abs(S.ptr[0] - x) < 30 && S.ptr[1] > y && S.ptr[1] < V.sy(e.y);
      if (plated(e)) { const sl = elSlot(e.id), c = e.title ? [1, 0.82, 0.4] : D.ELITE_MODS.find((m) => m.id === e.mods[0]).col, s = D.eliteName(e), hw = lw('el' + sl, s, { size: 18 }) / 2 + 4;
        const ly = (crowd ? Math.min(...near.map((o) => V.sy(o.y) - (SZ(D.ENEMIES[o.type].tex || 'en_' + o.type)[1] * 1.3 + 16) * (V.k || 1))) : y) - 24;
        const sub = e.nm && e.mods && e.mods.length && (!crowd || hov) ? e.mods.map((id) => D.ELITE_MODS.find((m) => m.id === id).name).join(', ') : '', ow = Math.max(hw, sub ? lw('els' + sl, sub, { size: 20 }) / 2 + 6 : 0), oy = sub ? ly + 50 : ly;
        // the plate's whole box against the HUD: tested at its corners, a two-line plate wider than the key hints sat on them (TASKS 1887 о)
        if (x - ow > 0 && x + ow < W && ly > 30 && !boxUnderHud(x - ow, ly - 24, ow * 2, oy - ly + 30)) {
          // (place() may move the label up under a panel: it is checked where it lands, TASKS 432's zone_magma)
          const b0 = place(x, ly - 15, Math.max(ow * 2, 92), sub ? 70 : 54, actorZones), b = b0 && !boxUnderHud(b0.x, b0.y - 2, b0.w, b0.h + 4) ? b0 : null;
          if (b) {
            const cx = b.x + b.w / 2;
            // a plate: on lava the name's own colour was 1.1:1; at 0.62 it was still 2.5–2.9:1 for the dark reds and blues (TASKS 487),
            // so it is near solid and the name a quarter toward white: 4.5:1 and over on the brightest lava
            L.rrect(cx - hw, b.y - 2, hw * 2, 24, 8, [0.05, 0.04, 0.05], [0.03, 0.025, 0.03], 0.9);
            lab('el' + sl, s, cx, b.y + 15, { size: 18, al: 0.5, col: hex(c.map((v) => v + (1 - v) * 0.25)) });
            capsule(cx, b.y + 39, 80, e.hp / e.max, true);
            if (sub) { const sw = lw('els' + sl, sub, { size: 20 }) / 2 + 6; L.rrect(cx - sw, b.y + 49, sw * 2, 22, 8, [0.05, 0.04, 0.05], [0.03, 0.025, 0.03], 0.85); lab('els' + sl, sub, cx, b.y + 60, { size: 20, al: 0.5, col: hex(c.map((v) => v + (1 - v) * 0.4)) }); }
            nameZones.push({ x: cx - hw - 20, y: b.y - 20, w: hw * 2 + 40, h: 70 });
            named = true;
          }
        }
      }
      if (!named && (e.hp < e.max || e.elite)) bars.push({ e, x, y });
    }
    for (const { e, x, y } of bars.sort((a, b) => b.e.elite - a.e.elite)) {
      const w = e.elite ? 80 : 64, b = place(x, y - 3, w + 12, 18, actorZones);
      if (!b) continue;
      const quiet = !e.elite && R.en.some((o) => o.elite && o.deadT < 0 && Math.hypot(o.x - e.x, o.y - e.y) < 160);
      capsule(b.x + b.w / 2, b.y + 3, w, e.hp / e.max, e.elite, quiet);
    }
    let busy = null; if (HURT.m !== m) { HURT.clear(); HURT.m = m; } for (const [key, p] of HURT) if (!(GT - p.t >= 0 && GT - p.t < 1)) HURT.delete(key);
    // the "!" when a monster notices the hero
    for (const [i, ev] of S.ev.entries()) { const a = GT - ev.t; if (a < 0 || !seen(ev.x, ev.y) || V.sx(ev.x) < -50 || V.sx(ev.x) > W + 50 || V.sy(ev.y) < -50 || V.sy(ev.y) > H + 150) continue;
      if (ev.k === 'alert' && a < 0.7 && !R.en.some((e) => e.id === ev.id && e.deadT >= 0)) float('al' + i, '!', V.sx(ev.x), V.sy(ev.y) - 20 * L.SS(0, 0.15, a), { size: 34, col: '#ffd040', a: 1 - L.SS(0.5, 0.7, a) });
      if (ev.k === 'hit' && a < 0.8) { const q = a / 0.8, s = Math.round((ev.crit ? 32 : 19) * (1 + 0.3 * L.SS(0, 0.08, a) - 0.3 * L.SS(0.08, 0.2, a)));
        const E = D.ENEMIES[ev.type], side = ev.x < h.x ? -1 : 1, hx = ev.x + side * (E ? 14 : 0), hy = ev.y - (E ? E.h * 0.5 + 18 : 0);   // over the head and its HP bar, leaning away from the hero: the chest stays clear
        float('dn' + i, String(Math.round(ev.n)), V.sx(hx) + (L.rnd(ev.t, 1) - 0.5) * 12, V.sy(hy) - 40 * q - 10, ev.arm ? { size: Math.round(s * 0.85), col: '#aab6c2', out: '#141a20', a: 1 - L.SS(0.6, 0.8, a) }
          : { size: s, col: ev.crit ? '#f4ead2' : ev.fire ? '#ffa05a' : '#e5281c', out: '#1a0503', a: 1 - L.SS(0.6, 0.8, a) });
        if (ev.crit && !ev.arm) float('cr' + i, TXT('hud.crit'), V.sx(hx), V.sy(hy) - 40 * q - 58, { size: Math.round(36 * (1 + 0.2 * L.SS(0, 0.08, a) - 0.2 * L.SS(0.08, 0.2, a))), col: '#ff5a38', out: '#1a0503', a: 1 - L.SS(0.6, 0.8, a) }); }
      // a burn's ticks show as one number running up (TASKS 463): only its latest tick is drawn, with the burn's sum so far
      if (ev.k === 'hurt' && a < 0.8 && !(ev.chain !== undefined && S.ev.some((o, j) => j > i && o.k === 'hurt' && o.chain === ev.chain))) {
        const s = '-' + Math.round(ev.chain !== undefined ? ev.sum : ev.n), tw = lw('hu' + i, s, { size: 30 }), off = (q) => 30 * k + tw / 2 + 12 + 14 * q;
        // the number's whole flight is kept clear of names and bodies, chosen once at its birth: tested frame by frame, it rose into an
        // elite's name at ×0,5 and leapt 125 px up mid-flight (TASKS 1776), and re-chosen every frame it leapt 72 px sideways when a
        // name came or went (PR 56 review); out to the side it stays level with the hero, and the other side is tried before the screen's edge
        const bw = tw + 8, bh = 30 * 1.24 + 8, x0 = V.sx(ev.x), y0 = V.sy(ev.y), key = ev.chain !== undefined ? 'c' + ev.chain : ev;
        const box = (sd, dx, X = x0, Y = y0) => ({ x: Math.min(X + sd * off(0), X + sd * off(1)) - bw / 2 + sd * dx, y: Y - 24 - bh / 2, w: 14 + bw, h: 24 + bh });
        let p = HURT.get(key);
        if (!p) { const s0 = ev.side || h.hurtX || -1, taken = [...HURT.values()].filter((q) => GT - q.t < 0.8).map((q) => box(q.side, q.dx, V.sx(q.x), V.sy(q.y)));
          busy = busy || nameZones.concat(actorZones.slice(1)); const all = occupied.concat(busy, taken), cost = (b) => all.filter((o) => overlaps(b, o)).length;
          let best = null;
          for (const sd of [s0, -s0]) for (let dx = 0; dx < 240 && !(best && !best.c); dx += 12) { const b = box(sd, dx), out = b.x < 4 || b.x + b.w > W - 4;
            if (out) b.x = Math.max(4, Math.min(W - 4 - b.w, b.x));
            const c = cost(b); if (!best || c < best.c) best = { side: sd, dx, c }; if (out) break; }
          HURT.set(key, p = { side: best.side, dx: best.dx, x: ev.x, y: ev.y }); }
        p.t = ev.t; p.x = ev.x; p.y = ev.y;
        float('hu' + i, s, Math.max(tw / 2 + 4, Math.min(W - tw / 2 - 4, x0 + p.side * (off(a / 0.8) + p.dx))), y0 - 24 * (a / 0.8), { size: 30, col: '#fff4ee', out: '#9b211e', a: 1 - L.SS(0.6, 0.8, a) });
      }
      if (ev.k === 'gold' && a < 0.9) { const x0 = V.sx(ev.x), y0 = V.sy(ev.y) - 100 - 16 * L.SS(0, 0.15, a), q = L.SS(0.15, 0.85, a), [tx, ty] = BPG.goldC;   // up off the head, then into the counter
        // (TASKS 2024: a «+60» flew into the counter's frame and stuck out of it) it is gone by the time it would touch the frame
        const lx = x0 + (tx - x0) * q, ly = y0 + (ty - y0) * q, s = '+' + ev.n, sz = 24 - 6 * q, hw = L.labelW(0, s, { size: sz }) / 2 + 2, hh = 0.62 * L.facePx(sz) + 2;
        const clear = (bx, by, bw, bh) => Math.max(0, bx - lx - hw, lx - hw - (bx + bw), by - ly - hh, ly - hh - (by + bh));
        const gap = Math.min(clear(BPG.goldPlate.x, BPG.goldPlate.y, BPG.goldPlate.w, BPG.goldPlate.h), keysA(S) > 0 ? clear(...keysBox()) : 1e9);
        lab('gd' + i, s, lx, ly, { size: sz, al: 0.5, col: C.gold, a: (1 - L.SS(0.75, 0.9, a)) * L.SS(0, 18, gap) }); }
      if (ev.k === 'dodge' && a < 0.7) float('dg' + i, TXT('hud.world'), V.sx(ev.x), V.sy(ev.y) - 70 - 30 * a, { size: 22, col: '#d8e6f0', a: 1 - a / 0.7 });
      if (ev.k === 'absorb' && a < 0.7) float('ab' + i, TXT('hud.world.2', { p1: Math.round(ev.n) }), V.sx(ev.x), V.sy(ev.y) - 70 - 30 * a, { size: 22, col: '#8fc4ff', a: 1 - a / 0.7 }); }
    // a pickup, a new level or a new skill also says so over the hero's head, where the eye is in a fight; the feed in the corner
    // keeps the history (TASKS 1862)
    S.ev.filter((e) => (e.k === 'pickup' || e.k === 'lvl' || e.k === 'unlock') && GT - e.t >= 0 && GT - e.t < 1.4).slice(-3).forEach((e, i) => { const a = GT - e.t;
      const s = e.k === 'pickup' ? '+ ' + e.s : e.k === 'lvl' ? TXT('hud.float.lvl') : D.ABILITIES.find((A) => A.id === e.id).name, col = e.k === 'pickup' ? hex(D.RARITY[e.rar || 0].col) : C.gold;
      float('fb' + i, s, V.sx(h.x), V.sy(h.y) - 84 * k - 34 - 24 * L.SS(0, 0.4, a), { size: 24, col, a: L.SS(0, 0.08, a) * (1 - L.SS(1.0, 1.4, a)) }); });
    // the short names of the items lying by the hero (TASKS 1863 ж), stacked up where two would meet; a thrown-away one under its prompt
    const tz = S.screen === 'play' ? SIM.Q.tossedNear(R) : null;
    if (S.screen === 'play' && h.deadT < 0) { const tags = [];
      for (const p of R.drops) { if (p.kind !== 'item' || p.got || p.fly > 0 || p.z > 0 || p === tz || Math.hypot(p.x - h.x, p.y - h.y) > 150 || !seen(p.x, p.y) || SIM.Q.hidden(m, p)) continue;
        const s = SIM.Q.itemName(p.item), w = lw('ln_w', s, { size: 20 }) + 18; let x = V.sx(p.x) - w / 2, y = V.sy(p.y) - 46 * k;
        for (let n = 0; n < 6 && tags.some((o) => x < o.x + o.w && x + w > o.x && y < o.y + 28 && y + 28 > o.y); n++) y -= 30;
        tags.push({ x, y, w, s, c: hex(D.RARITY[p.item.rar || 0].col), id: p.id }); }
      for (const g of tags) { plate('ln_b' + g.id, g.x, g.y, g.w, 28, { a: 0.8 }); lab('ln_' + g.id, g.s, g.x + g.w / 2, g.y + 15, { size: 20, al: 0.5, col: g.c }); } }
    // interaction prompt
    let pr = null; HUD.promptBox = null;
    const ch = R.chests.find((c) => !c.open && Math.hypot(c.x - h.x, c.y - h.y) < 56 && !SIM.Q.overLava(m, h.x, h.y, c.x, c.y)); if (ch) { const bz = ch.sealed && R.en.find((e) => D.BOSSES[e.type] && e.deadT < 0); pr = [ch.x, ch.y - 74, !ch.sealed ? TXT('hud.world.3') : bz ? TXT('hud.world.3s', { name: D.ENEMIES[bz.type].name }) : TXT('hud.world.3s.anon')]; }
    const sh = R.shrines.find((s) => Math.hypot(s.x - h.x, s.y - h.y) < 60 && (!s.used || SIM.Q.canDonate(R))); if (sh) pr = [sh.x, sh.y - 78, sh.used ? TXT('hud.world.4') : TXT('hud.world.5')];
    if (SIM.Q.atCounter(R)) pr = [m.shop.front.x, m.shop.front.y + 62, SIM.Q.shopShut(R) ? TXT('hud.world.shut') : TXT('hud.world.6')];
    const noteP = SIM.Q.noteNear(R); if (noteP) pr = [noteP.x, noteP.y - 40, TXT('hud.world.note')];
    const evP = SIM.Q.eventNear(R); if (evP) pr = [evP.x, evP.y - (D.EVENTS.pool[evP.id].tag || 70), D.EVENTS.pool[evP.id].prompt];
    const capP = SIM.Q.captiveNear(R); if (capP) pr = [capP.x, capP.y - 122, TXT('hud.world.captive')];
    // a closed workshop says so where it stands, as the closed shop does (town_game_r10 5: «E: прочитать» over the hero named no note on the frame)
    { const cs = SIM.Q.craftShut(R); if (cs) { const P = m.town.svc[cs === 'smith' ? 'anvil' : 'lectern']; pr = [P.x, P.y - 96, cs === 'smith' ? TXT('hud.world.shut.smith') : TXT('hud.world.shut.enchanter')]; } }
    const dr = SIM.Q.doorNear(R, 64); if (dr) { const lk = SIM.Q.doorLock(m, dr); pr = [dr.x, dr.y - (dr.dir === 'u' ? 110 : dr.dir === 'd' ? 60 : 130), !lk ? TXT('hud.world.7') : lk.kind === 'key' ? (R.keys > 0 ? TXT('hud.world.8') : TXT('hud.world.9')) : TXT('hud.world.10')]; }
    const lv = SIM.Q.leverNear(R); if (lv) pr = [lv.lever.x, lv.lever.y - 30, TXT('hud.world.11')];
    { const q = SIM.Q.secretUnder(R), z = SIM.Q.puzzleNear(R); if (q) pr = q.kind === 'banner' ? [q.x, q.y - 76, TXT('hud.world.banner')] : q.kind === 'shelf' ? [q.x, q.y - 100, TXT('hud.world.shelf')] : q.kind === 'statue' ? [q.x, q.y - 110, TXT('hud.world.statue')] : q.trig.k === 'sconce' ? [m.torches[q.trig.t].x, m.torches[q.trig.t].y - 30, TXT('hud.world.sconce')] : [q.trig.x, q.trig.y - 30, TXT('hud.world.11')];
      if (z) { const it = z.q.pz.items[z.i]; pr = z.q.pz.k === 'levers' ? [it.x, it.y - 30, TXT('hud.world.11')] : [it.x, it.y - 44, TXT('hud.world.candle')]; } }
    if (m.down && Math.hypot(m.down.x - h.x, m.down.y - h.y) < 60) pr = [m.down.x, m.down.y - 66, R.campaignWon ? TXT('hud.world.17', { p1: m.floor + 1 }) : R.bossDead ? TXT('hud.world.12') : TXT('hud.world.13')];
    if (SIM.Q.exitKind(R, m.floor) !== null && Math.hypot(m.exit.x - h.x, m.exit.y - h.y) < 60) pr = [m.exit.x, m.exit.y - 66, SIM.Q.exitKind(R, m.floor) === 'portal' ? (R.bossDead ? TXT('hud.world.14') : TXT('hud.world.15')) : m.town ? TXT('hud.world.16') : TXT('hud.world.17', { p1: m.floor + 1 })];
    { const g = SIM.Q.gateNear(R); if (g) pr = [g.x, g.y - 80, TXT('hud.world.18')]; }
    // back up the stairs (TASKS 1027) and the town's portal back down (1007)
    if (m.up && Math.hypot(m.up.x - h.x, m.up.y - h.y) < 56) pr = [m.up.x, m.up.y - 70, m.floor === 1 ? TXT('hud.world.19') : TXT('hud.world.20', { p1: m.floor - 1 })];
    const preSvc = pr;
    { const cw = SIM.Q.atCraft(R); if (cw) { const P = m.town.svc[cw === 'forge' ? 'anvil' : 'lectern'], who = cw === 'forge' ? 'smith' : 'enchanter', mk = SIM.Q.questMark(R, who); pr = [P.x, P.y - 96, (mk === '?' ? TXT('hud.world.31') : mk === '!' ? TXT('hud.world.32') : TXT('hud.world.33')) + D.FOLK[who].name, cw === 'forge' ? TXT('hud.world.22') : TXT('hud.world.23')]; } }
    if (SIM.Q.atStash(R)) pr = [m.town.svc.stash.x, m.town.svc.stash.y - 74, TXT('hud.world.24')];
    if (m.town && SIM.Q.atBoard(R)) pr = [m.town.svc.board.x, m.town.svc.board.y - 86, TXT('hud.world.25')];
    if (SIM.Q.atSoulAltar(R)) pr = [m.town.svc.altar.x, m.town.svc.altar.y - 84, TXT('hud.world.26')];
    if (SIM.Q.atExitGate(R)) pr = [m.town.svc.exitGate.x, m.town.svc.exitGate.y - 110, TXT('hud.world.gate')];
    if (SIM.Q.atGate(R, S)) { const o = SIM.Q.gateWays(R, S); pr = [m.town.svc.portal.x, m.town.svc.portal.y - 80, o.length !== 1 ? TXT('hud.world.ring.open') : o[0].k === 'boss' ? TXT('hud.world.ring.boss', { name: bossName(o[0].f), f: o[0].f }) : TXT('hud.world.29', { f: o[0].f })]; }
    // the giver E talks to before the service it stands by (TASKS 2128) shows his own plate
    if (S.screen === 'play' && m.town && SIM.Q.giverFirst(S, R)) pr = preSvc;
    if (!pr && S.screen === 'play') { const f = SIM.Q.folkNear(R); if (f) { const mk = SIM.Q.questMark(R, f.role); pr = [f.x, f.y - SZ(D.folkSprite(f))[1] - 40, (mk === '?' ? TXT('hud.world.31') : mk === '!' ? TXT('hud.world.32') : TXT('hud.world.33')) + D.FOLK[f.role].name, D.FOLK[f.role].job]; } }
    if (!pr && tz) pr = [tz.x, tz.y - 46, TXT('hud.world.take', { p1: SIM.Q.itemName(tz.item) })];
    if (!pr && S.screen === 'play' && m.town && !SIM.Q.gateWays(R, S).length && Math.hypot(m.town.svc.portal.x - h.x, m.town.svc.portal.y - h.y) < 64) pr = [m.town.svc.portal.x, m.town.svc.portal.y - 80, TXT('hud.world.ring')];
    // the plate sits just above its target's sprite; it never covers the hero: when it would, it goes above his head too, and
    // when that leaves the screen, to the bottom of the screen (TASKS 134)
    if (pr && S.screen === 'play' && !(R.leaving > 0) && !SIM.Q.greetHold(R) && !S.ev.some((e) => e.k === 'floor' && S.t - e.t < 0.5)) { const s = pr[2], sub = pr[3], bh = sub ? 64 : 40, w = Math.max(lw('prompt', s, { size: 24 }), sub ? lw('prompt_j', sub, { size: 20 }) : 0) + 28; let x = V.sx(pr[0]) - w / 2, y = V.sy(pr[1]) - 20;
      const hx0 = V.sx(h.x - 30), hx1 = V.sx(h.x + 30), hy0 = V.sy(h.y - 92), hy1 = V.sy(h.y + 6);
      if (x < hx1 && x + w > hx0 && y < hy1 && y + 40 > hy0) y = Math.min(y, hy0 - 48);
      // nor an elite's name over its head (the exit's guard by the stairs down a hero has just come up): then under his feet
      if (nameZones.some((z) => x < z.x + z.w && x + w > z.x && y < z.y + z.h && y + 40 > z.y)) y = V.sy(h.y) + 18;
      if (y < 120 || boxUnderHud(x, y, w, bh)) { x = (W - w) / 2; y = BPG.y - 70 - bh; }
      HUD.promptBox = [x, y, w, bh]; plate('prompt_box', x - 6, y - 4, w + 12, bh + 8); lab('prompt', s, x + 14, y + 21, { size: 24, col: '#fff2c8' }); if (sub) lab('prompt_j', sub, x + 14, y + 47, { size: 20, col: C.dim }); }
  }

  // ---------------- in-game HUD ----------------
  // look B laid out as on ref_ui_hud_b (TASKS 1872, the player's decision over 1759's corner plate): the portrait, the level, its
  // bar and the effects in the top-left corner, the stats on a parchment sheet under them; the flasks, the skills, the potions and
  // the money on one leather panel at the bottom's middle
  const HB = { x: 8, y: 8, w: 136, h: 136 }, TLX = 154, BF = { y: 76, dx: 72, dy: 72, per: 6, chip: 70, val: 56, small: 46 }, STS = { y: HB.y + HB.h + 8, row: 32, n: 4, pad: 28 };
  const potsOf = (R) => [['hp_potion', 'it_hp', 'Q'], ['mp_potion', 'it_mp', 'R']].concat(R.viaTown ? [['scroll', 'it_scroll', 'T']] : []);
  // the bottom panel from the state alone (world() keeps labels off it before it is drawn): its box and where each part starts. Its
  // foot is the view's, so a view taller than 1080 keeps it on the screen's bottom edge (TASKS 1861)
  function bpGeo(S, R) {
    const h = R.hero, np = potsOf(R).length, ns = D.clsOf(h).abs.length;
    const NW = 156, FW = 62, FH = 92, CS = 84, PS = 64, SEP = 32, PAD = 28, BH = D.UI.bp.h;
    // the gold on its own row as on the ref, the soul shards and a floor's key under it
    const money = purseRows(S, R, [['gold'], ['shards'].concat(R.keys > 0 ? ['key'] : [])]);
    const mw = D.UI.kit.purseBox(money, purseW).w, vitW = 2 * (FW - 2 + NW) + 16, skW = ns * CS + (ns - 1) * 12, potW = np * PS + (np - 1) * 12;
    const w = 2 * PAD + vitW + skW + potW + mw + 3 * SEP, x = Math.round(W / 2 - w / 2), y = H - BH - D.UI.bp.foot;
    const vx = x + PAD, sx = vx + vitW + SEP, px = sx + skW + SEP, mx = px + potW + SEP, purse = D.UI.kit.purseLay(money, mx, y + D.UI.bp.purseY, purseW), of = (k) => purse.find((q) => q.k === k);
    return { x, y, w, h: BH, NW, FW, FH, CS, PS, vx, sx, px, mx, purse, seps: [sx - SEP / 2, px - SEP / 2, mx - SEP / 2],
      goldC: of('gold').c, goldPlate: of('gold').plate, shardC: of('shards').c, xp: [x + 20, y + BH - 18, w - 40, 12] };
  }
  HUD.bp = bpGeo; HUD.keyPlates = () => KEYP;
  HUD.underHud = (x, y) => underHud(x, y); HUD.zones = () => ZN || hudZones(); HUD.marks = () => MKB;
  // the parts a quest mark keeps off (TASKS 2125): all but the boss bar's strip, which the town never shows and which would turn every
  // giver near the top's middle small. For the check it measures the HUD from the state and the view, as world() does before drawing
  const markZones = () => (ZN || hudZones()).filter((z) => z[4] !== 'top');
  HUD.markZones = (S, R, V) => { if (V) { W = SIM.VIEW.W; VH = H = SIM.VIEW.H; measureHud(S, R); } return markZones(); };
  function skillCell(id, x, y, s, A, r, cd, full, low, rage) {
    L.rrect(x + s * 0.1, y + s * 0.1, s * 0.8, s * 0.8, s * 0.4, [0.11, 0.08, 0.09], [0.06, 0.045, 0.05]);
    icon(A.icon, x + s * 0.17, y + s * 0.17, s * 0.66, { alpha: r ? 1 : 0.25, grade: r ? [1, 1, 0, 1] : [0, 0.5, 0, 1] });
    if (r && cd > 0) { const f = Math.min(1, cd / full), ih = s * 0.76, top = y + s * 0.12 + ih * (1 - f); L.rrect(x + s * 0.12, top, s * 0.76, y + s * 0.88 - top, Math.min(s * 0.38, (y + s * 0.88 - top) / 2), [0, 0, 0], [0, 0, 0], 0.62); }
    else if (r && low) L.rrect(x + s * 0.12, y + s * 0.12, s * 0.76, s * 0.76, s * 0.38, rage ? [0.4, 0.1, 0.02] : [0.05, 0.1, 0.4], rage ? [0.4, 0.1, 0.02] : [0.05, 0.1, 0.4], 0.5);
    KIT.part('ui_b_cell_round', [48, 48], x, y, { k: s / 96, u: { grade: r ? [1, 1, 0, 1] : [0.3, 0.7, 0, 1] } }); L.uiBox(id, x, y, s, s, 0);
  }
  // a brass rule between the panel's parts, a knob at each end (the ref's cast dividers are not in the kit yet)
  const divider = (x, y0, y1) => { L.solid(x - 2, y0, 4, y1 - y0, [0.3, 0.2, 0.1]); L.solid(x - 1, y0, 2, y1 - y0, BRASS); KIT.knob(x, y0, 0.6); KIT.knob(x, y1, 0.6); };
  // the one drawing of a currency's count (TASKS 2084): a screen names only which currencies, so no screen keeps a look of its own to
  // drift; each plate is recorded for tools/pursecheck.mjs
  const purseW = (s, size) => lw(0, s, { size });
  const PURSE_VAL = { gold: (S, R) => R.hero.gold, shards: (S) => S.meta.shards, key: (S, R) => R.keys };
  const purseRows = (S, R, rows) => rows.map((r) => r.map((k) => ({ k, s: String(PURSE_VAL[k](S, R)) })));
  const PURSE_TIP = { gold: (s) => [TXT('hud.altar.6', { gold: s }), TXT('hud.tip.gold')], shards: (s) => [TXT('hud.stats.hand', { n: s }), ''], key: (s) => [TXT('hud.tip.key', { n: s }), TXT('hud.tip.key.2')] };
  const purseDraw = (group, at, up) => { const P = D.UI.purse, col = KIT.INK[P.ink];
    for (const q of at) { const { icon: I, plate: B } = q, id = group + '_' + q.k;
      icon(q.ic, I.x, I.y, I.s); KIT.nine(P.plate, B.x, B.y, B.w, B.h); KIT.ink(id, q.s, q.c[0], q.c[1], { size: P.size, al: 0.5, col });
      L.uiBox(id + '_b', B.x + P.inset, B.y, B.w - 2 * P.inset, B.h, 0); tipAt(I.x, B.y, B.x + B.w - I.x, B.h, ...PURSE_TIP[q.k](q.s), up);
      L.UI.push({ k: 'purse', group, res: q.k, id, s: q.s, x: B.x, y: B.y + G.oy, w: B.w, h: B.h, icon: [q.ic, I.x - B.x, I.y - B.y, I.s], plate: P.plate, col }); }
    return at; };
  const purse = (group, S, R, rows, x, cy, al = 0) => purseDraw(group, D.UI.kit.purseLay(purseRows(S, R, rows), x, cy - D.UI.purse.h / 2, purseW, al));
  // a key or a count in a small parchment frame at a cell's foot, as on the ref: ink like the plates' numbers, so the panel has one
  // kind of writing, not gold letters and outlined white digits beside it (TASKS 1893)
  const keycap = (id, s, cx, y) => { const w = Math.max(36, lw(id, s, { size: 20 }) + 24); KIT.nine('btn', Math.round(cx - w / 2), y, w, 30); KIT.ink(id, s, cx, y + 16, { size: 20, al: 0.5 }); L.uiBox(id + '_b', Math.round(cx - w / 2), y, w, 30, 0); };
  function hud(S, R, t) {
    const h = R.hero, st = SIM.Q.stats(h, S.meta), GT = S.t, K = KIT, B = bp(S, R);
    // the portrait in its frame and the level on its plate; the experience runs along the bottom panel's foot (TASKS 1909)
    plate('hud_plate', HB.x, HB.y, HB.w, HB.h, { k: 0.35, pad: 0 });
    const pf = PF.hud; L.solid(HB.x + 13, HB.y + 13, pf.w - 2, pf.h - 2, [0.05, 0.035, 0.03]); portrait(portraitOf(h), pf, HB.x + 12, HB.y + 12); edge(HB.x + 12, HB.y + 12, pf.w, pf.h, BRASS, 3); L.uiBox('portrait', HB.x + 12, HB.y + 12, pf.w, pf.h, 0);
    K.nine('btn', TLX, 14, 150, 52); K.ink('lvl', TXT('hud.hud', { lvl: h.lvl }), TLX + 75, 41, { size: 28, al: 0.5 }); L.uiBox('lvl_b', TLX + 16, 14, 118, 52, 0);
    if (h.pts > 0 || h.sp > 0) { const a = 0.6 + 0.4 * Math.sin(t * 5); L.rrect(HB.x + HB.w - 30, HB.y + 2, 28, 28, 14, [1, 0.75, 0.2], [0.8, 0.45, 0.1], a); L.uiBox('lvl_up_b', HB.x + HB.w - 32, HB.y, 32, 32, 0); KIT.sign('lvl_up', HB.x + HB.w - 16, HB.y + 16, 28, true, '#2a1606'); }
    // the stats on a parchment sheet under the portrait, ink on paper as on the ref
    const rows = [['it_sword', st.atk], ['it_shield', st.def], ['it_boots', Math.round(st.aspd) + '%'], ['it_ring', Math.round(st.crit) + '%']];
    const sw = Math.max(...rows.map(([, v], i) => lw('stv' + i, v, { size: 22 }))) + 76, sy = STS.y;
    K.nine('torn', 8, sy, sw, rows.length * STS.row + STS.pad, { k: 0.4 }); L.uiBox('stats', 16, sy + 8, sw - 16, rows.length * STS.row + 12, 4);
    const rowTip = [[TXT('hud.inv.derived'), TXT('hud.tip.atk')], [TXT('hud.inv.derived.2'), TXT('hud.tip.def')], [TXT('hud.inv.derived.7'), TXT('hud.tip.aspd')], [TXT('hud.inv.derived.5'), TXT('hud.tip.crit')]];
    rows.forEach(([ic, v], i) => { const y = sy + 14 + i * STS.row; icon(ic, 26, y + 2, 24); K.ink('stv' + i, v, 58, y + 15, { size: 22 }); tipAt(8, y, sw, 32, rowTip[i][0] + ' ' + v, rowTip[i][1]); });
    buffs(S, R, GT, sy + rows.length * STS.row + 36);
    // the bottom panel: flasks with their numbers on parchment, the skills in round sockets, the potions, the money
    K.nine('leather', B.x, B.y, B.w, B.h, { k: 0.45 }); L.uiBox('hud_bar', B.x + 14, B.y + 10, B.w - 28, B.h - 20, 0);
    for (const x of B.seps) divider(x, B.y + 18, B.y + B.h - 26);
    K.bar('xpbar', ...B.xp, h.xp / D.xpNeed(h.lvl), [0.95, 0.75, 0.25], [0.6, 0.4, 0.08]); tipAt(B.xp[0], B.xp[1] - 4, B.xp[2], B.xp[3] + 8, TXT('hud.inv.6', { xp: h.xp, p2: D.xpNeed(h.lvl) }), '', B.y);
    // the warrior's rage (TASKS 1130) in the mana's flask, in its own ember colour
    const rage = D.clsOf(h).res === 'rage', hpF = h.hp / st.maxHp, mpF = h.mp / st.maxMp, fy = B.y + 8;
    K.flask('hp_fl', B.vx, fy, B.FH, hpF, [0.78, 0.1, 0.07]); K.flask('mp_fl', B.vx + B.FW - 2 + B.NW + 16, fy, B.FH, mpF, rage ? [0.9, 0.38, 0.08] : [0.15, 0.32, 0.85]);
    // four-digit pairs lose their spaces before they would overflow their plate (TASKS 1794)
    const pair = (id, a, b) => { const s = a + ' / ' + b; return lw(id, s, { size: 22 }) <= B.NW - 44 ? s : a + '/' + b; };
    const num = (id, s, x) => { K.nine('btn', x, B.y + 30, B.NW, 44); K.ink(id, s, x + B.NW / 2, B.y + 53, { size: 22, al: 0.5, fit: B.NW - 36 }); L.uiBox(id + '_b', x + 14, B.y + 30, B.NW - 28, 44, 0); };
    const hx = B.vx + B.FW - 2, mx = hx + B.NW + 16 + B.FW - 2;
    num('hpbar_t', pair('hpbar_t', Math.ceil(h.hp), st.maxHp), hx); num('mpbar_t', pair('mpbar_t', Math.floor(h.mp), st.maxMp), mx);
    // the shield's soak, a blue line along the foot of the health's plate
    if (h.shield > 0 && GT < h.shieldUntil) L.rrect(hx + 20, B.y + 66, (B.NW - 40) * Math.min(1, h.shield / st.maxHp), 5, 2, [0.6, 0.85, 1], [0.3, 0.55, 1], 0.9);
    if (rage && h.mp >= st.maxMp) { G.blend('add'); L.glow(mx + 2 - B.FW / 2, fy + B.FH * 0.63, 40, [1, 0.6, 0.2], 0.35 + 0.1 * Math.sin(t * 6)); G.blend(); }
    D.clsOf(h).abs.forEach((A, i) => { const x = B.sx + i * (B.CS + 12), y = B.y + 6, r = h.ab[A.id] || 0, cd = h.cd[A.id] - GT;
      skillCell('sk_' + A.id, x, y, B.CS, A, r, cd, A.cd, h.mp < A.mp, rage);
      if (r && cd > 0) lab('skc_' + A.id, nf(cd, 1, true), x + B.CS / 2, y + B.CS / 2, { size: 24, al: 0.5 });
      keycap('skk_' + A.id, onPad() ? PAD_AB[i] : A.key, x + B.CS / 2, y + B.CS - 18); });
    const pot = (b) => h.bag.reduce((n, it) => n + (it && it.b === b ? it.n : 0), 0);
    // a town run's scrolls of return beside the potions (TASKS 1033): the way home in sight, with its key
    potsOf(R).forEach(([b, ic, k], i) => { const x = B.px + i * (B.PS + 12), y = B.y + 16;
      K.nine('cell', x, y, B.PS, B.PS); L.uiBox('pot_' + b, x, y, B.PS, B.PS, 0); icon(ic, x + 11, y + 9, 42); keycap('potk_' + b, onPad() ? PAD_POT[b] : k, x + 12, y - 10); keycap('potn_' + b, pot(b), x + B.PS - 14, y + B.PS - 16); });
    purseDraw('hud', B.purse, B.y);
    // floor title + minimap
    minimap(S, R, t); tracker(S, R);
    // boss bar
    const boss = R.en.find((e) => !!D.BOSSES[e.type] && e.deadT < 0 && e.st !== 'idle');
    if (boss) {
      const max = Number.isFinite(boss.max) && boss.max > 0 ? boss.max : 1, hp = Math.max(0, Number.isFinite(boss.hp) ? boss.hp : 0), E = D.ENEMIES[boss.type];
      K.banner('bossn', W / 2, 2, Math.max(420, lw('bossn_m', E.name, { size: 30 }) + 220), E.name, { h: 62, size: 30 });
      if (E.title) lab('bosst', E.title, W / 2, 78, { size: 18, al: 0.5, col: '#e8cdb4' });
      const BW = 700, bx = W / 2 - BW / 2, by = E.title ? 92 : 70, bh = 34, ix = bh * 12 / 16;
      K.bar('bossbar', bx, by, BW, bh, hp / max, [0.9, 0.25, 0.08], [0.45, 0.05, 0.02]); lab('bossbar_t', Math.ceil(hp) + ' / ' + Math.ceil(max), W / 2, by + bh / 2 + 1, { size: 20, al: 0.5 });
      for (const phase of D.BOSSES[boss.type].phases || []) if (phase.at > 0 && phase.at < 1) {
        const x = bx + ix + (BW - 2 * ix) * phase.at;
        L.solid(x - 1, by + 8, 2, 5, [1, 0.9, 0.7]); L.solid(x - 1, by + bh - 13, 2, 5, [1, 0.9, 0.7]);
      }
    }
    else { const tw = SIM.Q.trialWaveOf(R), WV = D.UI.kit.WAVE;
      if (tw) { plate('trialw_box', W / 2 - WV.w / 2, WV.y, WV.w, WV.h); lab('trialw', TXT('EVENTS.trial.count', tw), W / 2, WV.y + WV.h / 2 + 1, { size: WV.size, al: 0.5, col: C.gold, fit: WV.w - 2 * WV.pad }); } }
    // floor banner
    // a boss's arrival plate gives way to its ribbon, or its name stood on the screen two and three times over (TASKS 1794)
    const named = boss && R.msg && R.msg.chapter === D.ENEMIES[boss.type].name;
        const toast = (s, al) => { const { size, ls, lineHeight, box: [bx, by, bw, bh] } = toastLayout(s);
      plate('msg_box', bx, by, bw, bh, { a: al });
      ls.forEach((q, k) => lab('msg' + (k || ''), q, W / 2, 177 + k * lineHeight, { size, al: 0.5, col: C.gold, a: al })); };
    const retryText = fellRetryText(S, R);
    if (retryText) toast(retryText, 1);
    else if (R.msg && S.screen === 'play' && !named) { const a = S.t - R.msg.t, d = R.msg.d || 3.5; if (a >= 0 && a < d) { const al = L.SS(0, 0.3, a) * (1 - L.SS(d - 0.7, d, a)) * (R.msg.outT ? 1 - L.SS(R.msg.outT, R.msg.outT + 0.3, S.t) : 1), s = msgText(R.msg);
      if (R.msg.chapter) { const w = Math.max(lw('msg_c', R.msg.chapter, { size: 46 }), lw('msg', s, { size: 24 })) + 90; plate('msg_box', W / 2 - w / 2, 142, w, 104, { a: al, k: 0.4 }); lab('msg_c', R.msg.chapter, W / 2, 180, { size: 46, al: 0.5, col: C.gold, a: al }); lab('msg', s, W / 2, 222, { size: 24, al: 0.5, col: C.dim, a: al }); }
      else toast(s, al); } }
    feedRows(S, B).forEach(({ e, s, box: [x, y, w, h] }, i) => { const al = 1 - L.SS(2.4, 3, S.t - e.t), col = e.k === 'pickup' || e.k === 'trade' ? hex(D.RARITY[e.rar || 0].col) : e.k === 'nope' ? '#ffb0a0' : C.gold;
      plate('feedbox' + i, x, y, w, h, { a: 0.85 * al }); lab('feed' + i, s, x + FEED.text, y + h / 2 + 1, { size: FEED.size, col, a: al }); });
    // the key hints over the panel's right end: the panel takes the bottom edge they stood on
    const ka = keysA(S);
    if (ka > 0) { const k = S.meta.mute ? TXT('hud.hud.k.mute') : TXT('hud.hud.k'), kw = lw('keys', k, { size: 26 }) + 24;
      plate('keys_box', W - 12 - kw, B.y - 54, kw, 42, { a: 0.85 * ka }); lab('keys', k, W - 24, B.y - 32, { size: 26, al: 1, col: '#8a7d6c', a: ka }); }
  }

  // active effects under the level's plate, right of the portrait as on the ref: the shrine's blessing lasts the floor, the shield shows what it still soaks, the
  // timed ones drain clockwise; debuffs sit on a red rim
  // a gift taken at several altars: its tooltip names the summed value, as its cell does, and how many times it was given
  const giftTip = (G, n) => { if (n < 2) return G.desc; const times = TXT.n('hud.tip.times', n);
    const d = G.flat ? TXT('GIFTS.phoenix.descN', { n, times, v: G.v }) : D.giftDesc(G, n);
    return G.flat ? d : TXT('hud.tip.giftN', { d, n, times }); };
  // every gift's value wears its sign: «+30%» beside a bare «30%» read as two kinds of number (TASKS 2185)
  const signed = (v) => (/^\d/.test(v) ? '+' + v : v);
  function buffList(R, GT) {
    const h = R.hero, list = [], gift = (id) => D.GIFTS.find((g) => g.id === id);
    if (h.bless) list.push({ id: 'bless', ic: 'bf_bless', v: '+' + gift('bless').v + '%', col: '#9cc8ff', gift: 1, name: gift('bless').name, desc: gift('bless').desc });
    if ((h.perks || {}).greed) list.push({ id: 'g_greed', ic: 'it_gold', v: '+' + h.perks.greed * 25 + '%', col: '#9cc8ff', gift: 1, name: TXT('hud.tip.greed') });
    // the altars' gifts for the run: one cell per kind, the value summed over every altar that gave it
    for (const G of D.GIFTS) if (G.power && D.hasPower(h, G.id)) list.push({ id: 'g_' + G.id, ic: G.icon, v: '', col: '#ffd27a', gift: 1, name: G.name, desc: G.desc });
    for (const G of D.GIFTS) { if (G.power) continue; const n = (h.perks || {})[G.id]; if (n) list.push({ id: 'g_' + G.id, ic: G.icon, v: signed(G.tag ? G.tag.replace('{v}', nf(G.v * n)).replace('{n}', n) : D.giftDesc(G, n).split(' ')[0]), col: '#9cc8ff', gift: 1, name: G.name, desc: giftTip(G, n) }); }
    if (h.shield > 0 && GT < h.shieldUntil) list.push({ id: 'shield', ic: 'ab_shield', v: String(Math.ceil(h.shield)), col: '#9cc8ff', left: (h.shieldUntil - GT) / D.SHIELD_T, name: D.ABILITIES.find((A) => A.id === 'shield').name, desc: TXT('hud.tip.shield', { n: Math.ceil(h.shield) }) });
    if (h.burn > GT) list.push({ id: 'burn', ic: 'bf_burn', v: TXT('hud.buff.sec', { n: Math.ceil(h.burn - GT) }), col: '#ff9a7a', left: (h.burn - GT) / 3, bad: 1, name: TXT('sim_floor.damageName.burn'), desc: TXT('hud.tip.burn') });
    // the floor's curse (TASKS 364): the bones' skull in a sick green, on a debuff's red rim; it lasts the floor, so it has no clock
    { const n = (R.events || []).filter((E) => E.hex).length; if (n) list.push({ id: 'hex', ic: 'bones', src: [70 / 168, 4 / 128, 150 / 168, 72 / 128], u: { tint: [0.4, 0.8, 0.2, 0.45] }, v: '+' + Math.round(n * D.EVENTS.hex * 100) + '%', col: '#a6d86a', bad: 1, name: TXT('EVENTS.hex.tip'), desc: TXT('EVENTS.hex.tipDesc', { n: Math.round(n * D.EVENTS.hex * 100) }) }); }
    if (h.poison > GT) list.push({ id: 'poison', ic: 'bf_poison', v: TXT('hud.buff.sec', { n: Math.ceil(h.poison - GT) }), col: '#a6d86a', left: (h.poison - GT) / 3, bad: 1, name: TXT('sim_floor.damageName.poison'), desc: TXT('hud.tip.poison') });
    return list;
  }
  // the chips' places: the ones with a value or a clock first, in columns wide enough for the value line under them; then the
  // powers, which carry neither, packed BF.small apart in rows of their own under those, so a long build keeps to fewer rows
  const bfTall = (b) => !!b.v || b.left !== undefined;
  function bfPlace(list) { const tall = list.filter(bfTall), small = list.filter((b) => !bfTall(b)), perSmall = Math.floor(BF.per * BF.dx / BF.small), at = new Map();
    tall.forEach((b, i) => at.set(b, { x: TLX + (i % BF.per) * BF.dx, y: BF.y + Math.floor(i / BF.per) * BF.dy, h: BF.chip }));
    const y0 = BF.y + Math.ceil(tall.length / BF.per) * BF.dy;
    small.forEach((b, i) => at.set(b, { x: TLX + (i % perSmall) * BF.small, y: y0 + Math.floor(i / perSmall) * BF.small, h: BF.small }));
    return { at, bot: y0 + Math.ceil(small.length / perSmall) * BF.small }; }
  function buffs(S, R, GT, statsBot) {
    const list = bfList(R, GT), P = bfPlace(list);
    // a gift sits in a round brass cell, the shield and the curses in square ones: the same item icons, told apart by their rim (TASKS 1862)
    TIPY = Math.max(statsBot, P.bot) + 8;
    list.forEach((b) => { const { x, y, h: ch } = P.at.get(b);
      if (b.gift) { L.rrect(x + 3, y + 3, 34, 34, 17, [0.11, 0.08, 0.09], [0.06, 0.045, 0.05]); KIT.part('ui_b_cell_round', [48, 48], x - 3, y - 3, { k: 46 / 96 }); }
      else { KIT.nine('cell', x, y, 40, 40, { u: { grade: b.bad ? [1, 1, 0, 1] : [1, 1.1, 0, 1] } }); if (b.bad) edge(x, y, 40, 40, [0.8, 0.2, 0.15], 2); }
      // the cell's box takes its value line under it too, the chip's whole column (TASKS 2173: +180% crossed a 40 px box)
      if (bfTall(b)) L.uiBox('bf_' + b.id, x + 20 - BF.dx / 2, y, BF.dx, ch, 4); else L.uiBox('bf_' + b.id, x - 3, y - 3, BF.small, BF.small, 0);
      tipAt(x - 4, y - 4, 48, ch + 4, b.name, b.desc);
      if (b.src) L.sprite(b.ic, x + 4, y + 6, { w: 32, h: 28, src: b.src, u: b.u }); else if (window.ASSETS[b.ic]) icon(b.ic, x + (b.gift ? 6 : 3), y + (b.gift ? 6 : 3), b.gift ? 28 : 34);
      if (b.left !== undefined) { const f = Math.max(0, Math.min(1, 1 - b.left)); L.solid(x + 3, y + 3, 34, 34 * f, [0, 0, 0], 0, 0, 0, 0.55);
        if (b.left < 0.25 && Math.sin(GT * 18) > 0) L.rrect(x, y, 40, 40, 5, [1, 1, 1], [1, 1, 1], 0.12); }
      // chips stand 72 px apart: a value cannot shrink under the font's 20 px floor, and +180% is 60 px wide (TASKS 1861; 2173: at 66
      // the values of neighbours ran together)
      if (b.v) lab('bfv_' + b.id, b.v, x + 20, y + BF.val, { size: 20, al: 0.5, col: b.col }); });
  }

  function souls(S, R, V) {
    const [tx, ty] = bp(S, R).shardC;
    for (const e of S.ev) {
      const a = S.t - e.t, floorReward = e.k === 'shard' && !!e.s;
      if (e.k !== 'shard' || a < 0 || a > 3.5 || (e.floor !== undefined && e.floor !== R.floor)) continue;
      const x0 = floorReward ? W / 2 : V.sx(e.x), y0 = floorReward ? 280 : V.sy(e.y) - 20;
      if (floorReward) {
        const text = e.s, alpha = L.SS(0, 0.15, a) * (1 - L.SS(2.8, 3.5, a));
        const w = lw('soul_reward', text, { size: 22 }) + 36;
        plate('soul_reward_box', W / 2 - w / 2, 211, w, 46, { a: alpha });
        lab('soul_reward', text, W / 2, 235, { size: 22, al: 0.5, col: '#9cc8ff', a: alpha });
      }
      if (a < 0.45 && !floorReward) {
        G.blend('add'); L.glow(x0, y0, 55 + a * 100, [0.35, 0.65, 1], (1 - a / 0.45) * 0.9); G.blend();
      }
      const start = floorReward ? 0.55 : 0.15, q = L.SS(start, start + 0.85, a);
      if (a < start + 0.85) {
        const x = x0 + (tx - x0) * q, y = y0 + (ty - y0) * q + Math.sin(q * Math.PI) * (floorReward ? 60 : -80);
        G.blend('add'); L.glow(x, y, 24, [0.35, 0.65, 1], 0.75); G.blend();
        icon('crystal', x - 12, y - 12, 24);
      }
      const pulse = 1 - Math.abs((a - start - 0.85) / 0.3);
      if (pulse > 0) { G.blend('add'); L.glow(tx, ty, 38, [0.35, 0.65, 1], pulse * 0.7); G.blend(); }
    }
  }

  // debug: every item of loot still on the floor (a diamond) and every closed chest holding some (a square, one pip per item),
  // green where the hero can walk to it, violet behind an unfound secret, red where nothing can reach it; off screen, an arrow
  // at the edge points to it
  const LOOT_COL = { open: [0.35, 1, 0.45], secret: [0.8, 0.5, 1], stuck: [1, 0.22, 0.2] };
  function lootMarks(R, t, V) { const A = SIM.Q.lootAudit(R), pulse = 0.75 + 0.25 * Math.sin(t * 5);
    for (const o of A.list) { const col = LOOT_COL[o.at], x = V.sx(o.x), y = V.sy(o.y) - 12;
      if (underHud(x, y)) continue;   // under a HUD panel: the minimap shows it
      if (x > 30 && x < W - 30 && y > 30 && y < H - 30) {
        if (o.chest) { L.rrect(x - 17, y - 17, 34, 34, 4, col, col, 0.25 * pulse); L.ring(x, y, 22, 22, col, pulse, 0.12); for (let k = 0; k < o.n; k++) L.rrect(x - (o.n - 1) * 5 + k * 10 - 3, y - 34, 6, 6, 3, col, col); }
        else { L.solid(x, y, 16, 16, col, Math.PI / 4, 8, 8, 0.85 * pulse); L.ring(x, y, 18, 18, col, pulse, 0.14); }
        continue; }
      const cx = W / 2, cy = H / 2, dx = x - cx, dy = y - cy, k = Math.min((W / 2 - 40) / Math.abs(dx || 1e-6), (H / 2 - 40) / Math.abs(dy || 1e-6)), ex = cx + dx * k, ey = cy + dy * k, a = Math.atan2(dy, dx);
      L.solid(ex, ey, 26, 12, col, a, 13, 6, 0.9); L.solid(ex + Math.cos(a) * 10, ey + Math.sin(a) * 10, 12, 12, col, a + Math.PI / 4, 6, 6, 0.9); } }
  // debug: the floor's loot books under the debug buttons
  function lootBooks(R) { const A = SIM.Q.lootAudit(R), sec = A.list.filter((o) => o.at === 'secret').reduce((n, o) => n + o.n, 0);
    const line = TXT('hud.lootBooks.line', { got: A.got, total: A.total, lying: A.lying, boxed: A.boxed, sec, stuck: A.stuck, off: A.off });
    const w = lw('dbg_loot_l', line, { size: 20 }) + 28; panel('dbg_loot_p', W / 2 - w / 2, 108, w, 34, { r: 5, a: 0.85 });
    lab('dbg_loot_l', line, W / 2, 126, { size: 20, al: 0.5, col: A.off || A.stuck ? '#ff7a6a' : C.text }); }
  // the town is a small map: its cells drawn larger, so its services' marks stand apart (TASKS 1023)
  const mapK = (R) => (R.map.town ? 5 : MAP.k);
  const mapCut = (R) => SIM.Q.mapCut(R);
  // the legend is open for the first 5 s (the player's decision 11.11.2026, TASKS 1934) on the run's first floor and in its town's first visit, then folds away, so the map's
  // corner covers no more than the ref's (TASKS 1794, 1887 и); L keeps it open, and in the pause the pointer over the map opens it
  const legOpen = (S, R, hov = true) => SIM.Q.legShown(S, R) || (hov && S.screen === 'pause' && !!S.ptr && (() => { const B = mmGeo(S, R, true).box; return S.ptr[0] > B[0] && S.ptr[1] < B[1] + B[3]; })());
  // the ribbon says the floor as the ref does («Этаж 2»), and its curse if it has one; the place's name is on the arrival plate
  const mmTitle = (R) => D.placeName(R.map.floor, R.mode, R.seed, R.campaignWon ? D.RUNS.campaign.floors + 1 : 1, R.map).replace(/:[^·]*/, ' ').replace(/\s+/g, ' ').trim();
  // the map's sheet, from the state alone (world() keeps labels off it before it is drawn): a parchment sheet with the floor's
  // ribbon over its top edge, as on ref_ui_hud_b
  function mmGeo(S, R, leg) {
    const k = mapK(R), cut = mapCut(R), mw = cut.w * k, mh = cut.h * k, title = mmTitle(R), bw = Math.max(240, lw('mm_t', title, { size: 26, bold: true }) + 130);
    const legend = leg ? legendOf(R).concat(SIM.Q.completionHints(R).length ? [['hint', TXT('hud.minimap.legend')]] : []) : [];
    const legW = Math.max(...LEGEND.concat([['hint', TXT('hud.minimap.legend')], EVENT_LEG, QUEST_LEG, SHOP_SHUT_LEG], TOWN_LEG, MAGMA_LEG).map(([, s], i) => lw('mm_l' + i, s, { size: 20 }))) + 46 + 116;
    const pw = Math.max(mw + 44, bw + 20, legW), x0 = W - pw - 14, y0 = 24, py = 66, lg0 = py + mh + 26, rule = lg0 + 26 * legend.length + (legend.length ? 6 : -10), bot = rule + 46;
    return { k, cut, mw, mh, title, bw, legend, pw, x0, y0, py, px: x0 + Math.round((pw - mw) / 2), lg0, rule, bot, box: [x0, 4, pw, bot - 4] };
  }
  function mmBox(S, R) { return mmGeo(S, R, legOpen(S, R)).box; }
  // the quests in hand (TASKS 1018, part of 1023): under the minimap, each its name and where it stands. A done one is ticked in its
  // box, and a button on the heading folds the done ones away and back (TASKS 1992); the fold is the player's, kept in the meta
  const trkDone = (R) => SIM.Q.journalOf(R).filter((q) => q.st === 'done').length, trkFolded = (S, R) => !!S.meta.trkFold && trkDone(R) > 0;
  // a new hero's first goal (taking the Keeper's quest) heads the list as a row of its own, not a quest
  const trkGoal = (R) => { const g = SIM.Q.firstGoal(R); return g ? [{ goal: g, st: 'taken' }] : []; };
  const trkName = (q) => (q.goal ? q.goal.name : D.questName(q)), trkLine = (q, R) => (q.goal ? q.goal.line : SIM.Q.questLine(q, R));
  const trkAll = (S, R) => trkGoal(R).concat(SIM.Q.journalOf(R).filter((q) => q.st !== 'turned' && !(trkFolded(S, R) && q.st === 'done')));
  const TK = D.UI.kit.TRACKER, TF = TK.size, trkFoldLab = (S, R) => (trkFolded(S, R) ? TXT('hud.tracker.unfold', { n: trkDone(R) }) : TXT('hud.tracker.fold'));
  const trkHidden = (S) => !!S.meta.trkHide, trkChip = (R) => TXT('hud.tracker.chip', { n: trkGoal(R).length + SIM.Q.journalOf(R).filter((q) => q.st !== 'turned').length });
  const btnW = (id, s) => lw(id, s, { size: TF.btn }) + TK.btnPad, measure = (s, size) => L.labelW(0, s, { size });
  // the width is the first rows' a cap leaves out too
  function trkGeo(S, R) { const all = trkAll(S, R), nd = trkDone(R); if (!(all.length || nd) || !(S.screen === 'play' || S.screen === 'pause')) return null; const mb = mmBox(S, R), K = D.UI.kit;
    if (trkHidden(S)) { const Y = K.trkLay(W, mb[1] + mb[3], lw('qt_chip', trkChip(R), { size: TF.title }) + 2 * TK.pad, 0, true); return Object.assign(Y, { box: [Y.x, Y.y, Y.w, Y.h], list: [], hidden: true }); }
    const head = lw('qt_t', TXT('hud.tracker'), { size: TF.title }) + 2 * TK.pad + TK.headGap + btnW('qt_hide', TXT('hud.tracker.hide')) + (nd ? TK.btnGap + btnW('qt_fold', trkFoldLab(S, R)) : 0);
    const w = Math.max(head, ...all.slice(0, TK.rows).map((q) => TK.inset + Math.max(measure(trkName(q), TF.name), measure(trkLine(q, R), TF.line)))) + 2 * TK.pad;
    const Y = K.trkLay(W, mb[1] + mb[3], w, all.length);
    return Object.assign(Y, { box: [Y.x, Y.y, Y.w, Y.h], list: all.slice(0, Y.n).map((q) => ({ q, name: K.trkFit(trkName(q), Y.textW, TF.name, measure), line: K.trkFit(trkLine(q, R), Y.textW, TF.line, measure) })) }); }
  const trkBox = (S, R) => { const g = trkGeo(S, R); return g && g.box; };
  // the heading's buttons in view px, from the last frame drawn: the page asks them on a click and turns the click into the sim's key,
  // so it swings at nothing
  let TRK_FOLD = null, TRK_HIDE = null;
  const inBox = (b, x, y) => !!b && x >= b[0] && x <= b[0] + b[2] && y >= b[1] && y <= b[1] + b[3];
  HUD.trkFoldAt = (x, y) => inBox(TRK_FOLD, x, y); HUD.trkHideAt = (x, y) => inBox(TRK_HIDE, x, y);
  function trkTick(x, y, s, col) { L.solid(x + s * 0.18, y + s * 0.5, s * 0.34, 3, col, 0.785, 0, 1.5); L.solid(x + s * 0.4, y + s * 0.74, s * 0.62, 3, col, -0.96, 0, 1.5); }
  function trkBtn(id, s, b, on) { L.rrect(b[0], b[1], b[2], b[3], 8, on ? [0.30, 0.22, 0.14] : [0.17, 0.13, 0.10], on ? [0.24, 0.17, 0.11] : [0.12, 0.09, 0.07]);
    lab(id, s, b[0] + b[2] / 2, b[1] + b[3] / 2, { size: TF.btn, al: 0.5, col: on ? C.gold : C.dim }); L.uiBox(id + '_b', b[0], b[1], b[2], b[3], 0); }
  function tracker(S, R) { TRK_FOLD = TRK_HIDE = null; const T = trkGeo(S, R); if (!T) return; const { x, y, w, h } = T, P = TK.pad, hov = (b) => !!S.ptr && inBox(b, S.ptr[0], S.ptr[1]);
    plate('qtrack', x - TK.out, y - TK.out, w + 2 * TK.out, h + 2 * TK.out, { k: 0.35, pad: 8 });
    if (T.hidden) { const b = TRK_HIDE = [x, y, w, h]; lab('qt_chip', trkChip(R), x + w / 2, T.titleY, { size: TF.title, al: 0.5, col: hov(b) ? C.gold : C.dim }); L.uiBox('qt_chip_b', b[0], b[1], b[2], b[3], 0); return; }
    lab('qt_t', TXT('hud.tracker'), x + P, T.titleY, { size: TF.title, col: C.dim });
    if (T.more) lab('qt_more', TXT('hud.tracker.more', { n: T.more }), x + P, T.moreY, { size: TF.line, col: C.dim });
    const by = T.titleY - TK.btnH / 2, hs = TXT('hud.tracker.hide'), hw = btnW('qt_hide', hs), hb = TRK_HIDE = [x + w - P - hw, by, hw, TK.btnH]; trkBtn('qt_hide', hs, hb, hov(hb));
    if (trkDone(R)) { const s = trkFoldLab(S, R), bw = btnW('qt_fold', s), b = TRK_FOLD = [hb[0] - TK.btnGap - bw, by, bw, TK.btnH]; trkBtn('qt_fold', s, b, hov(b)); }
    T.list.forEach(({ q, name, line }, i) => { const { nameY, lineY } = T.rows[i], done = q.st === 'done', story = !!q.goal || D.QUESTS[q.key].kind === 'story', B = TK.box, bx = x + P, bb = nameY - B / 2;
      L.rrect(bx, bb, B, B, 4, [0.07, 0.055, 0.05], [0.05, 0.04, 0.035]); for (const [a, b2, c, d] of [[0, 0, B, 2], [0, B - 2, B, 2], [0, 0, 2, B], [B - 2, 0, 2, B]]) L.solid(bx + a, bb + b2, c, d, done ? [0.56, 0.85, 0.54] : [0.55, 0.5, 0.44]);
      if (done) trkTick(bx, bb, B, [0.56, 0.85, 0.54]);
      lab('qt_n' + i, name, T.textX, nameY, { size: TF.name, col: done ? '#8fd98a' : story ? '#ffc070' : C.gold });
      lab('qt_l' + i, line, T.textX, lineY, { size: TF.line, col: done ? C.dim : C.text }); }); }
  function minimap(S, R, t) {
    const m = R.map, Gm = mmGeo(S, R, legOpen(S, R)), { k, cut, mw, mh, px, py, x0, pw, legend } = Gm, n = R.seen.reduce((a, b) => (Math.imul(a, 31) + b) | 0, 0), I = KIT.INK;
    // (a dark room, TASKS 365, is left off the map: its cells read as rock, its way in as a dead end)
    const hid = new Set([...SIM.Q.secretMask(m), ...SIM.Q.darkMask(R)]), key = SIM.Q.cellsKey(m, n, R.chests.map((c) => c.open).join(''), R.rseen.join(''), (m.secrets || []).map((q) => q.open).join(''), (m.doors || []).map((d) => d.open).join(''));
    if (MAP.key !== key) { MAP.key = key; const cv = MAP.cv || (MAP.cv = G.canvas()); cv.width = mw; cv.height = mh; const g = cv.getContext('2d', { willReadFrequently: true }); g.clearRect(0, 0, mw, mh);
      // an unfound secret room is rock on the map, its fake wall a wall
      const at = (x, y) => (hid.has(y * m.W + x) ? 0 : SIM.Q.cell(m, x, y)), open = (c) => c === 1 || c === 3 || c === 5 || c === 6;
      const fill = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
      // rooms as stone slabs with a pale rim, as in the concept: the rim sits on the wall cells that border the floor
      for (let y = cut.y; y < cut.y + cut.h; y++) for (let x = cut.x; x < cut.x + cut.w; x++) { if (!R.seen[y * m.W + x]) continue; const c = at(x, y), X = (x - cut.x) * k, Y = (y - cut.y) * k;
        if (c === 1) { const v = L.rnd(x * 7 + y * 131, 3); fill(X, Y, k, k, v < 0.2 ? '#6e665f' : v > 0.85 ? '#8a8178' : '#7d746c'); }
        else if (c === 3) fill(X, Y, k, k, '#c4441a');
        else if (c === 5) fill(X, Y, k, k, '#a0682e');
        else if (c === 6) fill(X, Y, k, k, '#1f4d52');
        else { const u = open(at(x, y - 1)), d = open(at(x, y + 1)), l = open(at(x - 1, y)), r = open(at(x + 1, y)); if (!(u || d || l || r)) continue;
          fill(X, Y, k, k, '#1b1719');
          if (d) fill(X, Y + k - 2, k, 2, '#a59a8e'); if (l) fill(X, Y, 2, k, '#a59a8e'); if (r) fill(X + k - 2, Y, 2, k, '#a59a8e');
          if (u) fill(X, Y, k, 2, '#3a3230'); } }
      if (MAP.rec) { G.canvasUpdate(MAP.rec, cv); MAP.rec.w = mw; MAP.rec.h = mh; }
      else MAP.rec = G.canvasTex('minimap', cv); }
    KIT.nine('torn', x0, Gm.y0, pw, Gm.bot - Gm.y0, { k: 0.5 }); L.uiBox('minimap', x0 + 12, Gm.y0 + 12, pw - 24, Gm.bot - Gm.y0 - 24, 0);
    KIT.banner('mm_t', x0 + pw / 2, 4, Gm.bw, Gm.title, { h: 54, size: 26 });
    L.sprite('minimap', px, py, { w: mw, h: mh });
    const ox = cut.x * TILE, oy = cut.y * TILE;
    const mark = (x, y, id, s) => icon_(id, px + (x - ox) / TILE * k, py + (y - oy) / TILE * k, s);
    for (const c of R.chests) if (!c.open && !SIM.Q.hidden(m, c) && !hid.has(Math.floor(c.y / TILE) * m.W + Math.floor(c.x / TILE)) && R.seen[Math.floor(c.y / TILE) * m.W + Math.floor(c.x / TILE)]) mark(c.x, c.y, 'gold', 12);
    for (const e of R.en) if (!!D.BOSSES[e.type] && e.deadT < 0 && R.seen[Math.floor(e.y / TILE) * m.W + Math.floor(e.x / TILE)]) mark(e.x, e.y, 'boss', 14);
    if (SIM.Q.exitKind(R, m.floor) !== null && R.seen[m.exit.ty * m.W + m.exit.tx]) mark(m.exit.x, m.exit.y, 'exit', 14);
    if (m.shop && R.rseen[m.shop.room]) mark(m.shop.x, m.shop.y, 'shop', 12);
    if (m.sanct && R.seen[Math.floor(m.sanct.y / TILE) * m.W + Math.floor(m.sanct.x / TILE)]) mark(m.sanct.x, m.sanct.y, 'camp', 12);
    if (m.town) { const V0 = m.town.svc; mark(V0.altar.x, V0.altar.y, 'altar', 12); mark(V0.stash.x, V0.stash.y, 'stash', 12); mark(V0.anvil.x, V0.anvil.y, 'craft', 12); mark(V0.lectern.x, V0.lectern.y, 'craft', 12); mark(V0.portal.x, V0.portal.y, 'way', 13); mark(V0.board.x, V0.board.y, 'board', 12); }
    for (const E of evSeen(R)) mark(E.x, E.y, 'event', 13);
    for (const q of R.shrines) if (!SIM.Q.hidden(m, q) && R.seen[Math.floor(q.y / TILE) * m.W + Math.floor(q.x / TILE)]) mark(q.x, q.y, q.used ? 'altar_used' : 'altar', 12);
    // the townsfolk with quest business (TASKS 1033): their ! and ? on the town's map, where they stand now
    if (m.town && R.folk) R.folk.forEach((f, i) => { const mk = SIM.Q.questMark(R, f.role); if (!mk) return; const x = px + (f.x - ox) / TILE * k, y = py + (f.y - oy) / TILE * k;
      L.rrect(x - 8, y - 9, 16, 18, 5, [0.1, 0.07, 0.04], [0.1, 0.07, 0.04], 0.9); lab('mm_q' + i, mk, x, y + 1, { size: 20, al: 0.5, col: mk === '?' ? '#8fd98a' : '#ffc040' }); });
    for (const o of SIM.Q.completionHints(R)) { const x = px + (o.x - ox) / TILE * k, y = py + (o.y - oy) / TILE * k, pulse = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 6));
      const c = o.kind === 'foe' ? [1, 0.3, 0.2] : [1, 0.85, 0.3];
      L.rrect(x - 4, y - 4, 8, 8, 4, c, c, pulse); }
    // a quest's goal (TASKS 1019–1021), seen or not: the named foe, the room to clear (its outline), the keepsake once seen
    for (const o of SIM.Q.questMarks(R)) { const x = px + (o.x - ox) / TILE * k, y = py + (o.y - oy) / TILE * k, pulse = 0.55 + 0.45 * Math.sin(t * 5);
      if (o.kind === 'room') { const r = o.r, c = [1, 0.8, 0.3]; const rx = px + (r.x - cut.x) * k, ry = py + (r.y - cut.y) * k; L.solid(rx, ry, r.w * k, 2, c, 0, 0, 0, pulse); L.solid(rx, ry + r.h * k - 2, r.w * k, 2, c, 0, 0, 0, pulse);
        L.solid(rx, ry, 2, r.h * k, c, 0, 0, 0, pulse); L.solid(rx + r.w * k - 2, ry, 2, r.h * k, c, 0, 0, 0, pulse); }
      icon_('quest', x, y, 14, pulse); }
    if (S.debug && S.dbgLoot) for (const o of SIM.Q.lootAudit(R).list) { const c = LOOT_COL[o.at], r = o.chest ? 4 : 3; L.rrect(px + (o.x - ox) / TILE * k - r, py + (o.y - oy) / TILE * k - r, 2 * r, 2 * r, r, c, c); }
    const hs = 13 + 1.5 * Math.sin(t * 6), hx = Math.max(hs, Math.min(mw - hs, (R.hero.x - ox) / TILE * k)), hy = Math.max(hs, Math.min(mh - hs, (R.hero.y - oy) / TILE * k));
    icon_('you', px + hx, py + hy, hs);
    legend.forEach(([id, s], i) => { const y = Gm.lg0 + i * 26; icon_(id, x0 + 30, y, 16); KIT.ink('mm_l' + i, s, x0 + 46, y + 1, { size: 20, col: I.t }); });
    if (legend.length) compass(x0 + pw - 58, Gm.lg0 + 26 * legend.length - 64, 34);
    // this floor's completion: monsters, loot, secrets (the last only where the floor has any)
    const y = Gm.rule + 22; KIT.rule(x0 + 22, Gm.rule, pw - 44, 0.7);
    const prog = progress(R); prog.forEach(([id, ic, s, done], i) => { const x = x0 + 26 + i * (pw - 52) / prog.length; icon(ic, x, y - 9, 18, done ? undefined : { alpha: 0.8 });
      KIT.ink('mm_p' + id, s, x + 24, y + 1, { size: 20, col: done ? I.r : I.t });
      // the three shares had no word on them (TASKS 1887 д): a note over each, under the pointer in the pause
      tipAt(x - 4, y - 16, (pw - 52) / prog.length - 8, 32, ...PROG_TIP[id](), y - 16); });
  }
  // minimap markers, centred on (x, y): gems as in the concept, a slab for a room, the stairs for the exit
  const GEM = { you: [[0.55, 0.8, 1], [0.1, 0.3, 0.95]], gold: [[1, 0.9, 0.4], [0.85, 0.5, 0.05]], boss: [[1, 0.4, 0.3], [0.65, 0.04, 0.03]], shop: [[0.6, 1, 0.7], [0.12, 0.6, 0.3]] };
  function icon_(id, x, y, s, a0 = 1) {
    if (id === 'camp') { L.solid(x, y + s * 0.25, s, 3, [0.6, 0.35, 0.16]); L.solid(x, y, s * 0.55, s * 0.7, [1, 0.65, 0.2], Math.PI / 4, s * 0.275, s * 0.35); return; }
    if (id === 'altar' || id === 'altar_used') { const col = id === 'altar' ? [0.65, 0.85, 1] : [0.45, 0.45, 0.5]; L.solid(x - s / 2, y + s / 4, s, s / 4, col); L.ring(x, y - s / 6, s / 3, s / 3, col, 1, 0.3); return; }
    if (id === 'stash') { L.solid(x - s / 2, y - s * 0.2, s, s * 0.55, [0.55, 0.36, 0.18]); L.solid(x - s / 2, y - s * 0.38, s, s * 0.2, [0.7, 0.5, 0.25]); L.solid(x - s * 0.1, y - s * 0.15, s * 0.2, s * 0.2, [1, 0.85, 0.4]); return; }
    if (id === 'board') { L.solid(x - s * 0.5, y - s * 0.42, s, s * 0.62, [0.5, 0.36, 0.22]); L.solid(x - s * 0.32, y - s * 0.28, s * 0.64, s * 0.34, [0.86, 0.8, 0.62]); L.solid(x - s * 0.08, y + s * 0.2, s * 0.16, s * 0.32, [0.36, 0.26, 0.16]); return; }
    if (id === 'craft') { L.solid(x - s * 0.45, y + s * 0.1, s * 0.9, s * 0.25, [0.6, 0.6, 0.66]); L.solid(x - s * 0.25, y - s * 0.15, s * 0.5, s * 0.28, [0.75, 0.75, 0.8]); L.solid(x - s * 0.08, y - s * 0.5, s * 0.16, s * 0.4, [0.62, 0.42, 0.24]); return; }
    if (id === 'way') { const c = [0.62, 0.7, 1]; L.solid(x - s / 2, y + s * 0.3, s, s * 0.2, [0.4, 0.38, 0.45]); L.solid(x - s * 0.22, y - s / 2, s * 0.44, s * 0.82, [0.5, 0.47, 0.56]); L.solid(x - s * 0.08, y - s * 0.32, s * 0.16, s * 0.5, c); return; }
    if (id === 'give' || id === 'turn') { const mk = id === 'give' ? '!' : '?'; L.rrect(x - s / 2, y - s / 2, s, s, 4, QMARK_PLATE[0], QMARK_PLATE[1]); KIT.ink('mm_g' + id, mk, x, y + 1, { size: s + 4, al: 0.5, col: QMARK_TONE[mk].ink, bold: true }); return; }
    if (id === 'quest') { const a = a0; L.rrect(x - s / 2 - 2, y - s / 2 - 2, s + 4, s + 4, s / 2 + 2, [0.08, 0.05, 0.03], [0.08, 0.05, 0.03], a); L.solid(x, y, s * 0.62, s * 0.62, [1, 0.78, 0.25], Math.PI / 4, s * 0.31, s * 0.31, a); L.solid(x, y, s * 0.26, s * 0.26, [1, 0.97, 0.8], Math.PI / 4, s * 0.13, s * 0.13, a); return; }
    // an event: a bone-white skull in a dark rim, its eyes lit red (the boss's gem is red with a white skull)
    if (id === 'event') { const r = s / 2; L.rrect(x - r - 1.5, y - r - 1.5, s + 3, s + 3, r + 1.5, [0.06, 0.04, 0.04], [0.06, 0.04, 0.04]); L.rrect(x - r, y - r, s, s * 0.85, r, [0.95, 0.9, 0.78], [0.72, 0.66, 0.55]);
      L.solid(x - r * 0.55, y - r * 0.15, r * 0.4, r * 0.4, [0.75, 0.12, 0.06]); L.solid(x + r * 0.15, y - r * 0.15, r * 0.4, r * 0.4, [0.75, 0.12, 0.06]); L.solid(x - r * 0.35, y + r * 0.55, r * 0.7, r * 0.35, [0.72, 0.66, 0.55]); return; }
    if (id === 'hint') { L.rrect(x - 4, y - 4, 8, 8, 4, [1, 0.85, 0.3], [1, 0.85, 0.3]); return; }
    if (id === 'lava') { L.rrect(x - s / 2, y - s / 2, s, s, 2, [0.77, 0.27, 0.1], [0.77, 0.27, 0.1]); return; }
    if (id === 'chasm') { L.rrect(x - s / 2, y - s / 2, s, s, 2, [0.4, 0.37, 0.38], [0.4, 0.37, 0.38]); L.rrect(x - s / 2 + 2, y - s / 2 + 2, s - 4, s - 4, 1, [0.02, 0.015, 0.02], [0.02, 0.015, 0.02]); return; }
    if (id === 'exit') { icon('stairs', x - s / 2, y - s / 2, s); return; }
    if (id === 'room') { L.rrect(x - s / 2, y - s / 2, s, s, 2, [0.65, 0.6, 0.55], [0.65, 0.6, 0.55]); L.rrect(x - s / 2 + 2, y - s / 2 + 2, s - 4, s - 4, 1, [0.49, 0.45, 0.42], [0.42, 0.39, 0.37]); return; }
    const [c0, c1] = GEM[id], r = s / 2;
    L.rrect(x - r - 1.5, y - r - 1.5, s + 3, s + 3, r + 1.5, [0.06, 0.04, 0.04], [0.06, 0.04, 0.04]);
    L.rrect(x - r, y - r, s, s, r, c0, c1);
    L.rrect(x - r * 0.55, y - r * 0.6, r * 0.6, r * 0.5, r * 0.25, [1, 1, 1], [1, 1, 1], 0.75);
    if (id === 'boss') { L.rrect(x - r * 0.45, y - r * 0.25, r * 0.9, r * 0.6, r * 0.3, [0.98, 0.92, 0.85], [0.98, 0.92, 0.85]); L.solid(x - r * 0.3, y - r * 0.05, r * 0.2, r * 0.2, [0.3, 0.02, 0.02]); L.solid(x + r * 0.1, y - r * 0.05, r * 0.2, r * 0.2, [0.3, 0.02, 0.02]); }
  }
  // the compass rose of the concept's map panel; the long needle points north
  function compass(cx, cy, r) {
    const ink = [0.29, 0.18, 0.1];
    L.ring(cx, cy, r * 0.62, r * 0.62, ink, 0.7, 0.08);
    const ndl = (a, len, col) => { for (let i = 0; i < 6; i++) { const q = i / 6, w = (1 - q) * r * 0.16 + 1, d = q * len; L.solid(cx + Math.cos(a) * d - w / 2, cy + Math.sin(a) * d - w / 2, w, w, col, a + Math.PI / 4, w / 2, w / 2); } };
    for (let i = 0; i < 4; i++) ndl(i * Math.PI / 2 + Math.PI / 4, r * 0.45, [0.55, 0.42, 0.3]);
    for (let i = 0; i < 4; i++) ndl(i * Math.PI / 2 - Math.PI / 2, i === 0 ? r * 0.95 : r * 0.75, i === 0 ? [0.49, 0.12, 0.07] : ink);
    [[TXT('hud.compass'), 0, -1], [TXT('hud.compass.2'), 1, 0], [TXT('hud.compass.3'), 0, 1], [TXT('hud.compass.4'), -1, 0]].forEach(([s, dx, dy]) => KIT.ink('mm_c' + s, s, cx + dx * (r + 7), cy + dy * (r + 10) + 1, { size: 20, al: 0.5, col: KIT.INK.d }));
  }
  const PROG_TIP = { foes: () => [TXT('hud.prog.foes'), TXT('hud.prog.foes.l')], loot: () => [TXT('hud.prog.loot'), TXT('hud.prog.loot.l')], sec: () => [TXT('hud.prog.sec'), TXT('hud.prog.sec.l')] };
  // floor completion cells for the minimap: [id, icon, text, complete]
  function progress(R) {
    const f = SIM.Q.fstat(R), pc = (k, n) => Math.floor(100 * Math.min(1, k / n)) + '%', out = [];
    if (f.foes) out.push(['foes', 'it_sword', pc(f.kills, f.foes), f.kills >= f.foes]);
    if (f.lootN) out.push(['loot', 'chest', pc(f.loot, f.lootN), f.loot >= f.lootN]);
    // secrets as a share only, and always shown: neither how many the floor hides nor whether it hides any is given away
    if (!R.town) out.push(['sec', 'it_key', f.secN ? pc(f.sec, f.secN) : '0%', f.secN > 0 && f.sec >= f.secN]);
    return out;
  }

  // ---------------- hero screen ----------------
  // look B (TASKS 1332): a window's close cross on a cell, its sort buttons, a leather plate under light text
  // the way out of a window is a parchment button of the kit, its two ends meeting round the cross (TASKS 1760)
  const closeBtn = (id, U, S) => { const b = U.r.find((q) => q.id === 'close'), lit = S.hover === 'close', dy = lit && S.pressWas ? 2 : 0;
    KIT.nine('btn', b.x - 6, b.y + dy, b.w + 12, b.h, { u: { grade: lit ? [1.08, 1.13, 0, 1.04] : [1, 1, 0, 1] } });
    KIT.ink(id + '_l', '×', b.x + b.w / 2, b.y + b.h / 2 - 2 + dy, { size: 40, al: 0.5, col: lit ? KIT.INK.r : KIT.INK.t }); L.uiBox(id, b.x, b.y, b.w, b.h, 0); };
  const sortBtns = (id, U, S) => { for (const b of U.r) if (b.id.startsWith('sort')) KIT.button(id + b.id, Object.assign({}, b, { size: 22 }), KIT.st(S, b.id)); };
  const edge = (x, y, w, h, c, t = 2, a = 1) => { L.solid(x, y, w, t, c, 0, 0, 0, a); L.solid(x, y + h - t, w, t, c, 0, 0, 0, a); L.solid(x, y, t, h, c, 0, 0, 0, a); L.solid(x + w - t, y, t, h, c, 0, 0, 0, a); };
  // the leather darkened under small light text, so the dim lines keep their contrast (TASKS 1332)
  const DARK = [1, 0.62, 0, 1.05];
  const plate = (id, x, y, w, h, o = {}) => { KIT.nine('leather', x, y, w, h, { k: o.k || 0.3, u: { grade: o.grade || DARK, alpha: o.a ?? 1 } }); L.uiBox(id, x, y, w, h, o.pad ?? 4); };
  // a key hint under a window that stands on the world: on a plate like the hint over the panel's end, or the fire behind it cuts its words (TASKS 2097)
  // the keys under a window on their own dark plate (TASKS 2117, town_game_r10 3): bare, they lay on whatever the dim left behind
  const keysPlate = (id, s, y, col) => { const kw = lw(id + '_w', s, { size: 26 }), B = [W / 2 - kw / 2 - 16, y - 22, kw + 32, 44]; plate(id + '_b', ...B, { k: 0.35, pad: 0 }); KIT.light(id, s, W / 2, y, { size: 26, al: 0.5, col }); KEYP[id] = B; };
  const worldHint = (id, s, y) => { const w = lw(id, s, { size: 26 }) + 24; plate(id + '_b', W / 2 - w / 2, y - 21, w, 42, { a: 0.85 }); lab(id, s, W / 2, y, { size: 26, al: 0.5, col: '#8a7d6c' }); };
  const BRASS = [0.66, 0.5, 0.28];
  // the bag's tabs over its grid (TASKS 1687), the open one raised with its seal; while a piece is held the tab under it is lit
  // each tab carries a badge with its free cells (TASKS 1786), red at none, so a full pouch shows before a drop on it is refused;
  // a badge, as the count in the label left the pouch's name no room on the narrow tabs
  const bagTabs = (id, U, S) => { const bag = S.run.hero.bag, tabs = U.r.filter((q) => q.tab !== undefined), open = 'btab:' + Math.max(0, Math.min(tabs.length - 1, S.bagTab | 0));
    KIT.tabs(id, tabs, open, S);
    for (const q of tabs) { const T = D.bagTabs(bag.length)[q.tab], n = bag.slice(T.a, T.a + T.n).filter((it) => !it).length, s = String(n), bw = Math.max(30, lw(id + '_fw', s, { size: 20 }) + 16), bx = q.x + q.w - bw - 6, by = q.y - (q.id === open ? 8 : 0) - 14;
      L.rrect(bx, by, bw, 28, 14, n ? [0.2, 0.13, 0.09] : [0.62, 0.14, 0.08], n ? [0.12, 0.08, 0.05] : [0.42, 0.08, 0.05], 0.95);
      lab(id + '_f' + q.tab, s, bx + bw / 2, by + 14, { size: 20, al: 0.5, col: n ? '#e8d6b0' : '#fff2e0' }); L.uiBox(id + '_fb' + q.tab, bx, by, bw, 28, 0);
      tipAt(bx - 4, by - 4, bw + 8, 36, TXT('hud.inv.free'), TXT('hud.inv.free.l')); } const hb = S.drag && tabs.find((q) => q.id === S.hover); if (hb) edge(hb.x + 6, hb.y - 2, hb.w - 12, hb.h + 2, [1, 0.82, 0.35], 3); };
  const nf = TXT.num;
  // what one point of a stat gives, from the stats' own formula with the point and without it (TASKS 1857)
  const GAIN = [['atk', (v) => TXT('hud.stat.atk', { v })], ['def', (v) => TXT('hud.stat.def', { v })], ['maxHp', (v) => TXT('hud.stat.maxHp', { v })], ['maxMp', (v) => TXT('hud.stat.maxMp', { v })],
    ['crit', (v) => TXT('hud.stat.crit', { v })], ['dodge', (v) => TXT('hud.stat.dodge', { v })], ['aspd', (v) => TXT('hud.stat.aspd', { v })], ['mspd', (v) => TXT('hud.stat.mspd', { v })], ['poise', (v) => TXT('hud.stat.poise', { v })]];
  function statGain(S, h, k) { const a = SIM.Q.stats(h, S.meta), b = SIM.Q.stats(Object.assign({}, h, { base: Object.assign({}, h.base, { [k]: h.base[k] + 1 }) }), S.meta), out = [];
    for (const [q, say] of GAIN) if (Math.abs(b[q] - a[q]) >= 0.05) out.push(say(nf(b[q] - a[q])));
    const sp = Math.round(b.spellBase * b.spell - a.spellBase * a.spell); if (sp > 0) out.push(TXT('hud.stat.spell', { v: sp }));
    return out.length ? [TXT('hud.stat.one'), ...out] : [TXT('hud.stat.none')]; }
  // a skill's number at a rank, as its card's line says it
  const abD = (A, r, st, R) => { const k = D.abRank(A.id, r).k; return A.id === 'whirl' ? Math.round(k * 100) : A.id === 'fireball' ? D.fireDmg(st.spellBase, k, st.spell) : A.id === 'frost' ? D.frostDmg(st.spellBase, k, st.spell) : A.id === 'charge' ? Math.round(k * D.CHARGE.k * 100) : A.id === 'cry' ? Math.round((D.CRY.buff - 1) * 100) : A.id === 'volley' ? Math.round(k * D.VOLLEY.k * 100) : A.id === 'trap' ? Math.round(k * D.TRAP.k * 100) : A.id === 'leap' ? Math.round(k * D.LEAP.k * 100) : D.shieldHp(st.int, Math.max(1, r), R.floor); };
  const abDesc = (A, r, st, R) => A.desc.replace('{d}', abD(A, r, st, R)).replace('{t}', nf(D.abRank(A.id, r).t)).replace('{w}', Math.round((1 - D.CRY.weak) * 100));
  const abRankLine = (h, A, r) => !r ? TXT('hud.inv.14', { unlock: A.unlock }) : r >= D.AB_MAX && h.mast ? TXT('hud.inv.13.mastery', { r, AB_MAX: D.AB_MAX, pct: nf(h.mast * D.MASTERY.pct) }) : TXT('hud.inv.13', { r, AB_MAX: D.AB_MAX });
  // the next rank against this one, a line for each number that moves; a fork the rank opens is said before the press
  function abTip(h, A, r, st, R, pend, forkAt) {
    if (r >= D.AB_MAX) return [TXT('hud.abtip.max', { r }), [D.ranksFull(h) ? TXT('hud.abtip.mastery', { step: nf(D.MASTERY.pct) }) : TXT('hud.abtip.masteryLater', { AB_MAX: D.AB_MAX })]];
    const n = r + 1, a = D.abRank(A.id, Math.max(1, r)), b = D.abRank(A.id, n), pc = A.desc.includes('{d}%') ? '%' : '', out = [];
    if (!r) out.push(abDesc(A, 1, st, R));
    else { const d0 = abD(A, r, st, R), d1 = abD(A, n, st, R); if (d1 !== d0) out.push(TXT('hud.abtip.power', { a: d0 + pc, b: d1 + pc }));
      if (b.cd !== a.cd) out.push(TXT('hud.abtip.cd', { a: nf(A.cd * a.cd), b: nf(A.cd * b.cd) }));
      if (b.t && b.t !== a.t) out.push(TXT('hud.abtip.dur', { a: nf(a.t), b: nf(b.t) }));
      if (b.r && a.r && b.r > a.r) out.push(TXT('hud.abtip.reach', { p: Math.round((b.r / a.r - 1) * 100) })); }
    if (forkAt) out.push(TXT('hud.abtip.forkNext'));
    if (pend) out.push(TXT('hud.abtip.forkNow')); else if (h.lvl < A.unlock) out.push(TXT('hud.abtip.locked', { unlock: A.unlock })); else if (h.sp <= 0) out.push(TXT('hud.abtip.noSp'));
    return [r ? TXT('hud.abtip.next', { r: n }) : TXT('hud.abtip.learn'), out]; }
  // a stat's tip stands beside the sheet at its row (TASKS 2127): at the pointer it covered the «%» of the numbers under the stats
  const STAT_TIP = { gap: 12, dy: -4 };
  function inv(S, R, t) {
    const h = R.hero, st = SIM.Q.stats(h, S.meta), U = D.UI.inv(D.clsOf(h).abs, h.bag.length, S.bagTab), P = U.P, Lp = U.L, Rp = U.R, I = KIT.INK, cx = Lp.x + Lp.w / 2;
    dim(0.45); L.uiCover('inv_cover', Lp.x, Lp.y, Lp.w, Lp.h); L.uiCover('inv_r_cover', Rp.x, Rp.y, Rp.w, Rp.h);
    KIT.panel('inv', Lp.x, Lp.y, Lp.w, Lp.h, 'leather'); KIT.panel('inv_r', Rp.x, Rp.y, Rp.w, Rp.h, 'torn', { pad: 0 });
    // the name typed on the class screen heads the page (TASKS 1912); a nameless hero keeps the page's own title
    { const nm = (h.name || '').trim() || TXT('hud.inv'); KIT.banner('inv_t', cx, Lp.y + 16, Math.min(Lp.w - 80, Math.max(340, lw('inv_tm', nm, { size: 34 }) + 140)), nm, { h: 72, size: 34 }); }
    // portrait and level between the two columns of gear
    const pf = PF.inv, fx = cx - pf.w / 2, fy = Lp.y + 106;
    L.solid(fx, fy, pf.w, pf.h, [0.05, 0.035, 0.03]); portrait(portraitOf(h), pf, fx, fy); edge(fx, fy, pf.w, pf.h, BRASS, 3);
    L.uiBox('inv_por', fx, fy, pf.w, pf.h);
    KIT.light('inv_lv', TXT('hud.inv.5', { lvl: h.lvl }), cx, Lp.y + 340, { size: 30, al: 0.5 });
    KIT.bar('inv_xp', cx - 130, Lp.y + 362, 260, 22, h.xp / D.xpNeed(h.lvl), [0.95, 0.75, 0.25], [0.6, 0.4, 0.08]);
    KIT.light('inv_xpn', TXT('hud.inv.6', { xp: h.xp, p2: D.xpNeed(h.lvl) }), cx, Lp.y + 404, { size: 19, al: 0.5, col: '#cdb89a' });
    const dr = S.drag, held = (id) => dr && dr.from === id;
    for (const b of U.r) if (b.id.startsWith('eq:')) slot(S, b, held(b.id) ? null : h.eq[b.slot], b.slot);
    const he = U.r.find((q) => q.id === S.hover && q.slot && !h.eq[q.slot]);
    // stats, and under them what it all adds up to
    L.solid(Lp.x + 44, Lp.y + 444, Lp.w - 88, 2, BRASS, 0, 0, 0, 0.7);
    KIT.light('inv_pts', h.pts > 0 ? TXT('hud.inv.7', { pts: h.pts }) : TXT('hud.inv.8'), Lp.x + 50, Lp.y + 462, { size: 24, col: h.pts > 0 ? C.gold : '#cdb89a' });
    // the stats as a ledger's rows, as on ref_ui_stats_b (TASKS 1915): the name, a dotted leader across the row and the value at its
    // right end by the «+», a thin rule under each, so the row spans the panel instead of stopping short of its middle
    D.STATS.forEach((s, i) => { const b = U.r.find((q) => q.id === 'stat:' + s.k), y = b.y + b.h / 2, vr = (h.pts > 0 ? b.x - 16 : b.x + b.w) - 4;
      const add = st[s.k] - h.base[s.k], vs = String(h.base[s.k]), as = add ? ' (+' + add + ')' : '', aw = as ? lw('st_a' + i, as, { size: 22 }) : 0, vw = lw('st_v' + i, vs, { size: 26 });
      const nw = KIT.light('st_n' + i, s.name, Lp.x + 50, y, { size: 26, col: '#cdb89a' });
      KIT.light('st_v' + i, vs, vr - aw - vw, y, { size: 26 }); if (as) KIT.light('st_a' + i, as, vr - aw, y + 1, { size: 22, col: '#8fd98a' });
      for (let x = Lp.x + 50 + nw + 14; x < vr - aw - vw - 16; x += 12) L.solid(Math.round(x), y + 7, 3, 3, [0.80, 0.72, 0.60], 0, 0, 0, 0.45);
      L.solid(Lp.x + 50, b.y + b.h + 3, vr - Lp.x - 50, 1, BRASS, 0, 0, 0, 0.3);
      if (h.pts > 0) { KIT.cell('st_b' + i, b.x, b.y, b.w, KIT.st(S, b.id)); KIT.sign('st_p' + i, b.x + b.w / 2, b.y + b.h / 2, b.w, true, C.gold, { out: '#2a0d08' }); }
      const tip = () => statGain(S, h, s.k), full = D.statFull(h, s); const by = [Lp.x + Lp.w + STAT_TIP.gap, b.y + STAT_TIP.dy]; tipAt(Lp.x + 44, b.y - 4, vr - Lp.x - 40, b.h + 8, full, tip, undefined, by); tipAt(b.x - 4, b.y - 4, b.w + 8, b.h + 8, full, tip, undefined, by); });
    const draft = h.draft || {}, rst = (id, on) => { if (on) KIT.button('inv_' + id, Object.assign({}, U.r.find((q) => q.id === id), { size: 22 }), KIT.st(S, id)); };
    rst('reset:st', Object.values(draft.st || {}).some((n) => n > 0));
    const pct = (v) => (v > 0 ? '+' : '') + nf(v) + '%', num = nf;
    const derived = [[TXT('hud.inv.derived'), st.atk], [TXT('hud.inv.derived.2'), st.def], [TXT('hud.inv.derived.3'), st.maxHp], [TXT('hud.inv.derived.4'), st.maxMp], [TXT('hud.inv.derived.5'), Math.round(st.crit) + '%'], [TXT('hud.inv.derived.12'), '×' + nf(st.critK, 2)], [TXT('hud.inv.derived.6'), num(st.dodge) + '%'], [TXT('hud.inv.derived.7'), pct(st.aspd)],
      [TXT('hud.inv.derived.8'), pct(st.mspd)], [TXT('hud.inv.derived.9'), st.leech ? num(st.leech) + '%' : '—'], [TXT('hud.inv.derived.10'), st.regen ? '+' + num(st.regen) : '—'], [TXT('hud.inv.derived.11'), st.onhit ? '+' + num(st.onhit) : '—']];
    const dy0 = Lp.y + 694, half = Math.ceil(derived.length / 2), colW = (Lp.w - 100 - 28) / 2;
    L.solid(Lp.x + 44, dy0 - 20, Lp.w - 88, 2, BRASS, 0, 0, 0, 0.7);
    derived.forEach(([n, v], i) => { const x = Lp.x + 50 + Math.floor(i / half) * (colW + 28), y = dy0 + 6 + (i % half) * 27;
      KIT.light('dv_n' + i, n, x, y, { size: 19, col: '#cdb89a' }); KIT.light('dv_v' + i, v, x + colW, y, { size: 20, al: 1 }); });
    L.uiBox('inv_der', Lp.x + 44, dy0 - 14, Lp.w - 88, half * 27 + 10);
    purse('inv', S, R, [['gold', 'shards']], cx, Lp.y + Lp.h - 40, 0.5);
    // the bag on the sheet
    bagTabs('inv_tb', U, S);
    for (const b of U.r) if (b.id.startsWith('bag:')) slot(S, b, held(b.id) ? rest(h.bag[b.i], dr) : h.bag[b.i]);
    sortBtns('inv_', U, S);
    // skills
    KIT.ink('inv_sk', h.sp > 0 ? TXT('hud.inv.11', { sp: h.sp }) : TXT('hud.inv.12'), Rp.x + 76, Rp.y + 440, { size: 28, col: h.sp > 0 ? I.r : I.d });
    rst('reset:ab', Object.values(draft.ab || {}).some((n) => n > 0) || draft.mast > 0);
    if (h.mast) KIT.ink('inv_mst', TXT('hud.inv.mastery', { n: h.mast, pct: nf(h.mast * D.MASTERY.pct) }), Rp.x + Rp.w - 76, Rp.y + 440, { size: 22, al: 1, col: I.g });
    D.clsOf(h).abs.forEach((A, i) => { const b = U.r.find((q) => q.id === 'ab:' + A.id), r = h.ab[A.id] || 0, can = h.sp > 0 && h.lvl >= A.unlock && r < D.AB_MAX;
      plate('ab_' + i, b.x, b.y, b.w, b.h, { k: 0.4, grade: S.hover === b.id && can ? [1, 0.85, 0, 1.05] : DARK });
      icon(A.icon, b.x + 16, b.y + 22, 70, { alpha: r ? 1 : 0.3 });
      lab('ab_n' + i, A.name, b.x + 98, b.y + 46, { size: 22, fit: b.w - 110, col: C.text });
      lab('ab_r' + i, abRankLine(h, A, r), b.x + 98, b.y + 78, { size: 20, fit: b.w - 110, col: r ? C.gold : C.dim });
      const ds = abDesc(A, r, st, R), parts = ds.split(': '), forkAt = r < D.AB_MAX && D.FORKS[A.id] && D.FORK_RANKS.includes(r + 1);
      const chosen = D.FORK_RANKS.map((q) => { const n = (h.forks || {})[D.forkKey(A.id, q)]; return n >= 0 ? D.POWERS[D.FORKS[A.id][q][n]].name : ''; }).filter(Boolean).join(', ');
      // the next rank's fork shows on the card before the press (TASKS 1857), not only as «Ждёт выбора» after it
      const pend = D.forkPending(h) && D.forkPending(h).ab === A.id, fl = pend ? TXT('hud.fork.pending') : forkAt ? TXT('hud.abtip.forkAt', { r: r + 1 }) : '';
      const d0 = parts[0] + ':', d1 = parts[1] || '', whole = lw('ab_d' + i, d0, { size: 20 }) > b.w - 40, n = whole ? wrapWords(ds, b.w - 40, 20).length : 1 + wrapWords(d1, b.w - 40, 20).length;
      const Y = D.UI.abCard(b.h, n, !whole, !!(fl || chosen));
      lab('ab_c' + i, abCost(D.clsOf(h), A, r), b.x + 20, b.y + Y.cost, { size: 18, fit: b.w - 90, col: C.dim });
      if (fl && (pend || !chosen)) lab('ab_f' + i, fl, b.x + 20, b.y + Y.fork, { size: 20, col: '#ffb060' }); else if (chosen) lab('ab_f' + i, chosen, b.x + 20, b.y + Y.fork, { size: 18, fit: b.w - 40, col: C.gold });
      tipAt(b.x, b.y, b.w, b.h, ...abTip(h, A, r, st, R, !!D.forkPending(h), forkAt));
      L.solid(b.x + 20, b.y + Y.rule, b.w - 40, 1, [0.66, 0.5, 0.28], 0, 0, 0, 0.4);
      if (whole) wrapLab('ab_e' + i, ds, b.x + 20, b.y + Y.y0, b.w - 40, 20, C.text);
      else { lab('ab_d' + i, d0, b.x + 20, b.y + Y.y0, { size: 20, col: C.dim }); wrapLab('ab_e' + i, d1, b.x + 20, b.y + Y.d1, b.w - 40, 20, C.text); }
      if (can) { L.rrect(b.x + b.w - 52, b.y + b.h - 52, 32, 32, 16, [1, 0.75, 0.2], [0.8, 0.45, 0.1], 0.6 + 0.4 * Math.sin(t * 5)); KIT.sign('ab_p' + i, b.x + b.w - 36, b.y + b.h - 36, 32, true, '#2a1606'); } });
    { const s = TXT('hud.inv.drag'), fw = Rp.w - 80, q = L.labelW(0, s, { size: 26 }) > fw ? dotHalves(s, 26) : [s]; q.forEach((v, i) => KIT.ink('inv_help' + i, v, Rp.x + Rp.w / 2, Rp.y + Rp.h - 56 - (q.length - 1 - i) * 28, { size: 26, fit: fw, al: 0.5, col: I.d })); }
    closeBtn('inv_x', U, S);
    if (he) { const s = D.SLOT_NAME[he.slot], w = lw('sle', s, { size: 20 }) + 32; plate('slh', he.x + he.w / 2 - w / 2, he.y + he.h + 6, w, 36);
      lab('sle', s, he.x + he.w / 2, he.y + he.h + 25, { size: 20, al: 0.5 }); }
    // tooltip
    if (S.split) { refusal(S, Rp.x + Rp.w / 2, Rp.y + Rp.h - 130, I.r); return splitAsk(S, R); }
    if (dr) { const it = dr.from.startsWith('bag:') ? h.bag[+dr.from.split(':')[1]] : h.eq[dr.from.slice(3)]; if (it) held1(it, dr); dropChip(S, U); refusal(S, Rp.x + Rp.w / 2, Rp.y + Rp.h - 130, I.r); return; }
    refusal(S, Rp.x + Rp.w / 2, Rp.y + Rp.h - 130, I.r);
    const hb = U.r.find((q) => q.id === S.hover); if (hb) { const it = hb.id.startsWith('bag:') ? h.bag[hb.i] : hb.id.startsWith('eq:') ? h.eq[hb.slot] : null; if (it) tooltip(S, it, hb, h, null, null, [10, P.y + 8, P.x + P.w - 8, P.y + P.h - 8]); }
  }
  // ---------------- the merchant's screen ----------------
  function shop(S, R, t) {
    const h = R.hero, sh = R.shop, U = SIM.Q.shopLayout(R, S.bagTab), P = U.P, f = SIM.Q.tradeDepth(R);
    dim(0.6); KIT.panel('shop', P.x, P.y, P.w, P.h, 'leather');
    // the title on a ribbon over the shelf, as the chest's and the bag's are (TASKS 1891), the merchant's name and trade under it
    const scx = P.x + 268; KIT.banner('sh_t', scx, P.y + 12, 360, TXT('hud.shop.banner'), { h: 64, size: 32 });
    lab('sh_j', (sh.wander ? TXT('hud.shop') : TXT('hud.shop.2')) + ' · ' + (sh.wander ? TXT('hud.shop.job.w') : TXT('hud.shop.job')), scx, P.y + 98, { size: 21, al: 0.5, col: '#cdb89a' });
    purse('shop', S, R, [['gold']], P.x + P.w - 130, P.y + 60, 1);
    const price = (id, b, n, can) => { const s = String(n), w = lw(id, s, { size: 19 }) + 24; icon('it_gold', b.x + b.w / 2 - w / 2, b.y + b.h + 6, 20); lab(id, s, b.x + b.w / 2 - w / 2 + 24, b.y + b.h + 17, { size: 19, col: can ? C.gold : '#9a7a6a' }); };
    lab('sh_buy', R.town ? TXT('hud.shop.3', { p1: sh.at ? TXT('hud.shop.4', { at: sh.at }) : '' }) : sh.wander ? TXT('hud.shop.5', { floor: R.floor }) : TXT('hud.shop.6', { floor: R.floor }), P.x + 60, P.y + 132, { size: 23, col: '#cdb89a' });
    sh.goods.forEach((g, i) => { const b = U.r.find((q) => q.id === 'buy:' + i); slot(S, b, g.n ? Object.assign({}, g.it, { n: g.n }) : g.it); price('shp_b' + i, b, g.price, h.gold >= g.price); });
    lab('sh_back', TXT('hud.shop.7'), P.x + 60, P.y + 520, { size: 23, col: '#cdb89a' });
    for (let i = 0; i < D.SHOP.buyback; i++) { const b = U.r.find((q) => q.id === 'back:' + i), g = sh.back[i]; slot(S, b, g && g.it); if (g) price('shp_k' + i, b, g.price, h.gold >= g.price); }
    lab('sh_bag', TXT('hud.shop.8'), P.x + 700, P.y + 102, { size: 23, col: '#cdb89a' }); bagTabs('sh_tb', U, S);
    for (const b of U.r) { if (!b.id.startsWith('sell:')) continue; const it = h.bag[b.i]; slot(S, b, it); if (it) price('shp_s' + b.i, b, D.sellPrice(it, f), true); }
    // the merchant himself, his line for this visit
    const mx = P.x + 140, my = P.y + P.h - 40, mn = sh.wander ? 'wanderer' : 'merchant', [mw, mh] = SZ(mn), k = 2.1;
    L.sprite(mn, mx - mw * k / 2, my - mh * k, { w: mw * k, h: mh * k }); L.uiBox('sh_merch', mx - mw * k / 2, my - mh * k, mw * k, mh * k);
    const LN = sh.wander ? D.SHOP.wander.lines : D.SHOP.lines, line = '«' + LN[sh.line % LN.length] + '»', ql = lw('sh_line_m', line, { size: 22 }) > 520 ? halves(line) : [line], bw = Math.max(...ql.map((q) => lw('sh_line_m', q, { size: 22 }))) + 48;
    // the quantity window's keys take the bubble's place under it (TASKS 2117), so the merchant holds his line while it is open
    const bh = 24 + 28 * ql.length, ty = my - mh * k - 38 - bh; if (!S.split) { plate('sh_bubble', P.x + 60, ty, bw, bh); ql.forEach((q, i) => lab('sh_line' + i, q, P.x + 84, ty + 26 + i * 28, { size: 22, col: '#fff2c8' })); }
    refusal(S, P.x + 380, P.y + P.h - 114);
    if (!sh.wander) { const b = U.r.find((q) => q.id === 'talk'); KIT.button('sh_orig', b, KIT.st(S, b.id)); }
    const hw = lw('sh_help_w', TXT('hud.shop.9'), { size: 26 }); L.uiBox('sh_help_b', P.x + P.w / 2 - hw / 2 - 12, P.y + P.h + 10, hw + 24, 40, 0);
    lab('sh_help', TXT('hud.shop.9'), P.x + P.w / 2, P.y + P.h + 30, { size: 26, al: 0.5, col: '#b8a48a' });
    const Cd = U.card;
    closeBtn('sh_x', U, S);
    // the piece asked about stays on the card, at its right end clear of the sheet (TASKS 2171: the pane stood empty)
    if (S.sellAsk) { const it = h.bag[S.sellAsk.i], sb = U.r.find((q) => q.id.startsWith('sell:') && q.i === S.sellAsk.i) || Cd;
      if (it) tooltip(S, it, sb, h, [TXT('hud.shop.11', { p1: D.sellPrice(it, f) }), C.gold], [Cd.x + Cd.w, Cd.y], [Cd.x, Cd.y, Cd.x + Cd.w, Cd.bot]); return sellAsk(S, R, f); }
    if (S.split) return splitAsk(S, R);
    const hb = U.r.find((q) => q.id === S.hover), idle = () => { L.rrect(Cd.cx - SHOP_IDLE_W / 2, Cd.y, SHOP_IDLE_W, Cd.h, 10, [0.1, 0.05, 0.04], [0.07, 0.035, 0.03], 0.3); lab('sh_card0', TXT('hud.shop.card'), Cd.cx, Cd.y + Cd.h / 2, { size: 21, al: 0.5, col: '#9a8670' }); }; if (!hb) return idle();
    const g = hb.id.startsWith('buy:') ? sh.goods[hb.i] : hb.id.startsWith('back:') ? sh.back[hb.i] : null, it = g ? g.it : hb.id.startsWith('sell:') ? h.bag[hb.i] : null;
    // the details sit in a fixed pane: a floating tip would cover the next slots' prices
    if (it) tooltip(S, it, hb, h, g ? [TXT('hud.shop.10', { price: g.price }), h.gold >= g.price ? C.gold : C.red] : [TXT('hud.shop.11', { p1: D.sellPrice(it, f) }), C.gold], [Cd.cx, Cd.y, 'mid'], [Cd.x, Cd.y, Cd.x + Cd.w, Cd.bot]); else idle();
  }
  // a part of a stack on the pointer (TASKS 1988): its count by the picture, the rest left in its cell
  const rest = (it, dr) => (it && dr && dr.n ? Object.assign({}, it, { n: it.n - dr.n }) : null);
  function held1(it, dr) { icon(SIM.Q.itemIcon(it), dr.x - 34, dr.y - 34, 68); if (dr.n) chip('drg_n', String(dr.n), dr.x + 34, dr.y + 8, { right: 1, size: 20, col: '#ffe9a8' }); }
  // the count's answer to a step past its end: seconds, the shake's px and rate; the gap to its «из N»
  const SPLIT_BUMP = { t: 0.35, px: 7, hz: 42, gap: 10 };
  // how many of a stack: taken onto the pointer, sold or bought; the price for that many at the merchant
  function splitAsk(S, R) {
    const A0 = S.split, h = R.hero, [p, k] = A0.id.split(':'), g = p === 'buy' ? R.shop.goods[+k] : null, it = g ? g.it : p === 'stash' ? SIM.Q.stashOf(S).items[+k] : h.bag[+k]; if (!it) return;
    const U = D.UI.split(), A = U.A, N = U.num, keys = TXT('hud.split.keys'), ky = A.y + A.h + 40, kw = lw('sp_keys_w', keys, { size: 26 }), act = A0.act;
    dim(0.45); L.uiCover('sp_cover', Math.min(A.x, W / 2 - kw / 2 - 16), A.y, W - 2 * Math.min(A.x, W / 2 - kw / 2 - 16), ky + 22 - A.y);
    KIT.panel('sp_ask', A.x, A.y, A.w, A.h, 'torn'); slot(S, U.cell, Object.assign({}, it, { n: 1 }));
    KIT.ink('sp_q', (act === 'sell' ? TXT('hud.split.sell') : act === 'buy' ? TXT('hud.split.buy') : TXT('hud.split.take')), A.x + A.w / 2, A.y + 128, { size: 24, al: 0.5, col: KIT.INK.t, bold: true });
    // the count with its top beside it, «3 из 9» (town_game_r10 2): the top was nowhere, for a buy cut by the gold and the bag's room
    // too; a step past an end shakes the pair and reddens the top for a moment
    const bp = A0.bump && S.t - A0.bump.t < SPLIT_BUMP.t ? 1 - (S.t - A0.bump.t) / SPLIT_BUMP.t : 0, sx = bp * SPLIT_BUMP.px * Math.sin((S.t - (A0.bump ? A0.bump.t : 0)) * SPLIT_BUMP.hz);
    const ns = String(A0.n), of = TXT('hud.split.of', { n: A0.hi }), wn = lw('sp_n_w', ns, { size: 40, bold: true }), wo = lw('sp_of_w', of, { size: 22 }), nx = N.x + N.w / 2 - (wn + SPLIT_BUMP.gap + wo) / 2 + sx;
    KIT.ink('sp_n', ns, nx, N.y + N.h / 2 + 6, { size: 40, col: KIT.INK.t, bold: true });
    KIT.ink('sp_of', of, nx + wn + SPLIT_BUMP.gap, N.y + N.h / 2 + 8, { size: 22, col: bp ? KIT.INK.r : KIT.INK.d });
    if (act !== 'take') { const pr = (g ? g.price : D.sellPrice(it, SIM.Q.tradeDepth(R))) * A0.n; KIT.ink('sp_pr', TXT('hud.split.price', { n: pr }), A.x + A.w / 2, N.y + N.h + 20, { size: 22, al: 0.5, col: KIT.INK.d }); }
    const live = (id) => !((id === 'spMinus' && A0.n <= 1) || (id === 'spPlus' && A0.n >= A0.hi));
    for (const b of U.r) KIT.button('sp_' + b.id, b.id === 'spOk' ? Object.assign({}, b, { label: (act === 'sell' ? TXT('hud.split.ok.sell') : act === 'buy' ? TXT('hud.split.ok.buy') : TXT('hud.split.ok.take')) }) : b, askSt(S, U, b.id, live(b.id)));
    keysPlate('sp_keys', keys, ky, '#cdb894');
  }
  // a question on parchment, not a refusal (TASKS 1978): no red, the piece in its own gold-framed cell, drawn last over the whole shop
  function sellAsk(S, R, f) {
    const it = R.hero.bag[S.sellAsk.i]; if (!it) return;
    const U = D.UI.sellAsk(), A = U.A, Q = U.q, keys = TXT('hud.pause.keys.ask'), ky = A.y + A.h + 40, kw = lw('sa_keys_w', keys, { size: 26 }), cx = Math.min(A.x, W / 2 - kw / 2 - 12);
    dim(0.45); L.uiCover('sa_cover', cx, A.y, W - 2 * cx, ky + 20 - A.y);
    KIT.panel('sa_ask', A.x, A.y, A.w, A.h, 'torn'); slot(S, U.cell, it);
    const q = TXT('hud.shop.sellAsk', { p1: SIM.Q.itemName(it), p2: D.sellPrice(it, f) }), ql = lw('sa_q_m', q, { size: 26 }) > Q.w ? halves(q) : [q];
    ql.forEach((v, i) => KIT.ink('sa_q' + i, v, A.x + A.w / 2, Q.y + Q.h / 2 + (i - (ql.length - 1) / 2) * 34, { size: 26, fit: Q.w, al: 0.5, col: KIT.INK.t, bold: true }));
    for (const b of U.r) KIT.button('sa_' + b.id, b, askSt(S, U, b.id));
    L.uiBox('sa_keys_b', W / 2 - kw / 2 - 12, ky - 20, kw + 24, 40, 0);
    KIT.light('sa_keys', keys, W / 2, ky, { size: 26, al: 0.5, col: '#cdb894' });
  }
  // an empty gear slot shows the outline of what goes in it, its name on hover
  const SLOT_SIL = { weapon: 'it_sword', offhand: 'it_shield', helm: 'it_helm_k', armor: 'it_armor_p', gloves: 'it_gloves', boots: 'it_boots', ring: 'it_ring', amulet: 'it_amulet' };
  // tag: the item's classes written in the cell's corner (the stash, kept for a hero of any class, TASKS 1102)
  // what letting go of the held piece over this cell does: 1 swaps with what lies there (or moves in), 2 wears it, -1 is refused
  function dropKind(S, b) {
    const dr = S.drag, h = S.run && S.run.hero; if (!dr || !h || b.id === dr.from) return 0;
    const f = dr.from, fb = f.startsWith('bag:') ? h.bag[+f.slice(4)] : f.startsWith('eq:') ? h.eq[f.slice(3)] : f.startsWith('stash:') ? SIM.Q.stashOf(S).items[+f.slice(6)] : null, fits = (it, sl) => !!it && !SIM.Q.isCons(it) && D.BASES[it.b].slot === sl;
    if (dr.n) { if (b.id.startsWith('eq:')) return -1; const o = b.id.startsWith('bag:') ? h.bag[b.i] : b.id.startsWith('stash:') ? SIM.Q.stashOf(S).items[b.i] : undefined;
      return o === undefined ? 0 : !o || (fb && o.b === fb.b && o.n < D.CONSUMABLES[o.b].stack) ? 1 : -1; }
    if (b.id.startsWith('eq:')) return f.startsWith('bag:') ? (fits(fb, b.slot) ? 2 : -1) : 0;
    if (b.id.startsWith('stash:')) return 1;
    if (!b.id.startsWith('bag:')) return 0;
    if (!f.startsWith('eq:')) return 1;
    const o = h.bag[b.i]; return !o || fits(o, f.slice(3)) ? 1 : -1;
  }
  // a small plate behind a corner mark, so the mark reads as a badge and not as writing on the item's picture
  function chip(id, s, x, y, o) {
    const sz = o.size || 20, w = lw(id, s, { size: sz }) + 10, cx = o.mid ? x - w / 2 : o.right ? x - w : x;
    L.rrect(cx, y, w, sz + 6, 4, [0.1, 0.05, 0.05], [0.04, 0.02, 0.02], 0.9); L.uiBox(id + '_b', cx, y - 1, w, sz + 8, 0); lab(id, s, cx + w / 2, y + (sz + 6) / 2 + 1, { size: sz, al: 0.5, col: o.col });
  }
  // over the held piece's picture, on the cell it would swap into or be worn in
  function dropChip(S, U) {
    const b = S.drag && !S.drag.n && U.r.find((q) => q.id === S.hover); if (!b || dropKind(S, b) < 1) return;
    const h = S.run.hero, it = b.id.startsWith('bag:') ? h.bag[b.i] : b.id.startsWith('eq:') ? h.eq[b.slot] : b.id.startsWith('stash:') ? SIM.Q.stashOf(S).items[b.i] : null;
    if (it || b.id.startsWith('eq:')) chip('slt_' + b.id, (b.id.startsWith('eq:') ? TXT('hud.inv.target.wear') : TXT('hud.inv.target.swap')), b.x + b.w / 2, b.y + b.h - 26, { size: 20, col: '#ffe9a8', mid: 1 });
  }
  // an item's picture in its cell, the same inset in every cell
  const SLOT_ICON_INSET = 8, CELL_IDLE = { hover: false, press: false, focus: false, off: false };
  const slotIcon = (name, x, y, s) => icon(name, x + SLOT_ICON_INSET, y + SLOT_ICON_INSET, s - 2 * SLOT_ICON_INSET);
  const SLOT_COUNT = { size: 19, right: 8, bottom: 14 };
  const slotCount = (id, n, x, y, s) => { if (n > 1) lab(id, n, x + s - SLOT_COUNT.right, y + s - SLOT_COUNT.bottom, { size: SLOT_COUNT.size, al: 1 }); };
  function slot(S, b, it, empty, tag) {
    const hv = S.hover === b.id, col = it ? D.RARITY[it.rar].col : null, dk = hv ? dropKind(S, b) : 0, s = b.w;
    KIT.cell('sl_' + b.id, b.x, b.y, s, Object.assign(KIT.st(S, b.id), { focus: false }));
    if (it && it.rar) { if (it.rar >= 2) L.rrect(b.x + 6, b.y + 6, s - 12, s - 12, 4, col, [0, 0, 0], 0.2); edge(b.x + 4, b.y + 4, s - 8, s - 8, col, 2, 0.85); }
    // where the held piece would land: a brass frame, or a red one where it is refused
    if (dk) { const c = dk > 0 ? [1, 0.82, 0.35] : [0.95, 0.22, 0.16]; L.solid(b.x + 4, b.y + 4, s - 8, s - 8, c, 0, 0, 0, 0.2); edge(b.x - 3, b.y - 3, s + 6, s + 6, c, 3); }
    if (it) { slotIcon(SIM.Q.itemIcon(it), b.x, b.y, s);
      slotCount('sln_' + b.id, it.n, b.x, b.y, s);
      const hr = S.run && S.run.hero, cons = SIM.Q.isCons(it);
      if (tag && !cons && D.BASES[it.b].cls) chip('slc_' + b.id, D.BASES[it.b].cls.map((c) => D.CLASSES[c].name[0]).join(''), b.x + 4, b.y + s - 24, { col: '#b8aa98', size: 20 });
      if (hr && !cons && !D.wears(D.clsOf(hr).id, it.b)) { L.rrect(b.x + 4, b.y + 4, s - 8, s - 8, 4, [0.9, 0.15, 0.1], [0.4, 0.02, 0.02], 0.22); chip('slx_' + b.id, '×', b.x + s - 4, b.y + 4, { right: 1, size: 20, col: '#ff6a5a' }); }
      else if (hr && hr.lvl < D.reqLvl(it)) { L.rrect(b.x + 4, b.y + 4, s - 8, s - 8, 4, [0.9, 0.15, 0.1], [0.4, 0.02, 0.02], 0.22); chip('slr_' + b.id, String(D.reqLvl(it)), b.x + s - 4, b.y + 4, { right: 1, size: 20, col: '#ff6a5a' }); } }
    if (!it && empty) icon(SLOT_SIL[empty], b.x + 12, b.y + 12, s - 24, { grade: [0, hv ? 0.7 : 0.5, 0.6, 1], haze: hv ? [0.3, 0.26, 0.22] : [0.17, 0.15, 0.14], alpha: 0.8 });
  }
  // against the piece worn in the same slot: each stat line of the card carries its difference in brackets, a stat only the worn piece
  // gives gets a row of its own, so an "upgrade" can't quietly cost a stat
  const UP = '#8fd98a', DOWN = '#e0604f', STAT_DIFF_EPS = 0.05;
  const BASE_STAT_LINE = { atk: (v) => TXT('hud.tooltip.3', { atk: v, p2: '' }), def: (v) => TXT('hud.tooltip.5', { def: v }) };
  const signedDiff = (d) => (d > 0 ? '+' : '−') + nf(Math.abs(d));
  const diffSegs = (d, dim) => (Math.abs(d) < STAT_DIFF_EPS ? [] : [[' ' + TXT('hud.compare.diff', { p1: signedDiff(d) }), dim ? C.dim : d > 0 ? UP : DOWN]]);
  // `gap` is the stat difference, `noted` the stats whose card line already shows it; `dim` mutes a piece that can't be worn yet,
  // `compact` drops the rows of stats the new piece lacks
  function compare(S, it, slot, h, lines, o) {
    const cur = h.eq[slot], mute = (col) => (o.dim ? C.dim : col);
    // a plain piece is named by its base, «Амулет», which read as the slot's name: its rarity says it is the piece worn (TASKS 1887 ж)
    lines.push([cur ? TXT('hud.compare', { p1: SIM.Q.itemName(cur) + (cur.rar !== 4 && D.RARITY[cur.rar] ? ' · ' + D.RARITY[cur.rar].name : '') }) : TXT('hud.compare.2', { p1: D.SLOT_NAME[slot] }), C.dim, 19]);
    if (cur) lines.push(['   ' + TXT('hud.compare.lvl', { p1: it.lvl, p2: cur.lvl }), mute(it.lvl > cur.lvl ? UP : it.lvl < cur.lvl ? DOWN : C.dim), 19]);
    if (o.gap && !o.compact) {
      for (const k in BASE_STAT_LINE) if (!it[k] && Math.abs(o.gap.base[k]) >= STAT_DIFF_EPS) lines.push(['   ' + BASE_STAT_LINE[k](0), mute(DOWN), 19, diffSegs(o.gap.base[k], o.dim)]);
      for (const A of D.AFFIXES) { const d = o.gap.mods[A.k] || 0; if (o.noted.has(A.k) || Math.abs(d) < STAT_DIFF_EPS) continue;
        lines.push(['   ' + A.label.replace('+{v}', signedDiff(d)), mute(d > 0 ? UP : DOWN), 19]); }
    }
    const pw = (x) => { const U = x && D.UNIQUES[x.u]; return U ? D.POWERS[U.power].name : x && D.POWERS[x.pw] ? TXT('hud.compare.weak', { name: D.POWERS[x.pw].name }) : TXT('hud.compare.none'); };
    if (pw(it) !== pw(cur)) lines.push(['   ' + TXT('hud.compare.power', { p1: pw(cur), p2: pw(it) }), mute(C.gold), 19]);
  }
  function tooltip(S, it, b, h, deal, at, box) {
    const bx = box || [10, 10, W - 10, H - 10], cons = SIM.Q.isCons(it), B = cons ? null : D.BASES[it.b];
    const make = (compact) => { const lines = [];
      const U = !cons && D.UNIQUES[it.u], UPW = U && D.POWERS[U.power];
      const wrap = (txt, col, z) => { let ln = ''; for (const w of txt.split(' ')) { if ((ln + ' ' + w).length > 40) { lines.push([ln, col, z]); ln = w; } else ln = ln ? ln + ' ' + w : w; } if (ln) lines.push([ln, col, z]); };
      lines.push([SIM.Q.itemName(it), hex(D.RARITY[it.rar].col), 28]);
      if (!cons) { lines.push([TXT('hud.tooltip', { name: D.RARITY[it.rar].name, p2: D.SLOT_NAME[B.slot], lvl: it.lvl }), C.dim, 20]);
        const own = D.wears(D.clsOf(h).id, it.b), rq = D.reqLvl(it), worn = own && h.eq[B.slot] !== it ? h.eq[B.slot] : null;
        const gap = worn ? SIM.Q.itemStatDifference(it, worn) : null, noted = new Set(), dim = h.lvl < rq;
        const modDiff = (k) => { if (!gap || noted.has(k)) return []; noted.add(k); return diffSegs(gap.mods[k] || 0, dim); };
        if (B.cls) lines.push([TXT('hud.tooltip.cls', { p1: D.clsNames(it.b) }), own ? C.dim : '#ff6a5a', 20]);
        if (rq > 1) lines.push([TXT('hud.tooltip.2', { rq }), dim ? '#ff6a5a' : C.dim, 20]);
        const atkNote = B.spell ? TXT('hud.tooltip.4', { p1: Math.round(B.spell * 100) }) : B.pierce ? TXT('hud.tooltip.pierce') : B.shotV ? TXT('hud.tooltip.far') : '';
        for (const k in BASE_STAT_LINE) if (it[k]) lines.push([BASE_STAT_LINE[k](it[k]), C.text, 22, [...(gap ? diffSegs(gap.base[k], dim) : []), ...(k === 'atk' && atkNote ? [[atkNote, C.text]] : [])]]);
        const typed = SIM.Q.typeMods(it), mod = (m, col) => { for (const k in m) lines.push([D.AFFIXES.find((a) => a.k === k).label.replace('{v}', m[k]), col, 22, modDiff(k)]); };
        mod(typed, C.text); mod(it.mods, '#8fd98a');
        for (const e of it.ench || []) lines.push([TXT('hud.tooltip.6', { p1: D.AFFIXES.find((a) => a.k === e.k).label.replace('{v}', e.v) }), '#9cc8ff', 22, modDiff(e.k)]);
        if (UPW) { lines.push([TXT('hud.tooltip.power', { name: UPW.name }), '#ffb347', 22]); if (!compact) wrap(UPW.desc, '#ffd9a0', 19); }
        else if (D.POWERS[it.pw]) { const P = D.POWERS[it.pw]; lines.push([TXT('hud.tooltip.weak', { name: P.name }), '#ffb347', 22]);
          if (!compact) { wrap(P.desc, '#ffd9a0', 19); wrap(TXT('hud.tooltip.weak.k', { p: Math.round(D.EPIC_POWER.k * 100) }), '#c9b79c', 18); } }
        if (h.eq[B.slot] !== it && own) compare(S, it, B.slot, h, lines, { dim, compact, gap, noted });
        if (!deal) lines.push([b.id.startsWith('eq:') ? TXT('hud.tooltip.7') : !own ? TXT('hud.tooltip.cls2') : h.lvl < rq ? TXT('hud.tooltip.8', { rq }) : TXT('hud.tooltip.9'), '#8a7d6c', 18]); }
      else { lines.push([it.b === 'hp_potion' ? TXT('hud.tooltip.10') : it.b === 'mp_potion' ? TXT('hud.tooltip.11') : S.run && S.run.viaTown ? TXT('hud.tooltip.12') : TXT('hud.tooltip.13'), C.text, 20]); if (!deal) lines.push([TXT('hud.tooltip.14'), '#8a7d6c', 18]); }
      if (!cons && !compact && it.rar === 4) { const L0 = TXT.talk('legends'), lore = U && it.b === U.b ? U.lore : L0[it.b] || L0[B.slot]; if (lore) wrap(lore, '#c9b79c', 18); }
      if (deal) lines.push([deal[0], deal[1], 22]);
      return lines; };
    // a box too short for the compact card too closes its lines up (TASKS 2171: the shop's pane ran 45 px past the window)
    let lead = TIP_LEAD[0];
    const lineW = ([s, , z, segs], i) => lw('tt' + i, s, { size: z }) + (segs || []).reduce((a, [q], j) => a + lw('tt' + i + '_' + j, q, { size: z }), 0);
    const size = (lines) => [Math.max(...lines.map(lineW)) + 60, lines.reduce((a, l) => a + l[2] * lead, 0) + 56];
    let lines = make(false), [w, hh] = size(lines);
    if (hh > bx[3] - bx[1]) { lines = make(true); [w, hh] = size(lines); }
    if (hh > bx[3] - bx[1]) { lead = TIP_LEAD[1]; [w, hh] = size(lines); }
    let x = b.x + b.w + 12, y = b.y; if (x + w > bx[2]) x = b.x - w - 12; y = Math.max(bx[1], Math.min(y, bx[3] - hh));
    if (at) { x = Math.max(bx[0], Math.min(at[2] === 'mid' ? at[0] - w / 2 : at[0], bx[2] - w)); y = Math.max(bx[1], Math.min(at[1], bx[3] - hh)); }
    L.uiCover('tip', x, y, w, hh);
    plate('tip', x, y, w, hh, { k: 0.45, grade: [1, 0.5, 0, 1.05], pad: 8 });
    // the name's rarity in a rule under it
    L.solid(x + 22, y + 26 + lines[0][2] * lead, w - 44, 2, D.RARITY[it.rar].col, 0, 0, 0, 0.8);
    let yy = y + 22; lines.forEach(([s, col, z, segs], i) => { if (i === 1) yy += 10; yy += z * lead / 2; lab('tt' + i, s, x + 30, yy, { size: z, col });
      let sx = x + 30 + lw('tt' + i, s, { size: z }); (segs || []).forEach(([q, qc], j) => { lab('tt' + i + '_' + j, q, sx, yy, { size: z, col: qc }); sx += lw('tt' + i + '_' + j, q, { size: z }); });
      yy += z * lead / 2; });
  }
  const TIP_LEAD = [1.45, 1.22];
  const SHOP_IDLE_W = 460;

  // ---------------- menus ----------------
  // one backdrop behind the front screens and the end screens (TASKS 1763, 1795 б). The crypt of ref_ui_menu_b is painted with
  // its fires out (TASKS 1751), the bowls holding cold coals and the sconces empty cups, so the flames flicker and the embers rise
  // here; their places are measured on bg_crypt at 1920×1080
  const CRYPT = { bowls: [[535, 658], [1375, 658]], cups: [[768, 524], [847, 526], [1073, 526], [1152, 524]], col: [1, 0.55, 0.2] };
  // in a view taller than 16:9 the painting covers it, scaled by its height and cut at the sides; bk maps its 1920×1080 places
  // onto the frame being drawn
  const bk = () => { const k = VH / 1080; return { k, x0: (W - 1920 * k) / 2, y0: -G.oy }; };
  // cover: the sheets laid over the backdrop (the menu's leaf and the version sheet): a bowl under one has neither its fire nor its
  // glow, as they burned over the sheet's face (TASKS 1888). One point, the coals' middle, stands for the bowl: no menu or version sheet
  // cuts a bowl's fire in two at any view height from 1080 to 1248 (each is wholly under a sheet or wholly clear of it), so a box test
  // would hide none more; a sheet laid out anew past a bowl's edge needs the box
  function backdrop(t, cover = []) {
    L.solid(0, -G.oy, W, VH, [0.02, 0.015, 0.02], 0, 0, 0, 1);
    if (!window.ASSETS.bg_crypt) return;
    const { k, x0, y0 } = bk(), fl = (i) => 0.85 + 0.1 * Math.sin(t * 9.1 + i * 3.7) + 0.06 * Math.sin(t * 23.3 + i * 1.3), col = CRYPT.col;
    const bowls = CRYPT.bowls.map(([x, y], i) => [x, y, i]).filter(([x, y]) => !cover.some((r) => r && x0 + x * k >= r.x && x0 + x * k <= r.x + r.w && y0 + (y - 10) * k >= r.y && y0 + (y - 10) * k <= r.y + r.h));
    L.sprite('bg_crypt', x0, y0, { w: 1920 * k, h: 1080 * k });
    bowls.forEach(([x, y, i]) => { L.glow(x0 + x * k, y0 + (y - 40) * k, 300 * k, col, 0.2 * fl(i), 2.2); L.glow(x0 + x * k, y0 + (y - 20) * k, 110 * k, col, 0.22 * fl(i + 5), 2.6); });
    CRYPT.cups.forEach(([x, y], i) => L.glow(x0 + x * k, y0 + (y - 14) * k, 70 * k, col, 0.16 * fl(i + 2), 2.8));
    const fire = (x, y, w, hh, seed, lean, amt = 1) => G.draw(L.P.flame, { u_t: t, u_seed: seed, u_amt: amt, u_col: col }, [w * k, 0, 0, -lean * k, hh * k, 0, x0 + (x - w / 2 + lean) * k, y0 + (y - hh) * k, 1]);
    G.blend('emit');
    // a bowl of coals burns as several tongues, each its own height, lean and flicker, round a tall middle one: one drop of the
    // torch's shape at this size read as a flat yellow triangle (TASKS 1888)
    bowls.forEach(([x, y, i]) => { const sw = (j) => Math.sin(t * (1.1 + 0.37 * j) + i * 2 + j * 1.9);
      for (const [dx, w, hh, j, a] of [[-30, 46, 70, 0, 0.8], [30, 44, 64, 1, 0.8], [-14, 58, 98, 2, 0.9], [16, 54, 90, 3, 0.9], [0, 66, 128, 4, 1]])
        fire(x + dx, y, w * fl(i + j), hh * fl(i + j + 3), 11 + i * 7 + j, (dx * 0.12 + 5) * sw(j), a); });
    CRYPT.cups.forEach(([x, y], i) => fire(x, y, 18 * fl(i + 2), 34 * fl(i + 3), 21 + i, 2 * Math.sin(t * 1.7 + i)));
    G.blend('add');
    bowls.forEach(([x, y, b]) => { for (let i = 0; i < 12; i++) { const p = (t * (0.28 + 0.12 * L.rnd(i, b + 1)) + L.rnd(i, b + 7)) % 1, s = 4 * k;
      const ex = x + (L.rnd(i, b + 3) - 0.5) * 60 + Math.sin(t * 1.9 + i * 2.3) * 14 * p, ey = y - 50 - p * 300;
      L.solid(Math.round((x0 + ex * k) / 2) * 2, Math.round((y0 + ey * k) / 2) * 2, s, s, [1, 0.6 + 0.3 * (1 - p), 0.2], 0, 0, 0, 0.9 * (1 - p) * Math.min(1, p * 8)); } });
    G.blend();
  }
  // the hero and a brute facing each other across the buttons; the news frame takes the brute's place on the right; on the main
  // menu (mid) the hero stands in the crypt's arch. It is the hero of the run under «Продолжить», or of the run played last (TASKS
  // 1815: a warrior stood there over a mage's save); with neither, a fresh warrior in his starting kit. Every class is its rig
  // (TASKS 2146: the warrior was a painting, its arms and cape could not be fixed in code); the painting only if the rig throws
  // a sheet that hides the hero's place (TASKS 2159: the settings) skips him: his cape stuck out from under its edge as a red wedge.
  // Off the arch he stands on the floor before the left brazier (2159: at 340 his soles hung on the wall at y 605)
  function menuBack(t, alone, mid, S, cover, sheet) {
    backdrop(t, cover);
    const { k, x0, y0 } = bk(), [hw, hh] = SZ('hero'), hk = 3.2 * k, hx = x0 + k * ((mid ? 900 : 330) - hw * 1.6), hy = y0 + k * (mid ? 470 : 960 - hh * 3.2);
    const hcx = hx + hw * hk / 2, hcy = hy + hh * hk / 2;
    if (sheet && hcx > sheet.x && hcx < sheet.x + sheet.w && hcy > sheet.y && hcy < sheet.y + sheet.h) { if (!alone) brute(k, x0, y0); return; }
    try {
      const own = (S && ((S.saved && S.saved.hero) || (S.result && S.result.hero))) || SIM.Q.freshHero('warrior');
      SCENE.menuHero(own, SIM.Q.stats(own, (S && S.meta) || {}), t, hx + hw * hk / 2, hy + hh * hk, hk);
    } catch (e) { console.error(e); L.pre = null; G.blend(); L.sprite('hero', hx, hy, { w: hw * hk, h: hh * hk }); }
    if (!(S && (S.newAsk || S.updOpen))) L.uiBox('menu_hero', hx, hy, hw * hk, hh * hk);
    if (!alone) brute(k, x0, y0);
  }
  const brute = (k, x0, y0) => { const [bw, bh] = SZ('en_brute'); L.sprite('en_brute', x0 + 1430 * k, y0 + 330 * k, { w: bw * 2.6 * k, h: bh * 2.6 * k, flip: true, u: { grade: [0.9, 0.75, 0, 1] } }); };
  // the version's main lines (TASKS 1305), look B: a loose parchment sheet pinned with a brass nail, a red diamond a line
  // under them the small link to the whole «Что нового» (TASKS 1873), red and underlined in red when it is the one lit
  function newsFrame(F, lit) {
    const P = F.P, IP = KIT.panel('nf_p', P.x, P.y, P.w, P.h, 'torn'); KIT.knob(P.x + P.w / 2, P.y + 20, 1.2);
    KIT.heading('nf_t', TXT('hud.news.main', { v: F.v }), P.x + P.w / 2, P.y + 72, { size: 34, wing: 60, w: IP.w });
    F.rows.forEach((r, i) => { if (r.first) { if (i) KIT.rule(P.x + 60, r.y - 20, P.w - 120, 0.45); L.solid(P.x + 58, r.y - 5, 10, 10, [0.49, 0.12, 0.07], 0.7854, 5, 5); }
      KIT.ink('nf_r' + i, r.s, P.x + 82, r.y, { size: 20 }); });
    const b = F.link, cy = b.y + b.h / 2, tw = KIT.ink('mb_news', F.linkLabel, b.x + b.w / 2, cy, { size: 20, al: 0.5, col: lit ? KIT.INK.r : KIT.INK.d });
    L.solid(b.x + b.w / 2 - tw / 2, cy + 12, tw, 2, lit ? [0.49, 0.12, 0.07] : [0.35, 0.23, 0.14], 0, 0, 0, lit ? 1 : 0.7);
    L.uiBox('mb_news_b', b.x, b.y, b.w, b.h, 0);
  }
  // a test run's place says it is one (TASKS 1916): «Тест: Магмовые пещеры, этаж 3», so a saved one is found among the slots
  const runTag = (R) => (R.mode === 'campaign' ? '' : (R.test ? TXT('hud.load.test', { name: D.runOf(R.mode).name }) : D.runOf(R.mode).name) + ', ');
  const savedLine = (S) => TXT('hud.savedLine', { p1: runTag(S.saved), p2: S.saved.floor ? TXT('hud.savedLine.2', { floor: S.saved.floor }) : TXT('hud.savedLine.3'), lvl: S.saved.hero.lvl });
  // the test runs (TASKS 417): a press over a saved run asks again, as on the main menu, so the save is named here too
  function tests(S, t) {
    menuBack(t, false, false, S);
    lab('ts_t', TXT('hud.tests'), W / 2, 220, { size: 104, al: 0.5, col: C.gold, out: '#2a0d06', bold: true });
    lab('ts_s', TXT('hud.tests.2'), W / 2, 310, { size: 28, al: 0.5, col: C.dim });
    if (!S.newAsk) for (const b of D.UI.tests(!!S.saved, SIM.Q.isFull(S))) button('tb_' + b.id, b, S.hover);
    if (S.saved && !S.newAsk) lab('ts_sv', savedLine(S), W / 2, 412, { size: 22, al: 0.5, col: '#9fd08a' });
    newAsk(S);
  }
  // the class screen (TASKS 1103): a card a ready class — its portrait, name, way of playing, three abilities and starting kit
  const abCost = (Cl, A, r) => { const cd = nf(A.cd * D.abRank(A.id, Math.max(1, r)).cd); return A.mp ? TXT('hud.ab.cost', { mp: A.mp, res: Cl.resWord, cd }) : TXT('hud.ab.free', { cd }); };
  const halves = (s, min = 34) => { if (s.length < min) return [s]; const w = s.split(' '); let best = 1, d = 1e9;
    for (let i = 1; i < w.length; i++) { const k = Math.abs(w.slice(0, i).join(' ').length - w.slice(i).join(' ').length); if (k < d) { d = k; best = i; } }
    return [w.slice(0, best).join(' '), w.slice(best).join(' ')]; };
  // one lit control a screen (TASKS 1754, 1757): the keyboard's focus, which the pointer moves onto what it passes over, or the
  // pointer alone when nothing has the focus
  const litOf = (S, ids) => (ids.includes(S.focus) ? S.focus : ids.includes(S.hover) ? S.hover : '');
  // look B (TASKS 1304): the difficulty's tabs over the cards, each card a page in a leather frame, the chosen one sealed with wax
  function classes(S, t) {
    backdrop(t);
    const U = D.UI.classes(S.meta, S.qaLooks), dif = S.meta.diff || 'normal', cur = D.classesReady().includes(S.meta.cls) ? S.meta.cls : 'warrior';
    const lit = litOf(S, U.map((q) => q.id)), sl = (id) => ({ hover: lit === id, press: S.hover === id && !!S.pressWas, focus: false, off: false });
    KIT.tabs('cl_d', U.filter((b) => b.dif), 'dif:' + dif, S, { fill: true, lit });
    // the difficulty is the player's own choice (TASKS 1825), so the line tells the story instead of advising the easy one
    // what the lit or chosen difficulty changes, in the numbers the sim plays by (TASKS 1886)
    const dk = lit.startsWith('dif:') ? lit.slice(4) : dif, Dd = D.DIFF[dk] || D.DIFF.normal, pc = (v) => String(Math.round(Math.abs(v - 1) * 100));
    const dp = { dmg: pc(Dd.dmg), hp: pc(Dd.hp) };
    KIT.light('cl_dl', dk === 'easy' ? TXT('UI.classes.diff.easy', dp) : dk === 'hard' ? TXT('UI.classes.diff.hard', dp) : TXT('UI.classes.diff.normal', dp), W / 2, 126, { size: 24, fit: W - 200, al: 0.5, col: '#e6d3ac' }); L.uiBox('cl_dl_b', 100, 110, W - 200, 32, 0);
    const tip = TXT('UI.classes.hint');
    KIT.light('cl_s', tip, W / 2, 158, { size: 20, fit: W - 200, al: 0.5, col: '#cdb894' }); L.uiBox('cl_s_b', 100, 144, W - 200, 30, 0);
    for (const b of U.filter((q) => q.cls)) {
      // the lit card shows as a choice does (TASKS 1846, 1894): a lighter leather and page and a red name, no glow; while another card
      // is lit the chosen one keeps its seal and its name goes back to ink, so one name is red
      const Cl = D.CLASSES[b.cls], on = cur === b.cls, hot = lit === b.id, red = hot || (on && !U.some((q) => q.cls && q.id === lit));
      KIT.nine('leather', b.x, b.y, b.w, b.h, hot ? { u: { grade: [1.1, 1.5, 0, 1.06] } } : {}); KIT.paper(b.x + 22, b.y + 22, b.w - 44, b.h - 44, { u: hot ? { grade: [1.08, 1.17, 0, 1.04] } : undefined });
      const ix = b.x + 34, iw = b.w - 68; L.uiBox('cl_card' + b.cls, ix, b.y + 30, iw, b.h - 50, 0);
      KIT.nine('cell', b.x + (b.w - PF.classes.w) / 2, b.y + 38, PF.classes.w, PF.classes.h);
      const lk = D.lookPick(S.meta, b.cls);
      portrait(D.lookOf({ cls: b.cls, look: lk }).port, PF.classes, b.x + (b.w - PF.classes.w) / 2, b.y + 38);
      lookCells(U, b.cls, lk, sl);
      if (on) KIT.seal(b.x + b.w - 52, b.y + 52, 1.1);
      KIT.ink('cl_n' + b.cls, Cl.name, b.x + b.w / 2, b.y + 268, { size: 44, al: 0.5, col: red ? KIT.INK.r : KIT.INK.t, bold: true });
      KIT.rule(ix + 30, b.y + 296, iw - 60, 0.7);
      const sy = halves(Cl.style); sy.forEach((q, i) => KIT.ink('cl_y' + b.cls + i, q, b.x + b.w / 2, b.y + 320 + i * 25, { size: 21, fit: iw, al: 0.5, col: KIT.INK.t }));
      KIT.ink('cl_u' + b.cls, Cl.note, b.x + b.w / 2, b.y + 322 + sy.length * 25, { size: 18, fit: iw, al: 0.5, col: KIT.INK.d });
      Cl.abs.forEach((A, i) => { const y = b.y + 390 + i * 62; KIT.cell('cl_a' + b.cls + i, ix + 6, y, 56, {}); icon(A.icon, ix + 12, y + 6, 44);
        KIT.ink('cl_an' + b.cls + i, A.name, ix + 78, y + 17, { size: 22 }); KIT.ink('cl_ak' + b.cls + i, TXT('hud.inv.14', { unlock: A.unlock }) + ' · ' + abCost(Cl, A, 1), ix + 78, y + 41, { size: 18, col: KIT.INK.d }); });
      const Kt = D.kitOf(S.meta, b.cls), kb = U.find((q) => q.id === 'kit:' + b.cls);
      if (kb) KIT.button('cl_kb' + b.cls, Object.assign({ label: TXT('UI.classes.kit', { p1: Kt.name }), size: 23 }, kb), sl(kb.id));
      const kd = L.labelW(0, Kt.desc, { size: 20 }) > iw ? halves(Kt.desc) : [Kt.desc];
      kd.forEach((q, i) => KIT.ink('cl_k' + b.cls + i, q, b.x + b.w / 2, b.y + b.h - 44 - (kd.length - 1) * 11 + i * 22, { size: kd.length > 1 ? 19 : 20, fit: iw, al: 0.5, col: KIT.INK.d }));
    }
    for (const id of ['back', 'go']) { const b = U.find((q) => q.id === id); KIT.button('cl_' + id, b, sl(id), id === 'go' ? 'wax' : 'parch'); }
    nameField(S, U, t, lit, sl);
    const hb = hardBox(S, U, lit, sl);
    const keys = S.focus === 'name' ? TXT('hud.classes.keys.name') : TXT('hud.classes.keys'), ky = hb + HARD_BOX.keys, kw = lw('cl_keys_w', keys, { size: 26 }); L.uiBox('cl_keys_b', W / 2 - kw / 2 - 12, ky - 20, kw + 24, 40, 0);
    KIT.light('cl_keys', keys, W / 2, ky, { size: 26, al: 0.5, col: '#cdb894' });
  }
  // a class's three looks (TASKS 2148): a cell each, its portrait in it, the one the next hero of the class wears sealed as the chosen card is;
  // the lit one framed in the red ink of a lit name (under a portrait the cell's own lighter well hardly shows)
  const LOOK_SEAL = { in: 6, k: 0.36, lit: 3 };
  const lookCells = (U, cls, on, sl) => { for (const q of U.filter((o) => o.lcls === cls)) { const st = sl(q.id), P = D.UI.kit.portIn(PF.row, q.x, q.y, q.w, q.h);
    KIT.cell('cl_lk' + cls + q.look, q.x, q.y, q.w, st);
    L.sprite(D.lookOf({ cls, look: q.look }).port, P.x, P.y, { w: P.w, h: P.h, src: P.src, u: st.hover ? { grade: [1.08, 1.17, 0, 1.04] } : undefined });
    if (st.hover) edge(P.x - LOOK_SEAL.lit, P.y - LOOK_SEAL.lit, P.w + 2 * LOOK_SEAL.lit, P.h + 2 * LOOK_SEAL.lit, [0.49, 0.12, 0.07], LOOK_SEAL.lit);
    if (q.look === on) KIT.seal(q.x + q.w - LOOK_SEAL.in, q.y + LOOK_SEAL.in, LOOK_SEAL.k); } };
  // the hero's name (TASKS 1879): a parchment strip lit like a choice while it is lit or typed into, the name in ink with a blinking
  // stroke after it while it takes the keyboard; the die beside it is the parchment button with a bone die drawn on it
  function nameField(S, U, t, lit, sl) {
    const b = U.find((q) => q.id === 'name'), d = U.find((q) => q.id === 'dice'), on = S.focus === 'name', hot = on || lit === 'name';
    KIT.nine('btn', b.x, b.y, b.w, b.h, { u: { grade: hot ? [1.06, 1.16, 0, 1.04] : [1, 1, 0, 1] } });
    const cy = b.y + b.h / 2, lx = b.x + 28, lwid = KIT.ink('cl_nm_l', TXT('UI.classes.name'), lx, cy, { size: 22, col: KIT.INK.d });
    const nx = lx + lwid + 18, nm = S.pendName || '', tw = nm ? KIT.ink('cl_nm', nm, nx, cy, { size: 30, fit: b.x + b.w - 40 - nx, col: hot ? KIT.INK.r : KIT.INK.t, bold: true }) : 0;
    if (on && (t * 1.6) % 1 < 0.6) L.solid(nx + tw + 3, cy - 15, 3, 30, [0.49, 0.12, 0.07]);
    L.uiBox('cl_nm_b', b.x, b.y, b.w, b.h, 0);
    KIT.button('cl_dice', Object.assign({}, d, { label: '' }), sl('dice'), 'parch');
    const cx = d.x + d.w / 2, cy2 = d.y + d.h / 2, r = 0.22, c = Math.cos(r), sn = Math.sin(r), ink = lit === 'dice' ? [0.49, 0.12, 0.07] : [0.17, 0.10, 0.06];
    L.solid(cx - 19, cy2 - 19, 38, 38, ink, r, 19, 19); L.solid(cx - 16, cy2 - 16, 32, 32, [0.93, 0.87, 0.74], r, 16, 16);
    for (const [px, py] of [[-8, -8], [8, -8], [0, 0], [-8, 8], [8, 8]]) { const qx = cx + px * c - py * sn, qy = cy2 + px * sn + py * c; L.solid(qx - 3, qy - 3, 6, 6, ink, r, 3, 3); }
    L.uiBox('cl_dice_b', d.x, d.y, d.w, d.h, 0);
  }
  // the hardcore checkbox under the name (TASKS 2108): the settings' checkbox and its name, lit as they are there, and what the mode
  // means always beside it, in two lines on a dark plate (2159: bare on the bricks with 1 px between them it read as one smudge), so the
  // choice is never made blind
  const HARD_BOX = { s: 36, pad: 14, gap: 24, size: 26, note: 19, lead: 25, plate: 14, keys: 30 };
  // the normal mode's line over the hardcore's (TASKS 2127), so a player who leaves the box empty knows what a death costs him; each
  // on one line out to the cards' right edge, or with the kits' row the keys' line under them sat on the screen's bottom edge
  const hardNote = () => [TXT('UI.classes.normal.note', { pct: Math.round(D.BAL.deathXpLoss * 100) }), TXT('UI.classes.hard.note')];
  function hardBox(S, U, lit, sl) {
    const b = U.find((q) => q.id === 'hard'), H = HARD_BOX, hot = lit === 'hard', cy = b.y + b.h / 2;
    KIT.check('cl_hard_c', b.x, cy - H.s / 2, D.deathPick(S.meta) === 'hard', sl('hard'), H.s);
    const nw = KIT.light('cl_hard_n', D.DEATH_MODES.hard.name, b.x + H.s + H.pad, cy, { size: H.size, col: hot ? '#ffe7a3' : '#e6d3ac' }), nx = b.x + H.s + H.pad + nw + H.gap;
    const nl = hardNote(), fw = D.classesRight(U) - nx, ph = nl.length * H.lead + H.plate;
    plate('cl_hard_p', nx - H.plate, cy - ph / 2, fw + H.plate, ph, { a: 0.85 });
    nl.forEach((q, i) => KIT.light('cl_hard_d' + i, q, nx, cy + (i - (nl.length - 1) / 2) * H.lead, { size: H.note, fit: fw - H.plate, col: '#cdb894' }));
    const top = Math.min(b.y, cy - ph / 2), bot = Math.max(b.y + b.h, cy + ph / 2);
    L.uiBox('cl_hard_b', b.x, top, nx + fw - b.x, bot - top, 0);
    return bot;
  }
  // the settings (TASKS 1302), look B: a wide parchment sheet in a leather board (1876) over the menu's backdrop, or over the dimmed run when opened from the pause
  function settings(S, t) {
    const U = D.UI.settings();
    if (S.run && S.setFrom === 'pause') dim(0.6); else menuBack(t, false, false, undefined, undefined, U.B);
    const B = KIT.book('st_book', U.B.x, U.B.y, U.B.w, U.B.h, { spine: false }), P = { x: U.B.x + 22, y: U.B.y + 22, w: U.B.w - 44, h: U.B.h - 44 };
    KIT.corners({ x: P.x + 18, y: P.y + 18, w: P.w - 36, h: P.h - 36 }, 0.7);
    KIT.heading('st_t', TXT('hud.settings'), W / 2, U.B.y + 120, { size: 60, wing: 120 });
    for (const q of U.rows) { const r = U.r.find((o) => o.id === q.id), last = q === U.rows[U.rows.length - 1], st = KIT.st(S, q.id), i = q.stops.indexOf(S.meta[q.key] ?? q.def), v = q.stops[i < 0 ? q.stops.indexOf(q.def) : i];
      const tw = KIT.ink('st_n_' + q.id, q.name(), B.L.x + 20, q.y, { size: 36, col: st.hover || st.focus ? KIT.INK.r : KIT.INK.t });
      KIT.leader(B.L.x + 20 + tw + 20, r.x - 60, q.y + 8);
      if (q.check) KIT.check('st_c_' + q.id, r.x + 16, q.y - 18, !!v, st);
      else KIT.slider('st_s_' + q.id, r.x + 20, q.y, r.w - 40, q.stops.indexOf(v) / (q.stops.length - 1), Object.assign(st, { press: S.drag === q.id }), { ticks: q.stops.length, value: q.fmt(v), ends: q.ends ? q.ends() : [q.fmt(q.stops[0]), q.fmt(q.stops[q.stops.length - 1])] });
      if (!last) KIT.rule(B.all.x, q.y + 50, B.all.w, 0.7); }
    const back = U.r.find((o) => o.id === 'back'); KIT.button('st_back', back, KIT.st(S, 'back'));
    const ky = back.y + back.h + 40, kw = lw('st_keys_w', TXT('hud.settings.keys'), { size: 26 }); L.uiBox('st_keys_b', W / 2 - kw / 2 - 12, ky - 20, kw + 24, 40, 0);
    KIT.light('st_keys', TXT('hud.settings.keys'), W / 2, ky, { size: 26, al: 0.5, col: '#cdb894' });
  }
  const statName = { runs: () => TXT('hud.stats.runs'), wins: () => TXT('hud.stats.wins'), deaths: () => TXT('hud.stats.deaths'), kills: () => TXT('hud.stats.kills'), elites: () => TXT('hud.stats.elites'),
    bosses: () => TXT('hud.stats.bosses'), shards: () => TXT('hud.stats.shards'), best: () => TXT('hud.stats.best'), time: () => TXT('hud.stats.time') };
  const grp = (n) => String(Math.floor(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  const hrs = (s) => { const m = Math.floor((s || 0) / 60); return m >= 60 ? TXT('hud.stats.hm', { h: grp(Math.floor(m / 60)), m: m % 60 }) : TXT('hud.stats.m', { m }); };
  // the statistics (TASKS 1309), look B: the counters on the left page with dotted leaders, the class tabs, the runs by class as
  // inked bars and the shards in hand on the right. A counter younger than the player's history is marked and footnoted
  function stats(S, t) {
    backdrop(t);
    const U = D.UI.stats(), B = KIT.book('sa_book', U.B.x, U.B.y, U.B.w, U.B.h), P = { x: U.B.x + 22, y: U.B.y + 22, w: U.B.w - 44, h: U.B.h - 44 };
    KIT.corners({ x: P.x + 18, y: P.y + 18, w: P.w - 36, h: P.h - 36 }, 0.7);
    const T = S.meta.stats || { from: S.meta.runs || 0, all: {}, cls: {} }, tab = U.tabs.includes(S.statTab) ? S.statTab : 'all', C = tab === 'all' ? T.all : T.cls[tab] || {};
    const full = { runs: S.meta.runs || 0, wins: S.meta.wins || 0, best: S.meta.best || 0 }, late = T.from > 0;
    const lx = B.L.x + 10, rx = B.L.x + B.L.w - 6;
    KIT.heading('sa_t', TXT('hud.stats'), B.L.x + B.L.w / 2, U.B.y + 130, { size: 56, wing: 90 });
    let marked = 0;
    for (const q of U.rows) { const own = tab === 'all' && q.k in full, v = own ? full[q.k] : C[q.k] || 0, mark = late && !own; marked += mark;
      const s = q.k === 'time' ? hrs(v) : q.k === 'best' ? (v ? TXT('hud.stats.floor', { n: v }) : TXT('hud.stats.none')) : grp(v);
      const tw = KIT.ink('sa_n_' + q.k, statName[q.k](), lx, q.y, { size: 32 }), vw = KIT.ink('sa_v_' + q.k, s, rx, q.y, { size: 32, al: 1, col: KIT.INK.r });
      if (mark) KIT.ink('sa_m_' + q.k, '*', lx + tw + 4, q.y - 10, { size: 26, col: KIT.INK.r });
      KIT.leader(lx + tw + (mark ? 30 : 18), rx - vw - 14, q.y + 8); KIT.rule(B.L.x, q.y + 32, B.L.w, 0.55); }
    if (marked) halves(TXT('hud.stats.late', { n: T.from + 1 })).forEach((s, i) => KIT.ink('sa_late' + i, s, lx, U.rows[U.rows.length - 1].y + 62 + i * 24, { size: 21, fit: B.L.w - 20, col: KIT.INK.d }));
    KIT.tabs('sa_tb', U.r.filter((b) => b.tab), 'tab:' + tab, S);
    const G0 = U.chart, ids = U.tabs.filter((c) => c !== 'all'), runs = ids.map((c) => (T.cls[c] || {}).runs || 0), top = Math.max(1, ...runs);
    KIT.rule(B.R.x, U.B.y + 182, B.R.w, 0.7);
    KIT.ink('sa_ct', TXT('hud.stats.chart'), B.R.x + B.R.w / 2, G0.y - 46, { size: 26, al: 0.5, col: KIT.INK.d });
    const ink = [0.17, 0.10, 0.06], red = [0.49, 0.12, 0.07];
    L.solid(G0.x, G0.y, 3, G0.h, ink); L.solid(G0.x, G0.y + G0.h - 3, G0.w, 3, ink);
    if (!runs.some((n) => n)) KIT.ink('sa_ce', TXT('hud.stats.chart.none'), G0.x + G0.w / 2, G0.y + G0.h / 2, { size: 24, al: 0.5, col: KIT.INK.d });
    const bw = Math.min(110, G0.w / ids.length - 50);
    ids.forEach((c, i) => { const cx = G0.x + 20 + (G0.w - 20) * (i + 0.5) / ids.length, h = runs[i] ? Math.max(6, (G0.h - 40) * runs[i] / top) : 0, on = tab === 'all' || tab === c, col = on ? (tab === c ? red : ink) : [0.45, 0.36, 0.27];
      if (h) { L.solid(cx - bw / 2, G0.y + G0.h - 3 - h, bw, h, col, 0, 0, 0, on ? 0.22 : 0.12); for (let yy = G0.y + G0.h - 3 - h; yy < G0.y + G0.h - 3; yy += 10) L.solid(cx - bw / 2, yy, bw, 2, col, 0, 0, 0, on ? 0.6 : 0.3);
        for (const [a, b2, w2, h2] of [[0, 0, bw, 3], [0, 0, 3, h], [bw - 3, 0, 3, h]]) L.solid(cx - bw / 2 + a, G0.y + G0.h - 3 - h + b2, w2, h2, col, 0, 0, 0, on ? 1 : 0.5);
        KIT.ink('sa_cv' + c, grp(runs[i]), cx, G0.y + G0.h - h - 22, { size: 22, al: 0.5, col: on ? KIT.INK.t : KIT.INK.off }); }
      KIT.ink('sa_cn' + c, D.CLASSES[c].name, cx, G0.y + G0.h + 26, { size: 24, al: 0.5, col: tab === c ? KIT.INK.r : on ? KIT.INK.t : KIT.INK.off }); });
    KIT.rule(B.R.x, G0.y + G0.h + 50, B.R.w, 0.7);
    const sy = G0.y + G0.h + 96, sh = TXT('hud.stats.hand', { n: grp(S.meta.shards || 0) }), shw = lw('sa_hw', sh, { size: 28 }) + 56;
    icon(D.UI.purse.icons.shards, B.R.x + B.R.w / 2 - shw / 2, sy - 22, 44); KIT.ink('sa_hand', sh, B.R.x + B.R.w / 2 - shw / 2 + 56, sy, { size: 28 });
    if (S.meta.bestEndless) KIT.ink('sa_end', TXT('hud.stats.endless', { n: S.meta.bestEndless }), B.R.x + B.R.w / 2, sy + 44, { size: 22, al: 0.5, col: KIT.INK.d });
    // the modes' own counters and records (TASKS 2104), each under the other
    D.DEATH_ORDER.forEach((k, i) => { const M = (T.mode || {})[k] || {}; KIT.ink('sa_md' + k, TXT('hud.stats.mode', { name: D.DEATH_MODES[k].name, w: grp(M.wins || 0), d: grp(M.deaths || 0), b: M.best || 0 }), B.R.x + B.R.w / 2, sy + (S.meta.bestEndless ? 76 : 44) + i * 28, { size: 22, al: 0.5, fit: U.modeW, col: KIT.INK.d }); });
    const back = U.r.find((o) => o.id === 'back'); KIT.button('sa_back', back, KIT.st(S, 'back'));
    const ky = U.B.y + U.B.h + 36, kw = lw('sa_keys_w', TXT('hud.stats.keys'), { size: 26 }); L.uiBox('sa_keys_b', W / 2 - kw / 2 - 12, ky - 20, kw + 24, 40, 0);
    KIT.light('sa_keys', TXT('hud.stats.keys'), W / 2, ky, { size: 26, al: 0.5, col: '#cdb894' });
  }
  const stamp = (ms) => { if (!ms) return TXT('hud.load.nodate'); const d = D.dateOf(ms), p2 = (n) => String(n).padStart(2, '0'); return TXT('hud.load.date', { d: p2(d.d), m: p2(d.m), y: d.y, h: p2(d.h), mi: p2(d.mi) }); };
  const whereOf = (R) => runTag(R) + (R.floor ? TXT('hud.load.floor', { n: R.floor }) : TXT('hud.load.town'));
  // the saved games (TASKS 1311), look B: the slots as parchment strips down the left page (portrait, class, level, place, date,
  // time in play), the chosen slot's page on the right; the delete question on a torn sheet over the right page's buttons
  function load(S, t) {
    backdrop(t);
    const U = D.UI.load(), B = KIT.book('ld_book', U.B.x, U.B.y, U.B.w, U.B.h), ask = S.delAsk !== undefined, sel = Math.max(0, Math.min(D.SAVE_SLOTS - 1, S.loadSel | 0)), q = ask ? {} : S;
    KIT.corners({ x: U.B.x + 40, y: U.B.y + 40, w: U.B.w - 80, h: U.B.h - 80 }, 0.6);
    KIT.banner('ld_t', W / 2, U.B.y - 30, 620, TXT('hud.load'), { h: 96, size: 44 });
    // the chosen slot keeps the seal; the focus (or the pointer) also lights its row, as the focus on the list always sits on the
    // chosen slot and the seal alone did not tell the list from the buttons (TASKS 1856). Lit as a choice is, no glow (TASKS 1894):
    // a lighter strip and a red name, one row lit (the focus, else the pointer's), the chosen one's name back to ink while another is
    const litRow = litOf(q, U.rows.map((r) => r.id));
    for (const r of U.rows) { const R = SIM.Q.slotRun(S, r.i), on = r.i === sel, lit = r.id === litRow, red = lit || (on && !litRow);
      KIT.nine('btn', r.x, r.y, r.w, r.h, { u: { grade: lit ? [1.06, 1.16, 0, 1.04] : on ? [1.03, 1.06, 0, 1.03] : R ? [1, 1, 0, 1] : [0.9, 0.8, 0, 0.97] } });
      if (on) KIT.seal(r.x + 6, r.y + r.h / 2, 0.9);
      L.uiBox('ld_r' + r.i, r.x + 24, r.y + 8, r.w - 48, r.h - 16, 0);
      const cx = r.x + 40, cs = r.h - 26; KIT.nine('cell', cx, r.y + 13, cs, cs);
      if (!R) { KIT.ink('ld_e' + r.i, TXT('hud.load.empty'), cx + cs + 24, r.y + r.h / 2, { size: 28, col: KIT.INK.off }); continue; }
      portrait(portraitOf(R.hero), PF.row, cx, r.y + 13, cs, cs);
      const nx = cx + cs + 20, rr = r.x + r.w - 54, lv = TXT('hud.load.lvl', { n: R.hero.lvl }), wh = whereOf(R), dt = stamp(R.at), tm = hrs(R.play);
      KIT.ink('ld_n' + r.i, D.heroName(R.hero), nx, r.y + 30, { size: 30, fit: rr - nx - 110, col: red ? KIT.INK.r : KIT.INK.t, bold: true });
      KIT.ink('ld_l' + r.i, lv, rr, r.y + 32, { size: 24, al: 1 });
      KIT.ink('ld_w' + r.i, R.hero.name ? TXT('hud.load.who', { cls: D.clsOf(R.hero).name, where: wh }) : wh, nx, r.y + 58, { size: 22, fit: rr - nx });
      KIT.ink('ld_d' + r.i, dt, nx, r.y + 83, { size: 20, col: KIT.INK.d });
      KIT.ink('ld_p' + r.i, tm, rr, r.y + 83, { size: 20, fit: (rr - nx) / 2 - 10, al: 1, col: KIT.INK.d }); }
    const R = SIM.Q.slotRun(S, sel), px = B.R.x, pw = B.R.w, mx = px + pw / 2;
    if (R) { const Cl = D.clsOf(R.hero); KIT.nine('cell', mx - PF.load.w / 2, U.B.y + 120, PF.load.w, PF.load.h); portrait(portraitOf(R.hero), PF.load, mx - PF.load.w / 2, U.B.y + 120);
      KIT.ink('ld_dn', D.heroName(R.hero), mx, U.B.y + 346, { size: 44, fit: pw - 60, al: 0.5, col: KIT.INK.r, bold: true }); KIT.rule(px + 60, U.B.y + 378, pw - 120, 0.7);
      // a test's place is its test and floor (TASKS 2003): with the floor's own name after them the row ran out of room
      const lines = [[TXT('hud.load.d.cls'), Cl.name], [TXT('hud.load.d.lvl'), String(R.hero.lvl)], [TXT('hud.load.d.where'), R.test ? whereOf(R) : D.placeName(R.floor, R.mode, R.seed, R.campaignWon ? D.RUNS.campaign.floors + 1 : 1, R.map)], [TXT('hud.load.d.diff'), (D.DIFF[R.diff] || D.DIFF.normal).name],
        [TXT('hud.load.d.time'), hrs(R.play)], [TXT('hud.load.d.saved'), stamp(R.at)]];
      lines.forEach(([k, v], i) => { const y = U.B.y + 412 + i * 36, tw = KIT.ink('ld_dk' + i, k, px + 40, y, { size: 24, col: KIT.INK.d }), vw = KIT.ink('ld_dv' + i, v, px + pw - 40, y, { size: 24, fit: pw - 120 - tw, al: 1 }); KIT.leader(px + 40 + tw + 14, px + pw - 40 - vw - 10, y + 6); }); }
    else { KIT.ink('ld_none', TXT('hud.load.none'), mx, U.B.y + 300, { size: 30, al: 0.5, col: KIT.INK.d }); const s = TXT('hud.load.none.2'); halves(s).forEach((v, i) => KIT.ink('ld_none2' + i, v, mx, U.B.y + 350 + i * 30, { size: 22, fit: pw - 60, al: 0.5, col: KIT.INK.d })); }
    for (const b of U.btn) { if (b.id !== 'back' && (!R || ask)) continue; KIT.button('ld_' + b.id, b, KIT.st(q, b.id), b.id === 'go' ? 'wax' : 'parch'); }
    if (ask) { const A = U.ask, P = KIT.panel('ld_ask', A.x, A.y, A.w, A.h, 'torn'); KIT.seal(A.x + A.w / 2, A.y + 16, 0.9);
      KIT.ink('ld_ask_q', TXT('hud.load.ask'), A.x + A.w / 2, A.y + 76, { size: 32, al: 0.5, col: KIT.INK.r });
      const AR = SIM.Q.slotRun(S, S.delAsk), s = AR ? TXT('hud.load.ask.who', { name: D.heroName(AR.hero), n: AR.hero.lvl, where: whereOf(AR) }) : '';
      KIT.ink('ld_ask_w', s, A.x + A.w / 2, A.y + 116, { size: 22, fit: P.w - 40, al: 0.5, col: KIT.INK.d });
      for (const b of U.yes) KIT.button('ld_' + b.id, b, askSt(S, { r: U.yes }, b.id)); }
    const keys = ask ? TXT('hud.load.keys.ask') : TXT('hud.load.keys'), ky = H - 26, kw = lw('ld_keys_w', keys, { size: 26 }); L.uiBox('ld_keys_b', W / 2 - kw / 2 - 12, ky - 20, kw + 24, 40, 0);
    KIT.light('ld_keys', keys, W / 2, ky, { size: 26, al: 0.5, col: '#cdb894' });
  }
  // the main menu (TASKS 1301): the item sheet pinned in the bottom-left corner, of the version sheet's paper (TASKS 1983); the item Enter or a click would press carries the
  // wax seal and a red rule under it, and it alone is red (TASKS 1754)
  function menu(S, t) {
    const F = D.UI.newsFrame(S.qaNewsMain || (D.CHANGES[0] || {}).main), full = SIM.Q.isFull(S);
    menuBack(t, !!F, true, S, [D.UI.menuSheet(!!S.saved, undefined, !!S.canQuit, S.upd).P, F && F.P]);
    const ty = (y) => Math.round((bk().y0 + y * bk().k) / 2) * 2;
    lab('m_t', TXT('hud.menu'), W / 2, ty(150), { size: 104, al: 0.5, col: C.gold, out: '#2a0d06', bold: true });
    lab('m_sb', TXT('hud.menu.sub'), W / 2, ty(230), { size: 44, al: 0.5, col: '#e8c890', out: '#2a0d06' });
    lab('m_s', TXT('hud.menu.2', D.campaignLen()), W / 2, ty(282), { size: 28, al: 0.5, col: C.dim });
    const bs = D.UI.menu(!!S.saved, S.meta.diff, S.meta.zoom, full, !!S.canQuit, S.upd), M = D.UI.menuSheet(!!S.saved, undefined, !!S.canQuit, S.upd), P = M.P, items = bs.filter((b) => !b.link);
    const lit = litOf(S, bs.map((b) => b.id)), cur = lit ? (items.some((b) => b.id === lit) ? lit : '') : items[0].id;
    if (F) newsFrame(F, lit === 'news');
    KIT.part('ui_b_strap_ring', [32, 47], P.x + P.w - 112, P.y + P.h - 34);
    const IP = KIT.panel('m_sheet', P.x, P.y, P.w, P.h, 'torn'); KIT.strap(P.x + P.w / 2, P.y + 22);
    KIT.corners({ x: IP.x + 8, y: IP.y + 8, w: IP.w - 16, h: IP.h - 16 }, 0.45);
    for (const y of M.rules) KIT.rule(P.x + 70, y, P.w - 140, 0.75);
    for (const b of items) { const lx = b.x + 46, ly = b.y + 30, maxW = b.x + b.w - lx - 6;
      const tw = KIT.ink('mb_' + b.id, b.label, lx, ly, { size: 32, fit: maxW, col: b.id === cur ? KIT.INK.r : KIT.INK.t });
      if (b.id === cur) { KIT.seal(b.x + 16, ly, 0.5); L.solid(lx, ly + 20, tw, 3, [0.49, 0.12, 0.07]); }
      if (b.id === 'continue' && S.saved) { const R = S.saved, s0 = TXT('hud.menu.saved', { p1: runTag(R), p2: R.floor ? TXT('hud.savedLine.2', { floor: R.floor }) : TXT('hud.savedLine.3'), lvl: R.hero.lvl }), s1 = s0[0].toUpperCase() + s0.slice(1);
        KIT.ink('mb_sv', s1, lx, ly + 40, { size: 18, fit: maxW, col: KIT.INK.d }); }
      // the update's mark (TASKS 1870): a red diamond and a small red line, as quiet as the saved run's line above
      const um = b.id === 'update' && D.updMark(S.upd); if (um) { L.solid(lx + 1, ly + 37, 8, 8, [0.62, 0.16, 0.09], 0.7854, 4, 4); KIT.ink('mb_upd', um, lx + 18, ly + 40, { size: 18, fit: maxW - 18, col: KIT.INK.r }); }
      L.uiBox('mb_' + b.id + '_b', b.x, b.y, b.w, b.h, 0); }
    // «Сохранить и выйти» answers on the menu it lands on (TASKS 1863 б)
    const sa = S.t - (S.savedT ?? -1e9); if (S.saved && sa < 3) { const s = TXT('hud.menu.savedNote'), al = 1 - L.SS(2.4, 3, sa), w = lw('m_svn', s, { size: 26 }) + 56;
      plate('m_svn_box', W / 2 - w / 2, 318, w, 54, { a: 0.92 * al }); lab('m_svn', s, W / 2, 345, { size: 26, al: 0.5, col: '#9fd08a', a: al }); }
    newAsk(S); updWin(S);
  }
  // the update's window (TASKS 1870): a torn sheet in the middle of the menu, its lines by the state, the download's bar, its buttons
  // a line wider than its box loses whole words to «…», where the label's own fit would cut the last word in half
  const wordFit = (id, s, w, size) => { if (lw(id + '_m', s, { size }) <= w) return s; const t = s.replace(/…$/, '').split(' ');
    while (t.length > 1) { t.pop(); const c = t.join(' ').replace(/[,;:.\s-]+$/, '') + '…'; if (lw(id + '_m', c, { size }) <= w) return c; } return s; };
  function updWin(S) {
    if (!S.updOpen) return;
    const U = D.UI.upd(S.upd), A = U.A, I = KIT.INK; dim(0.5); KIT.panel('up_win', A.x, A.y, A.w, A.h, 'torn'); KIT.seal(A.x + A.w / 2, A.y + 16, 0.9);
    KIT.heading('up_t', TXT('hud.upd'), A.x + A.w / 2, A.y + 74, { size: 44, wing: 60 });
    const dot = (x, y) => L.solid(x - 4, y - 4, 8, 8, [0.49, 0.12, 0.07], 0.7854, 4, 4);
    U.rows.forEach((r, i) => { const id = 'up_r' + i;
      if (r.k === 'note') { if (r.first) dot(A.x + 92, r.y); KIT.ink(id, wordFit(id, r.s, A.w - 180, 22), A.x + 108, r.y, { size: 22, fit: A.w - 180 }); }
      else if (r.k === 'head') KIT.ink(id, r.s, A.x + 80, r.y, { size: 24, col: I.r });
      else if (r.k === 'ver') KIT.ink(id, r.s, A.x + 92, r.y, { size: 22, col: I.t, bold: true });
      else if (r.k === 'more') KIT.ink(id, wordFit(id, r.s, A.w - 180, 20), A.x + 92, r.y, { size: 20, fit: A.w - 180, col: I.d });
      else KIT.ink(id, r.s, A.x + A.w / 2, r.y, { size: r.k === 'dim' ? 22 : 28, al: 0.5, fit: A.w - 120, col: r.k === 'dim' ? I.d : I.t }); });
    if (U.bar) { const B = U.bar; L.rrect(B.x - 2, B.y - 2, B.w + 4, B.h + 4, 6, [0.42, 0.27, 0.15]); L.rrect(B.x, B.y, B.w, B.h, 5, [0.86, 0.76, 0.58]);
      if (B.pct > 0) L.rrect(B.x + 3, B.y + 3, Math.max(8, (B.w - 6) * B.pct / 100), B.h - 6, 3, [0.62, 0.16, 0.09], [0.42, 0.09, 0.05]);
      KIT.ink('up_pct', B.pct + ' %', B.x + B.w + 14, B.y + B.h / 2, { size: 22, col: I.d }); }
    const lit = litOf(S, U.r.map((b) => b.id)) || U.r[0].id;
    for (const b of U.r) KIT.button('up_' + b.id, b, Object.assign(KIT.st(S, b.id), { hover: lit === b.id, focus: false }));
    const keys = TXT('hud.upd.keys'), ky = A.y + A.h + 40, kw = lw('up_keys_w', keys, { size: 26 }); L.uiBox('up_keys_b', W / 2 - kw / 2 - 12, ky - 20, kw + 24, 40, 0);
    KIT.light('up_keys', keys, W / 2, ky, { size: 26, al: 0.5, col: '#cdb894' });
  }
  // a new run over five taken slots asks first and names the run it will take the place of (TASKS 1785)
  function newAsk(S) {
    if (!S.newAsk) return;
    const U = D.UI.newAsk(), A = U.A, R = SIM.Q.slotRun(S, SIM.Q.oldestSlot(S)); dim(0.5); const P = KIT.panel('na_ask', A.x, A.y, A.w, A.h, 'torn'); KIT.seal(A.x + A.w / 2, A.y + 16, 0.9);
    KIT.ink('na_ask_q', TXT('hud.menu.ask'), A.x + A.w / 2, A.y + 80, { size: 32, al: 0.5, col: KIT.INK.r });
    halves(TXT('hud.menu.ask.who')).forEach((v, i) => KIT.ink('na_ask_w' + i, v, A.x + A.w / 2, A.y + 124 + i * 30, { size: 22, fit: P.w - 60, al: 0.5, col: KIT.INK.d }));
    if (R) { const run = TXT('hud.menu.ask.run', { name: D.heroName(R.hero), where: whereOf(R) }), o = { size: 26, bold: true }, rl = lw('na_ask_m', run, o) > P.w - 60 ? halves(run, 0) : [run];
      rl.forEach((v, i) => KIT.ink('na_ask_r' + i, v, A.x + A.w / 2, A.y + 198 + i * 32, Object.assign({ fit: P.w - 60, al: 0.5, col: KIT.INK.t }, o)));
      KIT.ink('na_ask_d', stamp(R.at), A.x + A.w / 2, A.y + 234 + (rl.length - 1) * 32, { size: 22, al: 0.5, col: KIT.INK.d }); }
    for (const b of U.r) KIT.button('na_' + b.id, b, askSt(S, U, b.id));
    // the keys right under the question's sheet, as the gate's are under its window (TASKS 1887 л), not 280 px below over the panel
    const keys = TXT('hud.pause.keys.ask'), ky = A.y + A.h + 40, kw = lw('na_keys_w', keys, { size: 26 }); L.uiBox('na_keys_b', W / 2 - kw / 2 - 12, ky - 20, kw + 24, 40, 0);
    KIT.light('na_keys', keys, W / 2, ky, { size: 26, al: 0.5, col: '#cdb894' });
  }
  // «Что нового» (TASKS 1038): the changelog's rows from the sim's scroll, a version with its date, its sections, the points
  // «Что нового» (TASKS 1750), look B: the whole changelog on one loose parchment sheet, as the version's frame in the menu is, a red
  // diamond a change, the scroll an ink rule with a red thumb
  function news(S, t) {
    backdrop(t);
    const N = D.UI.news(S.newsTop, S.newsOpen), P = N.P, V = N.view, I = KIT.INK;
    KIT.panel('nw_p', P.x, P.y, P.w, P.h, 'torn'); KIT.knob(P.x + P.w / 2, P.y + 22, 1.2);
    KIT.heading('nw_t', TXT('hud.news'), P.x + P.w / 2, P.y + 80, { size: 56, wing: 80 });
    const dot = (x, y, s) => L.solid(x - s / 2, y - s / 2, s, s, [0.49, 0.12, 0.07], 0.7854, s / 2, s / 2);
    // a header's fold mark (TASKS 1971): a minus over an unfolded version, a plus over a folded one
    const fold = (x, y, open) => { L.solid(x - 9, y - 2, 18, 4, [0.62, 0.16, 0.09]); if (!open) L.solid(x - 2, y - 9, 4, 18, [0.62, 0.16, 0.09]); };
    N.rows.forEach((r, i) => { const id = 'nw_r' + i;
      if (r.k === 'ver') { const hot = S.hover === 'ver:' + r.v; fold(V.x + 14, r.y + 36, r.open);
        const vw = KIT.ink(id, r.v, V.x + 40, r.y + 38, { size: 40, col: hot ? I.t : I.r }); KIT.ink(id + 'd', r.date, V.x + 40 + vw + 24, r.y + 42, { size: 24, col: I.d }); }
      else if (r.k === 'group') { KIT.ink(id, r.s, V.x + 4, r.y + 26, { size: 30, col: I.r }); }
      else { if (r.first) dot(V.x + 22, r.y + 17, 10); KIT.ink(id, r.s, V.x + 40, r.y + 17, { size: 24 }); } });
    if (N.bar) { const T = N.bar.thumb, hot = S.newsDrag != null || S.hover === 'track';
      L.solid(N.bar.x, V.y, 3, V.h, [0.42, 0.27, 0.15], 0, 0, 0, 0.8); L.rrect(T.x, T.y, T.w, T.h, 5, hot ? [0.74, 0.22, 0.12] : [0.62, 0.16, 0.09], [0.42, 0.09, 0.05], 1);
      KIT.ink('nw_k', TXT('hud.news.keys'), P.x + 70, P.y + P.h - 60, { size: 26, col: I.d }); }
    for (const b of N.r) KIT.button('nw_' + b.id, b, stN(S, b.id));
  }
  // these windows have no keyboard focus of their own: a focus left over from another screen must not frame their buttons
  const stN = (S, id, on = true) => Object.assign(KIT.st(S, id, on), { focus: false });
  // a question's two buttons, both parchment (TASKS 1854), one lit: the one Enter answers with, which the pointer takes by moving (TASKS 1754)
  const askSt = (S, U, id, on = true) => Object.assign(KIT.st(S, id, on), { hover: on && litOf(S, U.r.map((b) => b.id)) === id, focus: false });
  const HOT = [1.04, 1.1, 0, 1.04], POOR = [0.55, 0.86, 0, 0.96], POOR_HOT = [0.8, 1.04, 0, 1.02], SOUL = '#24407a';
  // a manuscript page: the leather frame with the parchment inside, its writing area registered for qa.mjs
  const page = (id, x, y, w, h, pad = 4) => { KIT.nine('leather', x, y, w, h); KIT.paper(x + 22, y + 22, w - 44, h - 44); L.uiBox(id, x + 22, y + 22, w - 44, h - 44, pad); };
  const desk = (t) => { L.solid(0, -G.oy, W, VH, [0.02, 0.015, 0.02], 0, 0, 0, 1);
    for (let i = 0; i < 6; i++) { G.blend('add'); L.glow(W * (0.15 + 0.14 * i), VH * 0.86 - G.oy, 240, [1, 0.45, 0.15], 0.1 + 0.04 * Math.sin(t * 2 + i), 2); G.blend(); } };
  const pip = (x, y, on) => { L.solid(x, y, 14, 14, [0.17, 0.10, 0.06], 0.7854, 7, 7); if (!on) L.solid(x + 3, y + 3, 8, 8, [0.86, 0.76, 0.58], 0.7854, 4, 4); else L.solid(x + 2, y + 2, 10, 10, [0.62, 0.14, 0.08], 0.7854, 5, 5); };
  function pause(S) {
    dim(0.55); KIT.panel('p_sheet', 660, 240, 600, 580, 'torn'); KIT.knob(W / 2, 262, 1.2);
    KIT.heading('p_title', TXT('hud.draw.2'), W / 2, 316, { size: 60, wing: 80 });
    // whose run is paused (TASKS 1879): the hero's name, class and level under the title
    if (S.run) { const h = S.run.hero; KIT.ink('p_who', h.name ? TXT('hud.pause.who', { name: h.name, cls: D.clsOf(h).name.toLowerCase(), lvl: h.lvl }) : TXT('hud.pause.cls', { cls: D.clsOf(h).name, lvl: h.lvl }), W / 2, 384, { size: 22, fit: 520, al: 0.5, col: KIT.INK.d }); }
    // while it asks, the question's sheet takes the buttons' place under the title, as the load screen's does (TASKS 1853)
    const done = !!S.run && SIM.Q.campaignDone(S.run), test = !!S.run && !!S.run.test;
    if (!S.pauseAsk) { for (const b of D.UI.pause(S.meta.zoom, done, test)) KIT.button('pb_' + b.id, b, stN(S, b.id), b.id === 'resume' ? 'wax' : 'parch');
      KIT.rule(780, 692, 360, 0.7); return; }
    const U = D.UI.pauseAsk(done, test), A = U.A; dim(0.35); KIT.panel('pa_ask', A.x, A.y, A.w, A.h, 'torn'); KIT.seal(A.x + A.w / 2, A.y + 16, 0.9);
    KIT.ink('pa_ask_q', done ? TXT('hud.pause.askDone') : test ? TXT('hud.pause.askTest') : TXT('hud.pause.ask'), A.x + A.w / 2, A.y + 80, { size: 32, al: 0.5, col: KIT.INK.r });
    const s = done ? TXT('hud.pause.askDone.who') : test ? TXT('hud.pause.askTest.who') : TXT('hud.pause.ask.who');
    halves(s).forEach((v, i) => KIT.ink('pa_ask_w' + i, v, A.x + A.w / 2, A.y + 124 + i * 30, { size: 22, fit: A.w - 80, al: 0.5, col: KIT.INK.d }));
    for (const b of U.r) KIT.button('pa_' + b.id, b, askSt(S, U, b.id));
    // the keys right under the question's sheet, as the gate's are under its window (TASKS 1887 л), not 280 px below over the panel
    const keys = TXT('hud.pause.keys.ask'), ky = A.y + A.h + 40, kw = lw('pa_keys_w', keys, { size: 26 }); L.uiBox('pa_keys_b', W / 2 - kw / 2 - 12, ky - 20, kw + 24, 40, 0);
    KIT.light('pa_keys', keys, W / 2, ky, { size: 26, al: 0.5, col: '#cdb894' });
  }
  // a fork's way in numbers from its power's own data (TASKS 1857), with what it hits for now beside the share of the attack
  const FK_TAG = { nova: () => TXT('hud.fk.tag.nova'), heal: () => TXT('hud.fk.tag.heal'), mana: () => TXT('hud.fk.tag.mana'), stun: () => TXT('hud.fk.tag.stun'), slow: () => TXT('hud.fk.tag.slow'),
    strike: () => TXT('hud.fk.tag.strike'), burnGround: () => TXT('hud.fk.tag.burnGround'), dmg: () => TXT('hud.fk.tag.dmg'), spd: () => TXT('hud.fk.tag.spd'), kb: () => TXT('hud.fk.tag.kb'),
    shieldAdd: () => TXT('hud.fk.tag.shieldAdd'), shieldMore: () => TXT('hud.fk.tag.shieldMore'), dropTrap: () => TXT('hud.fk.tag.dropTrap') };
  const fkTag = (P) => (P.fx === 'proj' ? (P.dmg ? 'dmg' : P.spd ? 'spd' : 'kb') : P.fx);
  const FK_BADGE = { heal: 'it_hp', mana: 'it_mp', burnGround: 'bf_burn', slow: 'ab_frost' };
  function fkNums(P, st, h) { const pc = (v) => Math.round(v * 100), hit = (k) => Math.max(1, Math.round((P.spell ? st.spellBase * st.spell : st.atk) * k)), Cl = D.clsOf(h), sg = (v) => (v > 0 ? '+' : '−') + Math.abs(v), out = [];
    const f = { nova: () => TXT('hud.fk.nova', { k: pc(P.k), n: hit(P.k) }), heal: () => TXT('hud.fk.heal', { v: pc(P.v), n: Math.round(st.maxHp * P.v) }), mana: () => TXT('hud.fk.mana', { v: pc(P.v), res: Cl.resWord, n: Math.round(st.maxMp * P.v) }),
      stun: () => TXT('hud.fk.stun', { t: nf(P.t), b: nf(P.boss) }), slow: () => TXT('hud.fk.slow', { s: pc(1 - P.slow), t: nf(P.t) }), strike: () => TXT('hud.fk.strike', { k: pc(P.k), n: hit(P.k) }),
      burnGround: () => TXT('hud.fk.burn', { t: nf(P.t), k: pc(P.k), n: hit(P.k), per: nf(P.per || 0.5) }), shieldAdd: () => TXT('hud.fk.shieldAdd', { p: pc(P.k) }), shieldMore: () => TXT('hud.fk.shieldMore', { t: nf(P.t) }),
      dropTrap: () => TXT('hud.fk.trap', { k: pc(P.k), n: hit(P.k) }) }[P.fx];
    if (f) out.push(f());
    if (P.fx === 'proj') { if (P.dmg) out.push(TXT('hud.fk.dmg', { p: sg(pc(P.dmg - 1)) })); if (P.spd) out.push(TXT('hud.fk.spd', { p: sg(pc(P.spd - 1)) })); if (P.kb) out.push(TXT('hud.fk.kb', { x: nf(P.kb) })); }
    if (P.icd) out.push(TXT('hud.fk.icd', { t: nf(P.icd) }));
    return out; }
  // the two ways of a fork: the first press lights a card and seals it, the second takes it (TASKS 1857); the two read apart by a word
  // of what each does under the skill's icon and, where an icon of the game fits the effect, that icon in the corner
  function fork(S, R, t) { const P = D.forkPending(R.hero); if (!P) return; const h = R.hero, Ab = D.clsOf(h).abs.find((a) => a.id === P.ab), I = KIT.INK, st = SIM.Q.stats(h, S.meta), sel = S.forkSel;
    dim(0.7); KIT.panel('fk_p', 400, 170, 1120, 600, 'leather');
    KIT.banner('fk_t', W / 2, 184, 820, TXT('hud.fork.title', { p1: Ab.name }), { h: 84, size: 40 });
    KIT.light('fk_h', TXT('hud.fork.hint'), W / 2, 302, { size: 22, al: 0.5, col: '#cdb89a' });
    for (const b of D.UI.fork()) { const Pw = D.POWERS[D.FORKS[P.ab][P.rank][b.i]], st0 = stN(S, b.id), on = sel != null ? sel === b.i : st0.hover, cs = Object.assign({}, st0, { hover: on }), cx = b.x + b.w / 2, iw = b.w - 64;
      KIT.nine('torn', b.x, b.y, b.w, b.h, { u: { grade: on ? HOT : [1, 1, 0, 1] } }); L.uiBox('fk_' + b.i, b.x + 26, b.y + 20, b.w - 52, b.h - 40, 0);
      KIT.cell('fk_c' + b.i, cx - 54, b.y + 30, 108, cs, { sel: sel === b.i }); icon(Ab.icon, cx - 44, b.y + 40, 88);
      const bd = FK_BADGE[Pw.fx]; if (bd && !(Pw.fx === 'slow' && Ab.icon === bd) && !(Pw.fx === 'mana' && D.clsOf(h).res === 'rage')) { L.solid(cx - 64, b.y + 24, 44, 44, [0.1, 0.07, 0.05], 0, 0, 0, 0.85); icon(bd, cx - 62, b.y + 26, 40); }
      const tg = (FK_TAG[fkTag(Pw)] || (() => ''))(), tw = lw('fk_g' + b.i, tg, { size: 20 }) + 24; plate('fk_gb' + b.i, cx - tw / 2, b.y + 142, tw, 30, { pad: 0 }); lab('fk_g' + b.i, tg, cx, b.y + 157, { size: 20, al: 0.5, col: C.gold });
      KIT.ink('fk_n' + b.i, Pw.name, cx, b.y + 200, { size: 32, fit: iw, al: 0.5, col: on ? I.r : I.t });
      KIT.rule(b.x + 70, b.y + 222, b.w - 140, 0.6);
      KIT.ink('fk_d' + b.i, Pw.desc, cx, b.y + 250, { size: 23, fit: iw, al: 0.5, col: I.d });
      const nl = []; for (const q of fkNums(Pw, st, h)) { const j = nl.length - 1, tr = j >= 0 ? nl[j] + ', ' + q : q; if (j >= 0 && lw('fk_xw', tr, { size: 20 }) <= iw) nl[j] = tr; else nl.push(q); } nl.forEach((q, k) => KIT.ink('fk_x' + b.i + '_' + k, q, cx, b.y + 284 + k * 26, { size: 20, fit: iw, al: 0.5, col: I.t }));
      if (sel === b.i) KIT.ink('fk_a' + b.i, TXT('hud.fork.again'), cx, b.y + b.h - 38, { size: 22, al: 0.5, col: I.r }); }
  }
  // the codex (TASKS 395), look B: one manuscript page, the tabs over its three columns, each entry a small cell and its name
  function codex(S, t) { const tab = S.codexTab || 'm', U = D.UI.codex(tab, S.codexPage), seen = (S.meta.codex || {})[tab] || {}, n = U.list.filter((q) => seen[q.k]).length, I = KIT.INK;
    desk(t); page('cx_page', 40, 50, 1840, 950);
    KIT.corners({ x: 76, y: 86, w: 1768, h: 878 }, 0.55);
    KIT.heading('cx_t', TXT('UI.codex.title'), W / 2, 112, { size: 60, wing: 110 });
    KIT.ink('cx_c', TXT('hud.codex.count', { n, m: U.list.length }), 120, 226, { size: 24, col: I.d });
    KIT.ink('cx_b', TXT('hud.codex.best', { p1: S.meta.best || 0, p2: S.meta.bestEndless || 0 }), W - 120, 226, { size: 22, al: 1, col: I.d });
    // how a «???» row opens (TASKS 1863 к), while the tab still has one
    if (n < U.list.length) { const s = tab === 'm' ? TXT('hud.codex.how.m') : tab === 'it' ? TXT('hud.codex.how.it') : TXT('hud.codex.how.p'); KIT.ink('cx_how', s, 150, 925, { size: 22, fit: 630, col: I.d }); }
    KIT.tabs('cx_tb', U.r.filter((b) => b.tab), 'tab:' + tab, S);
    KIT.rule(100, 258, W - 200, 0.7);
    // a monster's cell holds its own sprite, as the items' cells hold their icons
    const look = (k) => { const tx = tab === 'm' && window.SCX && window.SCX.EN_TEX[k]; return tx && window.ASSETS[tx] ? tx : null; };
    for (const b of U.r) { if (!b.q) continue; const on = !!seen[b.q.k], mon = look(b.q.k), cs = b.h, x = b.x + (b.q.icon || mon ? cs + 14 : 16);
      if (b.q.icon || mon) { KIT.cell('cx_' + b.q.k, b.x, b.y, cs, on ? {} : { off: true });
        if (on && b.q.icon) icon(b.q.icon, b.x + 5, b.y + 5, cs - 10);
        if (on && mon) { const [sw, sh] = SZ(mon), f = (cs - 12) / Math.max(sw, sh); L.sprite(mon, b.x + cs / 2 - sw * f / 2, b.y + cs / 2 - sh * f / 2, { w: sw * f, h: sh * f }); } }
      KIT.ink('cx_n' + b.q.k, on ? b.q.name : TXT('hud.codex.unknown'), x, b.y + b.h / 2, { size: 24, fit: b.w - (x - b.x) - 8, col: on ? I.t : I.off });
      // a rule parts two entries of a column; under a column's last it was one more line over the page's foot (TASKS 2168)
      if (U.r.some((o) => o.q && o.x === b.x && o.y > b.y)) L.solid(x, b.y + b.h - 2, b.w - (x - b.x) - 12, 2, [0.42, 0.27, 0.15], 0, 0, 0, 0.25); }
    for (const b of U.r) if (!b.q && !b.tab) KIT.button('cx_b' + b.id, b, stN(S, b.id, b.on));
  }
  // the Altar of souls (TASKS 1722), look B: a manuscript page, each upgrade or discovery a parchment strip, its ranks red diamonds
  function meta(S, t) { const I = KIT.INK;
    desk(t); page('mt_page', 130, 70, 1660, 940);
    KIT.heading('mt_t', TXT('hud.meta'), W / 2, 140, { size: 60, wing: 100 });
    // mid-run the lead sits 8 px lower than it did (TASKS 2174: 5 px under the heading's rule), its two lines under it closer
    const MT = S.metaRun ? { s: 214, run: 243, lead: 22 } : { s: 226 };
    KIT.ink('mt_s', TXT('hud.meta.2'), W / 2, MT.s, { size: 26, fit: 1560, al: 0.5, col: I.d });
    // the count of shards (and the gold at the altar mid-run) is the shared purse, by the buttons, its foot on theirs (TASKS 2098)
    { const R = S.metaRun ? S.run : null, rows = R ? [['gold'], ['shards']] : [['shards']], bk = D.UI.meta(S.meta.cls, S.metaTab).find((q) => q.id === 'back'), bh = D.UI.kit.purseBox(purseRows(S, R, rows), purseW).h;
      purse('meta', S, R, rows, 190, bk.y + bk.h - bh + D.UI.purse.h / 2); }
    // at the town's altar mid-run (TASKS 1011) some upgrades reach the hero at once, the rest wait for the next one (sim.js: newHero)
    if (S.metaRun) halves(TXT('hud.meta.3')).forEach((q, i) => KIT.ink('mt_run' + i, q, W / 2, MT.run + i * MT.lead, { size: 20, al: 0.5, col: I.d }));
    // a row lights under the pointer whether or not it can be bought; one the shards do not reach is dimmed (TASKS 1858)
    // the strip's light field spans rows 43–208 of the 251-row art and stretches with the row: two lines sit at fixed shares of it,
    // so a shorter row (six rows of eleven upgrades for a mage or an archer) still keeps them off its rims (TASKS 1986)
    const strip = (id, b, st, can, poor) => { KIT.nine('btn', b.x, b.y, b.w, b.h, { u: { grade: poor ? (st.hover ? POOR_HOT : POOR) : st.hover ? HOT : [1, 1, 0, 1] } });
      const f = { y: b.y + b.h * 0.171, h: b.h * 0.658 }; L.uiBox(id, b.x + 26, f.y, b.w - 52, f.h, 2); return [f.y + f.h * 0.33, f.y + f.h * 0.79]; };
    const bs = D.UI.meta(S.meta.cls, S.metaTab);
    KIT.tabs('mt_tb', bs.filter((b) => b.tab), 'tab:' + (S.metaTab === 'open' ? 'open' : 'up'), S);
    for (const b of bs) {
      if (b.tab) continue;
      // at the altar in the town one leaves a place, as at the sacrifice altar and in a talk (TASKS 1887 м); from the menu it is a page
      if (b.id === 'back' || b.id === 'codex') { KIT.button('mt_' + b.id, b.id === 'back' && S.metaRun ? Object.assign({}, b, { label: TXT('UI.altar.r.leave.label') }) : b, stN(S, b.id)); continue; }
      const st = stN(S, b.id);
      if (b.un !== undefined) { const U = D.UNLOCKS[b.un], open = !!(S.meta.open || {})[U.id], A = U.ach && D.ACHIEVE.find((q) => q.id === U.ach), Th = U.kind === 'gift' ? D.GIFTS.find((g) => g.id === U.ref) : D.KITS.find((k) => k.id === U.ref), poor = !open && !U.ach && S.meta.shards < U.cost;
        const [y1, y2] = strip('un_' + b.un, b, st, !poor, poor);
        KIT.ink('un_c' + b.un, open ? TXT('hud.unlock.done') : U.ach ? A.name : TXT('hud.unlock.cost', { c: U.cost }), b.x + b.w - 44, y1, { size: 20, al: 1, col: open ? I.g : poor ? I.off : I.r });
        const ds = A && !open ? TXT('hud.unlock.ach', { p1: A.desc, p2: Math.min((S.meta.ach || {})[A.id] || 0, A.need), p3: A.need }) : Th.desc;
        KIT.ink('un_n' + b.un, Th.name, b.x + 44, y1, { size: 22, col: open ? I.g : poor ? I.d : st.hover ? I.r : I.t });
        KIT.ink('un_d' + b.un, ds, b.x + 44, y2, { size: 18, fit: b.w - 88, col: poor ? I.off : I.d }); continue; }
      const M = D.META.find((q) => q.id === b.id), r = S.meta.up[M.id] || 0, c = M.cost(r), max = r >= M.max, poor = !max && S.meta.shards < c;
      const [y1, y2] = strip('mt_' + b.id, b, st, !poor, poor);
      const tw = KIT.ink('mt_n' + b.id, M.name, b.x + 44, y1, { size: 28, col: poor ? I.d : st.hover && !max ? I.r : I.t });
      KIT.ink('mt_d' + b.id, D.metaLine(M, r), b.x + 44, y2, { size: 20, col: r ? I.g : poor ? I.off : I.d });
      for (let i = 0; i < M.max; i++) pip(b.x + 58 + tw + i * 24, y1 - 7, i < r);
      KIT.ink('mt_c' + b.id, max ? TXT('hud.meta.4') : TXT('hud.meta.5', { c }), b.x + b.w - 44, y1, { size: 24, al: 1, col: max ? I.g : poor ? I.off : I.r }); }
    refusal(S, W / 2, 868, I.r);
  }
  // the latest refusal on a full-screen menu, where the in-game feed is hidden
  function refusal(S, x, y, col = '#ffb0a0') {
    const e = S.ev.filter((q) => ((q.k === 'nope' && q.s) || q.k === 'ask') && S.t - q.t < (q.k === 'ask' ? 3 : 2)).at(-1); if (!e) return;
    const T = e.k === 'ask' ? 3 : 2; lab('nope_m', e.s, x, y, { size: 24, al: 0.5, col, a: 1 - L.SS(T - 0.5, T, S.t - e.t) });
  }
  // ---------------- a dungeon altar: three gifts for shards ----------------
  function altar(S, R, t) {
    const sh = R.shrines[R.altar]; if (!sh || !sh.gifts) return;
    const U = D.UI.altar(sh.gifts.length), P = U.P, bank = S.meta.shards, byId = (id) => U.r.find((q) => q.id === id);
    const I = KIT.INK;
    dim(0.6); G.blend('add'); L.glow(W / 2, P.y + 60, 420, [0.3, 0.5, 1], 0.12 + 0.03 * Math.sin(t * 2)); G.blend();
    KIT.panel('altar', P.x, P.y, P.w, P.h, 'leather');
    KIT.banner('al_t', W / 2, P.y + 16, 480, TXT('hud.altar'), { h: 76, size: 36 });
    { const s = sh.used ? TXT('hud.altar.2') : TXT('hud.altar.3'); KIT.light('al_s', s, W / 2, P.y + 118, { size: 22, fit: P.w - 100, al: 0.5, col: '#cdb89a' }); }
    sh.gifts.forEach((o, i) => { const b = U.r[i], Gf = D.GIFTS.find((q) => q.id === o.id), can = !sh.used && bank >= o.cost && !D.giftBlocked(R.hero, Gf), st = stN(S, b.id, can), cx = b.x + b.w / 2, iw = b.w - 44;
      KIT.nine('torn', b.x, b.y, b.w, b.h, { u: { grade: st.hover ? HOT : can ? [1, 1, 0, 1] : POOR } }); L.uiBox('al_g' + i, b.x + 20, b.y + 20, b.w - 40, b.h - 40, 0);
      if (Gf.relic || Gf.evo) KIT.seal(b.x + b.w - 40, b.y + 40, 1);
      // a sentence too long for one line breaks by words: it cannot shrink under the font's 20 px floor (TASKS 1861)
      const rank = !Gf.power && o.id !== 'bless' ? (R.hero.perks || {})[o.id] || 0 : 0;
      const ds = rank && !Gf.flat ? D.giftDesc(Gf, rank + 1) : Gf.desc;
      // a fourth line would run into the price: a long text drops to the 20 px floor, packs its lines and lifts the name (review of PR 72)
      const w21 = wrapWords(ds, iw, 21), long = w21.length > 3, lines = long ? wrapWords(ds, iw, 20) : w21, ny0 = long ? -18 : 0, dl = long ? 22 : 25;
      // (TASKS 2018: the longest text still put «до конца забега» on the price) whatever the line under the text would leave too
      // little room for, the icon, the name and the text rise by, into the margin over the icon
      const py = b.y + b.h - 50, wy0 = b.y + Math.max(306, 256 + ny0 + lines.length * dl), up = Math.min(24, Math.max(0, wy0 - (py - 0.62 * L.facePx(28) - 4 - 0.62 * L.facePx(18)))), ny = ny0 - up;
      KIT.cell('al_cl' + i, cx - 64, b.y + 44 - up, 128, Object.assign({}, st, { off: false })); icon(Gf.icon, cx - 56, b.y + 52 - up, 112, can ? undefined : { alpha: 0.5 });
      KIT.ink('al_n' + i, Gf.name, cx, b.y + 214 + ny, { size: 28, fit: iw, al: 0.5, col: !can ? I.d : st.hover ? I.r : I.t });
      lines.forEach((q, k) => KIT.ink('al_d' + i + (k || ''), q, cx, b.y + 250 + ny + k * dl, { size: long ? 20 : 21, al: 0.5, col: can ? I.t : I.d }));
      const wn = rank ? TXT('hud.altar.rank', { p1: rank, p2: rank + 1 }) : Gf.relic ? TXT('hud.altar.relic') : Gf.evo ? TXT('hud.altar.evo') : o.id === 'bless' ? TXT('hud.altar.4') : TXT('hud.altar.5');
      KIT.ink('al_w' + i, wn, cx, wy0 - up, { size: 18, fit: iw, al: 0.5, col: Gf.relic || Gf.evo ? I.r : I.d });
      const cs = String(o.cost), cw = lw('al_c' + i, cs, { size: 28 }) + 40, x0 = cx - cw / 2;
      icon('crystal', x0, py - 16, 30); KIT.ink('al_c' + i, cs, x0 + 40, py, { size: 28, col: can ? SOUL : I.d }); });
    KIT.button('al_leave', byId('leave'), stN(S, 'leave'));
    const rc = D.rerollCost(sh.rolls || 0, SIM.Q.depOf(R)), rb = Object.assign({}, byId('reroll'), { on: !sh.used && bank >= rc, label: TXT('hud.altar.reroll', { cost: rc }) }); KIT.button('al_reroll', rb, stN(S, 'reroll', rb.on));
    // the banner and the line under it leave the top no room for the pair; it stands by the buttons that spend it, its foot on theirs
    { const rows = [['gold'], ['shards']], bh = D.UI.kit.purseBox(purseRows(S, R, rows), purseW).h; purse('altar', S, R, rows, P.x + 56, rb.y + rb.h - bh + D.UI.purse.h / 2); }
    const left = D.DONATE.max - (R.donations || 0), b = Object.assign({}, byId('donate'), { on: left > 0 && R.hero.gold >= D.DONATE.gold, label: left ? byId('donate').label : TXT('hud.altar.b.label') });
    KIT.button('al_donate', b, stN(S, 'donate', b.on), 'wax');
    KIT.light('al_limit', TXT('hud.altar.7', { left }), b.x + b.w + 40, b.y + b.h / 2, { size: 21, col: '#cdb89a' });
    refusal(S, W / 2, P.y + 674);
    KIT.light('al_help', sh.used ? TXT('hud.altar.8') : TXT('hud.altar.9'), W / 2, P.y + P.h + 34, { size: 26, al: 0.5, col: '#a89880' });
  }
  // ---------------- a word with a townsman (TASKS 1016, 1023): his likeness, his name, a page of his words ----------------
  // the turn-in's reward line stands on the buttons' row, left of the leftmost button, centred on the row's middle line: its inset from the
  // page's left words, its gap to the button, the sizes tried from the largest, the rows the line holds before a smaller size is tried,
  // the page's right inset and the gap above the buttons for a strip stacked over them, the row pitch's extra over the row height, a cell's side and the gap between the line's parts in the text size's shares
  const TALK_GOT = { x: 300, gap: 20, sizes: [26, 22, 20], rows: 1, leading: 7, iconK: 1.9, partGapK: 0.5, coinK: 1.3, coinGapK: 0.2, right: 60, stack: 8 };
  // the reward's parts (sim: rwParts) laid out in rows of at most `width` px: the keepsake the quest asks for (`lead`), the label, then each part
  // after a «+»: an item in its cell with its count as in the bag, a currency as its purse icon and the count, or a text; a part that
  // opens a row leaves its «+» behind
  function gotLayout(parts, lead, size, width) { const B = TALK_GOT, bold = L.facePx(size, true) === L.facePx(size), cellSide = size * B.iconK, coinSide = size * B.coinK, w = (str, b) => lw('tk_got_m', str, { size, bold: b });
    const label = TXT('hud.talk.got'), plus = TXT('hud.talk.got.sep'), at = (k, dx, rest) => Object.assign({ k, dx }, rest), text = (str, b, dx = 0) => at('text', dx, { str, bold: b });
    const unit = (p) => { if (p.ic) return { w: cellSide, items: [at('icon', 0, { ic: p.ic, n: p.n })] };
      if (p.cur) { const str = String(p.n), dx = coinSide + size * B.coinGapK; return { w: dx + w(str, bold), items: [at('coin', 0, { ic: D.UI.purse.icons[p.cur] }), text(str, bold, dx)] }; }
      return { w: w(p.text, bold), items: [text(p.text, bold)] }; };
    const units = (lead ? [{ w: cellSide, items: [at('icon', 0, { ic: lead })] }] : []).concat(parts.length ? [{ w: w(label, false), items: [text(label, false)] }] : [], parts.map((p, i) => Object.assign(unit(p), { plus: i > 0 })));
    const gap = size * B.partGapK, plusW = w(plus, bold), rows = [[]]; let x = 0;
    units.forEach((u) => { let row = rows[rows.length - 1], lead0 = u.plus ? plusW + gap : 0; const need = (row.length ? gap : 0) + lead0 + u.w;
      if (row.length && x + need > width) { rows.push(row = []); x = 0; lead0 = 0; }
      x += row.length ? gap : 0; if (lead0) row.push({ items: [text(plus, bold)], x, w: plusW }), x += lead0;
      row.push({ items: u.items, x, w: u.w }); x += u.w; });
    return { rows, size, cellSide, coinSide, rowHeight: cellSide, bold }; }
  // the one drawing of a reward on a talk's buttons row (the offer's and the turn-in's): left of the leftmost button, its middle line the row's;
  // where the buttons leave it no room for one row, it stands in one row above them, across the page
  function rewardStrip(U, P, parts, lead) { const B = TALK_GOT, row = U.r.filter((q) => q.id === 'next' || q.id === 'act' || q.id === 'craft' || q.id === 'talk'), left = Math.min(...row.map((q) => q.x)), x0 = P.x + B.x,
      rowMid = row[0].y + row[0].h / 2, beside = { width: left - B.gap - x0 }, above = { width: P.x + P.w - B.right - x0 };
    const sized = (place) => B.sizes.map((z) => ({ place, lay: gotLayout(parts, lead, z, place.width) })), tries = sized(beside).concat(sized(above)),
      pick = tries.find((q) => q.lay.rows.length <= B.rows) || tries[tries.length - 1], lay = pick.lay, pitch = lay.rowHeight + B.leading,
      top = (pick.place === beside ? rowMid : row[0].y - B.stack - lay.rowHeight / 2) - lay.rowHeight / 2 - (lay.rows.length - 1) * pitch / 2;
    lay.rows.forEach((cells, r) => { const mid = top + r * pitch + lay.rowHeight / 2;
      cells.forEach((cell, c) => cell.items.forEach((it, i) => { const x = x0 + cell.x + it.dx, id = 'tk_got' + r + '_' + c + '_' + i;
        if (it.k === 'icon') { const cy = mid - lay.cellSide / 2; KIT.cell(id, x, cy, lay.cellSide, CELL_IDLE); slotIcon(it.ic, x, cy, lay.cellSide); slotCount(id + 'n', it.n, x, cy, lay.cellSide); }
        else if (it.k === 'coin') icon(it.ic, x, mid - lay.coinSide / 2, lay.coinSide);
        else lab(id, it.str, x, mid, { size: lay.size, col: INK.g, bold: it.bold }); })); }); }
  function talk(S, R, t) {
    const T = S.talk, U = D.UI.talk(T), P = U.P, FD = D.FOLK[T.role], keeper = T.role === 'keeper', nm = T.role === 'merchant' ? 'merchant' : 'town_' + T.role, at = (id) => U.r.find((q) => q.id === id);
    // TASKS 2176: kit B, as on ref_ui_dialog_b: a leather board, his likeness in a cell's well on it, his words on a parchment page,
    // his name on the banner over its top edge
    const A = U.paper; KIT.nine('leather', P.x, P.y, P.w, P.h); L.uiBox('talk', P.x, P.y, P.w, P.h, 4);
    KIT.paper(A.x, A.y, A.w, A.h); L.solid(A.x, A.y + A.h - 3, A.w, 3, [0.36, 0.23, 0.13]); L.solid(A.x, A.y, A.w, 2, [0.62, 0.48, 0.32], 0, 0, 0, 0.6);
    KIT.nine('cell', U.F.x, U.F.y, U.F.w, U.F.h);
    { const [sw, sh] = SZ(nm), f = U.face(sw, sh); L.sprite(nm, f.x, f.y, { w: f.w, h: f.h, src: f.src }); }
    { const bw = Math.min(A.w - 200, lw('tk_nw', FD.name, { size: 32, bold: true }) + 200); KIT.banner('tk_n', A.x + bw / 2 - 12, P.y - 34, bw, FD.name, { h: 72, size: 32 }); }
    KIT.ink('tk_j', FD.job, P.x + 300, P.y + 74, { size: 20, col: KIT.INK.d });
    wrapLab('tk_s', T.pages[T.p], P.x + 300, P.y + 122, P.w - 360, 28, INK.t, INK.r);
    const act = at('act');
    // a quest's last page (TASKS 1018): what it pays and the keepsake a fetch quest asks for (TASKS 1030) on the buttons' row, as the turn-in's reward
    // does (TASKS 1850: a turn-in shows its reward only once pressed); the words above keep the whole page
    if (SIM.Q.talkGotShown(T)) rewardStrip(U, P, T.got.parts);
    else if (act) rewardStrip(U, P, T.act.k === 'turn' ? [] : SIM.Q.rwParts(T.act.rw), SIM.Q.questIcon(R, T.role, T.act));
    if (T.pages.length > 1) KIT.ink('tk_p', (T.p + 1) + ' / ' + T.pages.length, P.x + P.w - 48, P.y + 60, { size: 20, al: 1, col: KIT.INK.d });
    const last = T.p + 1 >= T.pages.length, lb = { next: T.menu ? TXT('hud.talk.label.3') : !last ? TXT('hud.talk.label') : T.inTopic ? TXT('UI.talk.back') : act && T.act.k === 'take' ? TXT('hud.talk.label.2') : act && T.act.k === 'finish' ? TXT('hud.talk.goOn') : TXT('hud.talk.label.3'),
      act: act && (T.act.k === 'take' ? TXT('hud.talk.label.4') : T.act.k === 'finish' ? TXT('hud.talk.finish') : TXT('hud.talk.label.5')) };
    // the button Enter presses is lit as «Остаться» at the gate (TASKS 1883), the pointer's or the keys' alike
    // the end of the run is a click alone (TASKS 1854), so under the pointer it is lit as hovered, never as Enter's button, and Enter's
    // button steps down meanwhile: one lit button at a time (TASKS 1890, 1894). An arrow takes the light back to the keys' button
    // until the pointer moves again, or Enter would press a button nothing shows (review of PR 63)
    const finHot = !!act && T.act.k === 'finish' && S.hover === 'act' && !T.byKeys;
    // kit buttons, the one that takes or turns in a quest or ends the run of the wax that does the thing
    const walk = SIM.Q.talkWalk(T, U), lit = litOf(S, walk) || SIM.Q.talkFirst(T, walk), stOf = (b, on) => ({ hover: on, focus: false, press: on && S.hover === b.id && !!S.pressWas, off: false }),
      hot = (b, label, kind) => KIT.button(b.id === 'talk' ? 'tk_orig' : b.id.startsWith('topic:') ? 'tk_t' + b.i : 'tk_' + b.id, Object.assign({}, b, label ? { label } : {}), stOf(b, !finHot && lit === b.id), kind);
    hot(at('next'), lb.next); if (act && T.act.k === 'finish') KIT.button('tk_act', Object.assign({}, act, { label: lb.act }), stOf(act, finHot), 'wax'); else if (act) hot(act, lb.act, 'wax'); if (at('craft')) hot(at('craft')); if (at('talk')) hot(at('talk'));
    U.r.filter((q) => q.id.startsWith('topic:')).forEach((q) => hot(q));
    const low = (s) => s.charAt(0).toLowerCase() + s.slice(1), fl = low(lb[lit] || (at(lit) || {}).label || lb.next),
      eDoes = act && T.act.k === 'turn' ? TXT('hud.talk.eTurn') : act && T.act.k === 'take' ? (T.act.first ? TXT('hud.talk.eTake') : '') : at('craft') && last && !T.inTopic ? TXT('hud.talk.eCraft') : TXT('hud.talk.eNext');
    worldHint('tk_keys', T.menu ? TXT('hud.talk.menu') : act && T.act.k === 'finish' ? TXT('hud.talk.finishKeys') : walk.length < 2 ? (T.inTopic ? TXT('hud.talk.topic') : !act && T.pages.length > 2 && !last ? TXT('hud.talk.skip') : TXT('hud.talk.4'))
      : eDoes === fl ? TXT('hud.talk.walkBoth', { p1: fl }) : eDoes ? TXT('hud.talk.walkE', { p1: fl, p2: eDoes }) : TXT('hud.talk.walk', { p1: fl }), P.y + P.h + 30);
  }
  // ---------------- the notice board (TASKS 1033): the quests on offer, each with its giver, floor, reward and a button ----------------
  function board(S, R, t) {
    const L0 = S.bdRows || SIM.Q.boardRows(R), took = S.bdTook || [], U = D.UI.board(L0.length), P = U.P, I = KIT.INK;
    // TASKS 2176: kit B, as the altar: a leather board, the banner over its top edge, a torn sheet per quest; a taken one is stamped
    // with the wax seal and goes pale, its button out
    dim(0.6); KIT.panel('board', P.x, P.y, P.w, P.h, 'leather');
    KIT.banner('bd_t', W / 2, P.y - 24, 620, TXT('hud.board'), { h: 96, size: 44 });
    KIT.button('bd_close', U.r.find((q) => q.id === 'close'), stN(S, 'close'));
    { const keys = L0.length ? TXT('hud.board.2') : TXT('hud.board.2e'), ky = P.y + P.h + 40, kw = lw('bd_keys_w', keys, { size: 26 }); L.uiBox('bd_keys_b', W / 2 - kw / 2 - 12, ky - 20, kw + 24, 40, 0);
      KIT.light('bd_keys', keys, W / 2, ky, { size: 26, al: 0.5, col: '#cdb894' }); }
    if (!L0.length) { const c = U.none; KIT.panel('bd_none_c', c.x, c.y, c.w, c.h, 'torn', { k: 0.5 }); KIT.seal(c.x + c.w / 2, c.y + 10, 0.8);
      wrapLab('bd_none', TXT('hud.board.3'), c.x + 60, c.y + 66, c.w - 120, 26, INK.t); return; }
    U.cards.forEach((c) => { const i = c.i, { role, q } = L0[i], Q = D.QUESTS[q.key], y = c.y, b = U.r.find((o) => o.id === 'take:' + i), ic = q.ic, gone = took.includes(i);
      KIT.nine('torn', c.x, c.y, c.w, c.h, { k: 0.5, u: gone ? { grade: [0.7, 0.8, 0, 0.9], tint: [1, 0.94, 0.87, 1] } : undefined }); L.uiBox('bd_r' + i, c.x + 12, c.y + 8, c.w - 24, c.h - 16, 0);
      if (ic) { KIT.nine('cell', c.x + 12, y + 16, 64, 64); icon(ic, c.x + 20, y + 24, 48); }
      const X = c.x + (ic ? 84 : 30), cw = U.text.x - U.gap - X;
      L.uiBox('bd_c' + i, X, y, cw, c.h, 0);
      KIT.ink('bd_n' + i, D.questName(q), X, y + 26, { size: 24, fit: cw, col: gone ? I.off : Q.kind === 'story' ? I.r : I.t });
      KIT.ink('bd_f' + i, TXT('hud.board.4', { name: D.FOLK[role].name, f: q.f }), X, y + 52, { size: 20, fit: cw, col: gone ? I.off : I.d });
      wrapLab('bd_x' + i, Q.text(q), U.text.x, y + 16, U.text.w, 20, gone ? INK.off : INK.t, gone ? INK.off : INK.r);
      KIT.ink('bd_w' + i, TXT('hud.board.5', { p1: SIM.Q.rwLine(q.rw) }), X, y + 76, { size: 20, fit: cw, col: gone ? I.off : I.g });
      KIT.button('bd_take' + i, Object.assign({}, b, gone ? { label: TXT('hud.board.took'), on: false } : { label: TXT('hud.board.label') }), stN(S, b.id, !gone), 'wax');
      if (gone) KIT.seal(b.x + b.w - 6, b.y + 4, 0.8); });
  }
  // ---------------- the quest journal (TASKS 1023): the run's quests on the left, the chosen one on the right ----------------
  // TASKS 2176: the journal and the notes are one book of kit B (KIT.book with its spine), as the saves: the banner over its top edge,
  // the tabs between the two over the right page, «Закрыть» under it and the keys under that, light on the dimmed world
  const jBook = (id, S, U, title, open, keys) => { const B = U.B; dim(0.6); KIT.book(id, B.x, B.y, B.w, B.h);
    KIT.corners({ x: B.x + 40, y: B.y + 40, w: B.w - 80, h: B.h - 80 }, 0.6);
    KIT.banner(id + '_t', W / 2, B.y - 30, 620, title, { h: 96, size: 44 });
    KIT.tabs(id + '_tb', U.tabs, open, S); KIT.rule(U.G.rx, B.y + 166, U.G.rw, 0.7);
    const cb = U.r.find((q) => q.id === 'close'); KIT.button(id + '_close', cb, stN(S, 'close')); if (!keys) return;
    const ky = cb.y + cb.h + 34, kw = lw(id + '_keys_w', keys, { size: 26 }); L.uiBox(id + '_keys_b', W / 2 - kw / 2 - 12, ky - 20, kw + 24, 40, 0);
    KIT.light(id + '_keys', keys, W / 2, ky, { size: 26, al: 0.5, col: '#cdb894' }); };
  // a row of the book's list, ruled on the page as the statistics' rows: the chosen one sealed, the lit one and the chosen on a wash
  // of the page's own tone, flat, no glow (TASKS 1894); a strip of parchment per row left two lines no room inside its rims
  const listRow = (id, b, on, lit) => { if (lit || on) L.solid(b.x + 4, b.y, b.w - 8, b.h, [0.62, 0.47, 0.32], 0, 0, 0, lit ? 0.24 : 0.14);
    KIT.rule(b.x, b.y + b.h + 3, b.w, 0.5); if (on) KIT.seal(b.x + 4, b.y + b.h / 2, 0.6); L.uiBox(id, b.x + b.pad - 8, b.y, b.w - 2 * b.pad + 16, b.h, 0); };
  // a page with nothing to read on it keeps a sealed rule across its middle, not a bare sheet
  const sealedPage = (G, y0, y1) => { const cy = (y0 + y1) / 2; KIT.rule(G.rx + 60, cy, G.rw - 120, 0.6); KIT.seal(G.rx + G.rw / 2, cy, 1.3); };
  const QST = { done: [TXT('QST.done'), '#2f5418'], taken: [TXT('QST.taken'), KIT.INK.d], turned: [TXT('QST.turned'), KIT.INK.off] };
  function journal(S, R, t) {
    const L0 = SIM.Q.journalOf(R), sel = L0.find((q) => q.id === S.jsel) || L0[0], U = D.UI.journal(L0.length, sel && sel.st === 'taken', D.UI.journalTop(L0.length, Math.max(0, L0.indexOf(sel)), S.jtop)), B = U.B, G = U.G, M = U.more, I = KIT.INK;
    const tabs = U.tabs.map((b) => (b.id === 'notes' ? Object.assign({}, b, { label: TXT('hud.journal.notes', { n: (S.meta.notes || []).length }) }) : b));
    jBook('jr', S, Object.assign({}, U, { tabs }), TXT('hud.journal'), 'tab:quests', M ? TXT('hud.journal.2wheel') : TXT('hud.journal.2'));
    if (!L0.length) { wrapLab('jr_none', R.viaTown ? TXT('hud.journal.3') : TXT('hud.journal.4'), G.lx + 20, B.y + 140, G.lw - 40, 26, INK.t); sealedPage(G, B.y + 180, B.y + B.h - 60); return; }
    if (M) { const qn = (n) => n + ' ' + TXT.n('hud.journal.q', n), sx = M.x + M.w + 12, sy = U.r.find((b) => b.id.startsWith('q:')).y + 8, sh = M.y + M.h - 8 - sy, ky = sy + 12 + (sh - 24) * U.top / (L0.length - U.rows);
      KIT.ink('jr_more', M.above && M.below ? TXT('hud.journal.moreBoth', { a: M.above, b: M.below }) : M.below ? TXT('hud.journal.moreDown', { p1: qn(M.below) }) : TXT('hud.journal.moreUp', { p1: qn(M.above) }), M.x + M.w / 2, M.y + M.h / 2, { size: 22, fit: M.w - 40, al: 0.5, col: I.d });
      L.solid(sx - 1, sy, 3, sh, [0.42, 0.27, 0.15], 0, 0, 0, 0.8); KIT.knob(sx, ky, 0.75); }
    U.r.filter((b) => b.id.startsWith('q:')).forEach((b) => { const i = b.i, q = L0[i], Q = D.QUESTS[q.key], on = q === sel, lit = S.hover === b.id, [st, col] = QST[q.st];
      listRow('jr_r' + i, b, on, lit);
      // ten alike quests tell apart by their floor in the title and their goal under it (TASKS 1863 л); a done or turned-in one, its giver
      const x0 = b.x + b.pad, x1 = b.x + b.w - b.pad, sw = lw('jr_s' + i, st, { size: 20 }), nm = TXT('hud.journal.row', { name: D.questName(q), f: q.f }), sub = q.st !== 'taken' ? TXT('hud.journal.5', { p1: D.FOLK[q.from] ? D.FOLK[q.from].name : '', f: q.f }) : SIM.Q.questLine(q, R);
      KIT.ink('jr_n' + i, nm, x0, b.y + 20, { size: 24, fit: x1 - x0 - sw - 16, col: lit || on ? I.r : q.st === 'turned' ? I.off : Q.kind === 'story' ? I.g : I.t });
      KIT.ink('jr_s' + i, st, x1, b.y + 21, { size: 20, al: 1, col });
      KIT.ink('jr_f' + i, sub, x0, b.y + 48, { size: 20, fit: x1 - x0, col: q.st === 'turned' ? I.off : I.d }); });
    const Q = D.QUESTS[sel.key], T0 = U.text, X = T0.x, Wd = T0.w, [st] = QST[sel.st]; let y = T0.y;
    if (sel.ic) { KIT.nine('cell', X, y - 28, 52, 52); icon(sel.ic, X + 6, y - 22, 40); }
    KIT.ink('jr_dn', D.questName(sel), X + (sel.ic ? 66 : 0), y, { size: 32, fit: Wd - (sel.ic ? 66 : 0), col: I.r, bold: true }); y += 40;
    KIT.ink('jr_dk', TXT('hud.journal.6', { p1: Q.kind === 'story' ? TXT('hud.journal.7') : '', p2: D.FOLK[sel.from] ? D.FOLK[sel.from].name : '—' }), X, y, { size: 20, col: I.d }); y += 44;
    y += wrapLab('jr_dt', Q.text(sel), X, y, Wd, 26, INK.t, INK.r) + 18;
    y += wrapLab('jr_ds', st + (sel.st === 'taken' ? ' · ' + SIM.Q.questLine(sel, R) : sel.st === 'done' ? TXT('hud.journal.8', { p1: D.FOLK[sel.from] ? D.FOLK[sel.from].name : '' }) : ''), X, y, Wd, 22, INK.g) + 19;
    KIT.rule(X, y - 6, Wd, 0.5); y += 16;
    KIT.ink('jr_rw0', sel.st === 'turned' ? TXT('hud.journal.9') : TXT('hud.journal.10'), X, y, { size: 22, col: I.d }); y += 32;
    wrapLab('jr_rw', SIM.Q.rwLine(sel.rw), X, y, Wd, 22, INK.g);
    // the give-up is asked twice (TASKS 1633): armed, it turns to the wax of a button that does the thing
    const dr = U.r.find((q) => q.id === 'drop'), armed = S.jdrop === sel.id && S.t - S.jdropT < 3;
    if (dr) KIT.button('jr_drop', Object.assign({}, dr, { label: armed ? TXT('hud.journal.drop2') : TXT('hud.journal.drop') }), stN(S, 'drop'), armed ? 'wax' : 'parch');
  }
  // a note picked up (TASKS 2176): a loose torn sheet with its seal, as the saves' question, its keys inked on it
  function note(S) { const N = D.NOTES.byId[S.note.id], P = D.UI.note(); if (!N) return; dim(0.6);
    KIT.panel('note', P.x, P.y, P.w, P.h, 'torn'); KIT.seal(P.x + P.w / 2, P.y + 18, 0.9);
    KIT.ink('nt_t', N.title, P.x + 50, P.y + 66, { size: 34, fit: P.w - 100, col: KIT.INK.r, bold: true }); KIT.rule(P.x + 50, P.y + 96, P.w - 100, 0.6);
    wrapLab('nt_s', N.text, P.x + 50, P.y + 126, P.w - 100, 28, INK.t); KIT.ink('nt_k', TXT('hud.note.keys'), P.x + P.w / 2, P.y + P.h - 40, { size: 24, al: 0.5, col: KIT.INK.d }); }
  function notes(S) { const L0 = S.meta.notes || [], pg = S.notesPage || 0, U = D.UI.notes(L0.length, pg), B = U.B, G = U.G, at = (id) => U.r.find((q) => q.id === id), I = KIT.INK;
    jBook('ns', S, U, TXT('hud.notes'), 'tab:notes', '');
    if (!L0.length) { wrapLab('ns_none', TXT('hud.notes.none'), G.lx + 20, B.y + 140, G.lw - 40, 26, INK.t); sealedPage(G, B.y + 180, B.y + B.h - 60); return; }
    const sel = D.NOTES.byId[S.noteSel] || D.NOTES.byId[L0[0]];
    U.r.filter((q) => q.id.startsWith('n:')).forEach((b) => { const N = D.NOTES.byId[L0[b.i]], on = N === sel, lit = S.hover === b.id; if (!N) return; listRow('ns_r' + b.i, b, on, lit);
      KIT.ink('ns_n' + b.i, N.title, b.x + b.pad, b.y + b.h / 2 + 1, { size: 22, fit: b.w - 2 * b.pad, col: lit || on ? I.r : N.kind === 'secret' ? '#24406a' : N.kind === 'boss' ? I.g : I.t }); });
    if (sel) { KIT.ink('ns_dn', sel.title, U.text.x, U.text.y, { size: 32, fit: U.text.w, col: I.r, bold: true }); wrapLab('ns_dt', sel.text, U.text.x, U.text.y + 56, U.text.w, 26, INK.t); }
    KIT.button('ns_p', Object.assign({}, at('prev'), { label: TXT('hud.notes.prev') }), stN(S, 'prev', at('prev').on)); KIT.button('ns_nx', Object.assign({}, at('next'), { label: TXT('hud.notes.next') }), stN(S, 'next', at('next').on));
    KIT.ink('ns_pg', TXT('hud.notes.page', { p: pg + 1, n: Math.max(1, Math.ceil(L0.length / U.per)) }), U.page.x, U.page.y, { size: 22, al: 0.5, col: I.d }); }
  // ---------------- a town workshop (R-32, TASKS 1013): the smith's reforging, the enchanter's enchanting ----------------
  function craft(S, R, t) {
    const h = R.hero, U = D.UI.craft(h.bag.length, S.bagTab), P = U.P, c = S.craft, forge = c.kind === 'forge', it = SIM.Q.craftItem(S, R), at = (id) => U.r.find((q) => q.id === id);
    dim(0.55); KIT.panel('craft', P.x, P.y, P.w, P.h, 'leather');
    if (!forge) { G.blend('add'); L.glow(P.x + 1170, P.y + 90, 360, [0.3, 0.5, 1], 0.12 + 0.03 * Math.sin(t * 2)); G.blend(); }
    KIT.banner('cr_t', P.x + 375, P.y + 22, 560, forge ? TXT('hud.craft') : TXT('hud.craft.2'), { h: 72, size: 34 });
    purse('craft', S, R, forge ? [['gold']] : [['gold'], ['shards']], P.x + P.w - 130, P.y + 60, 1);
    lab('cr_eq', TXT('hud.craft.3'), P.x + 60, P.y + 146, { size: 22, col: '#cdb89a' }); bagTabs('cr_tb', U, S);
    for (const b of U.r) { if (b.id.startsWith('eq:')) slot(S, b, h.eq[b.slot], b.slot); else if (b.id.startsWith('bag:')) slot(S, b, h.bag[b.i]); else continue;
      if (b.id === c.sel) edge(b.x - 5, b.y - 5, b.w + 10, b.h + 10, forge ? [1, 0.8, 0.4] : [0.55, 0.75, 1], 3); }
    const X = P.x + 860, help = forge ? TXT('hud.craft.help') : TXT('hud.craft.help.2');
    wrapLab('cr_help', help, X, P.y + 146, 620, 21, '#cdb89a');
    if (!it) lab('cr_pick', TXT('hud.craft.5'), X, P.y + 300, { size: 26, col: C.text });
    else { const b = { id: 'cr_sel', x: X, y: P.y + 220, w: 104, h: 104 }; slot(S, b, it);
      lab('cr_n', SIM.Q.itemName(it), X + 130, P.y + 250, { size: 28, col: hex(D.RARITY[it.rar].col) }); lab('cr_r', TXT('hud.craft.6', { name: D.RARITY[it.rar].name, lvl: it.lvl }), X + 130, P.y + 290, { size: 20, col: '#cdb89a' });
      const rows = Object.entries(it.mods || {}).map(([k, v]) => [D.AFFIXES.find((a) => a.k === k).label.replace('{v}', v), '#8fd98a']).concat((it.ench || []).map((e) => [TXT('hud.craft.rows', { p1: D.AFFIXES.find((a) => a.k === e.k).label.replace('{v}', e.v) }), '#9cc8ff']));
      if (!rows.length) rows.push([TXT('hud.craft.7'), '#cdb89a']);
      rows.forEach(([s0, col], i) => lab('cr_m' + i, s0, X, P.y + 360 + i * 32, { size: 22, col }));
      const k = SIM.Q.craftCost(S, R, it), btn = Object.assign({}, at('do'), { on: k.can && h.gold >= k.gold && S.meta.shards >= k.shards, label: !k.can ? k.why : TXT('hud.craft.btn.label', { p1: forge ? TXT('hud.craft.btn.label.2') : TXT('hud.craft.btn.label.3'), gold: k.gold, p3: k.shards ? TXT('hud.craft.btn.label.4', { shards: k.shards }) : '' }) });
      KIT.button('cr_do', btn, KIT.st(S, 'do', btn.on), 'wax');
      if (k.can && !forge) lab('cr_risk', k.fail ? TXT('hud.craft.8', { p1: Math.round(k.fail * 100) }) : TXT('hud.craft.9'), X + 310, btn.y - 26, { size: 21, al: 0.5, col: k.fail ? '#e0a070' : '#8fd98a' }); }
    if (c.res && S.t - c.res.t < 4) lab('cr_res', c.res.s, X + 310, P.y + P.h - 60, { size: 23, al: 0.5, col: c.res.ok ? '#8fd98a' : '#e0604f', a: 1 - L.SS(3.4, 4, S.t - c.res.t) });
    else refusal(S, X + 310, P.y + P.h - 60);
    KIT.button('cr_talk', at('talk'), KIT.st(S, 'talk'));
    closeBtn('cr_x', U, S);
    worldHint('cr_keys', TXT('hud.craft.10'), P.y + P.h + 34);
    const hb = U.r.find((q) => q.id === S.hover), hi = hb && (hb.id.startsWith('eq:') ? h.eq[hb.slot] : hb.id.startsWith('bag:') ? h.bag[hb.i] : null);
    if (hi) tooltip(S, hi, hb, h, [TXT('hud.craft.11'), C.gold]);
  }
  // ---------------- the town's storage chest (R-33, TASKS 1012): gear left for the heroes to come ----------------
  function stash(S, R, t) {
    const h = R.hero, U = D.UI.stash(h.bag.length, S.bagTab), P = U.P, T = SIM.Q.stashOf(S), n = D.STASH.cells, dr = S.drag, held = (id) => dr && dr.from === id;
    dim(0.5); KIT.panel('stash', P.x, P.y, P.w, P.h, 'leather');
    KIT.banner('st_t', P.x + P.w / 2, P.y + 22, 460, TXT('hud.stash'), { h: 72, size: 34 });
    lab('st_s', TXT('hud.stash.2'), P.x + P.w / 2, P.y + 140, { size: 21, al: 0.5, col: '#cdb89a' });
    for (const b of U.r) if (b.id.startsWith('stash:')) slot(S, b, held(b.id) ? rest(T.items[b.i], dr) : T.items[b.i], undefined, 1);
    lab('st_cells', TXT('hud.stash.4', { n: T.items.filter(Boolean).length, max: n }), P.x + 80 + 632, P.y + 450, { size: 21, al: 1, col: '#cdb89a' });
    bagTabs('st_tb', U, S);
    for (const b of U.r) if (b.id.startsWith('bag:')) slot(S, b, held(b.id) ? rest(h.bag[b.i], dr) : h.bag[b.i]);
    sortBtns('st_', U, S);
    { const s = TXT('hud.stash.6'), q = L.labelW(0, s, { size: 26 }) > P.w - 120 ? dotHalves(s, 26) : [s]; q.forEach((v, i) => lab('st_help' + i, v, W / 2, P.y + P.h - 36 - (q.length - 1 - i) * 30, { size: 26, al: 0.5, col: '#b8a48a' })); }
    closeBtn('st_x', U, S);
    if (S.split) { refusal(S, W / 2, P.y + 476); return splitAsk(S, R); }
    if (dr) { const it = dr.from.startsWith('bag:') ? h.bag[+dr.from.split(':')[1]] : T.items[+dr.from.split(':')[1]]; if (it) held1(it, dr); dropChip(S, U); refusal(S, W / 2, P.y + 476); return; }
    const hb = U.r.find((q) => q.id === S.hover), it = hb && (hb.id.startsWith('bag:') ? h.bag[hb.i] : hb.id.startsWith('stash:') && hb.i < n ? T.items[hb.i] : null);
    if (it) tooltip(S, it, hb, h, [hb.id.startsWith('bag:') ? TXT('hud.stash.8') : TXT('hud.stash.9'), C.gold], null, [10, 10, W - 10, P.y + P.h - 70]);
    refusal(S, W / 2, P.y + 476);
  }
  // ---------------- the town's ring of stones: the open portal (TASKS 1007) ----------------
  // the town's gate out (TASKS 1149): give up, or end the run won past the campaign's last boss
  function leave(S, R) {
    const U = D.UI.leave(), P = U.P, done = SIM.Q.campaignDone(R);
    dim(0.6); KIT.panel('leave', P.x, P.y, P.w, P.h, 'leather');
    KIT.banner('lv_t', W / 2, P.y + 16, 460, TXT('hud.leave'), { h: 76, size: 36 });
    wrapLab('lv_s', done ? TXT('hud.leave.done') : TXT('hud.leave.give'), P.x + 48, P.y + 122, P.w - 96, 26, KIT.INK.cream);
    KIT.button('lv_go', Object.assign({}, U.r[0], { label: done ? TXT('hud.leave.goDone') : TXT('hud.leave.goGive') }), askSt(S, U, 'go'));
    KIT.button('lv_stay', U.r[1], askSt(S, U, 'stay'));
    KIT.light('lv_help', TXT('hud.leave.keys'), W / 2, P.y + P.h + 34, { size: 26, al: 0.5, col: '#a89880' });
  }
  // an event's question (TASKS 361): its name, what it asks, and the two answers its entry words
  function eventAsk(S, R) {
    const E = (R.events || [])[R.evAsk]; if (!E) return; const P0 = D.EVENTS.pool[E.id], bet = SIM.Q.eventBet(R, E), U = D.UI.event(!!bet), P = U.P;
    dim(0.6); KIT.panel('event', P.x, P.y, P.w, P.h, 'leather');
    KIT.banner('ev_t', W / 2, P.y + 16, 460, P0.name, { h: 76, size: 36 });
    // the window keeps the longest question's size; a shorter one sits in the middle between the ribbon and the buttons (TASKS 2174: a
    // three-line question left a strip of 200 px under it)
    const say = SIM.Q.eventSay(E), EV = { size: 26, top: 100, bot: bet ? U.textBot : 100 }, n = wrapWords(say.replace(/\*\*/g, ''), P.w - 96, EV.size).length, bh = n * (EV.size + 7) - 7;
    wrapLab('ev_s', say, P.x + 48, P.y + EV.top + Math.max(0, (P.h - EV.top - EV.bot - bh) / 2) + EV.size / 2, P.w - 96, EV.size, KIT.INK.cream);
    KIT.button('ev_yes', Object.assign({}, U.r[0], { label: P0.yes }), askSt(S, U, 'evYes'));
    KIT.button('ev_no', Object.assign({}, U.r[1], { label: P0.no }), askSt(S, U, 'evNo'));
    if (bet) { const N = U.num, I = KIT.INK;
      KIT.ink('ev_bet', TXT('hud.event.bet', { n: bet.n }), N.x + N.w / 2, N.y + N.h / 2 - 4, { size: 30, al: 0.5, col: I.cream, bold: true });
      KIT.ink('ev_bet_top', TXT('hud.event.betTop', { n: bet.topN }), N.x + N.w / 2, N.y + N.h / 2 + 24, { size: 20, al: 0.5, col: '#a89880' });
      for (const b of U.r.slice(2)) KIT.button('ev_' + b.id, b, askSt(S, U, b.id, b.id === 'evLess' ? bet.k > 1 : bet.k < bet.top)); }
    KIT.light('ev_help', bet ? TXT('hud.event.betKeys') : TXT('hud.event.keys'), W / 2, P.y + P.h + 34, { size: 26, al: 0.5, col: '#a89880' });
  }
  const bossName = (f) => (D.ENEMIES[D.stageOf('campaign', f).boss] || { name: '' }).name;
  // a hall's row has the key, as the hall stays open for good, the scroll's portal its scroll
  function gate(S, R, t) {
    const o = SIM.Q.gateWays(R, S), U = D.UI.gate(o.length), P = U.P, I = KIT.INK;
    dim(0.6); G.blend('add'); L.glow(W / 2, P.y + 60, 380, [0.45, 0.55, 1], 0.12 + 0.03 * Math.sin(t * 2)); G.blend();
    KIT.panel('gate', P.x, P.y, P.w, P.h, 'leather');
    KIT.banner('gt_t', W / 2, P.y + 16, 460, TXT('hud.gate'), { h: 76, size: 36 });
    KIT.light('gt_s', TXT('hud.gate.2'), W / 2, P.y + 118, { size: 22, al: 0.5, col: '#cdb89a' });
    o.forEach((q, i) => { const b = U.r[i], st = stN(S, b.id), x = b.tx, iw = b.tw, is = Math.min(48, b.h - 12);
      const nm = q.k === 'boss' ? TXT('hud.gate.boss', { name: bossName(q.f), f: q.f }) : TXT('hud.gate.3', { f: q.f });
      const ds = q.k === 'boss' ? TXT('hud.gate.boss.2') : q.from === 'gate' ? TXT('hud.gate.hall') : TXT('hud.gate.5');
      KIT.nine('btn', b.x, b.y, b.w, b.h, { u: { grade: st.hover ? HOT : [1, 1, 0, 1] } }); L.uiBox('gt_r' + i, b.x + 30, b.y, b.w - 60, b.h, 2);
      icon(q.k === 'boss' ? 'it_key' : 'it_scroll', b.x + 44, b.y + (b.h - is) / 2, is);
      KIT.ink('gt_n' + i, nm, x, b.full ? b.y + 26 : b.y + b.h / 2 + 8, { size: 26, fit: iw, col: st.hover ? I.r : I.t });
      if (b.full) KIT.ink('gt_d' + i, ds, x, b.y + 52, { size: 18, fit: iw, col: I.d }); });
    KIT.button('gt_leave', U.r[o.length], stN(S, 'leave'));
    keysPlate('gt_help', TXT('hud.gate.6'), P.y + P.h + 34, '#a89880');
  }
  let endErr = null;
  const END_SHADE = { x: 206, y: 230, w: 1508, h: 632, a: 0.88 };
  // the end page's rows from its top, and the blocks under the rule from the rule
  const END_PAGE = { rowTop: 94, rowStep: 40, ruleGap: 46, reward: 38, rewardStep: 42, donations: 124, totalRule: 156, total: 200, goal: 266 };
  function end(S, t) {
    const r = S.result || {}, win = S.screen === 'win', damage = (r.damage || []).slice(-3), last = damage[damage.length - 1];
    backdrop(t);
    const quit = r.abandoned && r.test, title = win ? TXT('hud.end') : quit ? TXT('hud.end.test') : r.abandoned ? TXT('hud.end.2') : TXT('hud.end.3');
    KIT.banner('e_t', W / 2, 18, Math.max(560, lw('e_t_m', title, { size: 52, bold: true }) + 300), title, { h: 108, size: 52 });
    KIT.light('e_s', win ? (r.mode === 'cave' ? TXT('hud.end.4') : r.mode === 'magma' ? TXT('hud.end.5', { name: D.ENEMIES[D.RUNS.magma.boss(D.RUNS.magma.floors)].name }) : TXT('hud.end.6')) : quit ? TXT('hud.end.test.2') : r.abandoned ? TXT('hud.end.7a') : TXT('hud.end.7'), W / 2, 168, { size: 26, al: 0.5, col: '#d9c8a8' });
    // a shade under both panels and the 30 px between them: the backdrop's lit column read there as an orange strip (TASKS 2175)
    L.solid(END_SHADE.x, END_SHADE.y, END_SHADE.w, END_SHADE.h, [0.04, 0.025, 0.02], 0, 0, 0, END_SHADE.a);
    KIT.panel('e_story', 200, 220, 420, 650, 'leather', { pad: 0 });
    const wrap = (id, s, x, y, width, size, col, al = 0) => {
      const words = String(s).split(' '), lines = []; let line = '';
      for (const w of words) { const next = line ? line + ' ' + w : w;
        if (line && lw(id + '_measure', next, { size }) > width) { lines.push(line); line = w; } else line = next; }
      if (line) lines.push(line);
      lines.forEach((v, i) => lab(id + i, v, x, y + i * (size + 7), { size, col, al })); return lines.length * (size + 7);
    };
    lab('e_story_t', win ? TXT('hud.end.8') : quit ? TXT('hud.end.test.3') : r.abandoned ? TXT('hud.end.9') : TXT('hud.end.10'), 410, 258, { size: 23, al: 0.5, col: C.gold });
    G.blend('add'); L.glow(410, 400, 180, win ? [0.75, 0.5, 0.2] : [0.55, 0.08, 0.06], 0.25); G.blend();
    // a portrait that fails must not take the rest of the screen with it: the buttons are the only way to save the run's log (TASKS 1335)
    if (!r.abandoned) try { SCENE.endActors(r, win, t, 410, 490); } catch (e) { if (!endErr) { endErr = e; console.error(e); } L.pre = L.sp = null; G.blend(); }
    if (!win && (!last || !last.actor || r.abandoned)) icon(r.abandoned ? 'it_scroll' : last && last.src === 'spike' ? 'trap_spike' : 'bf_burn', 346, 340, 128);
    const actor = last && last.actor, name = win ? (D.runOf(r.mode).won || TXT('hud.end.name')) : quit ? TXT('hud.end.test.name') : r.abandoned ? TXT('hud.end.name.2') : actor ? (actor.elite && actor.type !== 'boss' ? D.eliteName(actor) : D.ENEMIES[actor.type].name) : SIM.Q.damageName(last && last.src);
    const ny = win ? 590 : 540, y = ny + wrap('e_cause', name, 410, ny, 350, 28, C.text, 0.5);
    if (!win && !r.abandoned && last) {
      lab('e_last', TXT('hud.end.11', { p1: Math.round(last.n) }), 410, y + 12, { size: 24, al: 0.5, col: KIT.INK.gold, out: '#2a0d08' });
      lab('e_recent', TXT('hud.end.12'), 234, 686, { size: 21, col: C.dim });
      damage.slice().reverse().forEach((d, i) => {
        const src = SIM.Q.damageName(d.src), size = Math.min(20, Math.floor(20 * 280 / Math.max(280, lw('e_src_m' + i, src, { size: 20 }))));
        lab('e_src' + i, src, 234, 724 + i * 38, { size }); lab('e_dmg' + i, '−' + Math.round(d.n), 588, 724 + i * 38, { size: 21, al: 1, col: '#ffb49a', out: '#2a0d08' });
      });
    // an ended test (TASKS 2003) names which test it was: the fire's shards and the run remembered were the line of a real run
    } else wrap('e_flavor', win ? (D.runOf(r.mode).wonText || TXT('hud.end.13')) : quit ? TXT('hud.load.test', { name: D.runOf(r.mode).name }) : TXT('hud.end.14'), 234, 674, 350, 25, C.dim);
    const C2 = r.C || { floors: 0, foes: 0, kills: 0, lootN: 0, loot: 0, secN: 0, sec: 0, pct: 0 }, pc = (k, n) => Math.floor(100 * Math.min(1, k / n)) + '%';
    const runRows = [r.record ? [TXT('hud.end.runRows'), (r.deepest || r.floor) + (r.record.fresh ? TXT('hud.end.runRows.2') : TXT('hud.end.runRows.3', { best: r.record.best }))] : [TXT('hud.end.runRows.4'), r.deepest || r.floor], ...(r.campaignWon ? [[TXT('hud.end.runRows.5'), TXT('hud.end.runRows.6')]] : []), [TXT('hud.end.runRows.7'), r.lvl], [TXT('hud.end.runRows.8'), fmtT(r.time || 0)], [TXT('hud.end.runRows.9'), r.gold], [TXT('hud.end.runRows.10'), r.kills]];
    const doneRows = [[TXT('hud.end.doneRows'), C2.foes ? C2.kills + '/' + C2.foes + ' · ' + pc(C2.kills, C2.foes) : '—'], [TXT('hud.end.doneRows.2'), C2.lootN ? C2.loot + '/' + C2.lootN + ' · ' + pc(C2.loot, C2.lootN) : '—'],
      [TXT('hud.end.doneRows.3'), C2.secN ? C2.sec + '/' + C2.secN + ' · ' + pc(C2.sec, C2.secN) : '—'], [TXT('hud.end.doneRows.4'), C2.passed ?? C2.floors], [TXT('hud.end.doneRows.5'), Math.round(100 * C2.pct) + '%']];
    const bx = 650, by = 220, I = KIT.INK, E = END_PAGE, rowY = (i) => by + E.rowTop + i * E.rowStep;
    // the rule follows the longer column, and all below it follows the rule
    const ruleY = rowY(Math.max(runRows.length, doneRows.length) - 1) + E.ruleGap, below = (dy) => ruleY + dy;
    page('e_box', bx, by, 1070, 650);
    KIT.ink('e_h1', TXT('hud.end.15'), bx + 30, by + 46, { size: 28, col: I.r }); KIT.ink('e_h2', TXT('hud.end.16'), bx + 570, by + 46, { size: 28, col: I.r });
    // whose run it was (TASKS 1879), across from «Забег»
    if (r.hero) KIT.ink('e_who', r.hero.name ? TXT('hud.end.who', { name: r.hero.name, cls: D.clsOf(r.hero).name.toLowerCase() }) : D.clsOf(r.hero).name, bx + 480, by + 48, { size: 24, al: 1, fit: 300, col: I.d });
    runRows.forEach(([n, v], i) => { const y = rowY(i), tw = KIT.ink('e_n' + i, n, bx + 30, y, { size: 24, col: I.d }), vw = KIT.ink('e_v' + i, v, bx + 480, y, { size: 24, al: 1 }); KIT.leader(bx + 30 + tw + 12, bx + 480 - vw - 10, y + 6); });
    doneRows.forEach(([n, v], i) => { const y = rowY(i), tw = KIT.ink('e_cn' + i, n, bx + 570, y, { size: 24, col: I.d }), vw = KIT.ink('e_cv' + i, v, bx + 1040, y, { size: 24, al: 1, col: I.g }); KIT.leader(bx + 570 + tw + 12, bx + 1040 - vw - 10, y + 6); });
    KIT.rule(bx + 30, ruleY, 1010, 0.7);
    const base = r.base ?? r.bonus ?? 0, sb = r.statBonus || 0;
    const rew = [[TXT('hud.end.rew'), '+' + (r.found ?? (r.shards - base - sb))],
      [TXT('hud.end.rew.2', { goldPer: SIM.REWARD.goldPer, p2: r.win ? TXT('hud.end.rew.3', { win: r.win }) : '' }), '+' + base]];
    rew.forEach(([n, v], i) => { KIT.ink('e_rn' + i, n, bx + 30, below(E.reward + i * E.rewardStep), { size: 23, col: I.d }); KIT.ink('e_rv' + i, v, bx + 1040, below(E.reward + i * E.rewardStep), { size: 24, al: 1, col: SOUL }); });
    if (r.donations) KIT.ink('e_donations', TXT('hud.end.17', { donations: r.donations }), bx + 30, below(E.donations), { size: 21, col: I.d });
    KIT.rule(bx + 30, below(E.totalRule), 1010, 0.7);
    KIT.ink('e_tn', TXT('hud.end.18'), bx + 30, below(E.total), { size: 32 }); KIT.ink('e_tv', '+' + r.shards, bx + 1040, below(E.total), { size: 32, al: 1, col: SOUL });
    const up = S.meta.up || {}, available = D.metaFor(S.meta.cls).filter((m) => (up[m.id] || 0) < m.max), affordable = available.find((m) => m.cost(up[m.id] || 0) <= S.meta.shards), next = affordable || available.slice().sort((a, b) => a.cost(up[a.id] || 0) - b.cost(up[b.id] || 0))[0];
    const rank = ['I', 'II', 'III', 'IV', 'V'], goal = next ? next.name + ' ' + rank[up[next.id] || 0] : '';
    const line = affordable ? TXT('hud.end.line', { goal }) : next ? TXT('hud.end.line.2', { goal, p2: next.cost(up[next.id] || 0) - S.meta.shards }) : TXT('hud.end.line.3');
    const goalH = wrap('e_goal', line, bx + 30, below(E.goal), 1000, 25, I.g), unlockShortfall = D.nextUnlockShortfall(S.meta);
    if (unlockShortfall) wrap('e_unlock', TXT('hud.end.unlock', { n: unlockShortfall }), bx + 30, below(E.goal) + goalH, 1000, 25, I.g);
    for (const b of D.UI.end(r.log, r.town)) KIT.button('eb_' + b.id, b, stN(S, b.id, b.on), b.id === 'again' ? 'wax' : 'parch');
    // what the journal button gives (TASKS 1863 и): a file, so the player knows where it went
    if (S.hover === 'log' && r.log) lab('eb_log_tip', TXT('hud.end.logTip'), W / 2, 1030, { size: 22, al: 0.5, col: C.dim });
  }
})();
