import fnmatch
import json
import math
import os
from pathlib import Path
import re
import subprocess
import sys
import runpy

from PIL import Image


ROOT = Path.cwd()
# the project's copy of the skill; another agent's copy diverged once and its tools reported defects the game did not have (TASKS 236)
SKILL = Path(os.environ.get('REF2GAME_SKILL', Path.home() / '.claude/skills/ref2game')) / 'scripts/prep.py'
BUDGET = ROOT / 'art/texture_budget.json'
MIP_CHAIN = 4 / 3
BYTES_PER_PIXEL = 4
MEGA = 1_000_000
MB = 1024 * 1024
BUDGET_EXIT = 2

DISPLAY_TABLES_SCRIPT = """
const vm = require('vm'), fs = require('fs');
const page = { ASSETS: new Proxy({}, { get: () => ({ w: 1, h: 1 }) }) };
page.window = page;
vm.createContext(page);
vm.runInContext(fs.readFileSync('live/sizes.js', 'utf8'), page);
const { HEIGHT, DECAL_LONG } = page.SIZE_TABLES;
console.log(JSON.stringify({ height: HEIGHT, long: DECAL_LONG }));
"""


def matches(name, patterns):
    return any(fnmatch.fnmatch(name, pattern) for pattern in patterns)


def group_of(name, groups):
    for group_id, rule in groups.items():
        if matches(name, rule['mask']) and not matches(name, rule.get('except', [])):
            return group_id
    return None


def display_tables():
    out = subprocess.run(['node', '-e', DISPLAY_TABLES_SCRIPT], cwd=ROOT, capture_output=True, text=True, check=True)
    return json.loads(out.stdout)


def target_size(name, im, look, rule, tables):
    if name in look['sheets']:
        return tuple(look['sheets'][name]), None
    if rule['size'] == 'height':
        shown = tables['height'].get(name)
        factor = look['scale'] * shown / im.height if shown else None
    else:
        shown = tables['long'].get(name)
        factor = look['scale'] * shown / max(im.size) if shown else None
    if factor is None:
        return None, f'{name}: no display size in live/sizes.js'
    factor = min(1.0, factor, rule['max_side'] / max(im.size))
    return (max(1, round(im.width * factor)), max(1, round(im.height * factor))), None


def apply_budget(skill, only):
    spec = json.loads(BUDGET.read_text())
    cfg = json.loads((ROOT / 'ref2game.json').read_text())['prep']
    skill_cfg = dict(skill['DEF'])
    skill_cfg.update(cfg)
    manifest_path = ROOT / cfg['manifest']
    manifest = json.loads(re.sub(r'^window\.ASSETS = |;\s*$', '', manifest_path.read_text().strip()))
    tables = display_tables()
    problems = []
    for look in spec['looks']:
        total_files, total_bytes, rows = 0, 0, {}
        names = sorted(n for n in manifest if n in look['sheets'] or group_of(n, look['groups']))
        for name in names:
            group = 'sheet' if name in look['sheets'] else group_of(name, look['groups'])
            rule = look['groups'].get(group)
            if not only or name in only:
                src = ROOT / cfg['src'] / (name + '.png')
                im, meta = skill['prep_one'](str(src), name, skill_cfg)
                size, err = target_size(name, im, look, rule, tables)
                if err:
                    problems.append(err)
                    continue
                if size != im.size:
                    im = im.resize(size, Image.LANCZOS)
                box = meta['crop']
                meta.update({'w': im.width, 'h': im.height, 'scale': round(im.width / (box[2] - box[0]), 5)})
                im.save(ROOT / cfg['dst'] / (name + '.png'))
                manifest[name] = meta
            w, h = manifest[name]['w'], manifest[name]['h']
            row = rows.setdefault(group, [0, 0.0])
            row[0] += 1
            row[1] += w * h / MEGA
            total_files += 1
            total_bytes += w * h * BYTES_PER_PIXEL * MIP_CHAIN
            if group != 'sheet' and max(w, h) > rule['max_side']:
                problems.append(f'{name}: {w}x{h} is over the side limit {rule["max_side"]}')
        manifest_path.write_text('window.ASSETS = ' + json.dumps(manifest) + ';\n')
        print(f'\nbudget {look["look"]}: group, files, Mpix, limit files, limit Mpix')
        for group, (count, mpix) in sorted(rows.items()):
            rule = look['groups'].get(group, {})
            print(f'  {group:22} {count:4} {mpix:6.3f}   {rule.get("max_files", "-"):>4} {rule.get("max_mpix", "-")}')
            if rule and (count > rule['max_files'] or mpix > rule['max_mpix']):
                problems.append(f'{look["look"]} {group}: {count} files {mpix:.3f} Mpix is over {rule["max_files"]} files {rule["max_mpix"]} Mpix')
        texture_mb = total_bytes / MB
        print(f'  total {total_files} files, {texture_mb:.1f} MB with mips (limit {look["max_files"]} files, {look["max_texture_mb"]} MB)')
        if total_files > look['max_files'] or texture_mb > look['max_texture_mb']:
            problems.append(f'{look["look"]}: {total_files} files {texture_mb:.1f} MB is over the look limit')
    return problems


skill = runpy.run_path(str(SKILL), run_name='prep_skill')
only = set(filter(None, (sys.argv[sys.argv.index('--only') + 1] if '--only' in sys.argv else '').split(',')))
skill['main']()
cfg = json.loads((ROOT / 'ref2game.json').read_text())['prep']
for path in sorted((ROOT / cfg['dst']).glob('*.png')):
    if any(fnmatch.fnmatch(path.stem, pattern) for pattern in cfg['skip']):
        path.unlink()
        print('excluded', path.name)
issues = apply_budget(skill, only)
for line in issues:
    print('BUDGET', line)
sys.exit(BUDGET_EXIT if issues else 0)
