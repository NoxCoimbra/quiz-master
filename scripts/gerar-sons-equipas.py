#!/usr/bin/env python3
"""Gera os sons das equipas (buzz e respostas): um por entrada de shared/sounds/team.json.

    python3 scripts/gerar-sons-equipas.py            # todos
    python3 scripts/gerar-sons-equipas.py pato gato  # só estes

Síntese pura (numpy), sem amostras de ninguém. Todos começam sem silêncio, acabam
em menos de 1,2 s e saem com o mesmo volume percebido (LUFS momentâneo máximo).
Precisa de ffmpeg. Escreve em client/public/media/sons/equipas/.
"""
import json
import subprocess
import sys
from pathlib import Path

import numpy as np

RATE = 44100
ALVO_LUFS, PICO = -16.0, 0.8
RAIZ = Path(__file__).resolve().parent.parent
DESTINO = RAIZ / 'client/public/media/sons/equipas'
rng = np.random.default_rng(7)


# ── ferramentas ───────────────────────────────────────────────────────
def tempo(dur):
    return np.arange(int(dur * RATE)) / RATE


def curva(dur, *pontos):
    """Linha que passa por (instante 0-1, valor)."""
    x, y = zip(*pontos)
    return np.interp(np.linspace(0, 1, int(dur * RATE)), x, y)


def bordas(x, ataque=0.008, fim=0.04):
    a, f = int(ataque * RATE), int(fim * RATE)
    x = x.copy()
    x[:a] *= np.linspace(0, 1, a)
    x[-f:] *= np.linspace(1, 0, f)
    return x


def filtrar(x, baixo=0, alto=RATE):
    """Passa-banda suave no espectro."""
    f = np.fft.rfftfreq(len(x), 1 / RATE)
    g = 1 / (1 + (baixo / np.maximum(f, 1)) ** 4) / (1 + (f / alto) ** 4)
    return np.fft.irfft(np.fft.rfft(x) * g, len(x))


def ruido(dur, baixo=0, alto=RATE):
    return filtrar(rng.standard_normal(int(dur * RATE)), baixo, alto)


def garganta(f0, formantes, queda=0.6):
    """Harmónicos de f0 moldados por uma boca: formantes = [(freq, largura, peso)],
    cada freq um número ou uma curva. É o que faz um animal soar a animal."""
    fase = 2 * np.pi * np.cumsum(f0) / RATE
    out = np.zeros(len(f0))
    for k in range(1, int(9000 / np.min(f0)) + 1):
        f = k * f0
        amp = sum(p / (1 + ((f - c) / l) ** 2) for c, l, p in formantes) / k ** queda
        out += np.where(f < 12000, amp, 0) * np.sin(k * fase)
    return out


def juntar(*partes):
    """partes = (instante, som): soma tudo numa pista só."""
    out = np.zeros(max(int(t * RATE) + len(s) for t, s in partes))
    for t, s in partes:
        i = int(t * RATE)
        out[i:i + len(s)] += s / np.max(np.abs(s))
    return out


# ── os sons ───────────────────────────────────────────────────────────
def pato():
    def qua(dur, f):
        f0 = curva(dur, (0, f * 1.15), (.3, f), (1, f * .75))
        rouco = 1 + .6 * np.sign(np.sin(np.pi * np.cumsum(f0) / RATE))
        boca = curva(dur, (0, 700), (.25, 1250), (1, 900))
        return bordas(garganta(f0, [(boca, 170, 1), (2500, 300, .5), (3600, 400, .25)], .1) * rouco, .006, .05)
    return juntar((0, qua(.2, 235)), (.25, qua(.17, 250)), (.46, qua(.3, 225)))


def vaca():
    f0 = curva(1.1, (0, 125), (.25, 165), (.7, 155), (1, 105)) * (1 + .012 * np.sin(2 * np.pi * 5.5 * tempo(1.1)))
    boca = curva(1.1, (0, 260), (.15, 330), (.4, 560), (1, 380))
    return bordas(garganta(f0, [(boca, 110, 1), (boca * 2.1, 180, .6), (2400, 400, .12)], .35), .03, .2)


def ovelha():
    t = tempo(.85)
    f0 = curva(.85, (0, 330), (.2, 370), (1, 300)) * (1 + .07 * np.sin(2 * np.pi * 8.5 * t))
    treme = .55 + .45 * np.sin(2 * np.pi * 8.5 * t)
    return bordas(garganta(f0, [(780, 160, 1), (1750, 220, .8), (2700, 300, .4)], .15) * treme, .01, .12)


