const { test } = require('node:test');
const assert = require('node:assert');
const OrderingRound = require('../../src/rounds/OrderingRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks } = require('../../src/questions');

function startToQuestion(h) {
  h.round.onStart();
  h.round.onAdminNext();
  const pick = h.lastEvent('round:phase').phaseData;
  h.round.onPick(pick.chooserTeamId, { kind: 'category', value: pick.options[0] });
  h.clock.advance(2500);
  assert.equal(h.round.phase, Phase.QUESTION);
}

function currentCorrect(h) {
  const q = h.lastEvent('round:phase').phaseData.question;
  return banks.ordering.find((item) => item.id === q.id).correct;
}

test('ordenação: pontuação parcial por posição e bónus por ordem perfeita', () => {
  const h = createRoundHarness(OrderingRound, 'ordering', { teams: 3 });
  startToQuestion(h);
  const correct = currentCorrect(h);
  const [t1, t2, t3] = h.teamIds;

  // t1 perfeito, imediato → 40 + bónus completo 20
  h.round.onAnswer(t1, correct);
  // t2 com as duas primeiras posições certas e as últimas trocadas → 20
  const half = [correct[0], correct[1], correct[3], correct[2]];
  h.round.onAnswer(t2, half);
  // t3 não responde
  h.clock.advance(40000);

  assert.equal(h.round.phase, Phase.REVEAL);
  const reveal = h.lastEvent('round:phase').phaseData;
  assert.equal(reveal.revealAt, h.clock.now(), 'a TV que religa retoma a animação');
  const byTeam = Object.fromEntries(reveal.perTeam.map((p) => [p.teamId, p]));
  assert.equal(byTeam[t1].delta, 60, 'perfeito imediato = 40 + 20 de bónus');
  assert.equal(byTeam[t1].correctPositions, 4);
  assert.equal(byTeam[t2].delta, 20, '2 posições certas = 20');
  assert.equal(byTeam[t2].correct, false);
  assert.equal(byTeam[t3].delta, 0);
  assert.deepEqual(reveal.correctOrder, correct);
});

test('ordenação: valores inválidos rejeitados', () => {
  const h = createRoundHarness(OrderingRound, 'ordering', { teams: 2 });
  startToQuestion(h);
  assert.equal(h.round.onAnswer(h.teamIds[0], [0, 1, 2]).accepted, false, 'tamanho errado');
  assert.equal(h.round.onAnswer(h.teamIds[0], [0, 0, 1, 2]).accepted, false, 'repetido');
  assert.equal(h.round.onAnswer(h.teamIds[0], 2).accepted, false, 'não é array');
  assert.ok(h.round.onAnswer(h.teamIds[0], [3, 2, 1, 0]).accepted, 'permutação válida aceite');
});

test('ordenação: joga as N perguntas da config e termina', () => {
  const h = createRoundHarness(OrderingRound, 'ordering', { teams: 2 });
  startToQuestion(h);
  for (let q = 0; q < h.roundCfg.questionCount; q++) {
    assert.equal(h.round.phase, Phase.QUESTION);
    h.clock.advance(h.roundCfg.timeLimit * 1000);
    assert.equal(h.round.phase, Phase.REVEAL);
    h.round.onAdminNext();
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD);
});
