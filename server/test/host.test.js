const { test } = require('node:test');
const assert = require('node:assert');
const Game = require('../src/core/Game');
const TimerService = require('../src/core/TimerService');
const { Phase } = require('../src/core/Round');
const gameConfig = require('../src/config/gameConfig');
const { fakeClock, seededRandom } = require('./helpers');

// Jogo remoto sem admin: a 1.ª equipa a entrar é o anfitrião e conduz o jogo
// do telemóvel (next + escolher/arrancar rondas). Testes ao nível do Game.
function createGame() {
  const clock = fakeClock();
  const io = {
    emitted: [],
    emit(event, payload) {
      this.emitted.push({ event, payload });
    },
    to() {
      return { emit() {} };
    },
    sockets: { sockets: new Map() },
  };
  const timers = new TimerService({ now: clock.now, schedule: clock.schedule, cancel: clock.cancel });
  const game = new Game(io, gameConfig, { random: seededRandom(7), timers });
  const join = (name, socketId) => {
    const result = game.handleJoin({ name }, { id: socketId });
    assert.ok(result.ok, `join de ${name} falhou: ${result.code}`);
    return result.team.teamId;
  };
  return { game, io, clock, join };
}

test('anfitrião: a primeira equipa a entrar recebe o papel e a segunda não o rouba', () => {
  const { game, join } = createGame();
  const a = join('Alfa', 's1');
  assert.equal(game.state.hostTeamId, a);
  join('Beta', 's2');
  assert.equal(game.state.hostTeamId, a, 'entrar depois não rouba o anfitrião');
});

test('anfitrião: cai → passa à seguinte mais antiga; volta → recupera', () => {
  const { game, join, io } = createGame();
  const a = join('Alfa', 's1');
  const b = join('Beta', 's2');

  game.handleDisconnect('s1');
  assert.equal(game.state.hostTeamId, b, 'com o anfitrião offline, conduz a seguinte');
  const teamsEvent = io.emitted.filter((e) => e.event === 'teams:update').pop();
  assert.equal(teamsEvent.payload.hostTeamId, b, 'a mudança é difundida no teams:update');

  // o telemóvel original volta (resume por teamId)
  game.handleJoin({ name: 'Alfa', teamId: a }, { id: 's1-novo' });
  assert.equal(game.state.hostTeamId, a, 'a primeira equipa recupera ao religar');
});

test('anfitrião: não-anfitrião é rejeitado em qualquer ação', () => {
  const { game, join } = createGame();
  join('Alfa', 's1');
  const b = join('Beta', 's2');
  assert.deepEqual(game.handleHostAction(b, 'startRound', { roundType: 'confianca' }), {
    accepted: false,
    reason: 'nao_es_anfitriao',
  });
  assert.deepEqual(game.handleHostAction(null, 'next'), {
    accepted: false,
    reason: 'nao_es_anfitriao',
  });
});

test('anfitrião: conduz um jogo completo sem admin — lobby → ronda → intermission → 2.ª ronda', () => {
  const { game, join, clock } = createGame();
  const host = join('Alfa', 's1');
  join('Beta', 's2');

  // lobby: o anfitrião escolhe e arranca a primeira ronda
  assert.equal(game.handleHostAction(host, 'startRound', { roundType: 'confianca' }).accepted, true);
  assert.equal(game.phase, 'round');
  assert.equal(game.round.phase, Phase.INTRO);

  // com ronda a decorrer não pode arrancar outra
  assert.equal(game.handleHostAction(host, 'startRound', { roundType: 'streak' }).reason, 'ronda_a_decorrer');

  // intro → countdown → pergunta 1
  assert.equal(game.handleHostAction(host, 'next').accepted, true);
  clock.advance(3000);
  assert.equal(game.round.phase, Phase.QUESTION);

  // 5 perguntas: deixa expirar cada uma e o anfitrião avança no reveal
  const cfg = gameConfig.rounds.find((r) => r.type === 'confianca');
  for (let i = 0; i < cfg.questionCount; i++) {
    clock.advance(cfg.timeLimit * 1000);
    assert.equal(game.round.phase, Phase.REVEAL, `pergunta ${i + 1} devia estar em reveal`);
    game.handleHostAction(host, 'next');
  }
  assert.equal(game.round.phase, Phase.SCOREBOARD);

  // scoreboard → fim da ronda (leaderboard na TV) → intermission
  game.handleHostAction(host, 'next');
  assert.equal(game.phase, 'intermission');
  assert.equal(game.round, null);

  // na intermission escolhe a ronda seguinte
  assert.equal(game.handleHostAction(host, 'startRound', { roundType: 'fastFinger' }).accepted, true);
  assert.equal(game.phase, 'round');
});

test('anfitrião: roundType inválido é rejeitado sem partir nada', () => {
  const { game, join } = createGame();
  const host = join('Alfa', 's1');
  assert.equal(game.handleHostAction(host, 'startRound', { roundType: 'naoExiste' }).reason, 'ronda_invalida');
  assert.equal(game.phase, 'lobby');
  assert.equal(game.handleHostAction(host, 'sabotar').reason, 'acao_invalida');
});

test('anfitrião: o snapshot leva hostTeamId e catálogo a todos os papéis', () => {
  const { game, join } = createGame();
  const host = join('Alfa', 's1');
  const snapshot = game.snapshotFor('player', host);
  assert.equal(snapshot.game.hostTeamId, host);
  assert.ok(Array.isArray(snapshot.catalog) && snapshot.catalog.length > 0, 'jogadores recebem o catálogo');
  assert.ok(snapshot.catalog.every((r) => r.type && r.name), 'catálogo tem type e name');
});
