// node live/tune.cjs — the sim's selfCheck, the weight maps, the texts, the layers and the load order; exit 1 on any failure.
// SIM.selfCheck() (optional) → [failure strings]: what the level data must satisfy after every placement pass (spawns in open
// space, every enemy able to reach the player, every pickup reachable…); any failure fails the run.
const { Worker, isMainThread, parentPort, workerData } = require('worker_threads');
if (!isMainThread) return parentPort.postMessage(require('./sim.js').selfCheck(workerData));
const SIM = require('./sim.js');
// selfCheck's parts in workers, each with a sim of its own (TASKS 1697): no part leans on the state another left; at most 10 at
// once (TUNE_WORKERS), as more stalled the machine. --serial (or TUNE_SERIAL=1) runs them here one after another, as before
const SLOW = SIM.slowChecks || [];
const serial = process.argv.includes('--serial') || !!process.env.TUNE_SERIAL || !SIM.selfChecks;
const live = new Set(); let down = false;
// each worker reads the sources when it starts, so a file edited mid-run can fail a part that passes on a still tree
const began = Date.now(), SOURCE_DIRS = ['.', '../tools'], SOURCE_EXT = /\.(c|m)?js$/;
const treeNote = () => { const fs = require('fs'), pth = require('path'), root = pth.join(__dirname, '..');
  const git = (...a) => { try { return require('child_process').execFileSync('git', a, { cwd: root, encoding: 'utf8' }).trim(); } catch (e) { return '?'; } };
  const moved = SOURCE_DIRS.flatMap((d) => { const at = pth.join(__dirname, d);
    return fs.readdirSync(at).filter((f) => SOURCE_EXT.test(f) && fs.statSync(pth.join(at, f)).mtimeMs >= began).map((f) => pth.relative(root, pth.join(at, f))); });
  const dirty = git('status', '--porcelain', '--untracked-files=no');
  return `tree: HEAD ${git('rev-parse', 'HEAD')}${dirty && dirty !== '?' ? `, ${dirty.split('\n').length} tracked file(s) edited` : ''}; changed while running: ${moved.join(' ') || 'none'}`; };
const stop = (e, self) => { if (down) return; down = true; for (const w of live) w.terminate(); console.error(e); console.log('FAIL', (e && e.message) || String(e)); if (self) console.log('selfCheck 1 failure(s)'); console.log(treeNote()); process.exitCode = 1; };
// no process.exit: on a slow pipe it cut the FAIL line off unwritten
process.on('uncaughtException', (e) => stop(e));
const parts = serial ? null : new Promise((done, fail) => { const names = SIM.selfChecks, res = [], rank = (n) => (SLOW.indexOf(n) + 1 || 99);
  const queue = names.map((_, i) => i).sort((a, b) => rank(names[a]) - rank(names[b])); let left = names.length;
  const go = () => { const i = queue.shift(); if (i === undefined || down) return; const w = new Worker(__filename, { workerData: [names[i]] }); live.add(w);
    w.once('message', (m) => { res[i] = m; }).once('error', fail)
      .once('exit', (c) => { live.delete(w); if (c || !res[i]) fail(new Error(`selfCheck ${names[i]}: its worker exited with ${c}`)); else if (!--left) done(res.flat()); else go(); }); };
  for (let k = +process.env.TUNE_WORKERS || Math.min(10, require('os').availableParallelism()); k > 0; k--) go(); });
if (parts) parts.catch((e) => stop(e, true));
// soft-bone weight maps are data, not art (TASKS 195): a colour pass that rescales them makes the cape and hair bend weaker
const fs = require('fs'), zlib = require('zlib'), pth = require('path'), dir = pth.join(__dirname, 'assets'), more = [];
const rgbaPng = (buf) => {
  let o = 8, w, h, idat = [];
  while (o < buf.length) { const n = buf.readUInt32BE(o), k = buf.toString('ascii', o + 4, o + 8), d = buf.subarray(o + 8, o + 8 + n);
    if (k === 'IHDR') { w = d.readUInt32BE(0); h = d.readUInt32BE(4); if (d[8] !== 8 || d[9] !== 6 || d[12]) return null; }
    if (k === 'IDAT') idat.push(d); o += 12 + n; }
  const raw = zlib.inflateSync(Buffer.concat(idat)), px = Buffer.alloc(w * h * 4), st = w * 4;
  for (let y = 0; y < h; y++) { const f = raw[y * (st + 1)], r = y * (st + 1) + 1;
    for (let x = 0; x < st; x++) { const a = x >= 4 ? px[y * st + x - 4] : 0, b = y ? px[(y - 1) * st + x] : 0, c = x >= 4 && y ? px[(y - 1) * st + x - 4] : 0;
      const p = a + b - c, pa = Math.abs(p - a), pb = Math.abs(p - b), pc = Math.abs(p - c);
      px[y * st + x] = raw[r + x] + [0, a, b, (a + b) >> 1, pa <= pb && pa <= pc ? a : pb <= pc ? b : c][f]; } }
  return px;
};
for (const f of fs.readdirSync(dir).filter((f) => f.endsWith('_w.png'))) {
  const px = rgbaPng(fs.readFileSync(pth.join(dir, f))); if (!px) { more.push(`${f}: not 8-bit RGBA`); continue; }
  const mx = [0, 0, 0]; for (let i = 0; i < px.length; i += 4) for (let c = 0; c < 3; c++) mx[c] = Math.max(mx[c], px[i + c]);
  if (mx.some((m) => m !== 0 && m !== 255)) more.push(`${f}: weight channel max ${mx.join('/')}, must be 255 or 0`);
}
// the game's texts (TASKS 1141): no Cyrillic in code outside live/text_<lang>.js, every key in the table, none unused;
// the layers' borders (TASKS 504): tools/layercheck.cjs; and the load order (TASKS 2060): tools/scopecheck.cjs
for (const t of ['textcheck.cjs', 'layercheck.cjs', 'scopecheck.cjs']) try { require('child_process').execFileSync('node', [pth.join(__dirname, '..', 'tools', t)], { stdio: 'pipe' }); }
catch (e) { more.push(t + ': ' + String(e.stdout).trim().split('\n').slice(-4).join(' | ')); }
(parts || Promise.resolve().then(() => (SIM.selfCheck ? SIM.selfCheck() : [])).catch((e) => stop(e, true))).then((got) => { const self = got.concat(more);
  for (const f of self) console.log('FAIL', f);
  if (SIM.selfCheck) console.log(`selfCheck ${self.length ? self.length + ' failure(s)' : 'ok'}`);
  if (self.length) console.log(treeNote());
  process.exitCode = !self.length && !down ? 0 : 1; }).catch((e) => stop(e));
