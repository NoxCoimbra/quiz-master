#!/usr/bin/env python3
"""Compõe as músicas de fundo (uma por ronda) e as apresentações das rondas
novas. Tudo original e sintetizado: sem amostras nem direitos de terceiros.

    pip install numpy && python3 scripts/gerar-musica.py [ronda …]

Precisa de ffmpeg. O mp3 mete silêncio nas pontas e o loop "soluçava": por isso
cada fundo é gravado com MARGEM s do próprio loop antes e depois, e o jogo repete
só o miolo (durações em fundos.json — ver SoundManager._syncBed).
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 32000
MARGEM = 0.25
OUT = Path(__file__).resolve().parent.parent / 'client/public/media/sons/ui'
rng = np.random.default_rng(7)


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


# ── instrumentos ──────────────────────────────────────────────────────
TIMBRES = {
    # nome: (harmónicos, queda, ataque)
    'marimba': ((1, 0, 0, 0.35), 9, 0.002),
    'vibra': ((1, 0, 0, 0.2), 2.2, 0.004),
    'pizz': ((1, 0.5, 0.3, 0.15), 13, 0.002),
    'orgao': ((1, 0.6, 0, 0.35, 0, 0.2), 1.5, 0.01),
    'chip': ((1, 0, 0.33, 0, 0.2, 0, 0.14), 7, 0.002),
    'metal': ((1, 0.7, 0.5, 0.45, 0.4, 0.35, 0.3, 0.2), 4, 0.008),
    'cordas': ((1, 0.5, 0.33, 0.25, 0.2), 0.6, 0.12),
    'piano': ((1, 0.5, 0.25, 0.12, 0.06), 4.5, 0.003),
    'baixo': ((1, 0.55, 0.25, 0.1), 5, 0.004),
}


def nota(midi, dur, timbre):
    harm, queda, ataque = TIMBRES[timbre]
    t = np.arange(int(dur * RATE)) / RATE
    f = hz(midi)
    som = sum(a * np.sin(2 * np.pi * f * (k + 1) * t) for k, a in enumerate(harm) if a and f * (k + 1) < RATE / 2)
    return som * np.minimum(1, t / ataque) * np.exp(-queda * t) * np.clip((dur - t) / 0.02, 0, 1)


def ruido(dur, queda, agudo):
    t = np.arange(int(dur * RATE)) / RATE
    x = rng.uniform(-1, 1, len(t) + 1)
    return (np.diff(x) if agudo else x[1:]) * np.exp(-t * queda)


def bombo():
    t = np.arange(int(0.28 * RATE)) / RATE
    return np.sin(2 * np.pi * (46 * t + 9 * (1 - np.exp(-t * 32)))) * np.exp(-t * 12)


def timbalao(midi):
    t = np.arange(int(0.4 * RATE)) / RATE
    return np.sin(2 * np.pi * (hz(midi) * t + 2 * (1 - np.exp(-t * 20)))) * np.exp(-t * 8)


def bigorna():
    t = np.arange(int(0.25 * RATE)) / RATE
    return sum(np.sin(2 * np.pi * f * t) for f in (1870, 2790, 4130)) / 3 * np.exp(-t * 18)


# ── descrição de cada ronda ───────────────────────────────────────────
# acordes: (nota do baixo, notas do acorde) por compasso · tempo: batidas/compasso
# baixo/melodia: (batida, grau, …) — o grau conta notas do acorde, sobe oitavas
# k/s/h: batidas do bombo, da tarola e dos pratos · t: timbalões · b: bigorna
def m(r, *i):
    return (r, tuple(r + x for x in i))


MENOR, MAIOR, SET, MEN7, MAI7, DIM = (0, 3, 7), (0, 4, 7), (0, 4, 7, 10), (0, 3, 7, 10), (0, 4, 7, 11), (0, 3, 6, 9)

MUSICAS = {
    'lobby': dict(bpm=108, ac=[m(48, *MAI7), m(45, *MEN7), m(50, *MEN7), m(43, *SET)], lead='orgao', oitava=1,
                  baixo=[(0, 0), (.75, 0), (1.5, 2), (2, 3), (2.75, 2), (3.5, 3)], mel=[(0, 0), (1, 1), (1.75, 2), (2.5, 3), (3, 1)],
                  toque=[.5, 1.5, 2.5, 3.25], k=[0, 2], s=[1, 3], h=.5),
    'fastFinger': dict(bpm=140, ac=[m(45, *MENOR), m(41, *MAIOR), m(48, *MAIOR), m(43, *MAIOR)], lead='chip', oitava=1,
                       baixo=[(x / 2, 0) for x in range(8)], mel=[(x / 4, [0, 1, 2, 3, 2, 1][x % 6]) for x in range(16)],
                       toque=[], k=[0, 1, 2, 3], s=[1, 3], h=.5),
    'ordering': dict(bpm=112, ac=[m(48, *MAIOR), m(48, *MAIOR), m(53, *MAIOR), m(43, *SET)], lead='marimba', oitava=1,
                     baixo=[(0, 0), (1, 2), (2, 0), (3, 2)], mel=[(0, 0), (.5, 1), (1, 2), (1.5, 3), (2.5, 3), (3, 2), (3.5, 1)],
                     toque=[], k=[0, 2], s=[], h=1, b=[1, 3, 3.5]),
    'chaoCai': dict(bpm=128, ac=[m(45, *MENOR), m(44, *DIM), m(43, *MAIOR), m(42, *DIM)], lead='pizz', oitava=1,
                    baixo=[(0, 0), (.5, 0), (1.5, 2), (2, 0), (3, 1), (3.5, 0)], mel=[(x / 2, 6 - x) for x in range(7)],
                    toque=[1.5, 3.5], k=[0, 1.5, 2.5], s=[1, 3], h=.5, t=[3.25, 3.5, 3.75]),
    'oQueEIsto': dict(bpm=84, ac=[(43, (55, 59, 61, 65)), (45, (57, 61, 63, 67)), (43, (55, 59, 61, 65)), (42, (54, 58, 60, 64))],
                      lead='vibra', oitava=1, baixo=[(0, 0), (2.5, 0)], mel=[(0, 0), (.75, 2), (1.5, 1), (2.25, 3), (3, 4)],
                      toque=[], k=[], s=[], h=1),
    'wheel': dict(bpm=168, tempo=3, ac=[m(48, *MAIOR), m(48, *MAIOR), m(43, *SET), m(43, *SET), m(50, *MEN7), m(43, *SET), m(48, *MAIOR), m(48, *MAIOR)],
                  lead='orgao', oitava=2, baixo=[(0, 0)], mel=[(0, 2), (.5, 3), (1, 2), (1.5, 1), (2, 0)],
                  toque=[1, 2], k=[0], s=[1, 2], h=1),
    # O Cofre: passo de assaltante — baixo a andar em pontas dos pés, vibrafone e estalidos
    'cofre': dict(bpm=110, swing=1, ac=[m(45, *MEN7), m(45, *MEN7), m(50, *MEN7), m(40, *SET)], lead='vibra', oitava=1,
                  baixo=[(0, 0), (1, 1), (1.5, 2), (2, 3), (3, 2), (3.5, 1)], mel=[(.5, 2), (1, 3), (2.5, 1), (3, 0), (3.5, 1)],
                  toque=[1.5, 3.5], k=[0, 2.5], s=[1, 3], h=.5, b=[3.75]),
    'highStakes': dict(bpm=96, swing=1, ac=[m(50, *MEN7), m(43, *SET), m(48, *MAI7), m(45, *SET)], lead='piano', oitava=1,
                       baixo=[(0, 0), (1, 1), (2, 2), (3, 3)], mel=[(.5, 3), (1.5, 2), (2, 1), (3.5, 2)],
                       toque=[1.5, 3], k=[0], s=[1, 3], h=.5),
    'salto': dict(bpm=118, ac=[m(43, *MAIOR), m(41, *MAIOR), m(48, *MAIOR), m(50, *MAIOR)], lead='metal', oitava=1,
                  baixo=[(0, 0), (.75, 0), (1.5, 0), (2, 2), (3, 0)], mel=[(0, 0), (.5, 2), (1, 3), (2.5, 4)],
                  toque=[], k=[0, 1.5, 2], s=[1, 3], h=.5, t=[3.5, 3.75], cordas=1),
    'dart': dict(bpm=104, ac=[m(40, *MENOR), m(40, *MENOR), m(48, *MAIOR), m(47, *SET)], lead='pizz', oitava=1,
                 baixo=[(0, 0), (.5, 0), (1, 2), (2, 0), (2.5, 0), (3, 1)], mel=[(0, 3), (.75, 2), (1.5, 3), (3, 1)],
                 toque=[1, 3], k=[0, 2], s=[1, 3], h=.25),
    'batoteiro': dict(bpm=88, swing=1, ac=[m(48, *MENOR), m(44, *MAIOR), m(41, *MENOR), m(43, *SET)], lead='pizz', oitava=0,
                      baixo=[(0, 0), (2, 2)], mel=[(0, 3), (.5, 2), (1, 1), (2.5, 0), (3, 1), (3.5, 2)],
                      toque=[], k=[0], s=[], h=1),
    # A Mentira Coletiva: passo matreiro em pizzicato
    'mentiraColetiva': dict(bpm=108, swing=1, ac=[m(48, *MENOR), m(43, *SET), m(44, *MAIOR), m(43, *SET)], lead='pizz', oitava=1,
                            baixo=[(0, 0), (1, 2), (2, 1), (3, 2)], mel=[(0, 0), (.5, 1), (1, 3), (1.5, 2), (2.5, 1), (3.5, 3)],
                            toque=[1.5, 3.5], k=[0, 2], s=[1, 3], h=.5),
    'interprete': dict(bpm=116, swing=1, ac=[m(53, *MAIOR), m(50, *MEN7), m(43, *SET), m(48, *SET)], lead='marimba', oitava=1,
                       baixo=[(0, 0), (2, 2)], mel=[(0, 2), (1, 3), (1.5, 2), (2, 1), (3, 0)], toque=[1, 3], k=[0, 2], s=[1, 3], h=1),
    'cadeia': dict(bpm=100, ac=[m(38, *MENOR), m(38, *MENOR), m(46, *MAIOR), m(45, *SET)], lead='marimba', oitava=2,
                   baixo=[(0, 0), (1.5, 0), (2, 2), (3.5, 0)], mel=[(0, 0), (.5, 0), (1, 1), (2, 2), (2.5, 2), (3, 1)],
                   toque=[], k=[0, 2], s=[], h=.5, b=[1, 1.5, 3]),
    'theFloor': dict(bpm=96, ac=[m(38, *MENOR), m(36, *MAIOR), m(46, *MAIOR), m(45, *MAIOR)], lead='metal', oitava=1,
                     baixo=[(0, 0), (2, 0)], mel=[(0, 0), (1.5, 1), (2, 2), (3, 1)],
                     toque=[], k=[0, 2], s=[], h=0, t=[0, .5, .75, 1, 1.5, 2, 2.5, 2.75, 3, 3.25, 3.5, 3.75], cordas=1),
    'bomb': dict(bpm=132, ac=[m(40, *MENOR), m(41, *MAIOR), m(40, *MENOR), m(39, *DIM)], lead='pizz', oitava=2,
                 baixo=[(x / 2, 0 if x % 4 != 3 else 3) for x in range(8)], mel=[(1, 0), (1.5, 0), (3, 1), (3.5, 1)],
                 toque=[], k=[0, .75, 2, 2.75], s=[], h=.25, cordas=1),
    'reflex': dict(bpm=150, ac=[m(48, *MAIOR), m(46, *MAIOR), m(44, *MAIOR), m(46, *MAIOR)], lead='chip', oitava=2,
                   baixo=[(0, 0), (.5, 3), (1, 0), (1.5, 3), (2, 0), (2.5, 3), (3, 0), (3.5, 3)],
                   mel=[(0, 0), (.25, 1), (.5, 2), (1.5, 3), (2, 2), (2.25, 1), (2.5, 0)], toque=[], k=[0, 1, 2, 3], s=[1, 3], h=.5),
    'pointThief': dict(bpm=104, swing=1, ac=[m(45, *MENOR), m(45, *MENOR), m(50, *MENOR), m(40, *SET)], lead='vibra', oitava=1,
                       baixo=[(0, 0), (1, 1), (2, 2), (2.5, 1), (3, 0)], mel=[(.5, 1), (1, 2), (2.5, 3), (3, 2)],
                       toque=[], k=[0], s=[1, 3], h=1),
    'finalCountdown': dict(bpm=126, ac=[m(42, *MENOR), m(38, *MAIOR), m(47, *MENOR), m(49, *MAIOR)], lead='metal', oitava=1,
                           baixo=[(x / 2, 0) for x in range(8)], mel=[(0, 2), (.75, 3), (1.5, 2), (2.5, 1), (3.5, 0)],
                           toque=[], k=[0, 1, 2, 3], s=[1, 3], h=.25, t=[3.5, 3.75], cordas=1),
}
# rondas sem música de apresentação: levam uma original, com o tema do seu fundo
APRESENTACOES = ['chaoCai', 'cofre', 'mentiraColetiva', 'oQueEIsto', 'salto', 'theFloor']


def compor(d, cheia=False):
    """Loop perfeito: o que passa do fim volta ao início. cheia = apresentação."""
    beat = 60 / (d['bpm'] * (1.12 if cheia else 1))
    tempo = d.get('tempo', 4)
    compassos = d['ac'] * (1 if len(d['ac']) == 8 else 2)
    if tempo * beat * len(compassos) < 13:
        compassos = compassos * 2
    n = int(round(len(compassos) * tempo * beat * RATE))
    buf = np.zeros(n)

    def mete(batida, som, ganho):
        inteira = np.floor(batida)
        frac = batida - inteira
        if d.get('swing') and abs(frac - .5) < .01:
            frac = .66
        i = (int((inteira + frac) * beat * RATE) + np.arange(len(som))) % n
        np.add.at(buf, i, som * ganho)

    f = 1.5 if cheia else 1
    for c, (raiz, acorde) in enumerate(compassos):
        b = c * tempo
        grau = lambda g: acorde[g % len(acorde)] + 12 * (g // len(acorde))
        for off, g in d['baixo']:
            mete(b + off, nota((raiz - 12 if raiz > 43 else raiz) + grau(g) - acorde[0], .8 * beat, 'baixo'), .6)
        # o fundo deixa um compasso de respiração em cada quatro; a apresentação não
        if cheia or c % 4 != 3:
            for k, (off, g) in enumerate(d['mel']):
                g2 = g + (1 if c % 8 >= 4 and k % 3 == 2 else 0)  # 2.ª metade varia
                som = nota(grau(g2) + 12 * d['oitava'], 1.6 * beat, d['lead'])
                mete(b + off, som, .26 * f)
                if cheia:
                    mete(b + off, nota(grau(g2) + 12 * d['oitava'] - 12, 1.2 * beat, 'metal'), .16)
        for off in d['toque'] or ([1, 3] if cheia else []):
            for x in acorde:
                mete(b + off, nota(x + 12, .5 * beat, 'piano'), .1 * f)
        if d.get('cordas') or cheia:
            for x in acorde:
                mete(b, nota(x + 12, tempo * beat, 'cordas'), .07 * f)
        for off in d['k'] or ([0, 2] if cheia else []):
            mete(b + off, bombo(), .75 * f)
        for off in d['s'] or ([1, 3] if cheia else []):
            mete(b + off, ruido(.16, 28, False), .16 * f)
        for off in np.arange(0, tempo, d['h']) if d['h'] else ():
            mete(b + off, ruido(.05, 80, True), .1 * f)
        for off in d.get('t', ()):
            mete(b + off, timbalao(38 + (off % 1) * 8), .4 * f)
        for off in d.get('b', ()):
            mete(b + off, bigorna(), .16 * f)
    x = np.tanh(buf / np.max(np.abs(buf)) * 1.4)
    return x / np.max(np.abs(x)) * .8


def gravar(x, nome, volume, bitrate):
    subprocess.run(
        ['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-',
         '-af', f'volume={volume}dB', '-b:a', bitrate, str(OUT / nome)],
        input=x.astype('<f4').tobytes(), check=True)


def nivel(x, alvo):
    """dB a somar para o volume médio ficar em `alvo` — todas soam ao mesmo nível"""
    return round(min(alvo - 20 * np.log10(np.sqrt(np.mean(x ** 2))), -1 - 20 * np.log10(np.max(np.abs(x)))), 2)


def main():
    pedidas = sys.argv[1:] or list(MUSICAS)
    indice = OUT / 'fundos.json'
    duracoes = json.loads(indice.read_text())['duracoes'] if indice.exists() else {}
    margem = int(MARGEM * RATE)
    for nome in pedidas:
        x = compor(MUSICAS[nome])
        gravar(np.concatenate([x[-margem:], x, x[:margem]]), f'fundo-{nome}.mp3', nivel(x, -18), '64k')
        duracoes[f'fundo-{nome}'] = round(len(x) / RATE, 5)
        print(f'🎵 fundo-{nome} {len(x) / RATE:.1f}s')
        if nome in APRESENTACOES:
            y = compor(MUSICAS[nome], cheia=True)
            gravar(y, f'round-{nome}.mp3', nivel(y, -18.5), '96k')
            print(f'🎺 round-{nome} {len(y) / RATE:.1f}s')
    indice.write_text(json.dumps({'margem': MARGEM, 'duracoes': dict(sorted(duracoes.items()))}, indent=1) + '\n')


if __name__ == '__main__':
    main()
