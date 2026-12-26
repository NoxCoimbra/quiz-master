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

function registerPlayerHandlers(socket, { on, onGame, openRoom }) {
  on(C2S.JOIN, (payload) => {
    // o join pode chegar antes do hello (enviado durante uma quebra de rede)
    const refusal = socket.data.room ? null : openRoom(payload.room);
    if (refusal) return socket.emit(S2C.JOINED, { ok: false, code: refusal });

    const { game } = socket.data.room;
    const result = game.handleJoin(
      { name: payload.name, teamId: payload.teamId, token: payload.token, avatar: payload.avatar },
      socket
    );
    if (!result.ok) return socket.emit(S2C.JOINED, { ok: false, code: result.code });

    const { team } = result;
    socket.data.role = 'player';
    // o token é a credencial da equipa: só sai aqui, só para este socket
    socket.emit(S2C.JOINED, {
      ok: true,
      teamId: team.teamId,
      token: team.token,
      resumed: result.resumed,
      team: { teamId: team.teamId, name: team.name, colorId: team.colorId, score: team.score },
    });
    return game.syncSocket(socket);
  });

  // Input de uma equipa: resolve socket → teamId e responde com ackEvent.
  // O ack devolve o phaseId do pedido para o cliente ignorar acks atrasados.
  function onTeamInput(event, ackEvent, handler) {
    onGame(event, (payload, game) => {
      const teamId = game.state.resolveSocket(socket.id);
      const result = teamId ? handler(payload, game, teamId) : { accepted: false, reason: 'sem_equipa' };
      socket.emit(ackEvent, { ...result, phaseId: payload.phaseId ?? null });
    });
  }

  onTeamInput(C2S.ANSWER, S2C.ANSWER_ACK, (payload, game, teamId) => {
    const value = sanitizeValue(payload.value);
    if (value === null) return { accepted: false, reason: 'valor_invalido' };
    return game.handleAnswer(teamId, value, payload.phaseId);
  });

  onGame(C2S.BUZZ, (payload, game) => {
    const teamId = game.state.resolveSocket(socket.id);
    if (teamId) game.handleBuzz(teamId, payload.phaseId);
  });

  onTeamInput(C2S.PICK, S2C.ANSWER_ACK, (payload, game, teamId) => {
    if (!PICK_KINDS.includes(payload.kind)) return { accepted: false, reason: 'valor_invalido' };
    return game.handlePick(teamId, { kind: payload.kind, value: payload.value }, payload.phaseId);
  });

  // anfitrião-jogador: conduz o jogo sem página de admin (a validação de quem
  // é anfitrião e do que pode fazer vive em game.handleHostAction)
  onTeamInput(C2S.HOST_ACTION, S2C.HOST_ACK, (payload, game, teamId) =>
    game.handleHostAction(teamId, payload.action, { roundType: payload.roundType, phaseId: payload.phaseId })
  );
}

module.exports = registerPlayerHandlers;
module.exports.PICK_KINDS = PICK_KINDS;
module.exports.sanitizeValue = sanitizeValue;
