const { test } = require('node:test');
const assert = require('node:assert');
const ReflexRound = require('../../src/rounds/ReflexRound');
const { Phase } = require('../../src/core/Round');
const { createRoundHarness } = require('../helpers');

function startReflex(h) {
  h.round.onStart();
  h.round.onAdminNext();
  assert.equal(h.round.phase, Phase.QUESTION);
}

test('reflexo: buzz certo num MATCH ganha; resolve logo', () => {
  const h = createRoundHarness(ReflexRound, 'reflex', { teams: 3, configOverrides: { matchRatio: 1 } });
  startReflex(h);
  assert.ok(h.round.currentFlash.isMatch, 'matchRatio=1 garante match');
  const [t1] = h.teamIds;

  const buzz = h.round.onBuzz(t1);
  assert.ok(buzz.accepted);
  assert.equal(h.state.getTeam(t1).score, 15, 'vencedor ganha winPoints');
  const result = h.lastEvent('reflex:result');
  assert.equal(result.isMatch, true);
  assert.equal(result.winnerId, t1);
});

test('reflexo: buzz num NÃO-match penaliza imediatamente', () => {
  const h = createRoundHarness(ReflexRound, 'reflex', { teams: 2, configOverrides: { matchRatio: 0 } });
  startReflex(h);
  assert.equal(h.round.currentFlash.isMatch, false);
  const [t1] = h.teamIds;
  h.round.onBuzz(t1);
  assert.equal(h.state.getTeam(t1).score, -10, 'penalização imediata');
  // não podes carregar duas vezes no mesmo flash
  assert.equal(h.round.onBuzz(t1).accepted, false);
});

test('reflexo: só o primeiro num match ganha; segundo é ignorado', () => {
  const h = createRoundHarness(ReflexRound, 'reflex', { teams: 3, configOverrides: { matchRatio: 1 } });
  startReflex(h);
  const [t1, t2] = h.teamIds;
  h.round.onBuzz(t1);
  const late = h.round.onBuzz(t2);
  assert.equal(late.accepted, false, 'flash já resolvido');
  assert.equal(h.state.getTeam(t2).score, 0);
});

test('reflexo: auto-conduzida percorre todos os flashes e termina', () => {
  const h = createRoundHarness(ReflexRound, 'reflex', { teams: 2, configOverrides: { flashes: 5 } });
  startReflex(h);
  // cada flash: 3s janela + 1.5s intervalo
  h.clock.advance(5 * (3000 + 1500) + 1000);
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  assert.ok(h.round.isFinished());
});

test('reflexo: o scoreboard traz o recap de todos os flashes com o desfecho', () => {
  const h = createRoundHarness(ReflexRound, 'reflex', { teams: 2, configOverrides: { matchRatio: 1, flashes: 3 } });
  startReflex(h);
  const [t1] = h.teamIds;
  h.round.onBuzz(t1); // ganha o 1.º flash
  h.clock.advance(3 * (3000 + 1500) + 1000); // deixa os restantes expirar
  assert.equal(h.round.phase, Phase.SCOREBOARD);
  const { recap } = h.round.phaseData;
  assert.equal(recap.length, 3, 'um item por flash');
  assert.equal(recap[0].winnerId, t1);
  assert.equal(recap[0].isMatch, true);
  assert.ok(recap[0].left && recap[0].right, 'cada item traz o par mostrado');
  assert.equal(recap[1].winnerId, null, 'flash sem buzz fica sem vencedor');
});

test('reflexo: flash sem buzz expira sem pontos', () => {
  const h = createRoundHarness(ReflexRound, 'reflex', { teams: 2, configOverrides: { matchRatio: 1, flashes: 1 } });
  startReflex(h);
  h.clock.advance(3000); // janela do flash
  const result = h.lastEvent('reflex:result');
  assert.equal(result.winnerId, null, 'ninguém carregou');
  assert.equal(h.state.getTeam(h.teamIds[0]).score, 0);
});
