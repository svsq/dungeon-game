// node tools/floorcheck.mjs [--out frames/floorcheck] [--only a,b] [--strict-art]
// The floors of the look runs (TEST_RUNS, DATA.LOOK_RUN_IDS): every QA state of each dressed look renders without a page error, from the same
// state twice alike (GPU rounding aside), without touching the sim; the states each look must have are the ones SCENE.QA() names for
// it (`lookNames`): a frame of the floor, its rim, its light, the way in, each hall plan it weighs, each terrain detail its relief takes,
// each kind of its small waters, the boss floor's hall, the top walls' details, its lamps and a web in a top corner; each web or nest picture is drawn spun
// into the top corner its look's `spun` names. Each is staged where it says: the hero on floor, in view, out of a secret room still shut, the plan's hall
// or the boss's under his feet, the frame not dark. Each look with a brightness record (data_looks.js `bright`) holds its concept
// frame's brightness in its floors' halls and ways as play shows them (tools/lib/lookbright.mjs; not with --only). The art a look
// names and the manifest lacks is listed per look; with --strict-art it fails the run (until a look's art is all in, the scene leaves
// those pieces out). Exit 2 on any failure.
import fs from 'node:fs';
import path from 'node:path';
import { BAND_KINDS, bandLine, lookBrights, lookSummary, measurePlayFrames, outOfBand } from './lib/lookbright.mjs';
import { clearPairs, keepFrame, openQaPage } from './lib/qapage.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const out = opt('out', 'frames/floorcheck'), only = opt('only', '') ? opt('only', '').split(',') : null, strictArt = args.includes('--strict-art');
// a frame this dark (mean of the channels, 0–255) has lost its floor or its light
const DARKEST_MEAN = 6;
clearPairs(out);
const { page, errors, close } = await openQaPage();
const report = {}, notes = [], bright = {};
try {
  const { names, lookNames } = await page.evaluate(({ only }) => {
    const ids = DATA.LOOK_ENTRIES.map((e) => e.look).filter((id) => DATA.FLOOR_LOOKS[id].dress.decals);
    window.floorQA = SCENE.QA(only ? (n) => only.includes(n) : (n) => ids.some((id) => n === 'zone_' + id || n.startsWith('zone_' + id + '_') || n.startsWith(id + '_')));
    return { names: window.floorQA.states.map(([n]) => n), lookNames: window.floorQA.lookNames };
  }, { only });
  if (new Set(names).size !== names.length) errors.push('duplicate QA state names');
  for (const [id, wanted] of Object.entries(lookNames)) for (const n of wanted) if ((!only || only.includes(n)) && !names.includes(n)) errors.push(`${id}: missing state ${n} (no seed of the search laid it)`);
  if (!names.length) errors.push('no looks states found');
  for (const name of names) {
    const result = await page.evaluate((name) => {
      const S = structuredClone(window.floorQA.states.find(([n]) => n === name)[1]), before = JSON.stringify(S), canvas = document.getElementById('c');
      SCENE.state = S; SCENE.render(S.t + 0.01);
      const url = canvas.toDataURL(); SCENE.render(S.t + 0.01); const repeatUrl = canvas.toDataURL(), deterministic = url === repeatUrl;
      const probe = document.createElement('canvas'); probe.width = 96; probe.height = 54; const px = probe.getContext('2d'); px.drawImage(canvas, 0, 0, 96, 54);
      const data = px.getImageData(0, 0, 96, 54).data; let sum = 0; for (let i = 0; i < data.length; i += 4) sum += data[i] + data[i + 1] + data[i + 2];
      const R = S.run, m = R.map, h = R.hero, Z = R.zoom || DATA.ZOOM || 1, T = DATA.TILE, room = (m.rooms || []).find((r) => h.x >= r.x * T && h.x < (r.x + r.w) * T && h.y >= r.y * T && h.y < (r.y + r.h) * T);
      return { url, repeatUrl: deterministic ? null : repeatUrl, deterministic, pure: before === JSON.stringify(S), mean: sum / (data.length / 4) / 3, look: m.look, seed: m.seed, floor: R.floor,
        heroCell: SIM.cell(m, Math.floor(h.x / T), Math.floor(h.y / T)), heroInView: h.x > R.cam[0] && h.x < R.cam[0] + 1920 / Z && h.y > R.cam[1] && h.y < R.cam[1] + 1080 / Z,
        heroPlan: room ? room.plan || null : null, heroShut: (() => { const q = m.rooms[DUNGEON.roomAt(m, h.x, h.y)]; return !!q && q.type === 'secret' && !(m.secrets || []).some((o) => o.room === q.id && o.open); })(), heroRoomType: room ? room.type : null, bosses: R.en.filter((e) => DATA.BOSSES[e.type] && e.deadT < 0).length, foes: R.en.length };
    }, name);
    await keepFrame(page, out, name, result, errors); report[name] = result;
    if (!result.pure) errors.push(name + ': render mutated simulation state');
    if (result.mean < DARKEST_MEAN) errors.push(`${name}: the frame is dark (mean ${result.mean.toFixed(1)})`);
    if (!result.heroInView) errors.push(name + ': the hero is out of the camera');
    if (result.heroShut) errors.push(name + ': the hero stands in a secret room still shut, drawn as rock');
    if (result.heroCell !== 1 && !name.endsWith('_rift')) errors.push(`${name}: the hero is off walkable floor (cell ${result.heroCell})`);
    const plan = /_plan_(.+)$/.exec(name); if (plan && result.heroPlan !== plan[1]) errors.push(`${name}: the hero stands in a ${result.heroPlan} hall`);
    if (name.endsWith('_boss') && !result.bosses) errors.push(name + ': no boss in the hall');
    if (name.endsWith('_boss') && result.heroRoomType !== 'boss') errors.push(name + ': the hero is not in the boss room');
  }
  if (!only) { const records = await lookBrights(page), frames = await measurePlayFrames(page, { kinds: BAND_KINDS });
    for (const [look, B] of Object.entries(records)) { const s = lookSummary(frames, look);
      if (!s) { errors.push(`${look}: no frame of its floors as play shows them`); continue; }
      bright[look] = { frames: frames.filter((f) => f.look === look).length, reads: bandLine(s, B) }; notes.push(`${look}: brightness in play ${bright[look].reads}`);
      for (const line of outOfBand(s, B)) errors.push(`${look}: brightness ${line}`); } }
  const art = await page.evaluate(() => {
    const T = DATA.TILE, res = {};
    for (const entry of DATA.LOOK_ENTRIES) { const L = DATA.FLOOR_LOOKS[entry.look]; if (!L.dress.decals) continue;
      const named = new Set(Object.values(L.sheets));
      for (let seed = 1; seed <= 3; seed++) { const S = SIM.spawn(0, {}); SIM.step(S, { keys: [] }); S.run = SIM.newRun(S, entry.run, seed);
        for (let f = entry.from; f <= entry.to; f++) { SIM.enterFloor(S, S.run, f); const m = S.run.map;
          for (const d of m.decals) named.add(d.n); for (const d of m.decor) { if (DATA.lookOwns(L, d.n)) named.add(d.n); if (d.alt) named.add(d.alt); } for (const q of m.trim || []) named.add(q.n); } }
      res[entry.look] = { named: named.size, missing: [...named].filter((n) => !ASSETS[n]).sort() }; }
    return res; });
  // a look's webs and nests hang by the top corner they are drawn spun into (`spun`): the picture's alpha in its top corners says which
  const spun = await page.evaluate(async () => { const out = [];
    for (const entry of DATA.LOOK_ENTRIES) { const L = DATA.FLOOR_LOOKS[entry.look]; if (!L.dress.decals) continue;
      for (const n of new Set([...L.webs, ...Object.keys(L.spun)])) { if (!ASSETS[n]) continue;
        const img = new Image(); img.src = 'assets/' + n + '.png'; await img.decode();
        const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const x = c.getContext('2d'); x.drawImage(img, 0, 0);
        const a = x.getImageData(0, 0, c.width, c.height).data, half = Math.floor(c.width / 2); let left = 0, right = 0;
        for (let j = 0; j < Math.floor(c.height / 2); j++) for (let i = 0; i < c.width; i++) { const v = a[(j * c.width + i) * 4 + 3]; if (i < half) left += v; else right += v; }
        const drawn = left >= right ? -1 : 1; if (drawn !== DGX.spunSide(L, n)) out.push(`${entry.look}: ${n} is drawn spun into the top ${drawn < 0 ? 'left' : 'right'} corner, its look says otherwise`); } }
    return out; });
  errors.push(...spun);
  for (const [id, a] of Object.entries(art)) { notes.push(`${id}: ${a.named - a.missing.length} of ${a.named} named pieces of art are in the manifest${a.missing.length ? ', missing: ' + a.missing.slice(0, 8).join(' ') + (a.missing.length > 8 ? ' …' : '') : ''}`);
    if (strictArt && a.missing.length) errors.push(`${id}: ${a.missing.length} pieces of art missing`); }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ states: report, bright, art, errors }, null, 2));
} finally { await close(); }
for (const n of notes) console.log(n);
console.log(errors.length ? errors.join('\n') : `floorcheck: ok (${Object.keys(report).length} states)`);
if (errors.length) process.exitCode = 2;
