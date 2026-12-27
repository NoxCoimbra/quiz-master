const { C2S, S2C } = require('../core/protocol');

function registerAdminHandlers(socket, game, on) {
  // Todos os admin:* exigem hello com PIN válido nesta ligação.
  function guarded(event, handler) {
    on(event, (payload) => {
      if (!socket.data.isAdmin) {
        socket.emit(S2C.ERROR, { code: 'nao_autorizado', message: 'PIN de admin necessário' });
        return;
      }
      handler(payload);
    });
  }

  guarded(C2S.ADMIN_START_ROUND, (payload) => {
    const result = game.startRound(payload.roundType, payload.options);
    if (!result.ok) socket.emit(S2C.ERROR, { code: result.code, message: `Não foi possível iniciar: ${result.code}` });
  });

  guarded(C2S.ADMIN_SHOW, (payload) => {
    const result = game.showAction(payload.action, payload);
    if (!result.ok) socket.emit(S2C.ERROR, { code: result.code, message: `Modo espetáculo: ${result.code}` });
  });

  guarded(C2S.ADMIN_NEXT, (payload) => game.adminNext(payload.phaseId));
  guarded(C2S.ADMIN_REVEAL, () => game.adminReveal());
  guarded(C2S.ADMIN_SKIP_QUESTION, () => game.adminSkip());
  guarded(C2S.ADMIN_END_ROUND, () => game.adminEndRound());
  guarded(C2S.ADMIN_PAUSE, () => game.pause());
  guarded(C2S.ADMIN_RESUME, () => game.resume());

  guarded(C2S.ADMIN_ADJUST_SCORE, (payload) => {
    const delta = Number(payload.delta);
    if (!Number.isFinite(delta) || Math.abs(delta) > 1000) return;
    game.adjustScore(String(payload.teamId), delta);
  });

  guarded(C2S.ADMIN_REMOVE_TEAM, (payload) => game.removeTeam(String(payload.teamId)));
  guarded(C2S.ADMIN_RESET, () => game.resetGame());

  guarded(C2S.ADMIN_SET_PLAY_MODE, (payload) => {
    const result = game.setPlayMode(payload.mode);
    if (!result.ok) socket.emit(S2C.ERROR, { code: result.code, message: `Não foi possível mudar o modo: ${result.code}` });
  });

  guarded(C2S.ADMIN_SET_PRESENTER_LOOK, (payload) => {
    const result = game.setPresenterLook(payload?.look);
    if (!result.ok) socket.emit(S2C.ERROR, { code: result.code, message: `Não foi possível mudar o apresentador: ${result.code}` });
  });

  guarded(C2S.ADMIN_RENAME_PROFILE, (payload) => {
    const result = game.renameProfile(String(payload.profileId), payload.name);
    if (!result.ok) socket.emit(S2C.ERROR, { code: result.code, message: `Não foi possível mudar o nome: ${result.code}` });
  });
  guarded(C2S.ADMIN_DELETE_PROFILE, (payload) => game.deleteProfile(String(payload.profileId)));

  guarded(C2S.ADMIN_SET_CATEGORIES, (payload) => {
    const list = Array.isArray(payload.categories)
      ? payload.categories.filter((c) => typeof c === 'string').slice(0, 100)
      : null;
    game.setEnabledCategories(list);
  });
}

module.exports = registerAdminHandlers;
