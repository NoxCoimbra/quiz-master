"""Reference implementation of 'recipe -> character', used for the art sheets.
client/src/display3d/players/assemble.js does the same thing in the game: change one, change the other."""
import json
import os

import numpy as np
from kit import MORPHS, NB
from rig import ARM_DIR, NAMES, SHOULDER

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
CATALOG = json.load(open(os.path.join(ROOT, 'shared', 'players', 'catalog.json')))
NOSE = np.array([0, -0.37, 1.785])
group = lambda W, *prefixes: W[:, [i for i, n in enumerate(NAMES) if n.startswith(prefixes)]].sum(1)


def profile(knots, z):
    """[[z, scale x, scale depth, shift], ...] eased between knots"""
    k = np.array(knots, float)
    if len(k) == 1:
        return np.tile(k[0, 1:], (len(z), 1)).T
    i = np.clip(np.searchsorted(k[:, 0], z) - 1, 0, len(k) - 2)
    t = np.clip((z - k[i, 0]) / (k[i + 1, 0] - k[i, 0]), 0, 1)
    t = t * t * (3 - 2 * t)
    return (k[i, 1:] + (k[i + 1, 1:] - k[i, 1:]) * t[:, None]).T


def warp(P, W, recipe, nose=None):
    P = P.copy()
    if nose:
        q = (P - NOSE) / (0.10, 0.15, 0.125)
        w = np.exp(-(q**2).sum(1) ** 2)[:, None]
        P += (P - NOSE) * (np.array(nose) - 1) * w
    kx, ky, up = profile(CATALOG['shapes']['head'][recipe['head']], P[:, 2])
    h = group(W, 'head', 'hair', 'eye')
    P += h[:, None] * np.stack([P[:, 0] * (kx - 1), P[:, 1] * (ky - 1), up], 1)
    body = CATALOG['shapes']['body'][recipe['body']]
    kx, ky, fwd = profile(body['profile'], P[:, 2])
    t = group(W, 'hips', 'spine', 'chest', 'clav', 'neck')
    D = t[:, None] * np.stack([P[:, 0] * (kx - 1), P[:, 1] * (ky - 1) + fwd, 0 * kx], 1)
    side = np.where(P[:, 0] < 0, -1, 1)[:, None] * (1, 0, 0) + (0, 1, 1)
    q = P - SHOULDER * side
    axis = ARM_DIR * side
    D += (group(W, 'uarm', 'fore') * (body['arm'] - 1))[:, None] * (q - (q * axis).sum(1)[:, None] * axis)
    D += (group(W, 'thigh', 'shin') * (body['leg'] - 1))[:, None] * np.stack([P[:, 0] - 0.163 * side[:, 0], P[:, 1], 0 * kx], 1)
    return P + D


def color(name, recipe):
    m = CATALOG['materials'][name]
    rgb = lambda c: np.array([int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    c = rgb(m['hex'] if 'hex' in m else recipe['colors'][m['color']]) * m.get('shade', 1)
    if 'mix' in m:
        with_, k = m['mix']
        c = c * (1 - k) + rgb(with_ if with_[0] == '#' else recipe['colors'][with_]) * k
    return np.clip(c, 0, 1)


def assemble(library, recipe):
    """-> list of (attribute matrix, triangles, material names), already warped"""
    out = []
    meta = {s: CATALOG['parts'].get(s, {}).get(recipe[s], {}) for s in recipe if s != 'colors'}
    swap = {k: v for m in meta.values() for k, v in m.get('materials', {}).items()}
    hidden = {x for m in meta.values() for x in m.get('hides', [])}
    parts = [('base', 'base')] + [(s, recipe[s]) for s in ('hair', 'face', 'facialHair', 'eyewear', 'top', 'bottom', 'shoes', 'accessory')]
    for slot, part in parts:
        for p in library[f'{slot}/{part}']:
            A = p['A'].copy()
            A[:, :3] = warp(A[:, :3], A[:, 6:6 + NB], recipe, meta['face'].get('nose') if slot in ('base', 'face') or part in ('wrestling-mask', 'mohawk') else None)
            keep = np.array([not (slot == 'face' and m in hidden) for m in p['M']])
            out.append((A, p['T'][keep], np.array([swap.get(m, m) for m in p['M'][keep]], object)))
    return out


def rest_face(recipe):
    r = CATALOG['parts']['face'].get(recipe['face'], {}).get('rest', {})
    return {m: r.get(m, 0) for m in MORPHS}
