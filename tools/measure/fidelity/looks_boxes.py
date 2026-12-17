#!/usr/bin/env python3
"""Reads the lines tools/measure/frame/shot.mjs prints for looks_boxes.js on stdin and writes <out>/boxes.json, the GAME_BOXES of
looks_r4.py: per look its `ref` frame and the wall, rim and floor boxes laid off the map.
    SHOTS=<out> GAME_BOXES=<out>/boxes.json python3 tools/measure/fidelity/looks_r4.py"""
import json, sys
out, boxes = sys.argv[1], {}
for line in sys.stdin:
    name, _, rest = line.partition(' ')
    if not name.endswith('_ref') or not rest.startswith('{'): continue
    boxes.setdefault(name.split('_')[0], {})[name + '.png'] = json.loads(rest)
json.dump(boxes, open(out.rstrip('/') + '/boxes.json', 'w'))
for look, g in boxes.items():
    for n, b in g.items(): print(look, n, {k: len(v) for k, v in b.items()})
