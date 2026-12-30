const { test } = require('node:test');
const assert = require('node:assert');
const Game = require('../src/core/Game');
const TimerService = require('../src/core/TimerService');
const { Phase } = require('../src/core/Round');
const gameConfig = require('../src/config/gameConfig');
const { fakeClock, seededRandom } = require('./helpers');

// A TV anima a partir de carimbos de hora real. Uma pausa tem de os empurrar, senão
// a animação retoma à frente do som e dos timers.
const PAUSE = 60000;

function startShow(type) {
  const clock = fakeClock();
  const emitted = [];
  const io = { emit: (event, payload) => emitted.push({ event, payload }), to: () => ({ emit() {} }), sockets: { sockets: new Map() } };
  const timers = new TimerService({ now: clock.now, schedule: clock.schedule, cancel: clock.cancel });
  const game = new Game(io, gameConfig, { random: seededRandom(3), timers });
  game.wallNow = clock.now;
  const ids = [1, 2, 3, 4].map((i) => game.handleJoin({ name: `Equipa ${i}` }, { id: `s${i}` }).team.teamId);
  assert.equal(game.showAction('startShow', { preset: 'custom', rounds: [type] }).ok, true);
  const until = (condition) => {
    for (let i = 0; !condition(); i++) {
      assert.ok(i < 20000, `parado em ${game.round?.phase}`);
      clock.advance(50);
    }
  };
  const view = () => game.snapshotFor('display');
  const pauseFor = (ms = PAUSE) => {
    game.pause();
    clock.advance(ms);
    game.resume();
  };
  return { game, clock, emitted, ids, until, view, pauseFor };
}

const reveal = (game) => game.round?.phase === Phase.REVEAL;
const revealAt = (view) => view.round.phaseData.revealAt;
const CASES = [
  ...['salto', 'ordering', 'interprete', 'wheel', 'cadeia', 'dart', 'batoteiro', 'mentiraColetiva'].map((type) => ({ type, name: 'revealAt', reach: reveal, stamp: revealAt })),
  { type: 'bomb', name: 'explodedAt', reach: reveal, stamp: (view) => view.round.phaseData.explodedAt },
  { type: 'batoteiro', name: 'done.resolvedAt', reach: (game) => !!game.round?.phaseData.done, stamp: (view) => view.round.phaseData.done.resolvedAt },
  { type: 'reflex', name: 'result.at', reach: (game) => !!game.round?.lastResult, stamp: (view) => view.round.reflex.result.at },
  { type: 'fastFinger', name: 'startedAt', reach: reveal, stamp: (view) => view.round.startedAt },
];

for (const { type, name, reach, stamp } of CASES) {
  test(`pausa: ${type} ${name} retoma no ponto certo, também com duas pausas e um reload pelo meio`, () => {
    const { game, clock, emitted, until, view, pauseFor } = startShow(type);
    until(() => reach(game));
    clock.advance(700);
    const { phaseId } = game.round;
    const elapsed = clock.now() - stamp(view());
    const phaseElapsed = clock.now() - view().round.startedAt;
    const announced = emitted.filter((e) => e.event === 'round:phase').length;

    game.pause();
    const pausedAt = clock.now();
    clock.advance(PAUSE);
    // reload em pausa: o "agora" das animações é pausedAt
    const frozen = view();
    assert.equal(frozen.game.pausedAt, pausedAt);
    assert.equal(frozen.serverTime, clock.now());
    assert.equal(frozen.game.pausedAt - stamp(frozen), elapsed);
    assert.equal(frozen.game.pausedAt - frozen.round.startedAt, phaseElapsed);
    game.resume();
    assert.equal(clock.now() - stamp(view()), elapsed);

    clock.advance(200);
    pauseFor(5000);
    assert.equal(clock.now() - stamp(view()), elapsed + 200);
    assert.equal(clock.now() - view().round.startedAt, phaseElapsed + 200);
    assert.equal(view().game.pausedAt, null);
    // nem fase nova nem re-anúncio: as falas e os sons disparam em round:phase
    assert.equal(game.round.phaseId, phaseId);
    assert.equal(emitted.filter((e) => e.event === 'round:phase').length, announced);
    assert.deepEqual(emitted.filter((e) => e.event === 'game:paused').at(-1).payload, { paused: false, pausedBy: null, pausedAt: null });
  });
}

test('startedAt: igual em todos os syncs e no próprio round:phase', () => {
  const { clock, emitted, until, view, game } = startShow('fastFinger');
  until(() => reveal(game));
  const { startedAt } = emitted.filter((e) => e.event === 'round:phase').at(-1).payload;
  assert.equal(startedAt, clock.now());
  clock.advance(3000);
  assert.equal(view().round.startedAt, startedAt);
  assert.equal(view().round.serverTime, startedAt + 3000);
});

test('startedAt: O Território re-anuncia a fase sem recomeçar a animação', () => {
  const { game, clock, ids, until, view } = startShow('theFloor');
  until(() => reveal(game));
  clock.advance(1000);
  const { startedAt, phaseId } = view().round;
  const { winnerTeamId, loserTeamId } = game.round.phaseData.result;
  game.removeTeam(ids.find((id) => id !== winnerTeamId && id !== loserTeamId));
  assert.notEqual(game.round.phaseId, phaseId);
  assert.equal(view().round.startedAt, startedAt);
});

test('pausa a meio do reveal: o avanço automático continua a esperar pela animação', () => {
  const { game, clock, until, view, pauseFor } = startShow('salto');
  until(() => reveal(game));
  const { phaseId } = game.round;
  clock.advance(5000);
  pauseFor();
  clock.advance(1000);
  pauseFor();
  const { revealAt: at, revealMs } = view().round.phaseData;
  clock.advance(at + revealMs + gameConfig.show.revealBeatMs - clock.now() - 1);
  assert.equal(game.round.phaseId, phaseId);
  clock.advance(2);
  assert.notEqual(game.round.phaseId, phaseId);
});

test('fase aberta em pausa: ao retomar, a animação começa do zero e não no futuro', () => {
  const { game, clock, until, view } = startShow('salto');
  until(() => game.round?.phase === Phase.QUESTION);
  game.pause();
  clock.advance(20000);
  game.showAction('skipPhase');
  assert.equal(game.round.phase, Phase.REVEAL);
  assert.equal(revealAt(view()), view().game.pausedAt);
  clock.advance(20000);
  game.resume();
  assert.equal(revealAt(view()), clock.now());
  assert.equal(view().round.startedAt, clock.now());
});

test('INTRO: dura as regras lidas em voz alta e uma pausa não lhe rouba tempo', () => {
  const { voice } = gameConfig.show;
  for (const { type } of gameConfig.rounds.filter((r) => r.type !== 'finalCountdown')) {
    const { game, clock, pauseFor } = startShow(type);
    const needed = voice.leadMs + voice.openingMs + voice.rulesMs[type] + voice.marginMs;
    clock.advance(5000);
    pauseFor();
    clock.advance(needed - 5001);
    assert.equal(game.round.phase, Phase.INTRO, type);
  }
});
