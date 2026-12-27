const { test } = require('node:test');
const assert = require('node:assert');
const ChaoCaiRound = require('../../src/rounds/ChaoCaiRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks } = require('../../src/questions');

function start(h) {
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
}

function correctOf(h) {
  const q = h.lastEvent('round:phase').phaseData.question;
  return banks.boolean.find((item) => item.id === q.id).correct;
}

const byTeam = (reveal) => Object.fromEntries(reveal.perTeam.map((p) => [p.teamId, p]));

test('chaoCai: quem erra ou não responde cai; quem acerta pontua e continua na onda', () => {
  const h = createRoundHarness(ChaoCaiRound, 'chaoCai', { teams: 4 });
  const [t1, t2, t3, t4] = h.teamIds;
  start(h);
  assert.deepEqual(h.lastEvent('round:phase').phaseData.alive.sort(), [...h.teamIds].sort());

  const correct = correctOf(h);
  h.round.onAnswer(t1, correct);
  h.round.onAnswer(t2, correct);
  h.round.onAnswer(t3, !correct);
  h.clock.advance(8000); // t4 não responde
  assert.equal(h.round.phase, Phase.REVEAL);
  const reveal = h.lastEvent('round:phase').phaseData;
  const per = byTeam(reveal);
  assert.equal(per[t1].delta, 10);
  assert.equal(per[t3].fell, true);
  assert.equal(per[t4].fell, true, 'não responder também cai');
  assert.equal(per[t4].answered, false);
  assert.equal(reveal.waveOver, false);
  assert.deepEqual(reveal.alive.sort(), [t1, t2].sort());

  // pergunta seguinte da MESMA onda: só os de pé respondem
  h.clock.advance(5000);
  assert.equal(h.round.phase, Phase.QUESTION);
  assert.equal(h.lastEvent('round:phase').phaseData.wave, 1);
  assert.equal(h.round.onAnswer(t3, true).reason, 'nao_elegivel');
  assert.equal(h.round.getPrivateFor(t3).standing, false);
  assert.equal(h.round.getPrivateFor(t1).standing, true);
});

test('chaoCai: o último de pé ganha a onda (+30) e na onda seguinte voltam todos', () => {
  const h = createRoundHarness(ChaoCaiRound, 'chaoCai', { teams: 3 });
  const [t1, t2, t3] = h.teamIds;
  start(h);
  const correct = correctOf(h);
  h.round.onAnswer(t1, correct);
  h.round.onAnswer(t2, !correct);
  h.round.onAnswer(t3, !correct);
  h.clock.advance(600); // todos responderam → reveal quase imediato
  const reveal = h.lastEvent('round:phase').phaseData;
  assert.equal(reveal.waveOver, true);
  assert.deepEqual(reveal.waveWinnerIds, [t1]);
  assert.equal(byTeam(reveal)[t1].delta, 10 + 30);
  assert.equal(h.state.getTeam(t1).score, 40);

  h.clock.advance(7500);
  assert.equal(h.round.phase, Phase.QUESTION);
  const next = h.lastEvent('round:phase');
  assert.equal(next.phaseData.wave, 2);
  assert.equal(next.questionNumber, 2, 'o cabeçalho conta ondas');
  assert.equal(next.phaseData.alive.length, 3, 'voltam todos');
});

test('chaoCai: caem todos ao mesmo tempo → a onda acaba sem vencedor', () => {
  const h = createRoundHarness(ChaoCaiRound, 'chaoCai', { teams: 2 });
  start(h);
  h.clock.advance(8000);
  const reveal = h.lastEvent('round:phase').phaseData;
  assert.equal(reveal.waveOver, true);
  assert.deepEqual(reveal.waveWinnerIds, []);
  assert.ok(h.state.leaderboard().every((t) => t.score === 0));
});

test('chaoCai: onda que chega ao limite reparte o bónus menor pelos que ficaram de pé', () => {
  const h = createRoundHarness(ChaoCaiRound, 'chaoCai', { teams: 2, configOverrides: { maxQuestionsPerWave: 2, waves: 1 } });
  const [t1, t2] = h.teamIds;
  start(h);
  for (let i = 0; i < 2; i++) {
    const correct = correctOf(h);
    h.round.onAnswer(t1, correct);
    h.round.onAnswer(t2, correct);
    h.clock.advance(600);
    if (i === 0) h.clock.advance(5000);
  }
  const reveal = h.lastEvent('round:phase').phaseData;
  assert.equal(reveal.waveOver, true);
  assert.equal(reveal.lastWave, true);
  assert.deepEqual(reveal.waveWinnerIds.sort(), [t1, t2].sort());
  assert.equal(h.state.getTeam(t1).score, 10 + 10 + 15);
  assert.equal(h.state.getTeam(t2).score, 35);

  h.clock.advance(7500);
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.ok(h.round.isFinished());
});

test('chaoCai: 3 ondas e acaba; nunca repete perguntas', () => {
  const h = createRoundHarness(ChaoCaiRound, 'chaoCai', { teams: 2 });
  start(h);
  const seen = new Set();
  let guard = 0;
  while (h.round.phase !== Phase.SCOREBOARD && guard++ < 50) {
    if (h.round.phase === Phase.QUESTION) {
      const id = h.lastEvent('round:phase').phaseData.question.id;
      assert.ok(!seen.has(id), 'pergunta repetida');
      seen.add(id);
      h.round.onAnswer(h.teamIds[0], correctOf(h));
    }
    h.clock.advance(8000);
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.equal(h.round.wave, 3);
});

test('chaoCai: valores não booleanos são recusados', () => {
  const h = createRoundHarness(ChaoCaiRound, 'chaoCai', { teams: 1 });
  start(h);
  assert.equal(h.round.onAnswer(h.teamIds[0], 1).reason, 'valor_invalido');
});
