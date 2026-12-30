const { test } = require('node:test');
const assert = require('node:assert');
const Game = require('../src/core/Game');
const TimerService = require('../src/core/TimerService');
const { Phase } = require('../src/core/Round');
const gameConfig = require('../src/config/gameConfig');
const { fakeClock, seededRandom } = require('./helpers');

const { dwell, presets, stuckMs } = gameConfig.show;
const HOUR = 3600 * 1000;

function createGame({ teams = 4, seed = 7, ...options } = {}) {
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
  game = new Game(io, gameConfig, { random: seededRandom(seed), timers, ...options });
  game.wallNow = clock.now; // tempos de resposta, relógios do duelo e carimbos seguem o relógio falso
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
  // rondas desligadas (`disabled`) não entram em lista nenhuma
  const catalog = gameConfig.rounds.filter((r) => !r.disabled).map((r) => r.type);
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
  assert.ok(scoreboard.autoAdvance.durationMs >= dwell.scoreboard);
  assert.ok(scoreboard.autoAdvance.deadline > clock.now());
  clock.advance(scoreboard.autoAdvance.durationMs);
  assert.equal(game.phase, 'intermission');
  const standingsMs = dwell.intermission.baseMs + 4 * dwell.intermission.perTeamMs;
  assert.equal(dwellOf(game).durationMs, standingsMs);
  clock.advance(standingsMs);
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

test('saltar a final com empate no topo: ganham todos os empatados', () => {
  const { game, ids, emitted, until } = createGame();
  start(game, { preset: 'custom', rounds: ['fastFinger'] });
  game.showAction('skipRound');
  until(() => game.round?.type === 'finalCountdown');
  game.adjustScore(ids[1], 80);
  game.adjustScore(ids[3], 80);
  game.showAction('skipRound');
  const { payload } = emitted.find((e) => e.event === 'game:ended');
  assert.deepEqual(payload.winners.map((team) => team.teamId), [ids[1], ids[3]]);
  assert.equal(payload.winner.teamId, ids[1], 'quem só lê `winner` continua a ter um');
  assert.equal(payload.endedBy, undefined);
});

test('parar: a ronda continua à mão e nada avança sozinho', () => {
  const { game, clock, roundsStarted } = createGame();
  start(game);
  assert.equal(game.startRound('salto').code, 'show_a_decorrer');
  assert.equal(game.showAction('stopShow').ok, true);
  assert.equal(game.snapshotFor('admin').show, null);
  assert.equal(game.playMode, 'hosted');
  clock.advance(HOUR);
  assert.equal(game.round.phase, Phase.INTRO);
  assert.equal(roundsStarted().length, 1);
  assert.equal(game.startRound('salto').ok, true);
});

test('modo com anfitrião: sem espetáculo não há timers de avanço', () => {
  const { game, clock } = createGame();
  game.startRound('fastFinger');
  clock.advance(HOUR);
  assert.equal(game.round.phase, Phase.INTRO);
  assert.equal(clock.pending(), 0);
  assert.equal(start(game).code, 'ronda_a_decorrer');
  game.adminEndRound();
  assert.equal(game.phase, 'intermission');
  assert.equal(start(game).code, 'modo_com_anfitriao');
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

test('anfitrião-jogador: conduz o espetáculo; os outros não', () => {
  const { game, clock, ids } = createGame();
  const [host, other] = ids;
  assert.equal(game.handleHostAction(other, 'startShow', { preset: 'quick' }).reason, 'nao_es_anfitriao');
  assert.equal(game.handleHostAction(host, 'startShow', { preset: 'quick' }).accepted, true);
  // o anfitrião cai: o jogo segue e quem o substitui pode conduzir
  game.handleDisconnect('s0');
  clock.advance(90000); // a abertura e as regras lidas em voz alta já passaram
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

// ── modo de jogo ─────────────────────────────────────────────────────

test('modo de jogo: só valores da lista, por omissão "show", e vai no sync', () => {
  const { game, ids } = createGame();
  assert.equal(game.snapshotFor('player', ids[0]).game.playMode, 'show');
  for (const junk of [undefined, null, 'x', 7, {}, 'toString']) {
    assert.equal(game.setPlayMode(junk).code, 'modo_invalido');
  }
  assert.equal(game.setPlayMode('hosted').ok, true);
  assert.equal(game.snapshotFor('admin').game.playMode, 'hosted');
  assert.equal(start(game).code, 'modo_com_anfitriao');
  assert.equal(createGame({ playMode: 'lixo' }).game.playMode, 'show');
});

test('remoto: só com URL público; o arranque remoto já o traz escolhido, também depois do reset', () => {
  const local = createGame({ playMode: 'remote' }).game;
  assert.equal(local.playMode, 'show');
  assert.equal(local.setPlayMode('remote').code, 'sem_url_publico');
  assert.equal(local.snapshotFor('admin').game.remoteAvailable, false);

  const { game } = createGame({ playMode: 'remote', remoteAvailable: true });
  assert.equal(game.playMode, 'remote');
  assert.equal(game.setPlayMode('show').ok, true);
  game.resetGame();
  assert.equal(game.playMode, 'remote');
});

test('modo de jogo: só muda no lobby, só pelo anfitrião, e fica para o jogo seguinte', () => {
  const { game, ids, until } = createGame({ remoteAvailable: true });
  assert.equal(game.handleHostAction(ids[1], 'setPlayMode', { mode: 'remote' }).reason, 'nao_es_anfitriao');
  assert.equal(game.handleHostAction(ids[0], 'setPlayMode', { mode: 'remote' }).accepted, true);
  start(game, { preset: 'custom', rounds: ['reflex'] });
  assert.equal(game.setPlayMode('hosted').code, 'so_no_lobby');
  until(() => game.phase === 'ended');
  assert.equal(game.setPlayMode('hosted').code, 'so_no_lobby');
  game.showAction('playAgain');
  assert.equal(game.playMode, 'remote');
});

// ── pausa por qualquer equipa ────────────────────────────────────────

for (const mode of ['show', 'remote']) {
  test(`pausa em "${mode}": qualquer equipa para, qualquer outra retoma, e o que faltava fica guardado`, () => {
    const { game, clock, ids, emitted } = createGame({ remoteAvailable: true });
    game.setPlayMode(mode);
    assert.equal(game.handlePause(ids[2], true).reason, 'sem_show', 'no lobby não há o que pausar');
    start(game);
    clock.advance(4000);
    const total = dwellOf(game).durationMs;
    assert.equal(game.handlePause(ids[2], true).accepted, true);
    const pausedBy = { teamId: ids[2], name: 'Equipa 3' };
    assert.deepEqual(game.snapshotFor('display').game.pausedBy, pausedBy);
    assert.deepEqual(emitted.filter((e) => e.event === 'game:paused').at(-1).payload, { paused: true, pausedBy, pausedAt: clock.now() });
    clock.advance(HOUR);
    assert.equal(game.round.phase, Phase.INTRO);
    assert.equal(dwellOf(game).remainingMs, total - 4000);
    assert.equal(game.handlePause(ids[3], false).accepted, true);
    assert.equal(game.snapshotFor('display').game.pausedBy, null);
    assert.equal(dwellOf(game).deadline, clock.now() + total - 4000);
    // o resto continua a ser só do anfitrião
    for (const action of ['skipPhase', 'skipRound', 'stopShow']) {
      assert.equal(game.handleHostAction(ids[2], action).reason, 'nao_es_anfitriao');
    }
  });
}

test('pausa: a mesma equipa tem de esperar entre toques; repetir o mesmo pedido não faz nada', () => {
  const { game, clock, ids } = createGame();
  const { pauseCooldownMs } = gameConfig.show;
  start(game);
  assert.equal(game.handlePause(ids[1], true).accepted, true);
  assert.equal(game.handlePause(ids[2], true).accepted, true, 'dois ao mesmo tempo: continua em pausa');
  assert.equal(game.pausedBy.teamId, ids[1]);
  assert.equal(game.handlePause(ids[1], false).reason, 'espera_um_pouco');
  assert.equal(game.paused, true);
  clock.advance(pauseCooldownMs);
  assert.equal(game.handlePause(ids[1], false).accepted, true);
  assert.equal(game.handlePause(ids[1], true).reason, 'espera_um_pouco');
  assert.equal(game.paused, false);
  assert.equal(game.handlePause(ids[2], true).accepted, true, 'o tempo de espera é por equipa');
});

test('pausa com anfitrião: é só dele', () => {
  const { game, ids } = createGame();
  game.setPlayMode('hosted');
  assert.equal(game.handlePause(ids[0], true).reason, 'sem_ronda');
  game.startRound('fastFinger');
  assert.equal(game.handlePause(ids[1], true).reason, 'nao_es_anfitriao');
  assert.equal(game.paused, false);
  assert.equal(game.handlePause(ids[0], true).accepted, true);
  assert.equal(game.handlePause(ids[1], false).reason, 'nao_es_anfitriao');
  game.resume(); // o admin também pode
  assert.equal(game.paused, false);
  game.pause();
  assert.equal(game.pausedBy, null);
});
