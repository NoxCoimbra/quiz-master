"""Art sheets for review.

    python tools/players/sheets.py OUT [--only presets|mix] [--samples N]

Writes OUT/<preset>.png, OUT/sheet-presets.png, OUT/mix-N.png and OUT/sheet-mix.png.
"""
import argparse
import json
import os
import random
import subprocess
import sys

from PIL import Image, ImageDraw, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from animate import MIX_POSES  # noqa: E402
from assemble import CATALOG, ROOT  # noqa: E402

NAVY, CREAM, MUSTARD, ORANGE = '#0f2a3a', '#f6ecd4', '#f2b134', '#e4572e'
SKINS = ['#f7d2b5', '#f0c3a0', '#e2a47c', '#c98550', '#a5673f', '#7d4b30', '#5c3524']
HAIRS = ['#2b1d18', '#5a3420', '#8a4b2a', '#c65a26', '#f2cd62', '#cdbfe6', '#ff3f8e', '#2a9d8f', '#d9dde0']
CLOTHES = ['#e4572e', '#f2b134', '#2a9d8f', '#1f63b5', '#8038a8', '#e0457f', '#2f8a5c', '#f6ecd4', '#c92f3a', '#33404f', '#1f9fb8', '#9a6a3f']


def font(size, title=True):
    """the game's own typeface when the client's packages are installed"""
    for path in (f'client/node_modules/@fontsource/titan-one/files/titan-one-latin-400-normal.woff' if title else 'client/node_modules/@fontsource/nunito/files/nunito-latin-800-normal.woff',):
        try:
            return ImageFont.truetype(os.path.join(ROOT, path), size)
        except OSError:
            pass
    return ImageFont.load_default(size)


def fitted(draw, text, size, width, title=True):
    while draw.textlength(text, font(size, title)) > width:
        size -= 2
    return font(size, title)


def sheet(path, title, cards, columns, width=2400):
    gap, head = 36, 190
    w = (width - gap * (columns + 1)) // columns
    first = Image.open(cards[0][0])
    h = round(w * first.height / first.width)
    label = 124
    rows = -(-len(cards) // columns)
    page = Image.new('RGB', (width, head + rows * (h + label + gap) + gap), NAVY)
    d = ImageDraw.Draw(page)
    for i, c in enumerate((ORANGE, MUSTARD, CREAM)):
        d.rectangle([0, head - 34 + i * 9, width, head - 27 + i * 9], fill=c)
    d.text((gap, 78), title, font=font(88), fill=CREAM, anchor='lm')
    for i, (image, name, note) in enumerate(cards):
        x, y = gap + i % columns * (w + gap), head + gap + i // columns * (h + label + gap)
        card = Image.new('RGB', (w, h + label), CREAM)
        card.paste(Image.open(image).convert('RGB').resize((w, h), Image.LANCZOS), (0, 0))
        c = ImageDraw.Draw(card)
        c.rectangle([0, h, w, h + 7], fill=MUSTARD)
        c.text((w / 2, h + 50), name, font=fitted(c, name, 54, w - 24), fill=NAVY, anchor='mm')
        c.text((w / 2, h + 98), note, font=fitted(c, note, 28, w - 20, False), fill='#8a4b2a', anchor='mm')
        mask = Image.new('L', card.size, 0)
        ImageDraw.Draw(mask).rounded_rectangle([0, 0, w - 1, h + label - 1], 26, fill=255)
        page.paste(card, (x, y), mask)
    page.save(path)
    print(path, page.size)


def mixes(n, seed):
    """random parts and colours; every slot is free"""
    rng = random.Random(seed)
    out, used = [], set()
    for i in range(n):
        r = {}
        for slot, parts in CATALOG['slots'].items():
            fresh = [p for p in parts if (slot, p) not in used] or parts
            r[slot] = rng.choice(fresh)
            used.add((slot, r[slot]))
        if rng.random() < 0.55:
            r['facialHair'] = 'none'
        c = rng.sample(CLOTHES, 8)
        r['colors'] = dict(skin=rng.choice(SKINS), hair=rng.choice(HAIRS), hat=c[0], hatAccent=c[1], eyewear=c[2], top=c[3], topAccent=c[4], bottom=c[5], shoes=c[6], accessory=c[7])
        out.append({'name': f'mix-{i + 1}', 'recipe': r, 'pose': MIX_POSES[i % len(MIX_POSES)]})
    return out


if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('out')
    ap.add_argument('--only', choices=('presets', 'mix'))
    ap.add_argument('--samples', default='32')
    ap.add_argument('--seed', type=int, default=7)
    ap.add_argument('--no-render', action='store_true')
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)

    def render(*args):
        if not a.no_render:
            subprocess.run([sys.executable, os.path.join(HERE, 'render.py'), a.out, *args, '--samples', a.samples, '--size', '660x836'], check=True, stderr=subprocess.DEVNULL)
    at = lambda n: os.path.join(a.out, n + '.png')
    if a.only != 'mix':
        render('presets')
        sheet(at('sheet-presets'), 'OS CONCORRENTES  ·  THE CONTESTANTS', [(at(p['id']), p['name']['pt'], p['name']['en']) for p in CATALOG['presets']], 4)
    if a.only != 'presets':
        mix = mixes(8, a.seed)
        path = os.path.join(a.out, 'mix.json')
        json.dump(mix, open(path, 'w'), indent=1)
        render('recipes', path)
        note = lambda r: ' · '.join(r[s] for s in ('body', 'head', 'hair', 'top', 'bottom', 'accessory') if r[s] != 'none')
        sheet(at('sheet-mix'), 'MISTURAS AO ACASO  ·  RANDOM MIXES', [(at(m['name']), f'Mix {i + 1}', note(m['recipe'])) for i, m in enumerate(mix)], 4)
