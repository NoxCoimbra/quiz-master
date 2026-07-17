const { test } = require('node:test');
const assert = require('node:assert');
const BombRound = require('../../src/rounds/BombRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks } = require('../../src/questions');

function startBomb(h) {
  h.round.onStart();
  h.round.onAdminNext();
  const pick = h.lastEvent('round:phase').phaseData;
  h.round.onPick(pick.chooserTeamId, { kind: 'category', value: pick.options[0] });
  h.clock.advance(2500);
  assert.equal(h.round.phase, Phase.QUESTION);
  return h.round.holderTeamId;
}

function correctOf(h) {
  const q = h.lastEvent('round:phase').phaseData.question;
  return banks.choice.find((item) => item.id === q.id).correct;
}

test('bomba: certa → passa à escolha; errada → fica com ela; timeout idem', () => {
  const h = createRoundHarness(BombRound, 'bomb', { teams: 3 });
  const holder = startBomb(h);
  assert.ok(h.round.getPrivateFor(holder).isHolder);

  // só o portador pode responder
  const other = h.teamIds.find((id) => id !== holder);
  assert.equal(h.round.onAnswer(other, 0).accepted, false);

  // errada: mantém a bomba, nova pergunta
  h.round.onAnswer(holder, (correctOf(h) + 1) % 4);
  assert.equal(h.round.phase, Phase.QUESTION);
  assert.equal(h.round.holderTeamId, holder);

  // timeout: mantém a bomba, nova pergunta
  h.clock.advance(10000);
  assert.equal(h.round.phase, Phase.QUESTION);
  assert.equal(h.round.holderTeamId, holder);

  // certa: abre a escolha do passe
  h.round.onAnswer(holder, correctOf(h));
  assert.equal(h.round.phase, Phase.PASS_PICK);
  assert.ok(h.round.getPrivateFor(holder).canPass);

  // passa à outra equipa
  const target = h.teamIds.find((id) => id !== holder);
  assert.ok(h.round.onPick(holder, { kind: 'pass', value: target }).accepted);
  assert.equal(h.round.holderTeamId, target);
  assert.equal(h.round.phase, Phase.QUESTION);
  assert.ok(h.lastEvent('bomb:passed'));
});

test('bomba: explode e penaliza o portador (clamp 0); admin avança para a próxima', () => {
  const h = createRoundHarness(BombRound, 'bomb', { teams: 2, configOverrides: { bombs: 2 } });
  const holder = startBomb(h);
  h.state.getTeam(holder).score = 25;

  // rastilho: 45-60s → avança até estourar
  h.clock.advance(60000);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.ok(h.lastEvent('bomb:exploded'));
  assert.equal(h.state.getTeam(holder).score, 0, '25 - 40 clampado a 0');
  assert.equal(h.lastEvent('round:phase').phaseData.explosion.holderId, holder);

  // admin → segunda bomba (nova escolha de categoria)
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.CATEGORY_PICK);
});

test('bomba: explosão a meio da escolha do passe apanha o portador na mesma', () => {
  const h = createRoundHarness(BombRound, 'bomb', {
    teams: 2,
    configOverrides: { fuseMinMs: 5000, fuseMaxMs: 5001, passPickTimeoutSec: 60 },
  });
  const holder = startBomb(h);
  h.state.getTeam(holder).score = 100;
  h.round.onAnswer(holder, correctOf(h));
  assert.equal(h.round.phase, Phase.PASS_PICK);

  h.clock.advance(5001); // o rastilho não pára durante a escolha
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.state.getTeam(holder).score, 60);
});

test('bomba: timeout do passe passa aleatoriamente', () => {
  const h = createRoundHarness(BombRound, 'bomb', { teams: 3 });
  const holder = startBomb(h);
  h.round.onAnswer(holder, correctOf(h));
  assert.equal(h.round.phase, Phase.PASS_PICK);
  h.clock.advance(8000);
  assert.notEqual(h.round.holderTeamId, holder, 'bomba mudou de mãos');
  assert.equal(h.round.phase, Phase.QUESTION);
});

test('bomba: última bomba explode → admin termina a ronda', () => {
  const h = createRoundHarness(BombRound, 'bomb', { teams: 2, configOverrides: { bombs: 1 } });
  startBomb(h);
  h.clock.advance(60000);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.ok(h.lastEvent('round:phase').phaseData.isLastBomb);
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.SCOREBOARD);
});
