const { C2S } = require('../core/protocol');

const DISPLAY_EVENTS = ['mediaEnded', 'wheelDone'];

function registerDisplayHandlers(socket, game) {
  socket.on(C2S.DISPLAY_EVENT, (payload = {}) => {
    if (socket.data.role !== 'display') return;
    if (!DISPLAY_EVENTS.includes(payload.name)) return;
    game.handleDisplayEvent(payload.name, payload.payload);
  });
}

module.exports = registerDisplayHandlers;
