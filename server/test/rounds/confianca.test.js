const { test } = require('node:test');
const assert = require('node:assert');
const ConfiancaRound = require('../../src/rounds/ConfiancaRound');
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
  return banks.choice.find((item) => item.id === q.id).correct;
}

test('confiança: certa paga a confiança, errada desconta-a (clamp 0)', () => {
  const h = createRoundHarness(ConfiancaRound, 'confianca', { teams: 3 });
  const [t1, t2, t3] = h.teamIds;
  h.state.getTeam(t2).score = 10; // para ver o clamp
  start(h);
  const correct = correctOf(h);

  assert.ok(h.round.onAnswer(t1, { option: correct, confidence: 100 }).accepted);
  assert.ok(h.round.onAnswer(t2, { option: (correct + 1) % 4, confidence: 100 }).accepted);
  assert.ok(h.round.onAnswer(t3, { option: (correct + 1) % 4, confidence: 0 }).accepted);
  h.clock.advance(700);

  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.state.getTeam(t1).score, 40, '100% certa = +40');
  assert.equal(h.state.getTeam(t2).score, 0, '10 − 40 clampado a 0');
  assert.equal(h.state.getTeam(t3).score, 0, '0% = palpite grátis');

  const perTeam = h.lastEvent('round:phase').phaseData.perTeam;
  const p1 = perTeam.find((p) => p.teamId === t1);
  assert.equal(p1.confidence, 100);
  assert.equal(p1.delta, 40);
});

test('confiança: 50% paga metade; valores inválidos rejeitados; confiança clampada', () => {
  const h = createRoundHarness(ConfiancaRound, 'confianca', { teams: 2 });
  const [t1, t2] = h.teamIds;
  start(h);
  const correct = correctOf(h);

  assert.equal(h.round.onAnswer(t1, { option: 9, confidence: 50 }).accepted, false, 'opção inválida');
  assert.equal(h.round.onAnswer(t1, 2).accepted, false, 'formato antigo sem confiança é rejeitado');
  assert.ok(h.round.onAnswer(t1, { option: correct, confidence: 50 }).accepted);
  assert.ok(h.round.onAnswer(t2, { option: correct, confidence: 250 }).accepted, 'clampa a 100');
  h.clock.advance(700);

  assert.equal(h.state.getTeam(t1).score, 20, '50% certa = +20');
  assert.equal(h.state.getTeam(t2).score, 40, '250 → 100% = +40');
});

test('confiança: joga as perguntas da config e termina', () => {
  const h = createRoundHarness(ConfiancaRound, 'confianca', {
    teams: 2,
    configOverrides: { questionCount: 2 },
  });
  start(h);
  for (let q = 0; q < 2; q++) {
    h.clock.advance(h.roundCfg.timeLimit * 1000);
    assert.equal(h.round.phase, Phase.REVEAL);
    h.round.onAdminNext();
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD);
});
