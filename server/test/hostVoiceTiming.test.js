const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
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

test('showConfig.voice: nenhuma fala é mais comprida do que o que lá está', () => {
  const { voice } = gameConfig.show;
  const measured = lineMs('regras-bomb');
  assert.ok(measured > 5000 && measured < 60000, `leitura do mp3 falhou: ${measured} ms`);
  for (const { type } of gameConfig.rounds) {
    assert.ok(voice.rulesMs[type] >= lineMs(`regras-${type}`), `regras-${type} dura ${lineMs(`regras-${type}`)} ms`);
    assert.ok(voice.outroMs[type] >= lineMs(`fim-${type}`), `fim-${type} dura ${lineMs(`fim-${type}`)} ms`);
  }
  assert.ok(voice.openingMs >= longest('inicio'), `inicio-* chega a ${longest('inicio')} ms`);
  assert.ok(voice.tableMs >= longest('tabela'), `tabela-* chega a ${longest('tabela')} ms`);
});
