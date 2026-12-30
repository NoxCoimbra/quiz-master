const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { pathToFileURL } = require('url');
const gameConfig = require('../src/config/gameConfig');

// O modo espetáculo não ouve a TV: confia em showConfig.voice. Se alguém voltar a
// gerar a voz ou gravar a sua, isto avisa antes de o apresentador ser cortado a meio.
const VOICE_DIR = path.join(__dirname, '../../client/public/media/sons/voz');

// Duração de um mp3 (MPEG-1 layer III), quadro a quadro.
function mp3Ms(file) {
  const data = fs.readFileSync(file);
  const kbps = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
  const hz = [44100, 48000, 32000];
  // etiqueta ID3v2: tamanho em 4×7 bits
  let at = data.toString('latin1', 0, 3) === 'ID3' ? 10 + [6, 7, 8, 9].reduce((n, i) => n * 128 + data[i], 0) : 0;
  let ms = 0;
  while (at + 4 <= data.length) {
    const rate = kbps[data[at + 2] >> 4];
    const sample = hz[(data[at + 2] >> 2) & 3];
    if (data[at] !== 0xff || (data[at + 1] & 0xfe) !== 0xfa || !rate || !sample) {
      at += 1;
      continue;
    }
    ms += (1152 / sample) * 1000;
    at += Math.floor((144000 * rate) / sample) + ((data[at + 2] >> 1) & 1);
  }
  return ms - 100; // cabeçalho e enchimento do codificador: silêncio que não se ouve
}

// a gravação humana ganha à gerada, tal como na TV; cada língua tem as suas pastas
const DIRS = { pt: ['', 'tts'], en: ['en', 'tts-en'] };
const fileOf = (lang, id) => DIRS[lang].map((dir) => path.join(VOICE_DIR, dir, `${id}.mp3`)).find((file) => fs.existsSync(file));
const lineMs = (id, lang = 'pt') => mp3Ms(fileOf(lang, id));
const longest = (group, lang) =>
  Math.max(...fs.readdirSync(path.join(VOICE_DIR, DIRS[lang][1])).filter((f) => f.startsWith(`${group}-`)).map((f) => lineMs(path.parse(f).name, lang)));

for (const lang of ['pt', 'en']) {
  test(`voz (${lang}): nenhuma fala é mais comprida do que o que o modo automático espera`, (t) => {
    // voiceTimings.json é escrito por scripts/gerar-voz-elevenlabs.py (--medir volta a medir)
    const voice = require('../src/config/voiceTimings.json')[lang];
    const measured = lineMs('regras-bomb', lang);
    assert.ok(measured > 5000 && measured < 60000, `leitura do mp3 falhou: ${measured} ms`);
    for (const { type } of gameConfig.rounds) {
      for (const [id, ms] of [[`regras-${type}`, voice.rulesMs[type]], [`fim-${type}`, voice.outroMs[type]]]) {
        // ronda nova ainda sem voz: a TV salta a fala e o modo automático não espera por ela
        if (!fileOf(lang, id)) t.diagnostic(`${id} ainda não foi gravada`);
        else assert.ok(ms >= lineMs(id, lang), `${id} dura ${lineMs(id, lang)} ms e o modo automático só espera ${ms}`);
      }
    }
    assert.ok(voice.openingMs >= longest('inicio', lang), `inicio-* chega a ${longest('inicio', lang)} ms`);
  });
}

// As frases que levam um nome a seguir têm lugar marcado na encenação dos pontos.
// As que ainda não têm gravação são saltadas em silêncio pela TV: aqui também.
test('classificação: as frases gravadas cabem no tempo guardado para elas', async () => {
  const { PHRASE_MS } = await import(pathToFileURL(path.join(__dirname, '../../client/src/display3d/standings.js')).href);
  const slots = {
    ronda: ['placar-ronda-1', 'placar-ronda-2', 'placar-ronda-empate'], subida: ['placar-subida'],
    terceiro: ['placar-terceiro-1', 'placar-terceiro-2'], segundo: ['placar-segundo-1', 'placar-segundo-2'],
    primeiro: ['placar-primeiro-1', 'placar-primeiro-2', 'placar-primeiro-empate'],
  };
  for (const lang of ['pt', 'en']) {
    for (const [slot, ids] of Object.entries(slots)) {
      for (const id of ids.filter((one) => fileOf(lang, one))) {
        assert.ok(lineMs(id, lang) <= PHRASE_MS[slot] + 500, `${lang} ${id} dura ${lineMs(id, lang)} ms, só há ${PHRASE_MS[slot]}`);
      }
    }
  }
});
