#!/usr/bin/env python3
"""Gera a voz do apresentador (TTS offline, pt-PT) a partir do GUIAO_APRESENTADOR.md.

    python3 -m venv .voz && .voz/bin/pip install piper-tts praat-parselmouth
    .voz/bin/python scripts/gerar-voz.py                     # só as falas novas ou alteradas
    .voz/bin/python scripts/gerar-voz.py bomba               # refaz as que começam por "bomba"
    .voz/bin/python scripts/gerar-voz.py --tudo              # refaz todas
    .voz/bin/python scripts/gerar-voz.py --voz mestre        # outra voz (ver VOZES)

As vozes "voxcpm" soam muito melhor mas são lentas sem GPU (~1 min por fala) e pedem:
    .voz/bin/pip install voxcpm soundfile faster-whisper praat-parselmouth "torch==2.9.*" "torchaudio==2.9.*" "transformers<5"
Podem ser interrompidas: ao voltar a correr, continuam de onde ficaram.

Precisa de ffmpeg. Escreve em client/public/media/sons/voz/tts/ — NUNCA toca nas
gravações humanas, que vivem em client/public/media/sons/voz/ e têm prioridade.
"""
import argparse
import difflib
import hashlib
import json
import os
import re
import subprocess
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
GUIAO = ROOT / 'GUIAO_APRESENTADOR.md'
OUT = ROOT / 'client/public/media/sons/voz/tts'
CACHE = ROOT / '.voz-cache'
REFERENCIAS = ROOT / 'scripts/vozes'

# A voz do jogo. Mudar a voz (ou a afinação dela) refaz tudo na próxima execução.
VOZ_DO_JOGO = 'apresentador'
VOZES = {
    # Piper: instantâneo. A afinação original, tal e qual.
    'tugao': {'motor': 'piper', 'length_scale': 0.98, 'noise_scale': 0.6, 'noise_w_scale': 0.6},
    # O mesmo, engrossado: tom mediano (Hz), tamanho da garganta (<1 = maior) e exagero da entoação.
    'grave': {'motor': 'piper', 'length_scale': 0.95, 'noise_scale': 0.6, 'noise_w_scale': 0.6,
              'mediana': 125, 'formantes': 0.86, 'exagero': 1.25},
    # VoxCPM2: continua a fala de scripts/vozes/<referencia>.wav (vozes sintéticas, de ninguém).
    'mestre': {'motor': 'voxcpm', 'referencia': 'mestre', 'tempo': 1.1},
    'foliao': {'motor': 'voxcpm', 'referencia': 'foliao'},
    'euforico': {'motor': 'voxcpm', 'referencia': 'euforico'},
    # O apresentador em inglês (o guião está em inglês; as perguntas ficam em português).
    'apresentador': {'motor': 'voxcpm', 'referencia': 'apresentador', 'lingua': 'en', 'tomadas': 2, 'viva': 4.0, 'mp3': '96k'},
}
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
        fala = re.sub(r'\[[^\]]*\]\s*', '', fala)  # [excited] e afins são só para a ElevenLabs
        for de, para in PRONUNCIA.items():
            fala = fala.replace(de, para)
        # reticências no início não têm som; no fim deixam a frase suspensa
        saida.append((fala.lstrip('… '), pausa))
    return saida


def descarregar(url, ficheiro):
    if not ficheiro.exists():
        print('⬇️  a descarregar', ficheiro.name)
        parcial = ficheiro.with_suffix('.parcial')
        urllib.request.urlretrieve(url, parcial)
        parcial.rename(ficheiro)


class Piper:
    URL = 'https://huggingface.co/rhasspy/piper-voices/resolve/main/pt/pt_PT/tug%C3%A3o/medium/pt_PT-tug%C3%A3o-medium.onnx'

    def __init__(self, voz):
        try:
            from piper_tts import PiperVoice, SynthesisConfig
        except ImportError:
            from piper import PiperVoice, SynthesisConfig
        modelo = CACHE / 'pt_PT-tugao-medium.onnx'
        descarregar(self.URL, modelo)
        descarregar(self.URL + '.json', Path(str(modelo) + '.json'))
        self.voz = voz
        self.modelo = PiperVoice.load(str(modelo))
        self.rate = self.modelo.config.sample_rate
        self.config = SynthesisConfig(**{k: voz[k] for k in ('length_scale', 'noise_scale', 'noise_w_scale')})

    def dizer(self, fala):
        pcm = b''
        for chunk in self.modelo.synthesize(fala, self.config):
            pcm += chunk.audio_int16_bytes + silencio(self.rate, ENTRE_FRASES)
        return self.engrossar(pcm) if 'mediana' in self.voz else pcm

    def engrossar(self, pcm):
        import numpy as np
        import parselmouth
        som = parselmouth.Sound(np.frombuffer(pcm, '<i2') / 32768, self.rate)
        v = self.voz
        som = parselmouth.praat.call(som, 'Change gender', 75, 500, v['formantes'], v['mediana'], v['exagero'], 1)
        return em_pcm(som.values[0])


