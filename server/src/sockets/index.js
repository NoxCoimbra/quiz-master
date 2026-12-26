const { C2S, S2C } = require('../core/protocol');
const { createBucket } = require('../utils/rateLimit');
const registerPlayerHandlers = require('./playerSocket');
const registerAdminHandlers = require('./adminSocket');
const registerDisplayHandlers = require('./displaySocket');

const ROLES = ['player', 'display', 'admin'];

// Atrás de um proxy (trustProxy) o endereço do socket é o do proxy; o do cliente
// é o ÚLTIMO de x-forwarded-for — os anteriores são escritos pelo próprio cliente.
function clientIp(socket, trustProxy) {
  const forwarded = trustProxy && socket.handshake.headers['x-forwarded-for'];
  return forwarded ? String(forwarded).split(',').pop().trim() : socket.handshake.address;
}

function setupSockets(io, rooms, { trustProxy = false, failures }) {
  io.on('connection', (socket) => {
    const ip = clientIp(socket, trustProxy);
    socket.data.role = 'player';
    socket.data.isAdmin = false;
    socket.data.room = null;

    // um cliente descontrolado perde mensagens; não abranda as outras salas
    const bucket = createBucket({ burst: 60, perSecond: 30 });
    socket.use((_packet, next) => {
      if (bucket.take()) next();
    });

    function enterRoom(room) {
      if (socket.data.room === room) return;
      if (socket.data.room) {
        socket.data.room.game.handleDisconnect(socket.id);
        socket.leave(socket.data.room.channel.name);
      }
      socket.data.room = room;
      socket.data.isAdmin = false;
      socket.join(room.channel.name);
    }

    // Única porta de entrada de mensagens: payload é SEMPRE um objeto (a rede
    // pode mandar null) e uma exceção fica contida neste evento.
    function on(event, handler) {
      socket.on(event, (raw, ack) => {
        const payload = raw && typeof raw === 'object' ? raw : {};
        try {
          handler(payload, typeof raw === 'function' ? raw : ack);
        } catch (err) {
          console.error(`🛑 [sala ${socket.data.room?.code || '—'}] erro em "${event}":`, err);
        }
      });
    }

    // Como `on`, para eventos que só fazem sentido dentro de uma sala.
    const onGame = (event, handler) =>
      on(event, (payload) => {
        if (socket.data.room) handler(payload, socket.data.room.game);
        else socket.emit(S2C.ERROR, { code: 'sem_sala', message: 'Entra primeiro numa sala' });
      });

    // Procura a sala pedida e entra nela. Devolve null ou o motivo da recusa.
    // Falhanços contam por IP (códigos e PINs à parte: errar o PIN não pode
    // impedir os outros jogadores da mesma casa de entrarem).
    function openRoom(code) {
      const room = rooms.resolve(code);
      if (room && (room === rooms.partyRoom || room === socket.data.room)) {
        enterRoom(room);
        return null;
      }
      if (failures.blocked(`room:${ip}`)) return 'demasiadas_tentativas';
      if (!room) {
        failures.hit(`room:${ip}`);
        return 'sala_inexistente';
      }
      enterRoom(room);
      return null;
    }

    on(C2S.HELLO, (payload) => {
      const role = ROLES.includes(payload.role) ? payload.role : 'player';
      const refuse = (reason) => socket.emit(S2C.HELLO_ACK, { ok: false, role, reason });

      const refusal = openRoom(payload.room);
      if (refusal) return refuse(refusal);
      const { room } = socket.data;

      socket.data.isAdmin = false;
      if (role === 'admin') {
        if (failures.blocked(`pin:${ip}`)) return refuse('demasiadas_tentativas');
        if (String(payload.pin || '') !== room.adminPin) {
          if (payload.pin) failures.hit(`pin:${ip}`);
          return refuse('pin_errado');
        }
        socket.data.isAdmin = true;
      }
      socket.data.role = role;

      // retomar sessão de jogador com a credencial guardada no telemóvel
      if (role === 'player' && room.game.state.canResume(payload.teamId, payload.token)) {
        room.game.handleJoin({ teamId: payload.teamId, token: payload.token }, socket);
      }

      socket.emit(S2C.HELLO_ACK, { ok: true, role, room: room.code });
      return room.game.syncSocket(socket);
    });

    // relógio: o cliente mede ida-e-volta para acertar os countdowns
    on(C2S.TIME, (_payload, ack) => {
      if (typeof ack === 'function') ack(Date.now());
    });

    onGame(C2S.REQUEST_SYNC, (_payload, game) => game.syncSocket(socket));

    registerPlayerHandlers(socket, { on, onGame, openRoom });
    registerAdminHandlers(socket, { onGame });
    registerDisplayHandlers(socket, { onGame });

    socket.on('disconnect', () => {
      if (socket.data.room) socket.data.room.game.handleDisconnect(socket.id);
    });

    // modo festa: só há uma sala — quem liga já está nela
    if (rooms.partyRoom) enterRoom(rooms.partyRoom);
  });
}

module.exports = setupSockets;
