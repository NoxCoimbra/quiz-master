const { test } = require('node:test');
const assert = require('node:assert');
const DartRound = require('../../src/rounds/DartRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');
const { banks } = require('../../src/questions');

function startDart(h) {
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
}

function correctOf(h) {
  const q = h.lastEvent('round:phase').phaseData.question;
  return banks.choice.find((item) => item.id === q.id).correct;
}

// atira ao alvo desejado: espera até o alvo saltar para ele e carrega
function throwAt(h, targetTeamId) {
  let guard = 0;
  while (h.round.targetOrder[h.round.targetIndex] !== targetTeamId && guard < 20) {
    h.clock.advance(h.roundCfg.dartHopMs);
    guard++;
  }
  assert.equal(h.round.targetOrder[h.round.targetIndex], targetTeamId, 'alvo alcançável');
  return h.round.onBuzz(h.round.throwerTeamId);
}

test('dardo: primeiro certo ganha o dardo; alvo salta; golpe tira uma vida', () => {
  const h = createRoundHarness(DartRound, 'dart', { teams: 3 });
  const [t1, t2, t3] = h.teamIds;
  startDart(h);

  const correct = correctOf(h);
  h.round.onAnswer(t2, (correct + 1) % 4); // errada primeiro
  h.round.onAnswer(t1, correct); // primeira certa → dardo
  assert.equal(h.round.phase, Phase.DART);
  assert.equal(h.round.throwerTeamId, t1);
  assert.ok(h.round.getPrivateFor(t1).isThrower);
  assert.deepEqual([...h.round.targetOrder].sort(), [t1, t2, t3].sort(), 'atirador TAMBÉM entra na roleta');
  assert.notEqual(h.round.targetOrder[h.round.targetIndex], t1, 'mas a roleta nunca abre em cima do atirador');
  assert.ok(h.lastEvent('dart:target'), 'alvo emitido');

  // só o atirador pode lançar
  assert.equal(h.round.onBuzz(t2).accepted, false);

  const result = throwAt(h, t3);
  assert.ok(result.accepted);
  const hit = h.lastEvent('dart:hit');
  assert.equal(hit.targetTeamId, t3);
  assert.equal(hit.livesLeft, 1);
  assert.equal(hit.eliminated, false);
  assert.equal(hit.penalty, 0);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.state.getTeam(t3).score, 0, 'perder vida não perde pontos');
});

test('dardo: 2 golpes eliminam; penalizações decrescem 40/30/20', () => {
  const h = createRoundHarness(DartRound, 'dart', { teams: 4 });
  const [t1, t2, t3, t4] = h.teamIds;
  for (const id of h.teamIds) h.state.getTeam(id).score = 100;
  startDart(h);

  // pergunta 1: t1 acerta, atinge t2 (vida 1)
  h.round.onAnswer(t1, correctOf(h));
  throwAt(h, t2);
  h.round.onAdminNext();

  // pergunta 2: t1 acerta, atinge t2 outra vez → ELIMINADO, −40
  h.round.onAnswer(t1, correctOf(h));
  throwAt(h, t2);
  let hit = h.lastEvent('dart:hit');
  assert.ok(hit.eliminated);
  assert.equal(hit.penalty, 40);
  assert.equal(h.state.getTeam(t2).score, 60);
  h.round.onAdminNext();

  // eliminado não pode responder
  const rejected = h.round.onAnswer(t2, 0);
  assert.equal(rejected.accepted, false);

  // perguntas 3+4: t1 elimina t3 → segunda eliminação, −30
  h.round.onAnswer(t1, correctOf(h));
  throwAt(h, t3);
  h.round.onAdminNext();
  h.round.onAnswer(t1, correctOf(h));
  throwAt(h, t3);
  hit = h.lastEvent('dart:hit');
  assert.equal(hit.penalty, 30, 'segunda eliminação perde menos');
  assert.equal(h.state.getTeam(t3).score, 70);

  // só restam t1 e t4 → a ronda paga e acaba no próximo avanço
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION, 'ainda há 2 vivos, continua');
});

test('dardo: fim das perguntas paga sobreviventes (2 vidas = máx, 1 vida = metade)', () => {
  const h = createRoundHarness(DartRound, 'dart', {
    teams: 3,
    configOverrides: { questionCount: 2 },
  });
  const [t1, t2] = h.teamIds;
  startDart(h);

  // pergunta 1: t1 acerta e atinge t2 (fica com 1 vida)
  h.round.onAnswer(t1, correctOf(h));
  throwAt(h, t2);
  h.round.onAdminNext();

  // pergunta 2: ninguém acerta (expira)
  h.clock.advance(15000);
  assert.equal(h.round.phase, Phase.REVEAL);
  h.round.onAdminNext(); // fim das perguntas → payout

  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.equal(h.state.getTeam(t1).score, 60, '2 vidas = máximo');
  assert.equal(h.state.getTeam(t2).score, 30, '1 vida = metade');
});

