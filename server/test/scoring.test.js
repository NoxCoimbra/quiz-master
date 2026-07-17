const { test } = require('node:test');
const assert = require('node:assert');
const GameState = require('../src/core/GameState');
const { createScoring } = require('../src/core/scoring');

function setup() {
  const state = new GameState({ maxTeams: 8 });
  const emitted = [];
  const io = { emit: (event, payload) => emitted.push({ event, payload }) };
  const scoring = createScoring(state, io);
  const a = state.joinOrResume({ name: 'Alfa' }, 's1').team;
  const b = state.joinOrResume({ name: 'Beta' }, 's2').team;
  return { state, scoring, emitted, a, b };
}

test('apply soma, regista no trilho e emite score:applied', () => {
  const { state, scoring, emitted, a } = setup();
  const entry = scoring.apply({ teamId: a.teamId, delta: 25, reason: 'teste' });
  assert.equal(a.score, 25);
  assert.equal(entry.balance, 25);
  assert.equal(state.scoreLog.length, 1);
  assert.equal(emitted.filter((e) => e.event === 'score:applied').length, 1);
});

test('clampMin trava no chão: vítima com 10 só perde 10 para chegar a 0', () => {
  const { scoring, a } = setup();
  scoring.apply({ teamId: a.teamId, delta: 10, reason: 'seed' });
  const entry = scoring.apply({ teamId: a.teamId, delta: -25, reason: 'roubo', clampMin: 0 });
  assert.equal(entry.delta, -10, 'delta ajustado ao disponível');
  assert.equal(a.score, 0);
});

test('sem clamp o score pode ficar negativo (rondas que o permitem)', () => {
  const { scoring, a } = setup();
  scoring.apply({ teamId: a.teamId, delta: -30, reason: 'penalti' });
  assert.equal(a.score, -30);
});

test('swap troca os saldos e regista duas entradas', () => {
  const { state, scoring, a, b } = setup();
  scoring.apply({ teamId: a.teamId, delta: 100, reason: 'seed' });
  scoring.apply({ teamId: b.teamId, delta: 40, reason: 'seed' });
  scoring.swap(a.teamId, b.teamId, 'roleta:troca');
  assert.equal(a.score, 40);
  assert.equal(b.score, 100);
  assert.equal(state.scoreLog.filter((e) => e.reason === 'roleta:troca').length, 2);
});

test('setFloor sobe até ao chão e não mexe em quem já está acima', () => {
  const { scoring, a, b } = setup();
  scoring.apply({ teamId: b.teamId, delta: 100, reason: 'seed' });
  scoring.setFloor(a.teamId, 30, 'contagem:chao');
  scoring.setFloor(b.teamId, 30, 'contagem:chao');
  assert.equal(a.score, 30);
  assert.equal(b.score, 100);
});

test('team inexistente e delta inválido devolvem null sem partir', () => {
  const { scoring } = setup();
  assert.equal(scoring.apply({ teamId: 'nope', delta: 10, reason: 'x' }), null);
  assert.equal(scoring.apply({ teamId: 'nope', delta: NaN, reason: 'x' }), null);
});
