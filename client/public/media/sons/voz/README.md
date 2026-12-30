# Voz do apresentador 🎙️

- `tts/` — voz gerada por computador, a partir do `GUIAO_APRESENTADOR.md`. Não editar à mão.
- **aqui** — as tuas gravações. `bomba-explode-1.mp3` aqui ganha a `tts/bomba-explode-1.mp3`.

Podes gravar só algumas: as outras continuam com a voz gerada. Recarrega a TV depois de mudar.

## Voltar a gerar (depois de mudar o guião)

Precisa de `ffmpeg`. Só refaz as falas alteradas.

```bash
python3 -m venv .voz && .voz/bin/pip install piper-tts praat-parselmouth
.voz/bin/python scripts/gerar-voz.py
```

A voz do jogo é a `VOZ_DO_JOGO` do script; `--voz` experimenta outra (com `--saida pasta`, sem mexer no jogo):

| Voz | Motor | Sotaque | Velocidade em CPU |
|---|---|---|---|
| `tugao` | Piper `pt_PT-tugão-medium` (CC0) | Portugal | instantânea |
| `grave` | o mesmo, engrossado com o Praat | Portugal | instantânea |
| `mestre` | VoxCPM2 (Apache-2.0) | Portugal, com deslizes para o Brasil | ~1 min por fala |
| `foliao` | VoxCPM2 | Portugal | ~30 s por fala |
| `euforico` | VoxCPM2 | misturado, muitas vezes do Brasil | ~1 min por fala |

As VoxCPM2 pedem mais pacotes (ver o topo do script), ~7 GB de memória e podem ser interrompidas e retomadas.
Seguem as gravações de `scripts/vozes/`, todas sintéticas: `mestre` e `euforico` foram desenhadas por
texto com o Qwen3-TTS VoiceDesign (Apache-2.0; `euforico` engrossada no Praat); `foliao` é o Piper engrossado.

Pedido que deu a `mestre` (língua Portuguese, semente 1): "Male, about 60 years old, from Portugal, European
Portuguese accent. Very deep, booming, velvety bass voice, like a circus ringmaster. Theatrical, pompous and
funny, dramatic emphasis, rolling delivery, enthusiastic."

Ao mudar de voz as durações mudam: acertar `voice` em `server/src/config/showConfig.js`
(o teste `server/test/hostVoiceTiming.test.js` diz quais).

## Falas novas

Uma fala nova no guião só toca se `client/src/sound/hostBrain.js` a usar (grupos em `VARIANTS`).
O teste `server/test/hostBrain.test.js` avisa se o guião e o código deixarem de bater certo.
As falas de resultado esperam pela animação da TV: tempos em `REVEAL_DELAY`, no mesmo ficheiro.
