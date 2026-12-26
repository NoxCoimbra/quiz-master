const { test } = require('node:test');
const assert = require('node:assert');
const { once } = require('node:events');
const { io: connectTo } = require('socket.io-client');
const { createApp } = require('../src/app');
const gameConfig = require('../src/config/gameConfig');

// Salas com servidor e sockets REAIS (no próprio processo): é na fronteira entre
// salas que um engano mostra o jogo de uns a outros.
async function start(t, options = {}) {
  const app = createApp({ gameConfig, port: 0, online: true, ...options });
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  const url = `http://127.0.0.1:${app.server.address().port}`;
  const sockets = [];
  t.after(async () => {
    sockets.forEach((s) => s.close());
    await app.close();
  });
  const ask = (socket, event, payload, reply) =>
    new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error(`sem ${reply}`)), 3000);
      socket.once(reply, (r) => { clearTimeout(timer); resolve(r); });
      socket.emit(event, payload);
    });
  return {
    ...app,
    url,
    ask,
    createRoom: async () => (await fetch(`${url}/api/rooms`, { method: 'POST' })).json(),
    async connect() {
      const socket = connectTo(url, { transports: ['websocket'], forceNew: true });
      sockets.push(socket);
      await once(socket, 'connect');
      return socket;
    },
    async player(room, name) {
      const socket = await this.connect();
      await ask(socket, 'client:hello', { role: 'player', room }, 'hello:ack');
      return { socket, joined: await ask(socket, 'player:join', { name }, 'player:joined') };
    },
  };
}

test('salas: dois jogos em simultâneo não se veem', async (t) => {
  const s = await start(t);
  const [a, b] = [await s.createRoom(), await s.createRoom()];
  assert.notEqual(a.code, b.code);
  const pa = await s.player(a.code, 'Alfa');
  const pb = await s.player(b.code, 'Alfa'); // mesmo nome, outra sala: é outra equipa
  assert.notEqual(pa.joined.teamId, pb.joined.teamId);

  const seenByB = [];
  pb.socket.onAny((event) => seenByB.push(event));
  await s.ask(pa.socket, 'player:hostAction', { action: 'startRound', roundType: 'streak' }, 'host:ack');
  await s.ask(pb.socket, 'client:requestSync', {}, 'state:sync');
  assert.deepEqual(seenByB, ['state:sync'], 'nada da sala A chega à sala B');
  assert.equal(s.rooms.get(a.code).game.phase, 'round');
  assert.equal(s.rooms.get(b.code).game.phase, 'lobby');
});

test('salas: código desconhecido é recusado; minúsculas funcionam', async (t) => {
  const s = await start(t);
  const { code } = await s.createRoom();
  const socket = await s.connect();
  assert.equal((await s.ask(socket, 'client:hello', { role: 'display', room: 'ZZZZZ9' }, 'hello:ack')).reason, 'sala_inexistente');
  assert.equal((await s.ask(socket, 'client:requestSync', {}, 'error')).code, 'sem_sala');
  assert.equal((await s.ask(socket, 'client:hello', { role: 'display', room: code.toLowerCase() }, 'hello:ack')).room, code);
});

test('roubo de equipa: o teamId público não chega; o token sim', async (t) => {
  const s = await start(t);
  const { code } = await s.createRoom();
  const { joined } = await s.player(code, 'Alfa');
  const thief = await s.connect();
  let sync = s.ask(thief, 'client:hello', { role: 'player', room: code, teamId: joined.teamId }, 'state:sync');
  const snapshot = await sync;
  assert.equal(snapshot.you, null);
  assert.ok(!JSON.stringify(snapshot).includes(joined.token), 'o token não aparece no snapshot de terceiros');
  assert.equal((await s.ask(thief, 'player:join', { name: 'alfa' }, 'player:joined')).code, 'nome_em_uso');
  sync = s.ask(thief, 'client:hello', { role: 'player', room: code, teamId: joined.teamId, token: joined.token }, 'state:sync');
  assert.equal((await sync).you.teamId, joined.teamId);
});

test('admin: o PIN de uma sala não abre outra e as tentativas têm limite', async (t) => {
  const s = await start(t);
  const [a, b] = [await s.createRoom(), await s.createRoom()];
  const socket = await s.connect();
  const hello = (room, pin) => s.ask(socket, 'client:hello', { role: 'admin', room, pin }, 'hello:ack');
  assert.equal((await hello(a.code, a.adminPin)).ok, true);
  // mudar de sala na mesma ligação perde o admin
  assert.equal((await hello(b.code, 'x')).reason, 'pin_errado');
  assert.equal((await s.ask(socket, 'admin:resetGame', {}, 'error')).code, 'nao_autorizado');
  for (let i = 0; i < 19; i++) await hello(b.code, 'x');
  assert.equal((await hello(b.code, b.adminPin)).reason, 'demasiadas_tentativas');
  // …mas jogadores no mesmo IP continuam a entrar
  assert.equal((await s.player(b.code, 'Beta')).joined.ok, true);
});

test('payloads inválidos não derrubam nem a ligação nem o servidor', async (t) => {
  const s = await start(t);
  const { code } = await s.createRoom();
  const { socket } = await s.player(code, 'Alfa');
  for (const event of ['client:hello', 'player:join', 'player:answer', 'player:buzz', 'player:pick', 'player:hostAction', 'display:event', 'admin:next', 'client:time']) {
    for (const junk of [null, 7, 'x', []]) socket.emit(event, junk);
  }
  const time = await socket.timeout(3000).emitWithAck('client:time', {});
  assert.ok(Math.abs(time - Date.now()) < 3000);
});

test('salas abandonadas fecham; com alguém ligado ficam', async (t) => {
  let now = 0;
  const s = await start(t, { rooms: { idleMs: 1000, now: () => now } });
  const [empty, busy] = [await s.createRoom(), await s.createRoom()];
  await s.player(busy.code, 'Alfa');
  now = 1000;
  s.rooms.sweep();
  assert.equal(s.rooms.get(empty.code), null);
  assert.ok(s.rooms.get(busy.code));
});

test('limite de salas: servidor cheio responde 503', async (t) => {
  const s = await start(t, { rooms: { maxRooms: 1 } });
  await s.createRoom();
  assert.equal((await fetch(`${s.url}/api/rooms`, { method: 'POST' })).status, 503);
});

test('modo festa: uma sala única, sem códigos', async (t) => {
  const s = await start(t, { online: false, adminPin: '1234' });
  assert.equal((await fetch(`${s.url}/api/rooms`, { method: 'POST' })).status, 404);
  const { joined } = await s.player(undefined, 'Alfa');
  assert.equal(joined.ok, true);
  assert.equal((await s.player('VELHO', 'Beta')).joined.ok, true, 'um código antigo é ignorado');
  assert.equal(s.rooms.partyRoom.game.state.teams.size, 2);
});
