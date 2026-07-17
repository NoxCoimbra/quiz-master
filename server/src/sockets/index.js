const { C2S, S2C } = require('../core/protocol');
const registerPlayerHandlers = require('./playerSocket');
const registerAdminHandlers = require('./adminSocket');
const registerDisplayHandlers = require('./displaySocket');

const ROLES = ['player', 'display', 'admin'];

function setupSockets(io, game, { adminPin }) {
  io.on('connection', (socket) => {
    socket.data.role = 'player';
    socket.data.isAdmin = false;

    socket.on(C2S.HELLO, (payload = {}) => {
      const role = ROLES.includes(payload.role) ? payload.role : 'player';

      if (role === 'admin') {
        if (String(payload.pin || '') !== String(adminPin)) {
          socket.emit(S2C.HELLO_ACK, { ok: false, role, reason: 'pin_errado' });
          return;
        }
        socket.data.isAdmin = true;
      }

      socket.data.role = role;
      socket.join(role === 'player' ? 'players' : role);

      // retomar sessão de jogador por teamId guardado no telemóvel
      if (role === 'player' && payload.teamId && game.state.getTeam(payload.teamId)) {
        game.handleJoin({ teamId: payload.teamId }, socket);
      }

      socket.emit(S2C.HELLO_ACK, { ok: true, role });
      game.syncSocket(socket);
    });

    socket.on(C2S.REQUEST_SYNC, () => game.syncSocket(socket));

    registerPlayerHandlers(socket, game);
    registerAdminHandlers(socket, game);
    registerDisplayHandlers(socket, game);

    socket.on('disconnect', () => {
      game.handleDisconnect(socket.id);
    });
  });
}

module.exports = setupSockets;
