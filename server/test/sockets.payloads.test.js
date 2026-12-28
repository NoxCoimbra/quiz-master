const { test } = require('node:test');
const assert = require('node:assert');
const http = require('node:http');
const { once } = require('node:events');
const { Server } = require('socket.io');
const { io: connectTo } = require('socket.io-client');
const Game = require('../src/core/Game');
const setupSockets = require('../src/sockets');
const gameConfig = require('../src/config/gameConfig');

test('payloads inválidos não rebentam nenhum handler nem derrubam a ligação', async (t) => {
  const errors = t.mock.method(console, 'error', () => {});
  const server = http.createServer();
  const io = new Server(server);
  setupSockets(io, new Game(io, gameConfig), { adminPin: '1234' });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const socket = connectTo(`http://127.0.0.1:${server.address().port}`, { transports: ['websocket'] });
  t.after(() => {
    socket.close();
    io.close();
  });

  const joined = once(socket, 'player:joined');
  socket.emit('player:join', { name: 'Alfa' });
  await joined;
  for (const event of ['client:hello', 'player:join', 'player:answer', 'player:buzz', 'player:pick', 'player:setSound', 'player:hostAction', 'player:pause', 'display:event', 'admin:next']) {
    for (const junk of [null, 7, 'x', []]) socket.emit(event, junk);
  }
  const synced = once(socket, 'state:sync');
  socket.emit('client:requestSync');
  await synced;
  assert.equal(socket.connected, true);
  assert.equal(errors.mock.callCount(), 0);
});
