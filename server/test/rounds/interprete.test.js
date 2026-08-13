const { test } = require('node:test');
const assert = require('node:assert');
const InterpreteRound = require('../../src/rounds/InterpreteRound');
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

test('intérprete: descritor recebe segredo privado com resposta e palavras proibidas', () => {
  const h = createRoundHarness(InterpreteRound, 'interprete', { teams: 3 });
  start(h);

  const describerId = h.round.describerTeamId;
  assert.ok(describerId);

  const secrets = h.toTeam.filter((e) => e.event === 'interprete:secret');
  assert.equal(secrets.length, 1);
  assert.equal(secrets[0].teamId, describerId);
  assert.equal(secrets[0].payload.correct, correctOf(h));
  assert.ok(secrets[0].payload.correctText.length > 0);
  assert.ok(Array.isArray(secrets[0].payload.forbidden) && secrets[0].payload.forbidden.length > 0);
  // as palavras da resposta certa estão SEMPRE proibidas
  const answerWord = secrets[0].payload.correctText.split(/\s+/)[0];
  if (answerWord.length >= 3) {
    assert.ok(secrets[0].payload.forbidden.includes(answerWord), 'resposta está nas proibidas');
  }

  // o segredo nunca vai no phaseData público
  const phase = h.lastEvent('round:phase');
  assert.equal(phase.phaseData.correctText, undefined);
  assert.equal(phase.phaseData.forbidden, undefined);

  // getPrivateFor espelha (reconexões)
  const priv = h.round.getPrivateFor(describerId);
  assert.equal(priv.isDescriber, true);
  assert.ok(priv.secret.forbidden.length > 0);
  const outro = h.teamIds.find((id) => id !== describerId);
  assert.equal(h.round.getPrivateFor(outro).isDescriber, false);
  assert.equal(h.round.getPrivateFor(outro).secret, null);
});

test('intérprete: descritor não responde; acertos pagam aos dois lados', () => {
  const h = createRoundHarness(InterpreteRound, 'interprete', { teams: 3 });
  start(h);
  const describerId = h.round.describerTeamId;
  const [a, b] = h.teamIds.filter((id) => id !== describerId);
  const correct = correctOf(h);

  assert.equal(h.round.onAnswer(describerId, correct).accepted, false, 'descritor não joga');
  assert.ok(h.round.onAnswer(a, correct).accepted);
  assert.ok(h.round.onAnswer(b, (correct + 1) % 4).accepted);
  h.clock.advance(700);

  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.state.getTeam(a).score, 20, 'acertador leva 20');
  assert.equal(h.state.getTeam(b).score, 0);
  assert.equal(h.state.getTeam(describerId).score, 10, 'descritor leva 10 × 1 acerto');
  assert.equal(h.lastEvent('round:phase').phaseData.describerDelta, 10);
});

test('intérprete: rotação — todos descrevem antes de repetir', () => {
  const h = createRoundHarness(InterpreteRound, 'interprete', { teams: 3 });
  start(h);
  const seen = [];
  for (let q = 0; q < 3; q++) {
    seen.push(h.round.describerTeamId);
    h.clock.advance(h.roundCfg.timeLimit * 1000); // ninguém responde
    assert.equal(h.round.phase, Phase.REVEAL);
    if (q < 2) {
      h.round.onAdminNext();
      assert.equal(h.round.phase, Phase.QUESTION);
    }
  }
  assert.equal(new Set(seen).size, 3, '3 descritores distintos em 3 perguntas');
});

test('intérprete: joga as perguntas da config e termina', () => {
  const h = createRoundHarness(InterpreteRound, 'interprete', {
    teams: 2,
    configOverrides: { questionCount: 2 },
  });
  start(h);
  for (let q = 0; q < 2; q++) {
    h.clock.advance(h.roundCfg.timeLimit * 1000);
    h.round.onAdminNext();
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD);
});
