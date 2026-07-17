const { test } = require('node:test');
const assert = require('node:assert');
const StreakRound = require('../../src/rounds/StreakRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks } = require('../../src/questions');

function correctOf(h) {
  const q = h.lastEvent('round:phase').phaseData.question;
  return banks.boolean.find((item) => item.id === q.id).correct;
}

test('streak: multiplicadores de velocidade e sequência a funcionar', () => {
  const h = createRoundHarness(StreakRound, 'streak', { teams: 2 });
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
  const [t1, t2] = h.teamIds;

  // P1: t1 responde imediato e certo → 10 × 2 (velocidade) × 1 (streak 0) = 20
  h.round.onAnswer(t1, correctOf(h));
  h.round.onAnswer(t2, !correctOf(h)); // errado
  h.clock.advance(400);
  let reveal = h.lastEvent('round:phase').phaseData;
  let byTeam = Object.fromEntries(reveal.perTeam.map((p) => [p.teamId, p]));
  assert.equal(byTeam[t1].delta, 20);
  assert.equal(byTeam[t1].streak, 1);
  assert.equal(byTeam[t2].delta, 0);
  assert.equal(byTeam[t2].streak, 0);

  // P2 (auto-avança): t1 certo outra vez imediato → 10 × 2 × 1.2 = 24
  h.clock.advance(2000);
  assert.equal(h.round.phase, Phase.QUESTION);
  h.round.onAnswer(t1, correctOf(h));
  h.clock.advance(5000); // t2 não responde → streak preservada (0)
  reveal = h.lastEvent('round:phase').phaseData;
  byTeam = Object.fromEntries(reveal.perTeam.map((p) => [p.teamId, p]));
  assert.equal(byTeam[t1].delta, 24, '10 × 2 × 1.2');
  assert.equal(byTeam[t1].streak, 2);

  // P3: t1 responde certo mas em cima do limite → 10 × 1 × 1.4 = 14
  h.clock.advance(2000);
  h.clock.advance(4999);
  h.round.onAnswer(t1, correctOf(h));
  h.clock.advance(1);
  reveal = h.lastEvent('round:phase').phaseData;
  byTeam = Object.fromEntries(reveal.perTeam.map((p) => [p.teamId, p]));
  assert.ok(byTeam[t1].delta === 14, `esperava 14, tive ${byTeam[t1].delta}`);
  assert.equal(byTeam[t1].streak, 3);
});

test('streak: errar reseta a sequência; não responder preserva', () => {
  const h = createRoundHarness(StreakRound, 'streak', { teams: 1 });
  h.round.onStart();
  h.round.onAdminNext();
  const t1 = h.teamIds[0];

  // constrói streak 2
  for (let i = 0; i < 2; i++) {
    h.round.onAnswer(t1, correctOf(h));
    h.clock.advance(400);
    h.clock.advance(2000);
  }
  // não responde → preserva streak 2
  h.clock.advance(5000);
  let reveal = h.lastEvent('round:phase').phaseData;
  assert.equal(reveal.perTeam[0].streak, 2, 'não responder preserva');
  h.clock.advance(2000);
  // erra → reset
  h.round.onAnswer(t1, !correctOf(h));
  h.clock.advance(400);
  reveal = h.lastEvent('round:phase').phaseData;
  assert.equal(reveal.perTeam[0].streak, 0, 'errar reseta');
});

test('streak: auto-conduzida joga as 15 perguntas até ao fim sem admin', () => {
  const h = createRoundHarness(StreakRound, 'streak', { teams: 2 });
  h.round.onStart();
  h.round.onAdminNext(); // arranca
  // deixa correr: 15 × (5s pergunta + 2s reveal)
  h.clock.advance(15 * 7000 + 1000);
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.ok(h.round.isFinished());
});

test('streak: valor não-booleano rejeitado', () => {
  const h = createRoundHarness(StreakRound, 'streak', { teams: 1 });
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.onAnswer(h.teamIds[0], 1).accepted, false);
  assert.ok(h.round.onAnswer(h.teamIds[0], true).accepted);
});

test('countdown: sair do INTRO mostra 3…2…1 na TV antes da primeira pergunta', () => {
  const h = createRoundHarness(StreakRound, 'streak', { teams: 2 });
  h.autoCountdown = false; // queremos ver a fase, não saltá-la
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.COUNTDOWN);
  const payload = h.lastEvent('round:phase');
  assert.equal(payload.phase, 'countdown');
  assert.equal(payload.phaseData.seconds, 3);
  assert.ok(payload.deadline, 'deadline para a TV derivar o dígito');
  assert.equal(payload.durationMs, 3000);
  h.clock.advance(3000);
  assert.equal(h.round.phase, Phase.QUESTION, 'ao fim dos 3s a ronda arranca a sério');
});
