# Créditos dos sons

## Originais deste projeto
- Músicas de fundo `sons/ui/fundo-*.mp3` e apresentações `round-chaoCai`, `round-oQueEIsto`,
  `round-salto` e `round-theFloor`: compostas e sintetizadas por `scripts/gerar-musica.py`,
  sem amostras de terceiros.
- Sons das equipas `sons/equipas/*.mp3`: sintetizados por `scripts/gerar-sons-equipas.py`,
  sem amostras nem vozes de terceiros.
- Efeitos: sintetizados em tempo real (`client/src/sound/SoundManager.js`).
- Texto do apresentador: `GUIAO_APRESENTADOR.md`.

## Voz gerada (`sons/voz/tts/` e `sons/voz/tts-en/`)
- Gerada com a ElevenLabs (https://elevenlabs.io), modelo Eleven v3, com vozes da Voice Library:
  «Ed - Late Night Announcer» (português) e «Andrew - Fifties Announcer» (inglês). Plano pago, com licença
  de uso comercial do áudio gerado.
- O que se segue diz respeito ao gerador antigo (`scripts/gerar-voz.py`), que continua disponível:
- Modelo `pt_PT-tugão-medium` do projeto Piper —
  https://huggingface.co/rhasspy/piper-voices (pasta `pt/pt_PT/tugão/medium`).
- O MODEL_CARD indica os dados de treino https://github.com/OHF-Voice/voice-datasets
  com licença CC0, e afinação a partir da voz inglesa `hifi_tts_92`.
- Vozes alternativas de `scripts/gerar-voz.py`: VoxCPM2 (https://huggingface.co/openbmb/VoxCPM2,
  Apache-2.0), a partir das referências sintéticas em `scripts/vozes/`, criadas com o Piper acima e com o
  Qwen3-TTS VoiceDesign (https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-VoiceDesign, Apache-2.0).

## ⚠️ Material com direitos de autor de terceiros
Não há registo de licença para estes ficheiros. Servem para uma festa em casa; para
publicar, transmitir ou vender o jogo é preciso licenciá-los ou trocá-los.
- **As outras `round-*.mp3` e `victory.mp3`**: excertos de canções comerciais
  (lista em `client/public/media/sons/ui/README.md`; obtidos com `scripts/fetch-round-music.sh`).
- **Sons das perguntas** (`client/public/media/sons/*.mp3`): incluem gravações comerciais
  (canções, Disney, relatos). Alguns podem ser livres, mas a origem não ficou registada
  ficheiro a ficheiro (ver `scripts/fetch-sons.sh`).
