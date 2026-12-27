const { test } = require('node:test');
const assert = require('node:assert');
const Game = require('../src/core/Game');
const TimerService = require('../src/core/TimerService');
const { Phase } = require('../src/core/Round');
const gameConfig = require('../src/config/gameConfig');
const { fakeClock, seededRandom } = require('./helpers');

const { dwell, presets, stuckMs } = gameConfig.show;
const HOUR = 3600 * 1000;

function createGame({ teams = 4, seed = 7 } = {}) {
  const clock = fakeClock();
  const emitted = [];
  const io = {
    emit: (event, payload) => emitted.push({ event, payload }),
    to: () => ({ emit() {} }),
    sockets: { sockets: new Map() },
  };
  let game;
  const timers = new TimerService({
    now: clock.now,
    schedule: clock.schedule,
    cancel: clock.cancel,
    onError: (err, key) => game.abortRound(err, key),
  });
  game = new Game(io, gameConfig, { random: seededRandom(seed), timers });
  game.gameNow = clock.now; // o tempo de resposta e os relógios do duelo seguem o relógio falso
  const ids = [];
  for (let i = 0; i < teams; i++) ids.push(game.handleJoin({ name: `Equipa ${i + 1}` }, { id: `s${i}` }).team.teamId);
  // avança aos passos de 100 ms até a condição se cumprir
  const until = (condition, maxMs = HOUR) => {
    const limit = clock.now() + maxMs;
    while (!condition()) {
      assert.ok(clock.now() < limit, `parado em ${game.phase}/${game.round?.type}/${game.round?.phase}`);
      clock.advance(100);
    }
  };
  const roundsStarted = () => emitted.filter((e) => e.event === 'round:started').map((e) => e.payload.type);
  return { game, clock, ids, emitted, until, roundsStarted };
}

const start = (game, extra = { preset: 'quick' }) => game.showAction('startShow', extra);
const dwellOf = (game) => game.show.snapshot().autoAdvance;

for (const preset of presets) {
  for (const teams of [1, 2, 6]) {
    test(`espetáculo "${preset.id}" com ${teams} equipa(s) chega ao fim sem ninguém tocar em nada`, () => {
      const { game, emitted, until, roundsStarted } = createGame({ teams });
      assert.deepEqual(start(game, { preset: preset.id }), { ok: true });
      until(() => game.phase === 'ended', 3 * HOUR);
      const playlist = game.show.snapshot().playlist.map((r) => r.type);
      assert.deepEqual(roundsStarted(), playlist);
      assert.equal(playlist.at(-1), 'finalCountdown');
      assert.ok(emitted.find((e) => e.event === 'game:ended').payload.winner);
      assert.equal(game.show.snapshot().status, 'ended');
    });
  }
}

test('presets: rondas do catálogo sem repetições; a maratona tem-nas todas', () => {
  const { game } = createGame();
  const catalog = gameConfig.rounds.map((r) => r.type);
  for (const preset of game.show.presets()) {
    const types = preset.rounds.map((r) => r?.type);
    assert.ok(types.every((type) => catalog.includes(type)), `${preset.id}: ${types}`);
    assert.equal(new Set(types).size, types.length);
    assert.equal(types.at(-1), 'finalCountdown');
  }
  assert.equal(game.show.presets().find((p) => p.id === 'marathon').rounds.length, catalog.length);
});

test('lista à medida: ignora lixo e repetições e acaba sempre na final', () => {
  const { game } = createGame();
  for (const rounds of [undefined, 'x', [], ['naoExiste'], ['finalCountdown']]) {
    assert.equal(start(game, { preset: 'custom', rounds }).code, 'lista_invalida');
  }
  assert.equal(start(game, { preset: 'naoExiste' }).code, 'lista_invalida');
  start(game, { preset: 'custom', rounds: ['finalCountdown', 'salto', 'x', null, 'salto', 'reflex'] });
  assert.deepEqual(game.show.snapshot().playlist.map((r) => r.type), ['salto', 'reflex', 'finalCountdown']);
});

test('placar da ronda → classificação geral → próxima ronda, com o prazo no sync', () => {
  const { game, clock, until } = createGame();
  start(game);
  until(() => game.round?.phase === Phase.SCOREBOARD);
  clock.advance(1);
  const scoreboard = game.snapshotFor('display').show;
  assert.equal(scoreboard.running, true);
  assert.equal(scoreboard.index, 0);
  assert.equal(scoreboard.next.type, scoreboard.playlist[1].type);
  assert.equal(scoreboard.autoAdvance.durationMs, dwell.scoreboard);
  assert.ok(scoreboard.autoAdvance.deadline > clock.now());
  clock.advance(dwell.scoreboard);
  assert.equal(game.phase, 'intermission');
  assert.equal(dwellOf(game).durationMs, dwell.intermission);
  clock.advance(dwell.intermission);
  assert.equal(game.round.type, scoreboard.playlist[1].type);
  assert.equal(game.round.phase, Phase.INTRO);
});

