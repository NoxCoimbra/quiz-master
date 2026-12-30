// Só para os ensaios de palco: carregado com `node --require` ANTES do servidor,
// tira o acaso do sorteio para se poder fotografar um caso concreto.
//   WHEEL_EFFECTS=x2,tax   efeitos da roleta, por esta ordem
//   STAGE_SLOW=1           fases sem relógio a apertar, para harness.film()
//   STAGE_MEDIA=image|video|audio|none   que perguntas de 4 opções saem
//   WHEEL_SPINNER=1        quem gira é sempre a 1.ª equipa
const questions = require('../../src/questions');
// tem de ser antes de a ronda ser carregada
if (process.env.WHEEL_SPINNER) require('../../src/services/categoryChooser').pickChooser = (teams) => teams[0] || null;
const WheelRound = require('../../src/rounds/WheelRound');

// em GL por software uma fotografia demora segundos: os prazos não podem mandar nela
const gameConfig = require('../../src/config/gameConfig');
for (const round of gameConfig.rounds) {
  if (round.type === 'dart') Object.assign(round, { timeLimit: 90, dartTimeoutSec: 60 });
  if (round.type === 'wheel') {
    Object.assign(round, { timeLimit: 90, effectRevealSec: 30, spinTriggerTimeoutSec: 60 });
    for (const effect of round.effects) {
      // 'words' e 'taps' têm tempos que fazem parte do que se fotografa
      for (const key of ['pickSec', 'betSec', 'voteSec', 'doSec', 'thinkSec']) if (effect[key]) effect[key] = 90;
      if (effect.timeLimit) effect.timeLimit = 90;
      if (effect.tapSec) effect.tapSec = 20;
    }
  }
}

// STAGE_SLOW=1: fases auto-conduzidas compridas, para filmar fotograma a fotograma
if (process.env.STAGE_SLOW) {
  const slow = {
    chaoCai: { interQuestionMs: 240000, waveEndMs: 240000, timeLimit: 600 },
    cofre: { timeLimit: 600, decisionSec: 600, revealMs: 240000, decisionRevealMs: 240000, heistEndMs: 240000 },
    bomb: { passRevealMs: 45000, fuseMinMs: 100000, fuseMaxMs: 100000, timeLimit: 600 },
    cadeia: { turnSec: 600 },
    finalCountdown: { interQuestionMs: 240000, timeLimit: 600 },
    dart: { timeLimit: 600, dartTimeoutSec: 600 },
    wheel: { timeLimit: 600, effectRevealSec: 600, spinTriggerTimeoutSec: 600 },
    pointThief: { timeLimit: 600, answerTimeoutSec: 600, stealTimeoutSec: 600 },
    reflex: { flashIntervalMs: 8000 },
    oQueEIsto: { answerTimeoutSec: 600 },
    theFloor: { clockSec: 600, resultSec: 240, matchupSec: 240 },
  };
  gameConfig.pickTimeoutSec = 600;
  for (const round of gameConfig.rounds) Object.assign(round, slow[round.type]);
  // o desfecho de cada par do Reflexo fica no ar 40 s em vez de 1,5 s
  const ReflexRound = require('../../src/rounds/ReflexRound');
  const { nextFlash } = ReflexRound.prototype;
  ReflexRound.prototype.nextFlash = function slowFlash() {
    if (this.started) setTimeout(() => nextFlash.call(this), 40000);
    else nextFlash.call(this);
    this.started = true;
  };
}

const effects = (process.env.WHEEL_EFFECTS || '').split(',').filter(Boolean);
if (effects.length) {
  let spins = 0; // continua de uma ronda para a outra
  WheelRound.prototype.pickEffect = function pickEffect() {
    const id = effects[spins++ % effects.length];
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
