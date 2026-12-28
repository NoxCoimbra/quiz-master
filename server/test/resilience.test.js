const { test } = require('node:test');
const assert = require('node:assert');
const Game = require('../src/core/Game');
const TimerService = require('../src/core/TimerService');
const { Phase } = require('../src/core/Round');
const gameConfig = require('../src/config/gameConfig');
const FastFingerRound = require('../src/rounds/FastFingerRound');
const HighStakesRound = require('../src/rounds/HighStakesRound');
const BatoteiroRound = require('../src/rounds/BatoteiroRound');
const PointThiefRound = require('../src/rounds/PointThiefRound');
const CadeiaRound = require('../src/rounds/CadeiaRound');
const FinalCountdownRound = require('../src/rounds/FinalCountdownRound');
const { fakeClock, seededRandom, createRoundHarness } = require('./helpers');

function gameInQuestion(t, roundType = 'chaoCai') {
  const clock = fakeClock();
  t.mock.method(Date, 'now', clock.now);
  t.mock.method(console, 'error', () => {});
  const io = { emit() {}, to: () => ({ emit() {} }), sockets: { sockets: new Map() } };
  let game;
  const timers = new TimerService({
    now: clock.now, schedule: clock.schedule, cancel: clock.cancel,
    onError: (err, key) => game.abortRound(err, key),
  });
  game = new Game(io, gameConfig, { random: seededRandom(7), timers });
  const teamIds = ['Alfa', 'Beta', 'Gama'].map((name, i) => game.handleJoin({ name }, { id: `s${i}` }).team.teamId);
  game.startRound(roundType);
  game.adminNext();
  clock.advance(3000);
  assert.equal(game.round.phase, Phase.QUESTION);
  return { game, clock, teamIds };
}

test('input atrasado: uma reação à fase anterior é recusada, não aplicada à atual', (t) => {
  const { game, teamIds } = gameInQuestion(t);
  const old = game.round.phaseId;
  const value = true;
  assert.equal(game.handleAnswer(teamIds[0], value, old).accepted, true);
  game.adminReveal();
  game.adminNext();
  assert.equal(game.round.phase, Phase.QUESTION);
  assert.equal(game.handleAnswer(teamIds[0], value, old).reason, 'fase_ultrapassada');
  assert.equal(game.handleAnswer(teamIds[0], value, game.round.phaseId).accepted, true);
});

test('duplo toque do anfitrião em "Próxima" avança uma só fase', (t) => {
  const { game, teamIds } = gameInQuestion(t, 'chaoCai');
  const { phaseId } = game.round;
  assert.equal(game.handleHostAction(teamIds[0], 'next', { phaseId }).accepted, true);
  assert.equal(game.round.phase, Phase.REVEAL);
  assert.equal(game.handleHostAction(teamIds[0], 'next', { phaseId }).reason, 'fase_ultrapassada');
  assert.equal(game.round.phase, Phase.REVEAL);
});

test('pausa: recusa inputs e o tempo parado não conta como demora a responder', (t) => {
  const { game, clock, teamIds } = gameInQuestion(t);
  const before = game.gameNow();
  game.pause();
  clock.advance(60_000);
  assert.equal(game.handleAnswer(teamIds[0], true).reason, 'em_pausa');
  assert.equal(game.gameNow(), before);
  game.resume();
  clock.advance(500);
  assert.equal(game.gameNow(), before + 500);
});

test('reiniciar em pausa não deixa os timers congelados', (t) => {
  const { game } = gameInQuestion(t);
  game.pause();
  game.resetGame();
  assert.equal(game.paused, false);
  assert.equal(game.timers.paused, false);
});

test('timer que rebenta fecha a ronda em vez de encravar o jogo', (t) => {
  const { game, clock } = gameInQuestion(t);
  game.round.reveal = () => { throw new Error('bug'); };
  clock.advance(60_000);
  assert.equal(game.phase, 'intermission');
  assert.equal(game.state.teams.size, 3);
  assert.equal(game.startRound('chaoCai').ok, true);
});