test('dardo: só restar 1 vivo acaba a ronda mais cedo com payout', () => {
  const h = createRoundHarness(DartRound, 'dart', { teams: 2 });
  const [t1, t2] = h.teamIds;
  for (const id of h.teamIds) h.state.getTeam(id).score = 50;
  startDart(h);

  for (let i = 0; i < 2; i++) {
    h.round.onAnswer(t1, correctOf(h));
    throwAt(h, t2); // único alvo
    h.round.onAdminNext();
  }
  assert.equal(h.round.phase, Phase.SCOREBOARD, 'acabou com 1 vivo');
  assert.equal(h.state.getTeam(t1).score, 50 + 60, 'sobrevivente com 2 vidas leva o máximo');
  assert.equal(h.state.getTeam(t2).score, 10, '50 − 40 da primeira eliminação');
});

test('dardo: atirador que não lança perde o dardo (timeout)', () => {
  const h = createRoundHarness(DartRound, 'dart', { teams: 3 });
  const [t1] = h.teamIds;
  startDart(h);
  h.round.onAnswer(t1, correctOf(h));
  assert.equal(h.round.phase, Phase.DART);
  h.clock.advance(10000); // dartTimeoutSec
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.ok(h.lastEvent('round:phase').phaseData.dartResult.wasted);
  // ninguém perdeu vidas
  assert.ok([...h.round.lives.values()].every((l) => l === 2));
});

test('dardo: penalização clampada a 0 (equipa sem pontos não fica negativa)', () => {
  const h = createRoundHarness(DartRound, 'dart', { teams: 2 });
  const [t1, t2] = h.teamIds;
  h.state.getTeam(t2).score = 15;
  startDart(h);
  for (let i = 0; i < 2; i++) {
    h.round.onAnswer(t1, correctOf(h));
    throwAt(h, t2);
    if (h.round.phase === Phase.REVEAL) h.round.onAdminNext();
  }
  assert.equal(h.state.getTeam(t2).score, 0, '15 − 40 clampado a 0');
});

test('dardo: alvo continua a saltar em ciclo (atirador incluído)', () => {
  const h = createRoundHarness(DartRound, 'dart', { teams: 4 });
  const [t1] = h.teamIds;
  startDart(h);
  h.round.onAnswer(t1, correctOf(h));
  const seen = new Set();
  for (let i = 0; i < 6; i++) {
    seen.add(h.round.targetOrder[h.round.targetIndex]);
    h.clock.advance(500);
  }
  assert.equal(seen.size, 4, 'o alvo passou pelas 4 equipas — o atirador também é alvo');
});

test('dardo: clique mal cronometrado acerta na própria equipa (selfHit)', () => {
  const h = createRoundHarness(DartRound, 'dart', { teams: 3 });
  const [t1] = h.teamIds;
  startDart(h);
  h.round.onAnswer(t1, correctOf(h));
  assert.equal(h.round.phase, Phase.DART);

  const result = throwAt(h, t1); // espera até o alvo estar em cima do PRÓPRIO atirador
  assert.ok(result.accepted);
  const hit = h.lastEvent('dart:hit');
  assert.equal(hit.targetTeamId, t1, 'o atirador atingiu-se a si próprio');
  assert.equal(hit.selfHit, true);
  assert.equal(hit.livesLeft, 1);
  assert.equal(h.round.lives.get(t1), 1, 'perdeu uma vida própria');
});

test('dardo: o snapshot acompanha o alvo a saltar (TV que religa a meio)', () => {
  const h = createRoundHarness(DartRound, 'dart', { teams: 3 });
  startDart(h);
  h.round.onAnswer(h.teamIds[0], correctOf(h));
  for (let i = 0; i < 4; i++) {
    assert.equal(h.round.getSnapshot().phaseData.targetTeamId, h.lastEvent('dart:target').targetTeamId);
    h.clock.advance(h.roundCfg.dartHopMs);
  }
  h.round.onBuzz(h.teamIds[0]);
  assert.equal(h.round.getSnapshot().phaseData.revealAt, h.clock.now());
});