class VoxCPM:
    """https://huggingface.co/openbmb/VoxCPM2 (Apache-2.0)"""
    TENTATIVAS = 3
    VIVA = 5.5  # meios-tons de sobe-e-desce a partir dos quais a fala já não é monótona
    MAX = 200  # letras de cada vez: em textos longos a voz começa a fugir

    def __init__(self, voz):
        import torch
        from voxcpm import VoxCPM as Modelo
        self.torch = torch
        if os.environ.get('VOZ_THREADS'):
            torch.set_num_threads(int(os.environ['VOZ_THREADS']))
        nome = voz['referencia']
        self.passos = voz.get('passos', 10)
        self.tomadas = voz.get('tomadas', 0)
        self.viva = voz.get('viva', self.VIVA)
        self.ref = str(REFERENCIAS / f'{nome}.wav')
        self.ref_texto = (REFERENCIAS / f'{nome}.txt').read_text(encoding='utf8').strip()
        self.modelo = Modelo.from_pretrained('openbmb/VoxCPM2', load_denoiser=False, optimize=torch.cuda.is_available())
        self.rate = self.modelo.tts_model.sample_rate
        self.juiz = Juiz(self.rate, voz.get('lingua', 'pt'))

    def dizer(self, fala):
        partes = ['']
        for frase in re.split(r'(?<=[.!?:]) ', fala):
            if partes[-1] and len(partes[-1]) + len(frase) > self.MAX:
                partes.append('')
            partes[-1] = f'{partes[-1]} {frase}'.strip()
        return silencio(self.rate, ENTRE_FRASES).join(self.melhor(p) for p in partes)

    def melhor(self, texto):
        """Às vezes come palavras ou foge para o sotaque do Brasil: ouve-se e repete-se.
        Com 'tomadas', grava-se sempre esse número e fica a mais viva das que se percebem."""
        sem_enfase = re.sub(r'\b[A-Z]{2,}\b', lambda m: m[0].lower(), texto)
        tentativas = []
        # a 5 é a semente da abertura de que gostámos; MAIÚSCULAS dão ênfase mas podem sair soletradas
        planos = [(5, texto), (1, texto), (2, texto), (3, sem_enfase)]
        for n, (semente, dito) in enumerate(planos):
            if n == len(planos) - 1 and (dito == texto or any(t[0] for t in tentativas)):
                break
            self.torch.manual_seed(semente)
            som = self.modelo.generate(
                text=dito, reference_wav_path=self.ref, prompt_wav_path=self.ref, prompt_text=self.ref_texto,
                inference_timesteps=self.passos, retry_badcase_ratio_threshold=2.5, retry_badcase_max_times=2)
            nota, ouvido = self.juiz(som, texto)
            boa = nota >= self.juiz.chega
            tentativas.append((boa, vida(som, self.rate) if self.tomadas else 0, nota, -n, som, ouvido))
            # chega quando se percebe e já tem vida; senão grava-se outra, até 'tomadas'
            if boa and (len(tentativas) >= max(1, self.tomadas) or tentativas[-1][1] >= self.viva):
                break
        boa, _, nota, _, som, ouvido = max(tentativas, key=lambda t: t[:4])
        if nota < 0.7 or (self.tomadas and not boa):
            print(f'   ⚠️  ouvir esta (nota {nota:.2f}): «{ouvido}»')
        return em_pcm(aparar(som, self.rate))


def vida(som, rate):
    """Quanto a voz sobe e desce (meios-tons); guinchos muito acima do tom normal descontam."""
    import numpy as np
    import parselmouth
    f = parselmouth.Sound(som.astype(float), rate).to_pitch(0.01, 60, 500).selected_array['frequency']
    f = f[f > 0]
    if len(f) < 20:
        return 0
    st = 12 * np.log2(f / np.median(f))
    return float(np.clip(st, -12, 12).std() - 20 * (st > 14).mean())


class Juiz:
    """Nota de 0 a 1: percebem-se as palavras (Whisper) e o sotaque é de Portugal?"""

    def __init__(self, rate, lingua='pt'):
        from faster_whisper import WhisperModel
        self.rate = rate
        self.lingua = lingua
        self.chega = 0.85 if lingua == 'pt' else 0.93
        self.whisper = WhisperModel('small', device='cpu', compute_type='int8', cpu_threads=2)
        if lingua != 'pt':
            return
        from transformers import AutoFeatureExtractor, AutoModelForAudioClassification
        sotaque = 'lgris/portuguese-accent-classifier'
        self.extrator = AutoFeatureExtractor.from_pretrained(sotaque)
        self.sotaque = AutoModelForAudioClassification.from_pretrained(sotaque).eval()

    def __call__(self, som, texto):
        import torch
        import torchaudio
        y = torchaudio.functional.resample(torch.from_numpy(som), self.rate, 16000).numpy()
        ouvido = ' '.join(s.text.strip() for s in self.whisper.transcribe(y, language=self.lingua)[0])
        letras = lambda t: re.sub(r'\W', '', t.lower().replace('cuíze máster', 'quiz master'))
        palavras = difflib.SequenceMatcher(None, letras(texto), letras(ouvido), autojunk=False).ratio()
        if self.lingua != 'pt':
            return palavras, ouvido
        with torch.no_grad():
            p = self.sotaque(**self.extrator(y, sampling_rate=16000, return_tensors='pt')).logits.softmax(-1)[0]
        portugal = float(p[self.sotaque.config.label2id['pt_pt']])
        return palavras * (0.7 + 0.3 * portugal), ouvido


