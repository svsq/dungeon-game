import fs from 'node:fs';
import path from 'node:path';
import { clearPairs, keepFrame, openQaPage } from './lib/qapage.mjs';

const args = process.argv.slice(2), out = args.includes('--out') ? args[args.indexOf('--out') + 1] : 'frames/cavecheck'; clearPairs(out);
const CAVE = { prefixes: ['cave_', 'serpent_', 'magma_'], names: ['zone_cave', 'zone_magma', 'completion_85', 'win_cave', 'win_cave_worst', 'crab_facings', 'skel_ranged', 'eel_states'] };
const { page, errors, close } = await openQaPage();
try {
  let names;
  const only = args.includes('--only') ? args[args.indexOf('--only') + 1].split(',') : null;
  if (args.includes('--input')) {
    const states = JSON.parse(fs.readFileSync(args[args.indexOf('--input') + 1], 'utf8'));
    names = await page.evaluate((states) => { window.caveQA = { states }; return states.map(([n]) => n); }, states);
    if (only) names = names.filter((n) => only.includes(n));
  } else names = await page.evaluate(({ only, CAVE }) => {
    // only the named states are built: the whole QA set held ~6 GB
    window.caveQA = SCENE.QA(only ? (n) => only.includes(n) : (n) => CAVE.prefixes.some((p) => n.startsWith(p)) || CAVE.names.includes(n));
    return window.caveQA.states.map(([n]) => n);
  }, { only, CAVE });
  if (new Set(names).size !== names.length) errors.push('duplicate QA state names');
  if (!names.length) errors.push('no requested QA states found');
  if (args.includes('--only')) for (const name of args[args.indexOf('--only') + 1].split(',')) if (!names.includes(name)) errors.push('missing requested QA state ' + name);
  for (const required of ['zone_magma', 'magma_fog', 'magma_fog_walk', 'magma_surge_unseen', 'magma_surge_unseen_none', 'magma_islet', 'magma_crustfall', 'magma_crustclimb', 'magma_hall_sanctum', 'magma_hall_forge', 'magma_hall_nest', 'magma_hall_prison', 'magma_vent_rest', 'magma_react', 'magma_brink', 'magma_terrace_step', 'magma_surge_warn', 'magma_surge_front', 'magma_surge_flood', 'magma_hall', 'magma_crossing', 'magma_bridge_rock', 'magma_lava', 'magma_fall', 'magma_light', 'magma_props', 'magma_camp', 'cave_spring', 'cave_breach', 'cave_hall', 'cave_crossing', 'zone_cave', 'win_cave', 'cave_known_dark', 'cave_known_boundary', 'cave_monsters', 'eel_states', 'skel_ranged', 'cave_flood_complete', 'cave_phase2_attack', 'cave_fireball_deep_0', 'cave_fireball_deep_1', 'cave_fireball_deep_2']) if (!args.includes('--only') && !args.includes('--input') && !names.includes(required)) errors.push('missing state ' + required);
  const report = {};
  for (const name of names) {
    const result = await page.evaluate((name) => {
      const S = structuredClone(window.caveQA.states.find(([n]) => n === name)[1]);
      const before = JSON.stringify(S);
      SCENE.state = S; SCENE.render(S.t + 0.01);
      const canvas = document.getElementById('c'), url = canvas.toDataURL();
      SCENE.render(S.t + 0.01);
      const repeatUrl = canvas.toDataURL(), deterministic = url === repeatUrl;
      const damageText = name.startsWith('cave_fraction_') ? window.__UI.filter((u) => u.k === 'text' && /^(dn|hu|ab)\d+$/.test(u.id)).map((u) => u.s) : null;
      let actorVisible = null, actorCalls = [];
      if (name.startsWith('win_cave') || name === 'crab_facings' || (name.startsWith('cave_fireball_') && !name.endsWith('_hit'))) {
        const draw = G.draw, textures = Object.keys(ASSETS).filter((n) => n.startsWith(name.startsWith('win_cave') ? 'serpent__' : 'crab__')).map((n) => G.tex(n));
        G.draw = (p, u, xf, ...args) => { if ((name.startsWith('cave_fireball_') && !name.endsWith('_hit')) ? p === LIB.P.fireball : textures.includes(u.u_tex)) { actorCalls.push({ texture: Object.keys(ASSETS).find((n) => G.tex(n) === u.u_tex), alpha: u.u_alpha, grade: u.u_grade, tint: u.u_tint, snap: u.u_snap, bone0: u.u_bone0, src: u.u_src, cut: u.u_cut, xf }); return; } return draw(p, u, xf, ...args); };
        // an outline's copies of the same parts go through G.drawN (TASKS 2031): left out with them (re-review of PR 62)
        const drawN = G.drawN; G.drawN = (p, u, ...args) => (!(name.startsWith('cave_fireball_') && !name.endsWith('_hit')) && textures.includes(u.u_tex) ? undefined : drawN(p, u, ...args));
        try { SCENE.render(S.t + 0.01); actorVisible = url !== canvas.toDataURL(); } finally { G.draw = draw; G.drawN = drawN; }
      }
      const R = S.run, m = R && R.map, h = R && R.hero;
      const exitValid = name === 'cave_arena_exit' ? R.bossDead && R.en.filter((e) => DATA.BOSSES[e.type]).every((e) => e.deadT >= 0) && !window.__UI.some((u) => u.id === 'bossbar') : null;
      return { url, damageText, exitValid, pure: before === JSON.stringify(S), repeatUrl: deterministic ? null : repeatUrl, actorVisible, actorCalls, deterministic, seed: m && m.seed, floor: R && R.floor, t: S.t, cam: R && R.cam,
        hero: h && [h.x, h.y], heroCell: h && SIM.cell(m, Math.floor(h.x / DATA.TILE), Math.floor(h.y / DATA.TILE)), hints: R && SIM.completionHints(R).map((o) => o.kind),
        // the staged magma kinds (TASKS 454: an imp put off screen by doubled coordinates, another left standing in the lava)
        actors: /^magma_(imp|golem|salamander|ember|priest)$/.test(name) ? R.en.filter((e) => e.deadT < 0).map((e) => { const Z = R.zoom || DATA.ZOOM || 1, vw = 1920 / Z, vh = 1080 / Z;
          return { id: e.id, type: e.type, st: e.st, on: e.x > R.cam[0] + 20 && e.x < R.cam[0] + vw - 20 && e.y > R.cam[1] + 40 && e.y < R.cam[1] + vh, cell: SIM.cell(m, Math.floor(e.x / DATA.TILE), Math.floor(e.y / DATA.TILE)) }; }) : null };
    }, name);
    await keepFrame(page, out, name, result, errors); report[name] = result;
    if (result.damageText && JSON.stringify(result.damageText) !== JSON.stringify([name.endsWith('_hit') ? '17' : name.endsWith('_hurt') ? '-17' : 'щит 17'])) errors.push(name + ': fractional damage text ' + result.damageText);
    if (result.actorVisible === false) errors.push(name + ': actor body invisible');
    if (!result.pure) errors.push(name + ': render mutated simulation state');
    if (result.exitValid === false) errors.push(name + ': exit fixture has a living boss or boss HUD');
    if (['cave_spring', 'cave_breach'].includes(name) && result.heroCell !== 1) errors.push(name + ': hero off walkable floor');
    if (result.hints && result.hints.includes('secret')) errors.push(name + ': secret hint remains');
    for (const a of result.actors || []) { if (!a.on) errors.push(`${name}: ${a.type} ${a.id} off screen`);
      if (a.cell === 3 && a.type !== 'salamander' && a.st !== 'leap') errors.push(`${name}: ${a.type} ${a.id} stands in the lava`);
      if (a.cell !== 1 && a.cell !== 3) errors.push(`${name}: ${a.type} ${a.id} off the floor (cell ${a.cell})`); }
  }
  // (a surge over unexplored floor draws nothing: the frame is the frame without it, TASKS 475 review)
  { const a = path.join(out, 'magma_surge_unseen.png'), b = path.join(out, 'magma_surge_unseen_none.png');
    if (fs.existsSync(a) && fs.existsSync(b) && !fs.readFileSync(a).equals(fs.readFileSync(b))) errors.push('magma_surge_unseen: the surge shows over unexplored floor'); }
  fs.writeFileSync(path.join(out, 'report.json'), JSON.stringify({ states: report, errors }, null, 2));
} finally { await close(); }
console.log(errors.length ? errors.join('\n') : 'cavecheck: ok');
if (errors.length) process.exitCode = 2;
