// The page the QA-state checks (cavecheck.mjs, floorcheck.mjs) render in: a static server over the project, a Chromium on the GPU, the
// page's errors, and the comparison of a state's frame with its repeat.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { createRequire } from 'node:module';

const skill = path.join(os.homedir(), '.claude/skills/ref2game/scripts');
const { chromium } = createRequire(path.join(skill, 'qa.mjs'))(path.join(skill, 'node_modules/playwright'));
export const PAIR = ['_first.png', '_repeat.png'];
export const BOX = { color: '#ff00ff', line: 2, pad: 3 };
// the GPU's own rounding: on the first frame after a state change the same draw calls with the same textures left a few pixels one
// level off the repeat (1–4 px, measured with tools/measure/caverepeat.mjs); anything wider or deeper is the render carrying state
export const REPEAT_NOISE = { pixels: 8, level: 1 };
const MIME = { '.js': 'application/javascript', '.png': 'image/png', '.json': 'application/json' };

// a frame pair left from an earlier run would read as this run's failure
export function clearPairs(out) {
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(out)) if (PAIR.some((e) => f.endsWith(e))) fs.rmSync(path.join(out, f));
}

export async function openQaPage({ heapMB = 8192 } = {}) {
  const server = http.createServer((q, r) => {
    const file = path.join(process.cwd(), decodeURIComponent(q.url.split('?')[0]));
    fs.readFile(file, (err, bytes) => { if (err) { r.writeHead(404); r.end(); return; } r.setHeader('Content-Type', MIME[path.extname(file)] || 'text/html'); r.end(bytes); });
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  // SCENE.QA() past V8's default heap stalls on the Steam Deck
  const browser = await chromium.launch({ args: ['--use-angle=' + (process.platform === 'darwin' ? 'metal' : 'default'), '--enable-gpu', '--ignore-gpu-blocklist', `--js-flags=--max-old-space-size=${heapMB}`] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(`http://127.0.0.1:${server.address().port}/live/index.html?render=1`);
  await page.waitForFunction(() => window.__ready);
  return { page, errors, close: async () => { await browser.close(); server.close(); } };
}

// both frames with a box around the pixels that differ, that box, their count and the largest step of a channel (runs in the page)
export const boxedPair = async ([a, b, box]) => {
  const load = (u) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.src = u; });
  const [A, B] = await Promise.all([a, b].map(load)), W = A.width, H = A.height;
  const sheet = (im) => { const c = document.createElement('canvas'); c.width = W; c.height = H; const x = c.getContext('2d'); x.drawImage(im, 0, 0); return x; };
  const [ca, cb] = [A, B].map(sheet), pa = ca.getImageData(0, 0, W, H).data, pb = cb.getImageData(0, 0, W, H).data;
  let x0 = W, y0 = H, x1 = -1, y1 = -1, pixels = 0, level = 0;
  for (let i = 0; i < pa.length; i += 4) if (pa[i] !== pb[i] || pa[i + 1] !== pb[i + 1] || pa[i + 2] !== pb[i + 2] || pa[i + 3] !== pb[i + 3]) {
    const x = (i / 4) % W, y = Math.floor(i / 4 / W); pixels++; x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y);
    for (let c = 0; c < 4; c++) level = Math.max(level, Math.abs(pa[i + c] - pb[i + c])); }
  const urls = [ca, cb].map((x) => { if (pixels) { x.strokeStyle = box.color; x.lineWidth = box.line; x.strokeRect(x0 - box.pad, y0 - box.pad, x1 - x0 + 1 + 2 * box.pad, y1 - y0 + 1 + 2 * box.pad); } return x.canvas.toDataURL(); });
  return { urls, diff: { pixels, level, box: [x0, y0, x1, y1] } };
};

// the state's frame and its repeat, as the page returned them (`url`, `repeatUrl` only when they differ): writes the frame, and for a
// differing pair the two boxed copies; reports GPU rounding as a note and anything more as an error
export async function keepFrame(page, out, name, result, errors) {
  fs.writeFileSync(path.join(out, name + '.png'), Buffer.from(result.url.split(',')[1], 'base64'));
  if (result.repeatUrl) {
    const marked = await page.evaluate(boxedPair, [result.url, result.repeatUrl, BOX]); result.repeatDiff = marked.diff;
    marked.urls.forEach((u, i) => fs.writeFileSync(path.join(out, name + PAIR[i]), Buffer.from(u.split(',')[1], 'base64')));
  }
  delete result.url; delete result.repeatUrl;
  const noise = !result.deterministic && result.repeatDiff.pixels <= REPEAT_NOISE.pixels && result.repeatDiff.level <= REPEAT_NOISE.level;
  if (noise) console.log(`${name}: repeated frame ${result.repeatDiff.pixels} px ${result.repeatDiff.level} level off (GPU rounding, within ${REPEAT_NOISE.pixels} px of ${REPEAT_NOISE.level})`);
  else if (!result.deterministic) errors.push(`${name}: repeated frame changed (${result.repeatDiff.pixels} px up to ${result.repeatDiff.level} levels in x ${result.repeatDiff.box[0]}–${result.repeatDiff.box[2]}, y ${result.repeatDiff.box[1]}–${result.repeatDiff.box[3]}; ${name}${PAIR[0]}, ${name}${PAIR[1]})`);
}
