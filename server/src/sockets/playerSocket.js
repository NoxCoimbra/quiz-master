const { C2S, S2C } = require('../core/protocol');

// Tipos de 'pick' aceites. RONDAS NOVAS TÊM DE SE REGISTAR AQUI — senão o
// servidor rejeita silenciosamente ('valor_invalido') e a ronda parece partida
// sem dar erro nenhum (foi o que aconteceu ao voto do Batoteiro e à Cadeia).
// O teste sockets.contract.test.js cruza esta lista com os onPick das rondas.
const PICK_KINDS = ['category', 'victim', 'pass', 'stake', 'spin', 'vote', 'chain', 'chainStop'];

// Sanidade dos valores vindos da rede: índice 0-7, booleano, array de índices,
// ou o par {option, confidence} do Medidor de Confiança.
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
  // Medidor de Confiança: { option: 0-7, confidence: 0-100 }
  if (
    v && typeof v === 'object' && !Array.isArray(v) &&
    Number.isInteger(v.option) && v.option >= 0 && v.option <= 7 &&
    typeof v.confidence === 'number' && Number.isFinite(v.confidence)
  ) {
    return { option: v.option, confidence: Math.max(0, Math.min(100, Math.round(v.confidence))) };
  }
  return null;
}

function registerPlayerHandlers(socket, game) {
  socket.on(C2S.JOIN, (payload = {}) => {
    const result = game.handleJoin(
      { name: payload.name, teamId: payload.teamId, avatar: payload.avatar, character: payload.character },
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
    const kind = PICK_KINDS.includes(payload.kind) ? payload.kind : null;
    if (!kind) return socket.emit(S2C.ANSWER_ACK, { accepted: false, reason: 'valor_invalido' });
    socket.emit(S2C.ANSWER_ACK, game.handlePick(teamId, { kind, value: payload.value }));
  });

  // anfitrião-jogador: conduz o jogo sem página de admin (a validação de quem
  // é anfitrião e do que pode fazer vive em game.handleHostAction)
  socket.on(C2S.HOST_ACTION, (payload = {}) => {
    const teamId = game.state.resolveSocket(socket.id);
    if (!teamId) return socket.emit(S2C.HOST_ACK, { accepted: false, reason: 'sem_equipa' });
    const action = ['next', 'startRound'].includes(payload.action) ? payload.action : null;
    if (!action) return socket.emit(S2C.HOST_ACK, { accepted: false, reason: 'acao_invalida' });
    socket.emit(S2C.HOST_ACK, game.handleHostAction(teamId, action, { roundType: payload.roundType }));
  });
}

module.exports = registerPlayerHandlers;
module.exports.PICK_KINDS = PICK_KINDS;
module.exports.sanitizeValue = sanitizeValue;
