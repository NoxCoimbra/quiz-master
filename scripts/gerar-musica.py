#!/usr/bin/env python3
"""Compõe as 3 músicas de fundo em loop (originais, sem direitos de autor).

    pip install numpy && python3 scripts/gerar-musica.py

Saem em WAV porque o mp3 mete silêncio nas pontas e o loop "soluçava".
Para usar outra música: põe fundo-<nome>.mp3 na mesma pasta — ganha ao WAV.
"""
import wave
from pathlib import Path

import numpy as np

RATE = 22050
OUT = Path(__file__).resolve().parent.parent / 'client/public/media/sons/ui'
rng = np.random.default_rng(7)


def hz(midi):
    return 440 * 2 ** ((midi - 69) / 12)


class Faixa:
    """Loop perfeito: o que passa do fim volta ao início."""

    def __init__(self, bpm, compassos):
        self.beat = 60 / bpm
        self.n = int(round(compassos * 4 * self.beat * RATE))
        self.buf = np.zeros(self.n)

    def mete(self, batida, som, ganho):
        i = (int(round(batida * self.beat * RATE)) + np.arange(len(som))) % self.n
        np.add.at(self.buf, i, som * ganho)

    def grava(self, nome):
        x = np.tanh(self.buf / np.max(np.abs(self.buf)) * 1.3)
        x = x / np.max(np.abs(x)) * 0.7
        with wave.open(str(OUT / nome), 'wb') as f:
            f.setnchannels(1)
            f.setsampwidth(2)
            f.setframerate(RATE)
            f.writeframes((x * 32767).astype('<i2').tobytes())
        print(f'🎵 {nome} {self.n / RATE:.1f}s')


def nota(midi, dur, harmonicos=(1, 0.4, 0.2), queda=4.0, ataque=0.005):
    t = np.arange(int(dur * RATE)) / RATE
    som = sum(a * np.sin(2 * np.pi * hz(midi) * (k + 1) * t) for k, a in enumerate(harmonicos))
    return som * np.minimum(1, t / ataque) * np.exp(-queda * t) * np.minimum(1, (dur - t) / 0.02)


def bombo():
    t = np.arange(int(0.25 * RATE)) / RATE
    return np.sin(2 * np.pi * (45 * t + 8 * (1 - np.exp(-t * 30)))) * np.exp(-t * 14)


def prato(dur=0.05):
    t = np.arange(int(dur * RATE)) / RATE
    return np.diff(rng.uniform(-1, 1, len(t) + 1)) * np.exp(-t * 80)


def palma():
    t = np.arange(int(0.14 * RATE)) / RATE
    return rng.uniform(-1, 1, len(t)) * np.exp(-t * 32)


def lobby():
    # funk leve de concurso: baixo saltitão + acordes em contratempo
    f = Faixa(108, 8)
    acordes = [(48, (60, 64, 67, 71)), (45, (60, 64, 67, 69)), (50, (60, 62, 65, 69)), (43, (59, 62, 65, 67))] * 2
    for c, (baixo, acorde) in enumerate(acordes):
        b = c * 4
        for off, d in ((0, 0), (0.75, 0), (1.5, 7), (2, 12), (2.75, 7), (3.5, 10)):
            f.mete(b + off, nota(baixo + d - 12, 0.3, (1, 0.5, 0.25, 0.1), 7), 0.8)
        for off in (0.5, 1.5, 2.5, 3.25):
            for m in acorde:
                f.mete(b + off, nota(m, 0.22, (1, 0.3), 12), 0.16)
        for i, off in enumerate((0, 1, 1.75, 2.5, 3)):
            f.mete(b + off, nota(acorde[(i + c) % 4] + 12, 0.35, (1, 0, 0.25), 9), 0.16)
        for off in range(4):
            f.mete(b + off, bombo() if off % 2 == 0 else palma(), 0.8 if off % 2 == 0 else 0.22)
        for off in np.arange(0, 4, 0.5):
            f.mete(b + off, prato(), 0.12)
    f.grava('fundo-lobby.wav')


def pergunta():
    # "a pensar": arpejo menor discreto, espaço para a voz
    f = Faixa(96, 8)
    for c, (baixo, arp) in enumerate([(45, (57, 60, 64, 67)), (41, (57, 60, 65, 69)), (38, (57, 62, 65, 69)), (40, (56, 59, 64, 68))] * 2):
        b = c * 4
        for off in (0, 2.5):
            f.mete(b + off, nota(baixo - 12, 1.1, (1, 0.6, 0.2), 2.5), 0.7)
        for i, off in enumerate(np.arange(0, 4, 0.5)):
            f.mete(b + off, nota(arp[[0, 1, 2, 3, 2, 1, 2, 3][i]] + 12, 0.4, (1, 0.15), 8), 0.2)
        for off in range(4):
            f.mete(b + off, nota(88 if off == 0 else 84, 0.05, (1, 0, 0.5), 60), 0.16)
    f.grava('fundo-pergunta.wav')


def tensao():
    # ostinato grave a galope: bomba, dardo, reflexo e contagem final
    f = Faixa(132, 8)
    for c, raiz in enumerate((40, 40, 41, 41, 40, 40, 43, 39)):
        b = c * 4
        for off in np.arange(0, 4, 0.5):
            f.mete(b + off, nota(raiz - 12 + (12 if off % 2 == 1.5 else 0), 0.2, (1, 0.7, 0.5, 0.3), 10), 0.6)
            f.mete(b + off + 0.25, prato(), 0.1)
        for off in (0, 0.75, 2, 2.75):
            f.mete(b + off, bombo(), 0.8)
        for m in (raiz + 24, raiz + 27, raiz + 30 + c % 2):
            f.mete(b, nota(m, 4 * f.beat, (1, 0.4, 0.3), 0.9, 0.4), 0.1)
    f.grava('fundo-tensao.wav')


lobby()
pergunta()
tensao()