def gato():
    f0 = curva(.8, (0, 520), (.3, 790), (.6, 720), (1, 430))
    f1 = curva(.8, (0, 350), (.35, 950), (.65, 850), (1, 380))
    f2 = curva(.8, (0, 2500), (.35, 1900), (1, 900))
    return bordas(garganta(f0, [(f1, 200, 1), (f2, 260, .7), (3600, 500, .25)], .2), .02, .15)


def sapo():
    def coaxo(dur, de, ate, tom):
        fase = np.cumsum(curva(dur, (0, de), (1, ate))) / RATE % 1
        t = tempo(dur)
        return bordas((np.sin(2 * np.pi * tom * t) + .7 * np.sin(2 * np.pi * tom * 2.3 * t)) * np.exp(-fase * 5), .004, .02)
    return juntar((0, coaxo(.2, 38, 60, 520)), (.24, coaxo(.13, 70, 95, 900)), (.5, coaxo(.2, 38, 60, 520)), (.74, coaxo(.15, 70, 95, 900)))


def palhaco():
    def fom(dur, f):
        f0 = curva(dur, (0, f * .8), (.12, f), (.8, f), (1, f * .7))
        return bordas(garganta(f0, [(650, 260, 1), (1500, 350, .7), (2700, 500, .3)], .05), .006, .05)
    return juntar((0, fom(.17, 247)), (.24, fom(.38, 175)))


def mola():
    dur = 1.0
    t = tempo(dur)
    boca = 1100 + 900 * np.exp(-1.5 * t) * np.sin(2 * np.pi * (4 + 9 * t) * t + 1.2)
    f0 = curva(dur, (0, 82), (.1, 98), (1, 92))
    return bordas(garganta(f0, [(boca, 90, 1), (200, 120, .5)], .05) * np.exp(-2.6 * t), .003, .1)


def pum():
    dur = .85
    t = tempo(dur)
    solta = np.interp(t, np.linspace(0, dur, 26), rng.uniform(.72, 1.28, 26))
    f0 = curva(dur, (0, 150), (.15, 105), (.75, 80), (1, 145)) * solta
    fase = np.cumsum(f0) / RATE % 1
    labios = np.where(fase < .35, np.sin(np.pi * fase / .35), 0) - .2
    return bordas(filtrar(labios * (1 + .5 * ruido(dur, 0, 2500)), 90, 1500), .005, .05)


def laser():
    def tiro(dur):
        f0 = 260 + 3000 * np.exp(-tempo(dur) * 13)
        return bordas(np.tanh(3 * np.sin(2 * np.pi * np.cumsum(f0) / RATE)) * np.exp(-tempo(dur) * 5), .002, .03)
    return juntar((0, tiro(.2)), (.19, tiro(.2)), (.38, tiro(.34)))


def apito():
    dur = .85
    f0 = curva(dur, (0, 480), (.45, 1700), (.6, 1300), (1, 2500)) * (1 + .015 * np.sin(2 * np.pi * 24 * tempo(dur)))
    fase = 2 * np.pi * np.cumsum(f0) / RATE
    return bordas(np.sin(fase) + .15 * np.sin(2 * fase) + .05 * ruido(dur, 900, 5000), .01, .06)


def comboio():
    def uu(dur):
        t = tempo(dur)
        acorde = sum(np.tanh(1.6 * np.sin(2 * np.pi * f * t * (1 + .004 * np.sin(2 * np.pi * 6 * t)))) for f in (311, 370, 466, 622))
        return bordas(acorde + 1.2 * ruido(dur, 700, 4000), .025, .1)
    return juntar((0, uu(.24)), (.33, uu(.72)))


def bicicleta():
    def trim(dur):
        t = tempo(dur)
        sino = sum(p * np.sin(2 * np.pi * f * t) for f, p in ((2150, 1), (3480, .6), (5120, .35), (6900, .2)))
        batidas = np.exp(-(t * 21 % 1) * 2.2)
        return bordas(sino * batidas * np.exp(-t * 2.5), .001, .08)
    return juntar((0, trim(.38)), (.44, trim(.55)))


