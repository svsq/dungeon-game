// The looks' brightness in play against their concept frames: frames of each look's floors as play shows them (SCENE.QA.playFrame:
// halls, narrow ways and dark rooms, the fog as the hero opened it walking in from the stairs, his lamp, no foes), measured by
// tools/lib/lookbright.mjs and summed per look (the kinds its bands hold) and per kind of spot; the reads out of the look's own bands
// (data_looks.js `bright`) after. The concept frames' numbers: tools/measure/floors_frame/reffloor.py.
//
//   nice -n 20 node tools/measure/floors_frame/lookbright.mjs [--seeds 1-6 (PLAY_SEEDS)] [--out frames/lookbright] [--label before] [--frames]
//
// --frames keeps every frame measured as <out>/<label>/<look>_<seed>_<floor>_<kind><rank>.png; the summaries go to <out>/<label>.json
import fs from 'node:fs';
import path from 'node:path';
import { openQaPage } from '../../lib/qapage.mjs';
import { BAND_KINDS, PERCENTILES, PLAY_SEEDS, bandFrames, lookBrights, measurePlayFrames, outOfBand, sumFrames, summary } from '../../lib/lookbright.mjs';

const args = process.argv.slice(2), opt = (k, d) => { const i = args.indexOf('--' + k); return i >= 0 ? args[i + 1] : d; };
const span = (s) => s.split(',').flatMap((p) => { const [a, b] = p.split('-').map(Number); return b ? Array.from({ length: b - a + 1 }, (_, i) => a + i) : [a]; });
const seeds = opt('seeds', '') ? span(opt('seeds', '')) : PLAY_SEEDS, out = opt('out', 'frames/lookbright'), label = opt('label', 'now'), keepFrames = args.includes('--frames');
const dir = path.join(out, label); fs.mkdirSync(dir, { recursive: true });
const { page, errors, close } = await openQaPage();
try {
  const frames = await measurePlayFrames(page, { seeds }, async ({ look, seed, f, kind, rank }) => { if (!keepFrames) return;
    const url = await page.evaluate(() => document.getElementById('c').toDataURL());
    fs.writeFileSync(path.join(dir, `${look}_${seed}_${f}_${kind}${rank}.png`), Buffer.from(url.split(',')[1], 'base64')); });
  const bright = await lookBrights(page), looks = [...new Set(frames.map((f) => f.look))], kinds = [...new Set(frames.map((f) => f.kind))], result = {};
  const fmt = (v, d = 0) => (v === null || v === undefined ? '—' : (+v).toFixed(d));
  console.log(`\n${frames.length} frames, seeds ${seeds.join(',')}\n`);
  console.log('| Облик | кадры | кадр p50 | место p50 | место тень | пол ' + PERCENTILES.map((q) => 'p' + q).join(' / ') + ' | пол тень | RGB пола | S пола | тон пола | лицо p50 | лицо/пол | пол в огне | огонь/пол | тёмная комната p50 | белое | горячее | клип |');
  console.log('|:---|---:|---:|---:|---:|:---|---:|:---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|');
  for (const look of looks) for (const kind of [null, ...kinds]) { const list = kind ? frames.filter((f) => f.look === look && f.kind === kind) : bandFrames(frames, look); if (!list.length) continue;
    const s = summary(sumFrames(list)); result[look + (kind ? '/' + kind : '')] = s;
    console.log(`| ${look}${kind ? ' ' + kind : ' ' + BAND_KINDS.join('+')} | ${list.length} | ${s.frame.p50} | ${s.place.p50} | ${fmt(s.place.dark, 2)} | ${PERCENTILES.map((q) => s.floor['p' + q]).join(' / ')} | ${fmt(s.floor.dark, 2)} | ${s.floor.meanRGB.join(', ')} | ${fmt(s.floor.sat, 2)} | ${fmt(s.floor.hue)} | ${s.face.p50} | ${fmt(s.faceToFloor, 2)} | ${fmt(s.floor.lit, 2)} | ${fmt(s.poolToFloor, 2)} | ${fmt(s.unlit.p50)} | ${fmt(s.frame.white, 4)} | ${fmt(s.frame.hot, 4)} | ${fmt(s.frame.clip, 4)} |`); }
  for (const look of looks) if (bright[look]) { const miss = outOfBand(result[look], bright[look]); console.log(`\n${look}: ${miss.length ? 'out of its bands: ' + miss.join('; ') : 'within its bands'}`); }
  fs.writeFileSync(path.join(out, label + '.json'), JSON.stringify({ seeds, frames: frames.map(({ look, seed, f, kind, rank }) => ({ look, seed, f, kind, rank })), result }, null, 1));
} finally { await close(); }
if (errors.length) { console.error(errors.slice(0, 5).join('\n')); process.exit(1); }
