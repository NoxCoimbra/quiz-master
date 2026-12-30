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

// a gravação humana ganha à gerada, tal como na TV
const lineMs = (id) => {
  const own = path.join(VOICE_DIR, `${id}.mp3`);
  return mp3Ms(fs.existsSync(own) ? own : path.join(VOICE_DIR, 'tts', `${id}.mp3`));
};
const longest = (group) =>
  Math.max(...fs.readdirSync(path.join(VOICE_DIR, 'tts')).filter((f) => f.startsWith(`${group}-`)).map((f) => lineMs(path.parse(f).name)));

const recorded = (id) => [path.join(VOICE_DIR, `${id}.mp3`), path.join(VOICE_DIR, 'tts', `${id}.mp3`)].some((file) => fs.existsSync(file));

test('showConfig.voice: nenhuma fala é mais comprida do que o que lá está', (t) => {
  const { voice } = gameConfig.show;
  const measured = lineMs('regras-bomb');
  assert.ok(measured > 5000 && measured < 60000, `leitura do mp3 falhou: ${measured} ms`);
  for (const { type } of gameConfig.rounds) {
    for (const [id, ms] of [[`regras-${type}`, voice.rulesMs[type]], [`fim-${type}`, voice.outroMs[type]]]) {
      // ronda nova ainda sem voz: a TV salta a fala; fica a estimativa, e o aviso aqui
      assert.ok(ms > 0, `falta o tempo de ${id} em showConfig.voice`);
      if (!recorded(id)) t.diagnostic(`${id} ainda não foi gravada: ${ms} ms é uma estimativa`);
      else assert.ok(ms >= lineMs(id), `${id} dura ${lineMs(id)} ms`);
    }
  }
  assert.ok(voice.openingMs >= longest('inicio'), `inicio-* chega a ${longest('inicio')} ms`);
});

// As frases que levam um nome a seguir têm lugar marcado na encenação dos pontos.
// As que ainda não têm gravação são saltadas em silêncio pela TV: aqui também.
test('classificação: as frases gravadas cabem no tempo guardado para elas', async () => {
  const { PHRASE_MS } = await import(pathToFileURL(path.join(__dirname, '../../client/src/display3d/standings.js')).href);
  const slots = {
    ronda: ['placar-ronda-1', 'placar-ronda-2', 'placar-ronda-empate'], subida: ['placar-subida'],
    terceiro: ['placar-terceiro-1', 'placar-terceiro-2'], segundo: ['placar-segundo-1', 'placar-segundo-2'],
    primeiro: ['placar-primeiro-1', 'placar-primeiro-2', 'placar-primeiro-empate'],
  };
  for (const [slot, ids] of Object.entries(slots)) {
    for (const id of ids.filter(recorded)) assert.ok(lineMs(id) <= PHRASE_MS[slot] + 500, `${id} dura ${lineMs(id)} ms, só há ${PHRASE_MS[slot]}`);
  }
});
