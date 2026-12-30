#!/usr/bin/env python3
"""Gera a voz do apresentador com a ElevenLabs (modelo v3), nas duas línguas.

    ELEVENLABS_API_KEY=... python3 scripts/gerar-voz-elevenlabs.py            # pt e en, só o que mudou
    python3 scripts/gerar-voz-elevenlabs.py --lingua pt regras- placar-       # só essas falas
    python3 scripts/gerar-voz-elevenlabs.py --tudo                            # refaz todas (gasta créditos!)

Precisa de ffmpeg. Custa cerca de 0,45 créditos por letra: os dois guiões, uns 22 mil.
Só refaz as falas cujo texto mudou (indice.json em cada pasta).
Com `pip install praat-parselmouth numpy`, as falas longas são gravadas duas vezes e fica a mais viva.
"""
import argparse
import hashlib
import json
import os
import re
import subprocess
import sys
import tempfile
import urllib.error
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
VOZ = ROOT / 'client/public/media/sons/voz'
LINGUAS = {
    # Ed fala devagar: pede-se mais depressa e aperta-se mais um pouco no fim (sem mexer no tom)
    'pt': {'guiao': ROOT / 'GUIAO_APRESENTADOR.md', 'saida': VOZ / 'tts', 'gravada': VOZ, 'voz': 'dHd5gvgSOzSfduK4CvEg',
           'codigo': 'pt', 'speed': 1.2, 'atempo': 1.12, 'tomadas': 2},
    'en': {'guiao': ROOT / 'GUIAO_APRESENTADOR.en.md', 'saida': VOZ / 'tts-en', 'gravada': VOZ / 'en', 'voz': 'p0Gik0TBCfzjohLCb7Mr',
           'codigo': 'en', 'speed': 1.0, 'atempo': 1.0, 'tomadas': 1},
}
MODELO = 'eleven_v3'
TEMPOS = ROOT / 'server/src/config/voiceTimings.json'  # o modo automático espera estas durações
LONGA = 200  # letras a partir das quais vale a pena gravar duas vezes
# as frases que levam um nome a seguir têm o tempo contado (display3d/standings.js)
CURTAS = {'placar-ronda-': 1.9, 'placar-subida': 1.4, 'placar-terceiro': 1.4, 'placar-segundo': 1.4, 'placar-primeiro-1': 1.7,
          'placar-primeiro-2': 1.7, 'placar-primeiro-empate': 1.7, 'resumo-': 2.2}
FALA = re.compile(r'^- \*\*([\w-]+)\*\* — (.+)$', re.M)
INDICACOES = {'pausa curta': '[short pause]', 'pausa longa': '[long pause]', 'pausa': '[pause]',
              'baixinho': '[whispers]', 'suspiro longo': '[sighs]'}


def texto_para_voz(texto):
    """*(pausa)* e afins passam a indicações do v3; sem nenhuma, a fala entra animada."""
    texto = re.sub(r'\*\((.*?)\)\*', lambda m: INDICACOES.get(m[1], ''), texto)
    texto = re.sub(r'\s+', ' ', texto).strip().lstrip('… ')
    return texto if texto.startswith('[') else f'[excited] {texto}'


def pedir(voz, texto, lingua):
    corpo = json.dumps({'text': texto, 'model_id': MODELO, 'language_code': lingua['codigo'],
                        'voice_settings': {'stability': 0.0, 'similarity_boost': 0.75, 'speed': lingua['speed']}}).encode()
    pedido = urllib.request.Request(
        f'https://api.elevenlabs.io/v1/text-to-speech/{voz}?output_format=mp3_44100_128', data=corpo,
        headers={'xi-api-key': os.environ.get('ELEVENLABS_API_KEY', 'definida-no-ambiente'), 'Content-Type': 'application/json'})
    for tentativa in range(4):
        try:
            with urllib.request.urlopen(pedido, timeout=180) as r:
                return r.read(), int(r.headers.get('character-cost', 0))
        except urllib.error.HTTPError as erro:
            if erro.code not in (429, 500, 502, 503) or tentativa == 3:
                raise SystemExit(f'ElevenLabs recusou ({erro.code}): {erro.read()[:300].decode(errors="replace")}')
            import time
            time.sleep(5 * (tentativa + 1))


def duracao(ficheiro):
    saida = subprocess.run(['ffprobe', '-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', str(ficheiro)],
                           capture_output=True, text=True, check=True).stdout
    return float(saida)


def vida(ficheiro):
    """Quanto a voz sobe e desce (meios-tons). Sem parselmouth, todas valem o mesmo."""
    try:
        import numpy as np
        import parselmouth
    except ImportError:
        return 0
    with tempfile.NamedTemporaryFile(suffix='.wav') as wav:
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(ficheiro), '-ac', '1', '-ar', '22050', wav.name], check=True)
        f = parselmouth.Sound(wav.name).to_pitch(0.01, 60, 500).selected_array['frequency']
    f = f[f > 0]
    return float(np.clip(12 * np.log2(f / np.median(f)), -12, 12).std()) if len(f) > 20 else 0


