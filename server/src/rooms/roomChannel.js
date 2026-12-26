// O "io" que cada Game recebe: a mesma superfície do socket.io que o Game usa
// (emit / to / sockets.sockets), mas confinada aos sockets de UMA sala. É isto
// que garante que nada de um jogo chega a outro — o Game não tem o io global.
function createRoomChannel(io, code) {
  const name = `room:${code}`;
  const memberIds = () => io.sockets.adapter.rooms.get(name) || new Set();

  return {
    name,
    emit: (event, payload) => io.to(name).emit(event, payload),
    to: (socketId) => io.to(socketId),
    get size() {
      return memberIds().size;
    },
    sockets: {
      get sockets() {
        const members = new Map();
        for (const id of memberIds()) {
          const socket = io.sockets.sockets.get(id);
          if (socket) members.set(id, socket);
        }
        return members;
      },
    },
  };
}

module.exports = { createRoomChannel };
