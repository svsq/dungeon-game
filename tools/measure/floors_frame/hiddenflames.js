// body for tools/measure/motion/evalq.mjs: the standing lights the looks' QA states draw a flame for (on screen, seen as the scene's
// `known` reads it) whose own cell the hero has not seen, so the flame burns over unseen dark with none of its floor drawn round it,
// and those standing in a hall the hero has not opened (their cell revealed past a thin wall, the hall itself still dark).
// and those burning in a dark room (the event's room, drawn black: the flame a lone dot over it).
// (the zone_ states show the whole map seen by design and are left out)
const T = DATA.TILE, Q = SCENE.QA(), STAND = Object.assign({}, DATA.STAND_FLAME, ...Object.values(DATA.FLOOR_LOOKS).map((L) => L.light.flame || {})), standOf = (d) => STAND[d.alt] || STAND[d.n], out = { states: 0, drawn: 0, unseenCell: 0, hallUnopened: 0, inDarkRoom: 0, cases: [] };
for (const [name, mk] of Q.states.filter((s) => /^(redbrick|glacier)/.test(s[0]))) { const S = typeof mk === 'function' ? mk() : mk, R = S.run; if (!R || !R.map || !R.seen) continue;
  const m = R.map, cam = R.cam, seenAt = (x, y) => R.seen[Math.floor(y / T) * m.W + Math.floor(x / T)];
  const onScreen = (x, y) => x > cam[0] - 120 && x < cam[0] + 1920 + 120 && y > cam[1] - 120 && y < cam[1] + 1080 + 180;
  out.states++;
  for (const d of m.decor) { if (d.wall || !standOf(d) || d.unlit) continue; if (!onScreen(d.x, d.y) || !(seenAt(d.x, d.y) || seenAt(d.x, d.y + 40))) continue; out.drawn++;
    const at = `${name}: ${d.alt || d.n} at ${Math.floor(d.x / T)},${Math.floor(d.y / T)}`, hall = DUNGEON.roomAt(m, d.x, d.y - 1);
    if (!seenAt(d.x, d.y)) { out.unseenCell++; out.cases.push(at + ' (cell unseen)'); }
    else if ((m.events || []).some((e) => e.id === 'dark' && e.room === hall) && !d.unlit) { out.inDarkRoom++; out.cases.push(at + ' (dark room)'); }
    else if (hall >= 0 && R.rseen && !R.rseen[hall]) { out.hallUnopened++; out.cases.push(at + ` (hall ${hall} not opened)`); } } }
return out;
