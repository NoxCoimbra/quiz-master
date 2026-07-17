const { test } = require('node:test');
const assert = require('node:assert');
const BuzzQueueRound = require('../../src/rounds/BuzzQueueRound');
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

test('fila: primeiro buzz responde certo e leva os pontos completos', () => {
  const h = createRoundHarness(BuzzQueueRound, 'buzzQueue', { teams: 3 });
  const [t1] = h.teamIds;
  startToQuestion(h);

  assert.ok(h.round.onBuzz(t1).accepted);
  const queue = h.lastEvent('buzz:queue');
  assert.equal(queue.activeTeamId, t1);
  assert.equal(queue.currentValue, 40);

  h.round.onAnswer(t1, correctOf(h));
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.state.getTeam(t1).score, 40);
  assert.equal(h.lastEvent('round:phase').phaseData.winnerTeamId, t1);
});

test('fila: errar penaliza e passa ao seguinte por menos pontos', () => {
  const h = createRoundHarness(BuzzQueueRound, 'buzzQueue', { teams: 3 });
  const [t1, t2, t3] = h.teamIds;
  startToQuestion(h);
  const correct = correctOf(h);

  h.round.onBuzz(t1);
  h.round.onBuzz(t2);
  h.round.onBuzz(t3);

  // t1 erra → -15, bloqueado, passa a t2
  h.round.onAnswer(t1, (correct + 1) % 4);
  assert.equal(h.state.getTeam(t1).score, -15);
  let queue = h.lastEvent('buzz:queue');
  assert.equal(queue.activeTeamId, t2);
  assert.equal(queue.currentValue, 35, '40 - 1 salto × 5');
  assert.ok(queue.lockedOut.includes(t1));

  // t1 bloqueado não pode responder nem voltar a buzzar
  assert.equal(h.round.onAnswer(t1, correct).accepted, false);
  assert.equal(h.round.onBuzz(t1).accepted, false);

  // t2 deixa passar o tempo → timeout = penalização e passa a t3
  h.clock.advance(8000);
  assert.equal(h.state.getTeam(t2).score, -15);
  queue = h.lastEvent('buzz:queue');
  assert.equal(queue.activeTeamId, t3);
  assert.equal(queue.currentValue, 30);

  // t3 acerta pelos pontos reduzidos
  h.round.onAnswer(t3, correct);
  assert.equal(h.state.getTeam(t3).score, 30);
  assert.equal(h.round.phase, Phase.REVEAL);
});

test('fila: janela expira sem buzz → reveal sem vencedor', () => {
  const h = createRoundHarness(BuzzQueueRound, 'buzzQueue', { teams: 2 });
  startToQuestion(h);
  h.clock.advance(20000);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.lastEvent('round:phase').phaseData.winnerTeamId, null);
});

test('fila: todos erram → fila esvazia → reveal sem vencedor', () => {
  const h = createRoundHarness(BuzzQueueRound, 'buzzQueue', { teams: 2 });
  const [t1, t2] = h.teamIds;
  startToQuestion(h);
  const wrong = (correctOf(h) + 1) % 4;

  h.round.onBuzz(t1);
  h.round.onBuzz(t2);
  h.round.onAnswer(t1, wrong);
  h.round.onAnswer(t2, wrong);
  // fila vazia mas janela ainda aberta — outros ainda podiam buzzar; expira:
  h.clock.advance(20000);
  assert.equal(h.round.phase, Phase.REVEAL);
  const reveal = h.lastEvent('round:phase').phaseData;
  assert.equal(reveal.winnerTeamId, null);
  assert.equal(h.state.getTeam(t1).score, -15);
  assert.equal(h.state.getTeam(t2).score, -15);
});

test('fila: buzz depois da janela fechar, com resposta em curso, ainda entra', () => {
  const h = createRoundHarness(BuzzQueueRound, 'buzzQueue', { teams: 3 });
  const [t1, t2] = h.teamIds;
  startToQuestion(h);
  h.clock.advance(19000);
  h.round.onBuzz(t1); // buzz mesmo antes da janela fechar; responde até t=27s
  h.clock.advance(2000); // janela fechou (t=20s), t1 ainda a responder

  assert.equal(h.round.phase, Phase.QUESTION);
  assert.ok(h.round.onBuzz(t2).accepted, 'buzz tardio entra enquanto a pergunta vive');

  // t1 erra → passa a t2
  h.round.onAnswer(t1, (correctOf(h) + 1) % 4);
  assert.equal(h.lastEvent('buzz:queue').activeTeamId, t2);

  // t2 também erra e não há mais ninguém → reveal sem vencedor
  h.round.onAnswer(t2, (correctOf(h) + 1) % 4);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.lastEvent('round:phase').phaseData.winnerTeamId, null);
});

test('fila: equipa ativa removida passa a vez sem partir', () => {
  const h = createRoundHarness(BuzzQueueRound, 'buzzQueue', { teams: 3 });
  const [t1, t2] = h.teamIds;
  startToQuestion(h);
  h.round.onBuzz(t1);
  h.round.onBuzz(t2);
  h.round.onTeamRemoved(t1);
  h.state.removeTeam(t1);
  assert.equal(h.lastEvent('buzz:queue').activeTeamId, t2);
});
