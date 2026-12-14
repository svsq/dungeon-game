"""How a floor's water lies: its separate bodies, the biggest one's share and the share hugging the rock.

python3 tools/measure/floors_fidelity/water.py [maps.json]
Water is a map's shallow cells and its deep ones that are not pits, as shape.py counts it. A floor whose water rings its halls' walls
reads high on RIM cells; a lake the floor wraps round reads one big body, off the rock.
"""
import json, os, sys
import numpy as np
from scipy import ndimage as ndi

sys.path.insert(0, os.path.dirname(__file__))
import shape  # noqa: E402

RIM = 2
KINDS = ('redbrick', 'glacier', 'cave')


def water_mask(m):
    w = np.zeros(m['H'] * m['W'], bool)
    pits = set(m['pits'])
    w[m['water']] = True
    for k, c in enumerate(m['cells']):
        if c == '6' and k not in pits:
            w[k] = True
    return w.reshape(m['H'], m['W'])


def main():
    path = sys.argv[1] if len(sys.argv) > 1 else os.path.join(shape.ROOT, 'frames/critic_floors_fidelity_r2/maps.json')
    maps = json.load(open(path))
    for kind in KINDS:
        bodies, biggest, rim = [], [], []
        for m in (m for m in maps if m['kind'] == kind):
            w = water_mask(m)
            if not w.any():
                continue
            g = np.array([int(c) for c in m['cells']]).reshape(m['H'], m['W'])
            off_rock = ndi.distance_transform_edt((g != 0) & (g != 4))
            lab, n = ndi.label(w)
            bodies.append(n); biggest.append(np.bincount(lab.ravel())[1:].max() / w.sum()); rim.append((off_rock[w] <= RIM).mean())
        print(f'{kind:9s} bodies {np.mean(bodies):.1f}  biggest share {np.mean(biggest):.2f}  within {RIM} of rock {np.mean(rim):.2f}')


if __name__ == '__main__':
    main()
