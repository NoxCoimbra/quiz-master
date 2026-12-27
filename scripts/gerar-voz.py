#!/usr/bin/env python3
"""Gera a voz do apresentador (TTS offline, pt-PT) a partir do GUIAO_APRESENTADOR.md.

    python3 -m venv .voz && .voz/bin/pip install piper-tts
    .voz/bin/python scripts/gerar-voz.py            # só as falas novas ou alteradas
    .voz/bin/python scripts/gerar-voz.py bomba      # refaz as que começam por "bomba"
    .voz/bin/python scripts/gerar-voz.py --tudo     # refaz todas

Precisa de ffmpeg. Escreve em client/public/media/sons/voz/tts/ — NUNCA toca nas
gravações humanas, que vivem em client/public/media/sons/voz/ e têm prioridade.
"""
import hashlib
import json
import re
import subprocess
import sys
import urllib.request
import wave
from pathlib import Path

try:
    from piper_tts import PiperVoice, SynthesisConfig
except ImportError:
    from piper import PiperVoice, SynthesisConfig

ROOT = Path(__file__).resolve().parent.parent
GUIAO = ROOT / 'GUIAO_APRESENTADOR.md'
OUT = ROOT / 'client/public/media/sons/voz/tts'
CACHE = ROOT / '.voz-cache'
INDEX = OUT / 'indice.json'
MODELO = CACHE / 'pt_PT-tugao-medium.onnx'
URL = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_PT/tug%C3%A3o/medium/pt_PT-tug%C3%A3o-medium.onnx'

# afinação da voz (mudar isto refaz tudo na próxima execução)
VOZ = {'length_scale': 0.98, 'noise_scale': 0.6, 'noise_w_scale': 0.6}
ENTRE_FRASES = 0.22
PAUSAS = {'pausa curta': 0.45, 'pausa longa': 1.3, 'pausa': 0.8, 'suspiro longo': 0.9}
# estrangeirismos escritos como se leem
PRONUNCIA = {'Quiz Master': 'Cuíze Máster', 'podcast': 'pódcaste'}

FALA = re.compile(r'^- \*\*([\w-]+)\*\* — (.+)$', re.M)
INDICACAO = re.compile(r'\*\((.*?)\)\*')


def pedacos(texto):
    """'Olá. *(pausa)* Adeus.' → [('Olá.', 0.8), ('Adeus.', 0)]"""
    partes = INDICACAO.split(texto)
    saida = []
    for i in range(0, len(partes), 2):
        fala = partes[i].strip()
        pausa = PAUSAS.get(partes[i + 1], 0) if i + 1 < len(partes) else 0
        for de, para in PRONUNCIA.items():
            fala = fala.replace(de, para)
        # reticências no início não têm som; no fim deixam a frase suspensa
        saida.append((fala.lstrip('… '), pausa))
    return saida


def sintetizar(voz, texto, destino):
    rate = voz.config.sample_rate
    silencio = lambda s: b'\0\0' * int(rate * s)
    pcm = silencio(0.05)
    for fala, pausa in pedacos(texto):
        if fala:
            for chunk in voz.synthesize(fala, SynthesisConfig(**VOZ)):
                pcm += chunk.audio_int16_bytes + silencio(ENTRE_FRASES)
        pcm += silencio(pausa)
    wav = CACHE / 'fala.wav'
    with wave.open(str(wav), 'wb') as f:
        f.setnchannels(1)
        f.setsampwidth(2)
        f.setframerate(rate)
        f.writeframes(pcm)
    subprocess.run(
        ['ffmpeg', '-y', '-v', 'error', '-i', str(wav), '-af',
         'highpass=f=70,loudnorm=I=-16:TP=-1.5:LRA=11', '-ar', '44100', '-ac', '1', '-b:a', '64k', str(destino)],
        check=True)


def main():
    args = sys.argv[1:]
    CACHE.mkdir(exist_ok=True)
    OUT.mkdir(parents=True, exist_ok=True)
    for url, ficheiro in ((URL, MODELO), (URL + '.json', Path(str(MODELO) + '.json'))):
        if not ficheiro.exists():
            print('⬇️  a descarregar', ficheiro.name)
            parcial = ficheiro.with_suffix('.parcial')
            urllib.request.urlretrieve(url, parcial)
            parcial.rename(ficheiro)

    falas = dict(FALA.findall(GUIAO.read_text(encoding='utf8')))
    antigo = json.loads(INDEX.read_text()) if INDEX.exists() else {}
    receita = json.dumps([VOZ, ENTRE_FRASES, PAUSAS, PRONUNCIA], sort_keys=True)
    voz = PiperVoice.load(str(MODELO))
    feitas = 0
    for nome, texto in falas.items():
        destino = OUT / f'{nome}.mp3'
        impressao = hashlib.sha1((receita + texto).encode()).hexdigest()[:12]
        pedida = '--tudo' in args or any(nome.startswith(a) for a in args)
        if not pedida and destino.exists() and antigo.get(nome) == impressao:
            continue
        sintetizar(voz, texto, destino)
        antigo[nome] = impressao
        feitas += 1
        print('🎙️ ', nome)
    INDEX.write_text(json.dumps({n: antigo[n] for n in sorted(falas) if n in antigo}, indent=0) + '\n')
    print(f'✅ {feitas} geradas, {len(falas)} no guião')


if __name__ == '__main__':
    main()