test('quem respondeu e caiu não fecha a pergunta por quem ainda está a pensar', () => {
  const h = createRoundHarness(FastFingerRound, 'fastFinger', { teams: 3 });
  h.round.onAdminNext();
  h.round.handleCategoryPick(h.round.phaseData.chooserTeamId, h.round.phaseData.options[0]);
  h.clock.advance(2500);
  h.round.onAnswer(h.teamIds[0], 0);
  h.state.markDisconnected('socket-1');
  h.round.onAnswer(h.teamIds[1], 0);
  h.clock.advance(1000);
  assert.equal(h.round.phase, Phase.QUESTION, 'a 3.ª equipa ainda não respondeu');
  h.round.onAnswer(h.teamIds[2], 0);
  h.clock.advance(1000);
  assert.equal(h.round.phase, Phase.REVEAL);
});

test('apostas: quem apostou e caiu não fecha as apostas dos outros', () => {
  const h = createRoundHarness(HighStakesRound, 'highStakes', { teams: 3 });
  h.round.onStart();
  h.round.onAdminNext();
  h.round.onPick(h.teamIds[0], { kind: 'stake', value: 0 });
  h.state.markDisconnected('socket-1');
  h.round.onPick(h.teamIds[1], { kind: 'stake', value: 0 });
  h.clock.advance(1000);
  assert.equal(h.round.phase, Phase.STAKE_PICK);
  assert.deepEqual(h.round.getResyncState().answeredTeamIds, h.teamIds.slice(0, 2));
});

test('a vez nunca calha a uma equipa desligada, que guarda o lugar na rotação', () => {
  const h = createRoundHarness(BatoteiroRound, 'batoteiro', { teams: 3 });
  h.state.markDisconnected('socket-1');
  const drawn = new Set([h.round.drawInTurn(), h.round.drawInTurn()]);
  assert.deepEqual(drawn, new Set(h.teamIds.slice(1)));
  h.state.getTeam(h.teamIds[0]).connected = true;
  assert.equal(h.round.drawInTurn(), h.teamIds[0]);
});

test('ladrão: vítima removida durante a escolha não rebenta o roubo automático', () => {
  const h = createRoundHarness(PointThiefRound, 'pointThief', { teams: 2 });
  h.round.onAdminNext();
  h.round.handleCategoryPick(h.round.phaseData.chooserTeamId, h.round.phaseData.options[0]);
  h.clock.advance(2500);
  h.state.getTeam(h.teamIds[1]).score = 50;
  h.round.onBuzz(h.teamIds[0]);
  h.round.onAnswer(h.teamIds[0], h.round.currentQuestion.correct);
  h.clock.advance(3500);
  assert.equal(h.round.phase, Phase.STEAL_PICK);
  h.state.removeTeam(h.teamIds[1]);
  h.clock.advance(60_000);
  assert.deepEqual(h.round.stealDone, { skipped: true });
});

test('cadeia: remover uma equipa anterior na ordem não muda de quem é a vez', () => {
  const h = createRoundHarness(CadeiaRound, 'cadeia', { teams: 4 });
  h.round.onStart();
  h.round.onAdminNext();
  h.round.onPick(h.teamIds[0], { kind: 'chain', value: h.round.currentList.correct[0] });
  assert.equal(h.round.currentTeamId(), h.teamIds[1]);
  h.state.removeTeam(h.teamIds[0]);
  h.round.onTeamRemoved(h.teamIds[0]);
  assert.equal(h.round.currentTeamId(), h.teamIds[1]);
});

test('finale: queda simultânea sem ninguém ter acertado ainda dá um vencedor', () => {
  const h = createRoundHarness(FinalCountdownRound, 'finalCountdown', { teams: 3 });
  h.round.onStart();
  h.round.onAdminNext();
  // a 1.ª acertou mas caiu antes: não pode ganhar o desempate das outras duas
  h.round.lastCorrectAt.set(h.teamIds[0], h.clock.now());
  h.state.getTeam(h.teamIds[0]).score = 1;
  h.clock.advance(5 * 60_000);
  assert.equal(h.gameEnds.length, 1);
  assert.ok(h.teamIds.slice(1).includes(h.gameEnds[0].winner.teamId));
});
