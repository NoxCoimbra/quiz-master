const { C2S, S2C } = require('../core/protocol');

// Tipos de 'pick' aceites. RONDAS NOVAS TÊM DE SE REGISTAR AQUI — senão o
// servidor rejeita silenciosamente ('valor_invalido') e a ronda parece partida
// sem dar erro nenhum (foi o que aconteceu ao voto do Batoteiro e à Cadeia).
// O teste sockets.contract.test.js cruza esta lista com os onPick das rondas.
const PICK_KINDS = ['category', 'victim', 'pass', 'stake', 'spin', 'vote', 'chain', 'chainStop', 'challenge', 'bet', 'taps', 'dare', 'leave', 'lie'];

// Sanidade dos valores vindos da rede: índice 0-7, booleano, array de índices,
// ou o par {option, confidence} do Medidor de Confiança.
function sanitizeValue(v) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number' && Number.isInteger(v) && v >= 0 && v <= 7) return v;
  // O Salto: palpite numérico (a ronda limita-o ao intervalo da pergunta)
  if (typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= 1e9) return v;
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

function registerPlayerHandlers(socket, game, on) {
  // devolve o phaseId do pedido para o cliente ignorar acks de uma fase anterior
  const ack = (event, payload, result) => socket.emit(event, { ...result, phaseId: payload.phaseId ?? null });

  on(C2S.JOIN, (payload) => {
    const result = game.handleJoin(
      {
        name: payload.name,
        teamId: payload.teamId,
        avatar: payload.avatar,
        character: payload.character,
        soundId: payload.soundId,
        profileId: typeof payload.profileId === 'string' ? payload.profileId : null,
        saveProfile: payload.saveProfile === true,
      },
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
        profileId: result.team.profileId,
        score: result.team.score,
      },
    });
    game.syncSocket(socket);
  });

  on(C2S.SAVE_PROFILE, () => {
    const result = game.saveProfile(game.state.resolveSocket(socket.id));
    socket.emit(S2C.PROFILE_SAVED, { ok: result.ok, code: result.code, profileId: result.profileId });
  });

  on(C2S.SET_SOUND, (payload) => game.setTeamSound(game.state.resolveSocket(socket.id), payload.soundId));

  on(C2S.ANSWER, (payload) => {
    const teamId = game.state.resolveSocket(socket.id);
    if (!teamId) return ack(S2C.ANSWER_ACK, payload, { accepted: false, reason: 'sem_equipa' });
    const value = sanitizeValue(payload.value);
    if (value === null) return ack(S2C.ANSWER_ACK, payload, { accepted: false, reason: 'valor_invalido' });
    ack(S2C.ANSWER_ACK, payload, game.handleAnswer(teamId, value, payload.phaseId));
  });

  on(C2S.BUZZ, (payload) => {
    const teamId = game.state.resolveSocket(socket.id);
    if (!teamId) return;
    game.handleBuzz(teamId, payload.phaseId);
  });

  on(C2S.PICK, (payload) => {
    const teamId = game.state.resolveSocket(socket.id);
    if (!teamId) return ack(S2C.ANSWER_ACK, payload, { accepted: false, reason: 'sem_equipa' });
    const kind = PICK_KINDS.includes(payload.kind) ? payload.kind : null;
    if (!kind) return ack(S2C.ANSWER_ACK, payload, { accepted: false, reason: 'valor_invalido' });
    ack(S2C.ANSWER_ACK, payload, game.handlePick(teamId, { kind, value: payload.value }, payload.phaseId));
  });

  on(C2S.PAUSE, (payload) => {
    const teamId = game.state.resolveSocket(socket.id);
    if (!teamId) return ack(S2C.HOST_ACK, payload, { accepted: false, reason: 'sem_equipa' });
    if (typeof payload.paused !== 'boolean') return ack(S2C.HOST_ACK, payload, { accepted: false, reason: 'valor_invalido' });
    ack(S2C.HOST_ACK, payload, game.handlePause(teamId, payload.paused));
  });

  // anfitrião-jogador: conduz o jogo sem página de admin (a validação de quem
  // é anfitrião e do que pode fazer vive em game.handleHostAction)
  on(C2S.HOST_ACTION, (payload) => {
    const teamId = game.state.resolveSocket(socket.id);
    if (!teamId) return ack(S2C.HOST_ACK, payload, { accepted: false, reason: 'sem_equipa' });
    // uma ação desconhecida sai de lá como 'acao_invalida'
    ack(S2C.HOST_ACK, payload, game.handleHostAction(teamId, payload.action, payload));
  });
}

module.exports = registerPlayerHandlers;
module.exports.PICK_KINDS = PICK_KINDS;
module.exports.sanitizeValue = sanitizeValue;