def acabar(bruto, destino, atempo, limite=None):
    """Tira o silêncio das pontas, acerta o volume e o andamento; as frases contadas cabem no seu tempo."""
    corte = ('silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.05,areverse,'
             'silenceremove=start_periods=1:start_threshold=-45dB:start_silence=0.12,areverse')
    with tempfile.NamedTemporaryFile(suffix='.wav') as limpo:
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', str(bruto), '-af', corte, limpo.name], check=True)
        if limite:
            atempo = min(1.45, max(atempo, duracao(limpo.name) / limite))
        filtros = (f'atempo={atempo:.3f},' if abs(atempo - 1) > 0.01 else '') + 'loudnorm=I=-16:TP=-1.5:LRA=11'
        subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', limpo.name, '-af', filtros, '-ar', '44100', '-ac', '1', '-b:a', '96k',
                        str(destino)], check=True)


def medir():
    """O servidor não ouve a TV: guarda quanto duram as regras e as despedidas de cada ronda."""
    tempos = {}
    for nome, lingua in LINGUAS.items():
        def ms(fala):
            gravada = lingua['gravada'] / fala.name  # a gravação humana ganha à gerada, como na TV
            return int(duracao(gravada if gravada.exists() else fala) * 10 + 2) * 100
        falas = sorted(lingua['saida'].glob('*.mp3'))
        grupo = lambda prefixo: {f.stem[len(prefixo):]: ms(f) for f in falas if f.stem.startswith(prefixo)}
        if falas:
            tempos[nome] = {'openingMs': max(grupo('inicio-').values()), 'rulesMs': grupo('regras-'), 'outroMs': grupo('fim-')}
    TEMPOS.write_text(json.dumps(tempos, indent=2, sort_keys=True) + '\n')
    print(f'⏱️  {TEMPOS.relative_to(ROOT)} atualizado', flush=True)


def main():
    ap = argparse.ArgumentParser(description='Gera a voz do apresentador com a ElevenLabs.')
    ap.add_argument('prefixos', nargs='*', help='refaz as falas que começam assim')
    ap.add_argument('--lingua', choices=[*LINGUAS, 'ambas'], default='ambas')
    ap.add_argument('--tudo', action='store_true', help='refaz todas')
    ap.add_argument('--medir', action='store_true', help='não gera nada: só volta a medir as durações')
    ap.add_argument('--paralelo', type=int, default=2, help='pedidos ao mesmo tempo (o plano Starter aceita 3)')
    args = ap.parse_args()
    gasto = 0
    for nome in ([] if args.medir else LINGUAS if args.lingua == 'ambas' else [args.lingua]):
        lingua = LINGUAS[nome]
        lingua['saida'].mkdir(parents=True, exist_ok=True)
        indice = lingua['saida'] / 'indice.json'
        falas = dict(FALA.findall(lingua['guiao'].read_text(encoding='utf8')))
        antigo = json.loads(indice.read_text()) if indice.exists() else {}
        receita = json.dumps([lingua['voz'], MODELO, lingua['speed'], lingua['atempo']])
        marca = {n: hashlib.sha1((receita + t).encode()).hexdigest()[:12] for n, t in falas.items()}
        fazer = [n for n in falas if args.tudo or any(n.startswith(p) for p in args.prefixos)
                 or not (lingua['saida'] / f'{n}.mp3').exists() or antigo.get(n) != marca[n]]

        def gerar(n):
            texto = texto_para_voz(falas[n])
            tomadas = lingua['tomadas'] if len(texto) > LONGA else 1
            with tempfile.TemporaryDirectory() as pasta:
                feitas, custo = [], 0
                for i in range(tomadas):
                    audio, creditos = pedir(lingua['voz'], texto, lingua)
                    bruto = Path(pasta) / f'{i}.mp3'
                    bruto.write_bytes(audio)
                    custo += creditos
                    feitas.append((vida(bruto) if tomadas > 1 else 0, -i, bruto))
                limite = next((s for p, s in CURTAS.items() if n.startswith(p)), None)
                acabar(max(feitas)[2], lingua['saida'] / f'{n}.mp3', lingua['atempo'], limite)
            return n, custo

        with ThreadPoolExecutor(args.paralelo) as fila:
            for i, (n, custo) in enumerate(fila.map(gerar, fazer), 1):
                gasto += custo
                antigo[n] = marca[n]
                indice.write_text(json.dumps({k: antigo[k] for k in sorted(falas) if k in antigo}, indent=0) + '\n')
                print(f'🎙️  {nome} {i}/{len(fazer)} {n}', flush=True)
        for sobra in sorted(p for p in lingua['saida'].glob('*.mp3') if p.stem not in falas):
            sobra.unlink()
            print(f'🧹 {nome} {sobra.name} já não está no guião', flush=True)
        print(f'✅ {nome}: {len(fazer)} geradas, {len(falas)} no guião', flush=True)
    print(f'💳 {gasto} créditos', flush=True)
    medir()


if __name__ == '__main__':
    sys.exit(main())
