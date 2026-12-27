// Só para os ensaios de palco: carregado com `node --require` ANTES do servidor,
// tira o acaso do sorteio para se poder fotografar um caso concreto.
//   WHEEL_EFFECTS=x2,tax   efeitos da roleta, por esta ordem
//   STAGE_MEDIA=image|video|audio|none   que perguntas de 4 opções saem
const questions = require('../../src/questions');
const WheelRound = require('../../src/rounds/WheelRound');

// em GL por software uma fotografia demora segundos: os prazos não podem mandar nela
const gameConfig = require('../../src/config/gameConfig');
for (const round of gameConfig.rounds) {
  if (round.type === 'dart') Object.assign(round, { timeLimit: 90, dartTimeoutSec: 60 });
  if (round.type === 'wheel') Object.assign(round, { timeLimit: 90, effectRevealSec: 30, spinTriggerTimeoutSec: 60 });
}

const effects = (process.env.WHEEL_EFFECTS || '').split(',').filter(Boolean);
if (effects.length) {
  WheelRound.prototype.pickEffect = function pickEffect() {
    const id = effects[(this.spinNumber - 1) % effects.length];
    return this.config.effects.find((effect) => effect.id === id);
  };
}

const media = process.env.STAGE_MEDIA;
if (media) {
  const { createDrawPool } = questions;
  questions.createDrawPool = (usedIds) => {
    const pool = createDrawPool(usedIds);
    const only = media === 'none' ? { noMedia: true } : { mediaType: media };
    return { ...pool, draw: (opts) => pool.draw(opts.type === 'choice' ? { ...opts, ...only } : opts) };
  };
}