test('uma fase com prazo próprio não tem avanço automático por cima', () => {
  const { game, clock, until } = createGame();
  start(game);
  until(() => game.round?.phase === Phase.QUESTION);
  clock.advance(1);
  assert.equal(dwellOf(game), null);
  assert.ok(game.round.getSnapshot().deadline);
});

test('o reveal do Salto dura a animação da TV e mais um bocado', () => {
  const { game, clock, until } = createGame();
  start(game, { preset: 'custom', rounds: ['salto'] });
  until(() => game.round?.phase === Phase.REVEAL);
  clock.advance(1);
  const { revealMs } = gameConfig.rounds.find((r) => r.type === 'salto');
  assert.equal(dwellOf(game).durationMs, revealMs + gameConfig.show.revealBeatMs);
});

test('pausa a meio da contagem: guarda o que faltava e retoma daí', () => {
  const { game, clock } = createGame();
  start(game);
  clock.advance(4000);
  const total = dwellOf(game).durationMs;
  game.pause();
  assert.deepEqual(dwellOf(game), { deadline: null, durationMs: total, remainingMs: total - 4000 });
  clock.advance(HOUR);
  assert.equal(game.round.phase, Phase.INTRO);
  game.resume();
  assert.equal(dwellOf(game).deadline, clock.now() + total - 4000);
  clock.advance(total - 4001);
  assert.equal(game.round.phase, Phase.INTRO);
  clock.advance(1);
  assert.equal(game.round.phase, Phase.COUNTDOWN);
});

test('saltar a fase funciona em qualquer fase de qualquer ronda e leva o jogo ao fim', () => {
  const { game, clock } = createGame({ teams: 6 });
  start(game, { preset: 'marathon' });
  let taps = 0;
  while (game.phase !== 'ended') {
    clock.advance(1);
    if (game.phase === 'ended') break;
    const before = [game.phase, game.round?.type, game.round?.phaseId].join();
    assert.equal(game.showAction('skipPhase', { phaseId: game.round?.phaseId ?? 0 }).ok, true);
    assert.notEqual([game.phase, game.round?.type, game.round?.phaseId].join(), before, `sem efeito em ${before} ${game.round?.phase}`);
    // o dreno da final e o rastilho da bomba são tempo, não fases: têm de correr
    if (['finalCountdown', 'bomb'].includes(game.round?.type)) clock.advance(1000);
    assert.ok(++taps < 5000);
  }
});

test('duplo toque em saltar não salta também a fase seguinte', () => {
  const { game } = createGame();
  start(game);
  const { phaseId } = game.round;
  assert.equal(game.showAction('skipPhase', { phaseId }).ok, true);
  assert.equal(game.showAction('skipPhase', { phaseId }).code, 'fase_ultrapassada');
  assert.equal(game.round.phase, Phase.COUNTDOWN);
  assert.equal(game.showAction('skipRound', { index: 0 }).ok, true);
  assert.equal(game.showAction('skipRound', { index: 0 }).code, 'sem_ronda');
  assert.equal(game.phase, 'intermission');
  assert.equal(game.showAction('skipPhase', { phaseId: 0 }).ok, true);
  assert.equal(game.showAction('skipPhase', { phaseId: 0 }).code, 'fase_ultrapassada');
  assert.equal(game.round.phase, Phase.INTRO);
});

test('saltar a final acaba o jogo com quem vai à frente', () => {
  const { game, ids, until } = createGame();
  start(game, { preset: 'custom', rounds: ['fastFinger'] });
  game.showAction('skipRound');
  until(() => game.round?.type === 'finalCountdown');
  game.adjustScore(ids[2], 500);
  game.showAction('skipRound');
  assert.equal(game.phase, 'ended');
  assert.equal(game.gameResult.winner.teamId, ids[2]);
});

test('parar: a ronda continua à mão e nada avança sozinho', () => {
  const { game, clock, roundsStarted } = createGame();
  start(game);
  assert.equal(game.startRound('salto').code, 'show_a_decorrer');
  assert.equal(game.showAction('stopShow').ok, true);
  assert.equal(game.snapshotFor('admin').show, null);
  clock.advance(HOUR);
  assert.equal(game.round.phase, Phase.INTRO);
  assert.equal(roundsStarted().length, 1);
  assert.equal(game.startRound('salto').ok, true);
});

test('modo manual: sem espetáculo não há timers de avanço', () => {
  const { game, clock } = createGame();
  game.startRound('fastFinger');
  clock.advance(HOUR);
  assert.equal(game.round.phase, Phase.INTRO);
  assert.equal(clock.pending(), 0);
  assert.equal(start(game).code, 'ronda_a_decorrer');
});

test('reiniciar a meio: volta ao lobby e nada mexe depois', () => {
  const { game, clock, until } = createGame();
  start(game);
  until(() => game.round?.phase === Phase.REVEAL);
  game.pause();
  game.resetGame();
  assert.equal(game.phase, 'lobby');
  assert.equal(game.snapshotFor('admin').show, null);
  clock.advance(HOUR);
  assert.equal(game.phase, 'lobby');
  assert.equal(clock.pending(), 0);
  assert.equal(start(game).code, 'sem_equipas');
});

