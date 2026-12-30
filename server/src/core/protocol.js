// Contrato de eventos socket.io — referência única do protocolo.
// O cliente espelha estes nomes em client/src/net/protocol.js.

module.exports = {
  // cliente -> servidor
  // answer/buzz/pick/next levam phaseId (o da round:phase a que reagem): se a
  // fase já mudou, o servidor recusa em vez de os aplicar à fase seguinte.
  C2S: {
    HELLO: 'client:hello', // { role: 'player'|'display'|'admin', pin?, teamId? }
    REQUEST_SYNC: 'client:requestSync',
    JOIN: 'player:join', // { name, avatar? (data URL), character? (receita completa), soundId?, profileId? | saveProfile? }
    ANSWER: 'player:answer', // { value: number | boolean | number[] }
    BUZZ: 'player:buzz',
    PICK: 'player:pick', // { kind: 'category'|'victim'|'pass'|'stake'|'spin'|'vote'|'challenge'|'bet'|'taps'|'dare'|'lie' (texto), value }
    SAVE_PROFILE: 'player:saveProfile', // convidado guarda a equipa como perfil
    SET_SOUND: 'player:setSound', // { soundId } — só no lobby; a resposta é teams:update (som ocupado: fica o que tinha)
    HOST_ACTION: 'player:hostAction', // { action: 'next'|'startRound'|'setPlayMode'|(as de admin:show), … } — só o anfitrião
    PAUSE: 'player:pause', // { paused: bool } — qualquer equipa nos modos show/remote; em hosted só o anfitrião. Resposta: host:ack
    DISPLAY_EVENT: 'display:event', // { name: 'mediaEnded'|'wheelDone' }
    ADMIN_START_ROUND: 'admin:startRound', // { roundType }
    // modo espetáculo: action = 'startShow'|'playAgain'|'skipPhase'|'skipRound'|'stopShow'
    ADMIN_SHOW: 'admin:show', // { action, preset?, rounds? (preset 'custom'), phaseId? (skipPhase), index? (skipRound) }
    ADMIN_NEXT: 'admin:next', // { phaseId? }
    ADMIN_REVEAL: 'admin:reveal',
    ADMIN_SKIP_QUESTION: 'admin:skipQuestion',
    ADMIN_END_ROUND: 'admin:endRound',
    ADMIN_PAUSE: 'admin:pause',
    ADMIN_RESUME: 'admin:resume',
    ADMIN_ADJUST_SCORE: 'admin:adjustScore', // { teamId, delta }
    ADMIN_REMOVE_TEAM: 'admin:removeTeam', // { teamId }
    ADMIN_RESET: 'admin:resetGame',
    ADMIN_SET_PLAY_MODE: 'admin:setPlayMode', // { mode: 'show'|'hosted'|'remote' } — só no lobby
    ADMIN_SET_PRESENTER_LOOK: 'admin:setPresenterLook', // {look} — só no lobby
    ADMIN_RENAME_PROFILE: 'admin:renameProfile', // { profileId, name }
    ADMIN_DELETE_PROFILE: 'admin:deleteProfile', // { profileId }
    ADMIN_SET_CATEGORIES: 'admin:setCategories', // { categories: [nome] | null (=todas) }
  },

  // servidor -> cliente
  S2C: {
    HELLO_ACK: 'hello:ack', // { ok, role, reason? }
    SYNC: 'state:sync', // snapshot completo personalizado
    JOINED: 'player:joined', // { teamId, resumed, team }
    PROFILE_SAVED: 'profile:saved', // { ok, code?, profileId? } — resposta a player:saveProfile
    PROFILES_CHANGED: 'profiles:changed', // perfis criados/mudados: recarregar /api/profiles
    SESSION_REPLACED: 'session:replaced',
    SHOW: 'show:update', // { show } — o mesmo objeto que state:sync leva em `show` (ShowRunner.snapshot)
    TEAMS: 'teams:update', // { teams } (sem base64; avatarUrl; character = receita; soundId = shared/sounds/team.json)
    ROUND_STARTED: 'round:started', // { type, name, tagline, rules }
    PHASE: 'round:phase', // { roundType, phase, phaseId, phaseData, deadline, startedAt, serverTime, questionNumber, totalQuestions }
    ANSWERED: 'question:answered', // { teamId, answeredCount, eligibleCount }
    ANSWER_ACK: 'answer:ack', // { accepted, reason?, phaseId }
    HOST_ACK: 'host:ack', // { accepted, reason? } — resposta a player:hostAction e player:pause
    SCORE: 'score:applied', // { teamId, delta, reason, balance }
    ROUND_ENDED: 'round:ended', // { summary }
    GAME_ENDED: 'game:ended', // { finalLeaderboard, winner, winners, endedBy?, highlights } — winners > 1 = empate
    GAME_RESET: 'game:reset',
    GAME_PAUSED: 'game:paused', // { paused: bool, pausedBy: { teamId, name } | null (admin), pausedAt: ms | null }
    ERROR: 'error', // { code, message }
    // específicos de rondas
    BUZZ_QUEUE: 'buzz:queue', // { queue: [teamId], activeTeamId, deadline }
    STEAL_DONE: 'steal:done', // { thiefId, victimId, amount }
    BOMB_PASSED: 'bomb:passed', // { fromId, toId }
    BOMB_EXPLODED: 'bomb:exploded', // { holderId, penalty }
    WHEEL_SPIN: 'wheel:spin', // { effectId, targetTeamId }
    WHEEL_TAPS: 'wheel:taps', // { taps: { teamId: n } } — corrida de toques, ~6×/s
    REFLEX_FLASH: 'reflex:flash', // { left, right, flashNo, of, deadline }
    REFLEX_RESULT: 'reflex:result', // { isMatch, winnerId?, penalizedIds, points, at }
    DRAIN_TICK: 'drain:tick', // { scores: {teamId: n}, eliminated: [teamId] }
    DART_TARGET: 'dart:target', // { targetTeamId } — alvo atual a saltar
    DART_HIT: 'dart:hit', // { throwerTeamId, targetTeamId, livesLeft, eliminated, penalty }
    BATOTEIRO_SECRET: 'batoteiro:secret', // { questionId, correct } — SÓ para o socket do batoteiro
    MENTIRA_OWN: 'mentira:own', // { questionId, optionId } — SÓ para quem escreveu essa opção
    INTERPRETE_SECRET: 'interprete:secret', // { questionId, correctText, forbidden } — SÓ para o descritor
  },
};
