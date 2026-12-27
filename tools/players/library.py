"""Builds every part in the catalogue, in parallel, with a cache so that editing one part rebuilds one part's file group."""
import hashlib
import os
import pickle
import sys
from concurrent.futures import ProcessPoolExecutor

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)


def _tables():
    import body
    import clothes
    import faces
    return {
        'base': {'base': lambda: [faces.skin(), *body.build_mouth(), *body.build_eyes(), *body.build_hands()]},
        'hair': faces.HAIR, 'face': faces.FACE, 'facialHair': faces.FACIAL_HAIR, 'eyewear': faces.EYEWEAR,
        'top': clothes.TOPS, 'bottom': clothes.BOTTOMS, 'shoes': clothes.SHOES, 'accessory': clothes.ACCESSORIES,
    }


def _build(key):
    slot, part = key.split('/')
    return key, _tables()[slot][part]()


def keys():
    from assemble import CATALOG
    return ['base/base'] + [f'{s}/{p}' for s, parts in CATALOG['slots'].items() if s not in ('body', 'head') for p in parts]


def load(cache=None, only=None):
    cache = cache or os.path.join(HERE, '.cache')
    os.makedirs(cache, exist_ok=True)
    read = lambda n: open(os.path.join(HERE, n + '.py'), 'rb').read()
    common = b''.join(read(n) for n in ('sdf', 'rig', 'kit', 'body'))
    stamp = {s: hashlib.sha1(common + read('clothes' if s in ('top', 'bottom', 'shoes', 'accessory') else 'faces')).hexdigest()[:12] for s in _tables()}
    path = lambda k: os.path.join(cache, f"{k.replace('/', '.')}.{stamp[k.split('/')[0]]}.pkl")
    want = [k for k in keys() if only is None or k in only]
    missing = [k for k in want if not os.path.exists(path(k))]
    if missing:
        with ProcessPoolExecutor(min(len(missing), os.cpu_count() or 2)) as pool:
            for key, pieces in pool.map(_build, missing):
                pickle.dump(pieces, open(path(key), 'wb'))
    return {k: pickle.load(open(path(k), 'rb')) for k in want}