test('jogar outra vez: mesmas equipas, pontos a zero, perguntas novas', () => {
  const { game, ids, until } = createGame();
  start(game, { preset: 'custom', rounds: ['chaoCai'] });
  assert.equal(game.showAction('playAgain').code, 'jogo_nao_acabou');
  until(() => game.phase === 'ended');
  const seen = new Set(game.state.usedQuestionIds);
  assert.equal(game.showAction('playAgain').ok, true);
  assert.deepEqual([...game.state.teams.keys()], ids);
  assert.ok(game.state.activeTeams().every((team) => team.score === 0));
  assert.equal(game.gameResult, null);
  until(() => game.round?.phase === Phase.QUESTION);
  assert.ok(!seen.has(game.round.currentQuestion.id));
  // muitos jogos seguidos não esgotam o banco
  for (let i = 0; i < 8; i++) {
    until(() => game.phase === 'ended');
    game.showAction('playAgain');
    assert.equal(game.round.questions.length, 18, `jogo ${i + 3}`);
  }
});

test('anfitrião-jogador: conduz o espetáculo; os outros não; a pausa só existe nele', () => {
  const { game, clock, ids } = createGame();
  const [host, other] = ids;
  assert.equal(game.handleHostAction(host, 'pause').reason, 'sem_show');
  assert.equal(game.handleHostAction(other, 'startShow', { preset: 'quick' }).reason, 'nao_es_anfitriao');
  assert.equal(game.handleHostAction(host, 'startShow', { preset: 'quick' }).accepted, true);
  assert.equal(game.handleHostAction(host, 'pause').accepted, true);
  assert.equal(game.paused, true);
  assert.equal(game.handleHostAction(host, 'resume').accepted, true);
  // o anfitrião cai: o jogo segue e quem o substitui pode conduzir
  game.handleDisconnect('s0');
  clock.advance(30000);
  assert.notEqual(game.round.phase, Phase.INTRO);
  assert.equal(game.handleHostAction(other, 'skipRound', { index: 0 }).accepted, true);
});

test('equipas que saem a meio não encravam nada', () => {
  for (const type of gameConfig.rounds.map((r) => r.type)) {
    const { game, clock, ids, until } = createGame({ teams: 4 });
    start(game, { preset: 'custom', rounds: [type === 'finalCountdown' ? 'reflex' : type] });
    until(() => ![Phase.INTRO, Phase.COUNTDOWN].includes(game.round.phase));
    clock.advance(500);
    game.removeTeam(ids[1]);
    clock.advance(7000);
    game.removeTeam(ids[2]);
    until(() => game.phase === 'ended');
    assert.ok(game.gameResult.winner, type);
  }
});

test('sem equipas nenhumas o espetáculo para em vez de rodar em seco', () => {
  const { game, ids, until } = createGame({ teams: 2 });
  start(game);
  ids.forEach((id) => game.removeTeam(id));
  until(() => !game.show.running);
  assert.equal(game.round, null);
});

test('rede de segurança: fase que perde o timer, fase eterna e ronda que rebenta', (t) => {
  t.mock.method(console, 'error', () => {});
  const { game, clock, until } = createGame();
  start(game, { preset: 'custom', rounds: ['fastFinger', 'salto', 'dart'] });
  until(() => game.round.phase === Phase.QUESTION);
  // o timer da pergunta desaparece sem fase nova
  let { phaseId } = game.round;
  game.timers.clear('round:question');
  until(() => game.round.phaseId !== phaseId, 15000);
  // uma fase com um timer que nunca acaba
  until(() => game.round.phase === Phase.QUESTION);
  ({ phaseId } = game.round);
  game.timers.set('round:question', HOUR, () => {});
  until(() => game.round.phaseId !== phaseId, stuckMs + 1000);
  // a ronda nem sequer se deixa empurrar: fecha-se
  for (const step of ['onAdminNext', 'onAdminSkip', 'onAdminReveal']) game.round[step] = () => {};
  until(() => game.phase === 'intermission', 2 * stuckMs);
  // a ronda seguinte rebenta: passa-se à outra
  until(() => game.round?.type === 'salto');
  game.round.onAdminNext = () => { throw new Error('bum'); };
  until(() => game.round?.type === 'dart', 60000);
  clock.advance(1);
  assert.equal(game.show.running, true);
});

test('dardo que acaba cedo segue logo para o placar', () => {
  const { game, until } = createGame({ teams: 2 });
  start(game, { preset: 'custom', rounds: ['dart'] });
  until(() => game.round.phase === Phase.REVEAL);
  [...game.round.lives.keys()].slice(1).forEach((id) => game.round.lives.set(id, 0));
  until(() => game.round?.phase === Phase.SCOREBOARD, 10000);
  assert.equal(game.round.questionNumber, 1);
});
