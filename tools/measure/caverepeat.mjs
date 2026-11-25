// node tools/measure/caverepeat.mjs [passes] [--only a,b] [--shuffle] [--probe a,b] [--stream] [--finish] [--js v8flags] [--hide hero,weapon] [--out dir]: cavecheck's states rendered twice
// each, as cavecheck renders them, over several passes in one page; prints every state whose first frame differs from its repeat, with
// the state drawn just before it, the pass, and the box and count of differing pixels and their largest step, and saves that pair. --probe: for those states,
// every render target is read back after each of the two renders, and the targets that differ are listed with their own box; a GL error raised by either render is printed with it, and the first draw call (program, uniforms, placement) that differs between the two (--stream: for every state); --finish waits for the GPU before every texture upload; --js passes flags to the page's V8; --hide sets SCENE.hide switches for every render
import fs from 'node:fs';
import path from 'node:path';
import { openGame } from '../gamepage.mjs';

const args = process.argv.slice(2), opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : null);
const passes = +args.find((a) => /^\d+$/.test(a)) || 3, only = opt('--only'), probe = opt('--probe'), out = opt('--out') || 'frames/caverepeat', shuffle = args.includes('--shuffle'), stream = args.includes('--stream'), finish = args.includes('--finish'), hide = opt('--hide');
const CAVE_EXTRA = ['zone_cave', 'zone_magma', 'completion_85', 'win_cave', 'win_cave_worst', 'crab_facings', 'skel_ranged', 'eel_states'];
fs.mkdirSync(out, { recursive: true });
const G = await openGame({ args: opt('--js') ? ['--js-flags=' + opt('--js')] : [] }), { page } = G, found = [];
try {
  const names = await page.evaluate(([only, extra]) => { window.caveQA = SCENE.QA(); const all = window.caveQA.states.map(([n]) => n);
    return only ? all.filter((n) => only.includes(n)) : all.filter((n) => /^(cave|serpent|magma)_/.test(n) || extra.includes(n)); }, [only && only.split(','), CAVE_EXTRA]);
  if (hide) await page.evaluate((hide) => { for (const k of hide.split(',')) SCENE.hide[k] = 1; }, hide);
  if (finish) await page.evaluate(() => { const gl = G.gl; for (const k of ['texImage2D', 'texSubImage2D']) { const f = gl[k].bind(gl); gl[k] = (...a) => { gl.finish(); return f(...a); }; } });
  for (let pass = 0; pass < passes; pass++) {
    const order = shuffle ? names.map((n) => [Math.random(), n]).sort((a, b) => a[0] - b[0]).map(([, n]) => n) : names;
    let prev = '(none)';
    for (const name of order) {
      const r = await page.evaluate(async ([name, probe, stream]) => {
        const S = structuredClone(window.caveQA.states.find(([n]) => n === name)[1]), gl = G.gl;
        const targets = () => Object.assign({}, ...Object.entries({ T: LIB.T, LT: SCX.LT, BAKE: { tg: SCX.BAKE.tg, face: SCX.BAKE.face } }).map(([g, o]) => Object.fromEntries(Object.entries(o || {}).filter(([, t]) => t && t.fb).map(([k, t]) => [g + '.' + k, t]))));
        const grab = () => { if (!probe || !probe.split(',').includes(name)) return null; const out = {};
          for (const [k, t] of Object.entries(targets())) { gl.bindFramebuffer(gl.FRAMEBUFFER, t.fb); const fl = gl.getParameter(gl.IMPLEMENTATION_COLOR_READ_TYPE) !== gl.UNSIGNED_BYTE, px = fl ? new Float32Array(t.w * t.h * 4) : new Uint8Array(t.w * t.h * 4);
            gl.readPixels(0, 0, t.w, t.h, gl.RGBA, fl ? gl.FLOAT : gl.UNSIGNED_BYTE, px); out[k] = { w: t.w, px }; }
          gl.bindFramebuffer(gl.FRAMEBUFFER, null); return out; };
        const probed = probe && probe.split(',').includes(name), texId = window.__texId || (window.__texId = new WeakMap()), streams = [];
        const idOf = (t) => { if (!texId.has(t)) texId.set(t, window.__texN = (window.__texN || 0) + 1); return 'tex' + texId.get(t); };
        const val = (v) => (v instanceof WebGLTexture ? idOf(v) : v && v.t instanceof WebGLTexture ? idOf(v.t) : ArrayBuffer.isView(v) ? [...v] : v);
        const keyOf = (U) => { const o = {}; for (const k in U) o[k] = val(U[k]); return JSON.stringify(o); };
        // the calls are kept as references and written out only when the two frames differ: serialising every call slowed the
        // render enough that the difference stopped showing. The first render's extra calls up front (a new floor's bake) are skipped
        const record = () => { if (!probed && !stream) return () => null; const log = [], orig = {};
          for (const k of ['draw', 'drawN', 'solid', 'bind', 'blend']) { orig[k] = G[k]; G[k] = (...a) => { if (!G.rec) log.push([k, a, a[1] && typeof a[1] === 'object' && !Array.isArray(a[1]) ? Object.assign({}, a[1]) : null]); return orig[k](...a); }; }
          return () => { Object.assign(G, orig); return log; }; };
        const progName = () => new Map(Object.entries(LIB.P).map(([k, p]) => [p, k]));
        const callText = (names, [k, a, U]) => k + ' ' + (k === 'bind' ? JSON.stringify([a[0] && a[0].w, a[0] && a[0].h, a[1]]) : k === 'blend' ? a[0] : (names.get(a[0]) || (a[0] && a[0].name)) + ' ' + keyOf(U || a[1]) + ' ' + JSON.stringify(a.slice(2).map(val)));
        gl.getError(); let stop = record(); SCENE.state = S; SCENE.render(S.t + 0.01); streams.push(stop()); const e1 = gl.getError(), c = document.getElementById('c'), a = c.toDataURL(), ga = grab();
        stop = record(); SCENE.render(S.t + 0.01); streams.push(stop()); const e2 = gl.getError(), b = c.toDataURL(), gb = grab(), glErr = e1 || e2 ? [e1, e2] : null;
        const targetDiff = ga && Object.fromEntries(Object.keys(ga).map((k) => { const A = ga[k].px, B = gb[k].px, W = ga[k].w; let n = 0, box = [1e9, 1e9, -1, -1], most = 0;
          for (let i = 0; i < A.length; i++) if (A[i] !== B[i]) { const q = Math.floor(i / 4), x = q % W, y = Math.floor(q / W); n++; most = Math.max(most, Math.abs(A[i] - B[i])); box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]; }
          return [k, n ? { n, box, most } : 0]; }).filter(([, v]) => v));
        const texts = (probed || stream) && a !== b ? (() => { const nm = progName(); return streams.map((l) => l.map((e) => callText(nm, e))); })() : null, lead = texts ? Math.max(0, texts[0].length - texts[1].length) : 0, tail = texts && texts[0].slice(lead), at = texts ? tail.findIndex((e, i) => e !== texts[1][i]) : -1,
          streamDiff = texts && (at >= 0 || tail.length !== texts[1].length) ? { lead, at, len: [texts[0].length, texts[1].length], first: tail[at], repeat: texts[1][at], before: texts[1].slice(Math.max(0, at - 3), at) } : texts ? { lead, same: true } : null;
        if (a === b) return (targetDiff && Object.keys(targetDiff).length) || glErr ? { targetDiff, glErr } : null;
        const load = (u) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = u; });
        const px = async (u) => { const im = await load(u), k = document.createElement('canvas'); k.width = im.width; k.height = im.height; const x = k.getContext('2d'); x.drawImage(im, 0, 0); return x.getImageData(0, 0, im.width, im.height).data; };
        const [pa, pb] = await Promise.all([a, b].map(px)), W = c.width; let n = 0, box = [1e9, 1e9, -1, -1], level = 0;
        for (let i = 0; i < pa.length; i += 4) if (pa[i] !== pb[i] || pa[i + 1] !== pb[i + 1] || pa[i + 2] !== pb[i + 2]) { const x = (i / 4) % W, y = Math.floor(i / 4 / W); n++; for (let k = 0; k < 3; k++) level = Math.max(level, Math.abs(pa[i + k] - pb[i + k]));
          box = [Math.min(box[0], x), Math.min(box[1], y), Math.max(box[2], x), Math.max(box[3], y)]; }
        return { a, b, n, level, box, targetDiff, glErr, streamDiff };
      }, [name, probe, stream]);
      if (r && !r.a) console.log(JSON.stringify({ pass, name, after: prev, sameFrame: true, targetDiff: r.targetDiff, glErr: r.glErr }));
      else if (r) { const tag = `${name}_p${pass}`; fs.writeFileSync(path.join(out, tag + '_first.png'), Buffer.from(r.a.split(',')[1], 'base64')); fs.writeFileSync(path.join(out, tag + '_repeat.png'), Buffer.from(r.b.split(',')[1], 'base64'));
        found.push({ pass, name, after: prev, pixels: r.n, level: r.level, box: r.box, targetDiff: r.targetDiff, glErr: r.glErr, streamDiff: r.streamDiff }); console.log(JSON.stringify(found[found.length - 1])); }
      prev = name;
    }
  }
  console.log(JSON.stringify({ passes, states: names.length, shuffle, changed: found.length, errors: G.errors }));
} finally { await G.close(); }