MOTORES = {'piper': Piper, 'voxcpm': VoxCPM}


def silencio(rate, s):
    return b'\0\0' * int(rate * s)


def em_pcm(som):
    import numpy as np
    return (np.clip(som, -1, 1) * 32767).astype('<i2').tobytes()


def aparar(som, rate):
    """Tira o silêncio das pontas (deixa 50 ms)."""
    import numpy as np
    alto = np.flatnonzero(np.abs(som) > 0.01)
    folga = rate // 20
    return som[max(0, alto[0] - folga):alto[-1] + folga] if len(alto) else som


def sintetizar(motor, texto, destino, tempo=1, mp3='64k'):
    pcm = silencio(motor.rate, 0.05)
    for fala, pausa in pedacos(texto):
        if fala:
            pcm += motor.dizer(fala)
        pcm += silencio(motor.rate, pausa)
    filtros = 'highpass=f=70,' + (f'atempo={tempo},' if tempo != 1 else '') + 'loudnorm=I=-16:TP=-1.5:LRA=11'
    subprocess.run(
        ['ffmpeg', '-y', '-v', 'error', '-f', 's16le', '-ar', str(motor.rate), '-ac', '1', '-i', '-', '-af',
         filtros, '-ar', '44100', '-ac', '1', '-b:a', mp3, str(destino)],
        input=pcm, check=True)


def receita(nome):
    voz = VOZES[nome]
    if nome == 'tugao':  # a receita de sempre: não invalida o que já foi gerado
        voz = {k: v for k, v in voz.items() if k != 'motor'}
    partes = [voz, ENTRE_FRASES, PAUSAS, PRONUNCIA]
    if 'referencia' in voz:
        partes.append(hashlib.sha1((REFERENCIAS / f"{voz['referencia']}.wav").read_bytes()).hexdigest())
    return json.dumps(partes, sort_keys=True)


def main():
    ap = argparse.ArgumentParser(description='Gera a voz do apresentador.')
    ap.add_argument('prefixos', nargs='*', help='refaz as falas que começam assim')
    ap.add_argument('--tudo', action='store_true', help='refaz todas')
    ap.add_argument('--voz', choices=VOZES, default=VOZ_DO_JOGO, help=f'por omissão: {VOZ_DO_JOGO}')
    ap.add_argument('--guiao', type=Path, default=GUIAO)
    ap.add_argument('--saida', type=Path, default=OUT, help='outra pasta, para experimentar sem mexer no jogo')
    args = ap.parse_args()
    CACHE.mkdir(exist_ok=True)
    args.saida.mkdir(parents=True, exist_ok=True)
    indice = args.saida / 'indice.json'

    if VOZES[args.voz].get('lingua', 'pt') != 'pt':
        PRONUNCIA.clear()  # a escrita «como se lê» é só para vozes portuguesas
    falas = dict(FALA.findall(args.guiao.read_text(encoding='utf8')))
    antigo = json.loads(indice.read_text()) if indice.exists() else {}
    base = receita(args.voz)
    impressao = {n: hashlib.sha1((base + t).encode()).hexdigest()[:12] for n, t in falas.items()}
    fazer = [n for n in falas if args.tudo or any(n.startswith(p) for p in args.prefixos)
             or not (args.saida / f'{n}.mp3').exists() or antigo.get(n) != impressao[n]]
    voz = VOZES[args.voz]
    motor = MOTORES[voz['motor']](voz) if fazer else None
    for i, nome in enumerate(fazer, 1):
        sintetizar(motor, falas[nome], args.saida / f'{nome}.mp3', voz.get('tempo', 1), voz.get('mp3', '64k'))
        antigo[nome] = impressao[nome]
        # a cada fala: nas vozes lentas, uma interrupção não deita nada fora
        indice.write_text(json.dumps({n: antigo[n] for n in sorted(falas) if n in antigo}, indent=0) + '\n')
        print(f'🎙️  {i}/{len(fazer)} {nome}', flush=True)
    print(f'✅ {len(fazer)} geradas, {len(falas)} no guião')


if __name__ == '__main__':
    main()
