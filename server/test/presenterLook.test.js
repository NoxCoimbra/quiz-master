const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');
const { EventEmitter } = require('events');
const Game = require('../src/core/Game');
const setupSockets = require('../src/sockets');
const gameConfig = require('../src/config/gameConfig');
const LOOKS = require('../../shared/presenters/looks.json');

const PIN = '1234';

// io e sockets falsos com os handlers reais ligados
function createServer() {
  const io = new EventEmitter();
  const announce = io.emit.bind(io);
  io.sockets = { sockets: new Map() };
  io.emit = () => {};
  io.to = () => ({ emit() {} });
  const game = new Game(io, gameConfig);
  setupSockets(io, game, { adminPin: PIN });

  function connect(role, extras = {}) {
    const id = `s${io.sockets.sockets.size + 1}`;
    const handlers = new EventEmitter();
    const received = [];
    const socket = {
      id, data: {}, join() {},
      on: (event, fn) => handlers.on(event, fn),
      emit: (event, payload) => received.push({ event, payload }),
    };
    io.sockets.sockets.set(id, socket);
    announce('connection', socket);
    const send = (event, payload) => handlers.emit(event, payload);
    const last = (event) => received.filter((m) => m.event === event).at(-1)?.payload;
    send('client:hello', { role, ...extras });
    return { send, last };
  }
  return { game, connect };
}

const lookSeenBy = (client) => client.last('state:sync').game.presenterLook;
const setLook = (client, look) => client.send('admin:setPresenterLook', { look });

test('visual do apresentador: começa em classic e a mudança chega a todos', (t) => {
  const { game, connect } = createServer();
  t.after(() => game.timers.clearAll());
  const admin = connect('admin', { pin: PIN });
  const display = connect('display');
  assert.equal(lookSeenBy(display), 'classic');
  setLook(admin, 'disco');
  assert.equal(lookSeenBy(display), 'disco');
  assert.equal(lookSeenBy(admin), 'disco');
});

test('visual do apresentador: exige PIN e um id conhecido', () => {
  const { game, connect } = createServer();
  const intruder = connect('admin', { pin: 'errado' });
  setLook(intruder, 'disco');
  assert.equal(intruder.last('error').code, 'nao_autorizado');

  const admin = connect('admin', { pin: PIN });
  for (const bad of ['batman', '__proto__', '', null, undefined, 3, ['disco'], {}]) {
    setLook(admin, bad);
    assert.equal(admin.last('error').code, 'visual_invalido');
  }
  admin.send('admin:setPresenterLook', null);
  assert.equal(game.presenterLook, 'classic');
});

test('visual do apresentador: só muda no lobby e sobrevive ao reinício', (t) => {
  const { game, connect } = createServer();
  t.after(() => game.timers.clearAll());
  const admin = connect('admin', { pin: PIN });
  setLook(admin, 'silver');
  connect('player').send('player:join', { name: 'Ana' });
  admin.send('admin:startRound', { roundType: 'fastFinger' });

  for (const phase of ['round', 'intermission', 'ended']) {
    if (phase === 'intermission') admin.send('admin:endRound');
    if (phase === 'ended') game.endGame({});
    assert.equal(game.phase, phase);
    setLook(admin, 'disco');
    assert.equal(admin.last('error').code, 'so_no_lobby');
    assert.equal(game.presenterLook, 'silver');
  }

  admin.send('admin:resetGame');
  assert.equal(lookSeenBy(admin), 'silver');
  setLook(admin, 'disco');
  assert.equal(lookSeenBy(admin), 'disco');
});

test('visual do apresentador: a lista partilhada é coerente e tem miniaturas', () => {
  assert.deepEqual(LOOKS.offered, ['classic', 'disco', 'silver']);
  assert.ok(LOOKS.looks.includes(LOOKS.default));
  for (const look of LOOKS.offered) {
    assert.ok(LOOKS.looks.includes(look));
    assert.ok(fs.existsSync(path.join(__dirname, `../../client/public/models/presenters/thumbs/${look}.webp`)));
  }
});
