const { C2S, S2C } = require('../core/protocol');

function registerAdminHandlers(socket, { onGame }) {
  // Todos os admin:* exigem hello com PIN válido nesta ligação.
  function guarded(event, handler) {
    onGame(event, (payload, game) => {
      if (!socket.data.isAdmin) {
        socket.emit(S2C.ERROR, { code: 'nao_autorizado', message: 'PIN de admin necessário' });
        return;
      }
      handler(payload, game);
    });
  }

  guarded(C2S.ADMIN_START_ROUND, (payload, game) => {
    const result = game.startRound(payload.roundType, payload.options);
    if (!result.ok) socket.emit(S2C.ERROR, { code: result.code, message: `Não foi possível iniciar: ${result.code}` });
  });

  guarded(C2S.ADMIN_NEXT, (payload, game) => game.adminNext(payload.phaseId));
  guarded(C2S.ADMIN_REVEAL, (_payload, game) => game.adminReveal());
  guarded(C2S.ADMIN_SKIP_QUESTION, (_payload, game) => game.adminSkip());
  guarded(C2S.ADMIN_END_ROUND, (_payload, game) => game.adminEndRound());
  guarded(C2S.ADMIN_PAUSE, (_payload, game) => game.pause());
  guarded(C2S.ADMIN_RESUME, (_payload, game) => game.resume());

  guarded(C2S.ADMIN_ADJUST_SCORE, (payload, game) => {
    const delta = Number(payload.delta);
    if (!Number.isFinite(delta) || Math.abs(delta) > 1000) return;
    game.adjustScore(String(payload.teamId), delta);
  });

  guarded(C2S.ADMIN_REMOVE_TEAM, (payload, game) => game.removeTeam(String(payload.teamId)));
  guarded(C2S.ADMIN_RESET, (_payload, game) => game.resetGame());

  guarded(C2S.ADMIN_SET_CATEGORIES, (payload, game) => {
    const list = Array.isArray(payload.categories)
      ? payload.categories.filter((c) => typeof c === 'string').slice(0, 100)
      : null;
    game.setEnabledCategories(list);
  });
}

module.exports = registerAdminHandlers;
