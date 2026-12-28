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

test('bomba: certa → salta sozinha p/ outra equipa; errada → fica com ela; timeout idem', () => {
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

  // certa: a bomba SALTA SOZINHA — ninguém escolhe
  h.round.onAnswer(holder, correctOf(h));
  assert.equal(h.round.phase, Phase.PASS_PICK);
  const pass = h.lastEvent('round:phase').phaseData;
  assert.equal(pass.autoPassed, true);
  assert.notEqual(h.round.holderTeamId, holder, 'a bomba mudou de mãos automaticamente');
  assert.equal(pass.toId, h.round.holderTeamId);
  const passed = h.lastEvent('bomb:passed');
  assert.equal(passed.fromId, holder);
  assert.equal(passed.toId, h.round.holderTeamId);

  // jogadores NÃO conseguem forçar o passe (já não há escolha)
  assert.equal(h.round.getPrivateFor(holder).canPass, undefined);

  // após o beat de suspense → próxima pergunta com o novo portador
  const newHolder = h.round.holderTeamId;
  h.clock.advance(h.roundCfg.passRevealMs + 10);
  assert.equal(h.round.phase, Phase.QUESTION);
  assert.equal(h.round.holderTeamId, newHolder);
});

test('bomba: sorteio ponderado — quem já teve a bomba mais vezes recebe menos', () => {
  const h = createRoundHarness(BombRound, 'bomb', { teams: 4, configOverrides: { bombs: 1 } });
  const holder = startBomb(h);
  // simula que uma das outras equipas já segurou a bomba 5x → peso baixíssimo
  const others = h.teamIds.filter((id) => id !== holder);
  const saturated = others[0];
  h.round.holdCount.set(saturated, 5);

  // 200 saltos: conta para quem vai a bomba na 1ª passagem de cada tentativa
  const counts = {};
  for (let i = 0; i < 200; i++) {
    const candidates = others.map((id) => ({ teamId: id, name: id }));
    const picked = h.round.weightedPick(candidates).teamId;
    counts[picked] = (counts[picked] || 0) + 1;
  }
  const fresh = others.filter((id) => id !== saturated);
  // as equipas "frescas" (peso 1) recebem muito mais que a saturada (peso 1/6)
  for (const f of fresh) {
    assert.ok(counts[f] > (counts[saturated] || 0) * 2, `${f} devia receber muito mais que a saturada`);
  }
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

test('bomba: rastilho durante o salto apanha quem TEM a bomba nesse instante', () => {
  const h = createRoundHarness(BombRound, 'bomb', {
    teams: 2,
    configOverrides: { fuseMinMs: 5000, fuseMaxMs: 5001, passRevealMs: 60000 },
  });
  const holder = startBomb(h);
  const other = h.teamIds.find((id) => id !== holder);
  h.state.getTeam(other).score = 100; // o alvo do salto (única outra equipa)
  h.round.onAnswer(holder, correctOf(h));
  assert.equal(h.round.phase, Phase.PASS_PICK);
  assert.equal(h.round.holderTeamId, other, 'com 2 equipas, salta para a outra');

  h.clock.advance(5001); // o rastilho não pára durante o salto
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.state.getTeam(other).score, 60, 'quem segura no momento da explosão leva o castigo');
});

test('bomba: rastilho gasto com a bomba no ar → rebenta nas mãos de quem a apanha', () => {
  const h = createRoundHarness(BombRound, 'bomb', { teams: 2, configOverrides: { fuseMinMs: 5000, fuseMaxMs: 5001 } });
  const holder = startBomb(h);
  const other = h.teamIds.find((id) => id !== holder);
  // responde meio segundo antes de o rastilho acabar
  const left = h.round.ctx.timers.deadline('round:bomb:fuse') - h.clock.now();
  h.clock.advance(left - 500);
  h.round.onAnswer(holder, correctOf(h));
  h.clock.advance(510);
  assert.equal(h.round.phase, Phase.PASS_PICK, 'ainda vai no ar');
  h.clock.advance(h.roundCfg.passCatchMs - 510 + 5);
  assert.equal(h.round.phase, Phase.REVEAL);
  assert.equal(h.lastEvent('round:phase').phaseData.explosion.holderId, other);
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

test('bomba: a hora da explosão vai no snapshot; o rastilho nunca aparece', () => {
  const h = createRoundHarness(BombRound, 'bomb', { teams: 3 });
  startBomb(h);
  const wire = JSON.stringify([h.round.getSnapshot(), ...h.teamIds.map((id) => h.round.getPrivateFor(id))]);
  assert.ok(!/fuse/i.test(wire), 'nenhum campo do rastilho');
  assert.ok(!wire.includes(String(h.timers?.deadline('round:bomb:fuse') ?? h.round.ctx.timers.deadline('round:bomb:fuse'))), 'nem a hora a que rebenta');

  h.clock.advance(60000);
  const { phaseData } = h.round.getSnapshot();
  assert.ok(phaseData.explodedAt > 0 && phaseData.explodedAt <= h.clock.now());
});
