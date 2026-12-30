# Voz do apresentador 🎙️

Cada língua do jogo tem o seu apresentador:

| Jogo | Guião | Voz gerada | As tuas gravações |
|---|---|---|---|
| português (`npm start`) | `GUIAO_APRESENTADOR.md` | `tts/` | **aqui** |
| inglês (`npm run start:en`) | `GUIAO_APRESENTADOR.en.md` | `tts-en/` | `en/` |

Uma gravação tua ganha sempre à gerada: `bomba-explode-1.mp3` aqui ganha a `tts/bomba-explode-1.mp3`.
Podes gravar só algumas. Recarrega a TV depois de mudar. As pastas geradas não se editam à mão.

## Voltar a gerar (depois de mudar o guião)

A voz é da ElevenLabs (modelo v3): o Ed em português, 20% mais depressa, e o Andrew em inglês.
Precisa de `ffmpeg` e de uma chave da ElevenLabs. Só refaz as falas cujo texto mudou.

```bash
ELEVENLABS_API_KEY=... python3 scripts/gerar-voz-elevenlabs.py
```

- Custa cerca de 0,45 créditos por letra: os dois guiões completos, uns 22 mil créditos.
- No guião, `[excited]`, `[laughs]`, `[sighs]`… são indicações de representação: a voz não as lê.
- No fim mede as durações e escreve `server/src/config/voiceTimings.json`, que o modo automático usa
  para esperar pelas regras e pelas despedidas. Se gravares falas tuas, corre com `--medir`.
- `server/test/hostVoiceTiming.test.js` avisa se alguma fala não couber no tempo guardado.

`scripts/gerar-voz.py` é o gerador antigo, grátis e sem internet (Piper e VoxCPM2). Soa pior, mas
continua a funcionar: lê o mesmo guião e ignora as indicações entre parênteses retos.

## Falas novas

Uma fala nova no guião só toca se `client/src/sound/hostBrain.js` a usar (grupos em `VARIANTS`).
O teste `server/test/hostBrain.test.js` avisa se o guião e o código deixarem de bater certo.
As falas de resultado esperam pela animação da TV: tempos em `REVEAL_DELAY`, no mesmo ficheiro.
