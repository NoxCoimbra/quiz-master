const { test } = require('node:test');
const assert = require('node:assert');
const HighStakesRound = require('../../src/rounds/HighStakesRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks } = require('../../src/questions');

function correctOf(h) {
  const q = h.lastEvent('round:phase').phaseData.question;
  return banks.choice.find((item) => item.id === q.id).correct;
}

test('apostas: ganha a aposta se acerta, perde se erra, mínimo se não aposta', () => {
  const h = createRoundHarness(HighStakesRound, 'highStakes', { teams: 3 });
  const [t1, t2, t3] = h.teamIds;
  h.state.getTeam(t1).score = 100;
  h.state.getTeam(t2).score = 100;
  h.state.getTeam(t3).score = 100;

  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.STAKE_PICK);
  assert.ok(h.lastEvent('round:phase').phaseData.category, 'categoria revelada antes da aposta');

  // t1 aposta 100 (índice 3), t2 aposta 25 (índice 1), t3 não aposta
  assert.ok(h.round.onPick(t1, { kind: 'stake', value: 3 }).accepted);
  assert.equal(h.round.onPick(t1, { kind: 'stake', value: 0 }).accepted, false, 'não muda a aposta');
  assert.ok(h.round.onPick(t2, { kind: 'stake', value: 1 }).accepted);
  assert.equal(h.round.getPrivateFor(t1).myStake, 100);

  h.clock.advance(12000); // timeout das apostas → pergunta
  assert.equal(h.round.phase, Phase.QUESTION);

  const correct = correctOf(h);
  h.round.onAnswer(t1, correct); // ganha 100
  h.round.onAnswer(t2, (correct + 1) % 4); // perde 25
  h.clock.advance(20000); // t3 não responde → perde a aposta mínima 10

  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.state.getTeam(t1).score, 200);
  assert.equal(h.state.getTeam(t2).score, 75);
  assert.equal(h.state.getTeam(t3).score, 90);

  const reveal = h.lastEvent('round:phase').phaseData;
  const byTeam = Object.fromEntries(reveal.perTeam.map((p) => [p.teamId, p]));
  assert.equal(byTeam[t1].stake, 100);
  assert.equal(byTeam[t3].stake, 10);
});

test('apostas: perda clampada a 0 (não fica negativo)', () => {
  const h = createRoundHarness(HighStakesRound, 'highStakes', { teams: 1 });
  const t1 = h.teamIds[0];
  h.state.getTeam(t1).score = 30;
  h.round.onStart();
  h.round.onAdminNext();
  h.round.onPick(t1, { kind: 'stake', value: 3 }); // aposta 100 com só 30
  h.clock.advance(800); // todos apostaram → curto-circuito
  assert.equal(h.round.phase, Phase.QUESTION);
  h.clock.advance(20000); // não responde
  assert.equal(h.state.getTeam(t1).score, 0, 'clamp a zero');
});

test('apostas: todas apostam → pergunta abre mais cedo', () => {
  const h = createRoundHarness(HighStakesRound, 'highStakes', { teams: 2 });
  h.round.onStart();
  h.round.onAdminNext();
  h.round.onPick(h.teamIds[0], { kind: 'stake', value: 0 });
  h.round.onPick(h.teamIds[1], { kind: 'stake', value: 2 });
  h.clock.advance(800);
  assert.equal(h.round.phase, Phase.QUESTION, 'curto-circuito quando todos apostam');
});

test('apostas: 4 perguntas e termina', () => {
  const h = createRoundHarness(HighStakesRound, 'highStakes', { teams: 2 });
  h.round.onStart();
  h.round.onAdminNext();
  for (let q = 0; q < 4; q++) {
    assert.equal(h.round.phase, Phase.STAKE_PICK);
    h.clock.advance(12000);
    assert.equal(h.round.phase, Phase.QUESTION);
    h.clock.advance(20000);
    assert.equal(h.round.phase, Phase.REVEAL);
    h.round.onAdminNext();
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD);
});
