const { C2S } = require('../core/protocol');

const DISPLAY_EVENTS = ['mediaEnded', 'wheelDone'];

function registerDisplayHandlers(socket, { onGame }) {
  onGame(C2S.DISPLAY_EVENT, (payload, game) => {
    if (socket.data.role !== 'display') return;
    if (!DISPLAY_EVENTS.includes(payload.name)) return;
    game.handleDisplayEvent(payload.name, payload.payload);
  });
}

module.exports = registerDisplayHandlers;
