const { C2S, S2C } = require('../core/protocol');

// Sanidade dos valores vindos da rede: índice 0-7, booleano, ou array de índices.
function sanitizeValue(v) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 7) return v;
  if (
    Array.isArray(v) &&
    v.length <= 8 &&
    v.every((x) => Number.isInteger(x) && x >= 0 && x <= 7)
  ) {
    return v.slice();
  }
  return null;
}

function registerPlayerHandlers(socket, game) {
  socket.on(C2S.JOIN, (payload = {}) => {
    const result = game.handleJoin(
      { name: payload.name, teamId: payload.teamId, avatar: payload.avatar },
      socket
    );
    if (!result.ok) {
      socket.emit(S2C.JOINED, { ok: false, code: result.code });
      return;
    }
    socket.data.role = 'player';
    socket.join('players');
    socket.emit(S2C.JOINED, {
      ok: true,
      teamId: result.team.teamId,
      resumed: result.resumed,
      team: {
        teamId: result.team.teamId,
        name: result.team.name,
        colorId: result.team.colorId,
        score: result.team.score,
      },
    });
    game.syncSocket(socket);
  });

  socket.on(C2S.ANSWER, (payload = {}) => {
    const teamId = game.state.resolveSocket(socket.id);
    if (!teamId) return socket.emit(S2C.ANSWER_ACK, { accepted: false, reason: 'sem_equipa' });
    const value = sanitizeValue(payload.value);
    if (value === null) return socket.emit(S2C.ANSWER_ACK, { accepted: false, reason: 'valor_invalido' });
    socket.emit(S2C.ANSWER_ACK, game.handleAnswer(teamId, value));
  });

  socket.on(C2S.BUZZ, () => {
    const teamId = game.state.resolveSocket(socket.id);
    if (!teamId) return;
    game.handleBuzz(teamId);
  });

  socket.on(C2S.PICK, (payload = {}) => {
    const teamId = game.state.resolveSocket(socket.id);
    if (!teamId) return socket.emit(S2C.ANSWER_ACK, { accepted: false, reason: 'sem_equipa' });
    const kind = ['category', 'victim', 'pass', 'stake', 'spin'].includes(payload.kind)
      ? payload.kind
      : null;
    if (!kind) return socket.emit(S2C.ANSWER_ACK, { accepted: false, reason: 'valor_invalido' });
    socket.emit(S2C.ANSWER_ACK, game.handlePick(teamId, { kind, value: payload.value }));
  });
}

module.exports = registerPlayerHandlers;