def trombone():
    def ua(dur, f, cai=1.0):
        f0 = curva(dur, (0, f), (.6, f), (1, f * cai)) * (1 + .015 * np.sin(2 * np.pi * 6.5 * tempo(dur)))
        surdina = curva(dur, (0, 350), (.35, 1300), (1, 450))
        return bordas(garganta(f0, [(surdina, 260, 1), (300, 200, .4)], .2), .015, .05)
    return juntar((0, ua(.24, 294)), (.26, ua(.24, 277)), (.52, ua(.62, 262, .8)))


def robo():
    notas = [880, 1320, 660, 1760, 990, 740, 1480]
    bip = lambda f: bordas(np.tanh(4 * np.sin(2 * np.pi * f * tempo(.075))), .002, .01)
    return juntar(*((i * .09, bip(f)) for i, f in enumerate(notas)))


def bateria():
    def tambor(f, dur=.22):
        t = tempo(dur)
        return bordas(np.sin(2 * np.pi * (f * t + 3 * (1 - np.exp(-t * 30)))) * np.exp(-t * 14) + .35 * ruido(dur, 1000, 7000) * np.exp(-t * 35), .001, .03)
    t = tempo(.7)
    prato = bordas(ruido(.7, 3500, 14000) * np.exp(-t * 6), .001, .1)
    return juntar((0, tambor(210)), (.14, tambor(150)), (.34, prato), (.34, .7 * tambor(95)))


def vidro():
    dur = .95
    t = tempo(dur)
    out = 1.5 * ruido(dur, 2500, 12000) * np.exp(-t * 28)
    for _ in range(46):  # cacos: tinidos curtos, cada vez mais espaçados
        inicio = min(.75, rng.exponential(.17))
        caco = np.maximum(t - inicio, 0)
        out += (t >= inicio) * rng.uniform(.15, .6) * np.sin(2 * np.pi * rng.uniform(2300, 8500) * caco) * np.exp(-caco * rng.uniform(18, 45))
    return bordas(out, .001, .1)


# ── volume igual para todos ───────────────────────────────────────────
def lufs_momentaneo(x):
    """Máximo em janelas de 400 ms (BS.1770, ponderação K aplicada no espectro)."""
    n = len(x) + RATE
    z = np.exp(-2j * np.pi * np.fft.rfftfreq(n, 1 / RATE) / RATE)

    def biquad(b, a):
        return (b[0] + b[1] * z + b[2] * z ** 2) / (a[0] + a[1] * z + a[2] * z ** 2)

    def coef(f, q, db=None):
        k = np.tan(np.pi * f / RATE)
        den = 1 + k / q + k * k
        a = (1, 2 * (k * k - 1) / den, (1 - k / q + k * k) / den)
        if db is None:
            return (1, -2, 1), a
        vh = 10 ** (db / 20)
        vb = vh ** .4996667741545416
        return ((vh + vb * k / q + k * k) / den, 2 * (k * k - vh) / den, (vh - vb * k / q + k * k) / den), a
    h = biquad(*coef(1681.974450955533, .7071752369554196, 3.999843853973347)) * biquad(*coef(38.13547087602444, .5003270373238773))
    y = np.fft.irfft(np.fft.rfft(x, n) * h, n)
    j = int(.4 * RATE)
    soma = np.concatenate(([0], np.cumsum(y ** 2)))
    return -0.691 + 10 * np.log10(np.max(soma[j:] - soma[:-j]) / j)


def nivelar(x):
    """Sobe até ao alvo; os picos que passem do limite são arredondados."""
    x = x / np.max(np.abs(x))
    ganho = 1.0
    for _ in range(40):
        y = PICO * np.tanh(ganho * x / PICO)
        ganho *= 10 ** ((ALVO_LUFS - lufs_momentaneo(y)) / 20)
    return y


def gravar(nome, x):
    DESTINO.mkdir(parents=True, exist_ok=True)
    subprocess.run(
        ['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ar', str(RATE), '-ac', '1', '-i', '-',
         '-map_metadata', '-1', '-b:a', '96k', str(DESTINO / f'{nome}.mp3')],
        input=x.astype(np.float32).tobytes(), check=True)


if __name__ == '__main__':
    ids = [s['id'] for s in json.loads((RAIZ / 'shared/sounds/team.json').read_text())['sounds']]
    for nome in ids:
        som = nivelar(globals()[nome]())
        if len(sys.argv) == 1 or nome in sys.argv[1:]:
            gravar(nome, som)
        print(f'{nome:10} {len(som) / RATE:.2f} s  {lufs_momentaneo(som):6.1f} LUFS  pico {np.max(np.abs(som)):.2f}')
