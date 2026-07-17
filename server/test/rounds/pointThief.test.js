const { test } = require('node:test');
const assert = require('node:assert');
const PointThiefRound = require('../../src/rounds/PointThiefRound');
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

function correctOf(h) {
  const q = h.lastEvent('round:phase').phaseData.question;
  return banks.choice.find((item) => item.id === q.id).correct;
}

test('ladrão: todos os certos pontuam; o primeiro rouba à vítima escolhida', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 3 });
  const [t1, t2, t3] = h.teamIds;
  // dá pontos à vítima para haver o que roubar
  h.state.getTeam(t3).score = 100;
  startToQuestion(h);
  const correct = correctOf(h);

  h.round.onAnswer(t1, correct); // primeiro
  h.clock.advance(2000);
  h.round.onAnswer(t2, correct); // também certo, mais lento
  h.round.onAnswer(t3, (correct + 1) % 4);
  h.clock.advance(700);

  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.lastEvent('round:phase').phaseData.thiefTeamId, t1);
  assert.equal(h.state.getTeam(t1).score, 15);
  assert.equal(h.state.getTeam(t2).score, 15);

  // pausa dramática → escolha da vítima
  h.clock.advance(3500);
  assert.equal(h.round.phase, Phase.STEAL_PICK);
  assert.ok(h.round.getPrivateFor(t1).canSteal);
  assert.equal(h.round.getPrivateFor(t2).canSteal, false);

  // o não-ladrão não pode roubar
  assert.equal(h.round.onPick(t2, { kind: 'victim', value: t3 }).accepted, false);

  const result = h.round.onPick(t1, { kind: 'victim', value: t3 });
  assert.ok(result.accepted);
  assert.equal(h.state.getTeam(t1).score, 40, '15 base + 25 roubados');
  assert.equal(h.state.getTeam(t3).score, 75);
  assert.ok(h.lastEvent('steal:done'));

  // avança para a pergunta seguinte
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
});

test('ladrão: roubo clampado — vítima com 10 pontos só perde 10', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 2 });
  const [t1, t2] = h.teamIds;
  h.state.getTeam(t2).score = 10;
  startToQuestion(h);
  h.round.onAnswer(t1, correctOf(h));
  h.clock.advance(20000);
  h.clock.advance(3500);
  h.round.onPick(t1, { kind: 'victim', value: t2 });
  assert.equal(h.state.getTeam(t2).score, 0, 'nunca fica negativa');
  assert.equal(h.state.getTeam(t1).score, 15 + 10, 'só recebe o que a vítima tinha');
});

test('ladrão: timeout da escolha rouba automaticamente ao líder', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 3 });
  const [t1, t2, t3] = h.teamIds;
  h.state.getTeam(t2).score = 50;
  h.state.getTeam(t3).score = 200; // líder
  startToQuestion(h);
  h.round.onAnswer(t1, correctOf(h));
  h.clock.advance(20000);
  h.clock.advance(3500);
  assert.equal(h.round.phase, Phase.STEAL_PICK);
  h.clock.advance(15000); // stealTimeoutSec
  assert.equal(h.state.getTeam(t3).score, 175, 'líder perdeu 25');
  assert.equal(h.state.getTeam(t1).score, 40);
});

test('ladrão: ninguém certo → sem roubo, admin avança do reveal', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 2 });
  startToQuestion(h);
  const wrong = (correctOf(h) + 1) % 4;
  h.round.onAnswer(h.teamIds[0], wrong);
  h.round.onAnswer(h.teamIds[1], wrong);
  h.clock.advance(700);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.lastEvent('round:phase').phaseData.thiefTeamId, null);
  h.clock.advance(5000); // não há transição para STEAL_PICK
  assert.equal(h.round.phase, Phase.REVEAL);
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
});
