const { test } = require('node:test');
const assert = require('node:assert');
const CadeiaRound = require('../../src/rounds/CadeiaRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');

function start(h) {
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
}

function freeCorrect(h) {
  return h.round.currentList.correct.filter((i) => !h.round.picked.has(i));
}

function freeIntruder(h) {
  const { items, correct } = h.round.currentList;
  return items.map((_, i) => i).filter((i) => !correct.includes(i) && !h.round.picked.has(i));
}

test('cadeia: certo dá pontos e passa a vez; intruso elimina; só o da vez joga', () => {
  const h = createRoundHarness(CadeiaRound, 'cadeia', { teams: 3 });
  start(h);

  const first = h.round.currentTeamId();
  const notMyTurn = h.teamIds.find((id) => id !== first);
  assert.equal(h.round.onPick(notMyTurn, { kind: 'chain', value: freeCorrect(h)[0] }).accepted, false);

  // 1.ª equipa acerta
  assert.ok(h.round.onPick(first, { kind: 'chain', value: freeCorrect(h)[0] }).accepted);
  assert.equal(h.state.getTeam(first).score, 10);
  const second = h.round.currentTeamId();
  assert.notEqual(second, first, 'a vez passou');

  // 2.ª equipa cai num intruso → eliminada da lista
  assert.ok(h.round.onPick(second, { kind: 'chain', value: freeIntruder(h)[0] }).accepted);
  assert.ok(h.round.eliminatedIds.includes(second));
  assert.ok(!h.round.aliveIds.includes(second));

  // item já escolhido é rejeitado
  const third = h.round.currentTeamId();
  const takenIndex = [...h.round.picked.keys()][0];
  assert.equal(h.round.onPick(third, { kind: 'chain', value: takenIndex }).accepted, false);
});

test('cadeia: com 2 equipas, um intruso fecha a lista e o sobrevivente leva o bónus', () => {
  const h = createRoundHarness(CadeiaRound, 'cadeia', { teams: 2, configOverrides: { listCount: 1 } });
  start(h);
  const first = h.round.currentTeamId();
  const other = h.round.aliveIds.find((id) => id !== first);

  assert.ok(h.round.onPick(first, { kind: 'chain', value: freeIntruder(h)[0] }).accepted);
  assert.equal(h.round.phase, Phase.REVEAL, 'restou 1 → lista fechou');
  const data = h.lastEvent('round:phase').phaseData;
  assert.deepEqual(data.survivors, [other]);
  assert.equal(h.state.getTeam(other).score, 30, 'bónus de sobrevivência');
  assert.equal(h.state.getTeam(first).score, 0, 'eliminado não perde pontos');

  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.SCOREBOARD, '1 lista → fim da ronda');
});

test('cadeia: certas esgotadas NÃO fecham sozinhas; declarar no momento certo paga', () => {
  const h = createRoundHarness(CadeiaRound, 'cadeia', { teams: 3, configOverrides: { listCount: 1 } });
  start(h);

  // as equipas vão acertando à vez até esgotarem os certos
  let guard = 0;
  while (freeCorrect(h).length > 0 && guard < 30) {
    h.round.onPick(h.round.currentTeamId(), { kind: 'chain', value: freeCorrect(h)[0] });
    guard++;
  }
  assert.equal(h.round.phase, Phase.QUESTION, 'certas esgotadas mas a lista continua ABERTA');

  // a equipa da vez percebe que acabou e fecha — paga como mais um acerto
  const declarer = h.round.currentTeamId();
  const before = h.state.getTeam(declarer).score;
  assert.ok(h.round.onPick(declarer, { kind: 'chainStop', value: true }).accepted);
  assert.equal(h.round.phase, Phase.REVEAL);

  const data = h.lastEvent('round:phase').phaseData;
  assert.equal(data.reason, 'declarada_certa');
  assert.equal(data.declaration.teamId, declarer);
  assert.equal(data.declaration.delta, 10, 'fechar bem = +pointsPerPick, SEM tocar no −10 fixo');
  assert.ok(data.declaration.delta > 0, 'a penalização base nunca se aplica a quem fecha bem');
  assert.equal(data.survivors.length, 3, 'ninguém foi eliminado');
  assert.equal(h.state.getTeam(declarer).score, before + 10 + 30, '+10 do fecho +30 de sobreviver');
});

test('cadeia: fechar cedo demais custa −10 fixos e −10 por cada certa em falta', () => {
  const h = createRoundHarness(CadeiaRound, 'cadeia', { teams: 3, configOverrides: { listCount: 1 } });
  start(h);

  const declarer = h.round.currentTeamId();
  h.state.getTeam(declarer).score = 200;
  const remaining = freeCorrect(h).length;
  assert.ok(remaining >= 5, 'lista acabada de abrir tem >=5 certas livres');

  assert.ok(h.round.onPick(declarer, { kind: 'chainStop', value: true }).accepted);
  assert.equal(h.round.phase, Phase.REVEAL);
  const data = h.lastEvent('round:phase').phaseData;
  assert.equal(data.reason, 'declarada_cedo');
  assert.equal(data.declaration.delta, -(10 + 10 * remaining));
  // 200 − (10 + 10×remaining) + 30 de sobreviver (o fecho precipitado não elimina ninguém)
  assert.equal(h.state.getTeam(declarer).score, 200 - (10 + 10 * remaining) + 30);
  // só a equipa da vez pode fechar
  const outra = h.teamIds.find((id) => id !== declarer);
  assert.equal(h.round.onPick(outra, { kind: 'chainStop', value: true }).accepted, false);
});

test('cadeia: timeout da vez elimina a equipa', () => {
  const h = createRoundHarness(CadeiaRound, 'cadeia', { teams: 3 });
  start(h);
  const first = h.round.currentTeamId();
  h.clock.advance(h.roundCfg.turnSec * 1000);
  assert.ok(h.round.eliminatedIds.includes(first), 'dormiu → fora da lista');
  assert.equal(h.round.phase, Phase.QUESTION, 'a lista continua com os outros');
});

test('cadeia: lastMove diz à TV o que acabou de acontecer (certa, intruso, tempo)', () => {
  const h = createRoundHarness(CadeiaRound, 'cadeia', { teams: 3 });
  start(h);
  const data = () => h.lastEvent('round:phase').phaseData;
  assert.equal(data().lastMove, null);

  const [good] = freeCorrect(h);
  const first = h.round.currentTeamId();
  h.round.onPick(first, { kind: 'chain', value: good });
  assert.deepEqual(data().lastMove, { teamId: first, kind: 'certa', index: good });

  const second = h.round.currentTeamId();
  const [bad] = freeIntruder(h);
  h.round.onPick(second, { kind: 'chain', value: bad });
  assert.deepEqual(data().lastMove, { teamId: second, kind: 'intruso', index: bad });

  const third = h.round.currentTeamId();
  h.clock.advance(h.roundCfg.turnSec * 1000); // esgota o tempo → resta 1 → fecha
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.deepEqual(data().lastMove, { teamId: third, kind: 'tempo' });
  assert.equal(data().revealAt, h.clock.now());
});
