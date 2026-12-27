const { test } = require('node:test');
const assert = require('node:assert');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const Game = require('../src/core/Game');
const TimerService = require('../src/core/TimerService');
const gameConfig = require('../src/config/gameConfig');
const { fakeClock } = require('./helpers');

// A forma exata do que a TV lê (client/src/display3d/gameMode.js), com dados do
// servidor a sério: um nome trocado faria o letreiro ou o anel desaparecer em silêncio.
test('TV: modo de jogo, quem pausou e o próximo avanço lidos do state:sync real', async () => {
  const tv = await import(pathToFileURL(path.join(__dirname, '../../client/src/display3d/gameMode.js')));
  const clock = fakeClock();
  const emitted = [];
  const io = { emit: (event, payload) => emitted.push({ event, payload }), to: () => ({ emit() {} }), sockets: { sockets: new Map() } };
  const timers = new TimerService({ now: clock.now, schedule: clock.schedule, cancel: clock.cancel });
  const game = new Game(io, gameConfig, { timers, remoteAvailable: true });
  game.wallNow = clock.now;
  const { teamId } = game.handleJoin({ name: 'Os Bugs' }, { id: 's1' }).team;
  const sync = () => JSON.parse(JSON.stringify(game.snapshotFor('display')));

  assert.equal(sync().show, null);
  assert.equal(tv.nextAdvance(sync().show), null);
  for (const mode of ['hosted', 'remote', 'show']) {
    game.setPlayMode(mode);
    assert.equal(sync().game.playMode, mode);
    assert.ok(tv.playMode(sync().game).label);
  }

  game.showAction('startShow', { preset: 'quick' });
  clock.advance(1000);
  const { show } = sync();
  assert.deepEqual(Object.keys(show).sort(), ['autoAdvance', 'index', 'next', 'playlist', 'preset', 'running', 'status']);
  assert.deepEqual(Object.keys(show.autoAdvance).sort(), ['deadline', 'durationMs', 'remainingMs']);
  const next = tv.nextAdvance(show);
  assert.equal(next.deadline, clock.now() + next.durationMs - 1000);
  // o evento e o sync levam o mesmo objeto
  assert.deepEqual(emitted.filter((e) => e.event === 'show:update').at(-1).payload, { show });

  assert.equal(game.handlePause(teamId, true).accepted, true);
  const paused = sync();
  assert.deepEqual(paused.game.pausedBy, { teamId, name: 'Os Bugs' });
  assert.equal(tv.pausedBy(paused.game, paused.teams).name, 'Os Bugs');
  assert.equal(tv.pausedBy(paused.game, []).name, 'Os Bugs', 'a equipa saiu, o nome fica');
  assert.equal(tv.nextAdvance(paused.show), null);
  game.resume();
  game.pause();
  assert.equal(tv.pausedBy(sync().game, sync().teams), null, 'pausa do admin não tem equipa');
});
