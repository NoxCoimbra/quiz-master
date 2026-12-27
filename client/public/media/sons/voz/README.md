# Voz do apresentador 🎙️

- `tts/` — voz gerada por computador, a partir do `GUIAO_APRESENTADOR.md`. Não editar à mão.
- **aqui** — as tuas gravações. `bomba-explode-1.mp3` aqui ganha a `tts/bomba-explode-1.mp3`.

Podes gravar só algumas: as outras continuam com a voz gerada. Recarrega a TV depois de mudar.

## Voltar a gerar (depois de mudar o guião)

```bash
python3 -m venv .voz && .voz/bin/pip install piper-tts
.voz/bin/python scripts/gerar-voz.py
```

Precisa de `ffmpeg`. Só refaz as falas alteradas. Voz: Piper `pt_PT-tugão-medium` (CC0).

## Falas novas

Uma fala nova no guião só toca se `client/src/sound/hostBrain.js` a usar (grupos em `VARIANTS`).
O teste `server/test/hostBrain.test.js` avisa se o guião e o código deixarem de bater certo.
As falas de resultado esperam pela animação da TV: tempos em `REVEAL_DELAY`, no mesmo ficheiro.
