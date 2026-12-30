import { create } from 'zustand';

// Store única. Escrita FORA do React por bindSocket.js (sem closures obsoletas);
// leitura por seletores. O cliente é um renderer do estado do servidor.
export const useStore = create(() => ({
  connection: 'connecting', // connecting | online | reconnecting
  clockOffset: 0, // serverTime - Date.now()
  helloAck: null, // { ok, role, reason? }
  identity: null, // { teamId, name }
  joinResult: null, // último player:joined { ok, code?, teamId? }

  game: null, // { phase, playMode, remoteAvailable, paused, pausedBy, pausedAt, maxTeams, playedRounds, result, hostTeamId, presenterLook }
  teams: [],
  hostTeamId: null, // equipa anfitriã (conduz o jogo sem página de admin)
  round: null, // { roundType, phase, phaseId, phaseData, deadline, startedAt, serverTime, questionNumber, totalQuestions }
  you: null, // { teamId, answered, answer, eligible, ... }
  catalog: [],
  show: null, // modo espetáculo (null = manual): { running, status, preset, playlist, index, next, autoAdvance }
  showPresets: [], // [{ id, name, minutes, rounds: [{ type, name }] }]
  themes: [], // [{type, category, count, enabled}] — só para o admin
  profilesVersion: 0, // sobe quando perfis ou recordes mudam: quem os mostra recarrega
  profileSaved: null, // último profile:saved { ok, code?, profileId? }
  lastRoundSummary: null,
  gameResult: null,

  answeredTeamIds: [],
  lastQuestion: null,
  lastScoreCue: null, // { seq, teamId, delta, reason, balance }
  lastError: null,

  // extras por ronda (M3+): fila de buzz, drenagem, reflexo, dardo...
  buzzQueue: null,
  drain: null,
  reflexFlash: null,
  reflexResult: null,
  wheelTaps: null, // { teamId: n } — corrida de toques da Roleta, ao vivo
  dartTarget: null, // teamId onde o alvo está agora
  batoteiroSecret: null, // { questionId, correct } — só chega ao telemóvel do batoteiro
  mentiraOwn: null, // { questionId, optionId } — a opção que esta equipa escreveu
  inputRejected: null, // { reason, phaseId } — última resposta recusada nesta fase
  interpreteSecret: null, // { questionId, correctText, forbidden } — só ao descritor
}));

// ── seletores ─────────────────────────────────────────────────────────
export const useConnection = () => useStore((s) => s.connection);
export const useGame = () => useStore((s) => s.game);
export const useTeams = () => useStore((s) => s.teams);
export const useRound = () => useStore((s) => s.round);
export const useYou = () => useStore((s) => s.you);
export const useCatalog = () => useStore((s) => s.catalog);
export const useShow = () => useStore((s) => s.show);

export const useMyTeam = () =>
  useStore((s) => {
    const teamId = s.identity?.teamId;
    return teamId ? s.teams.find((t) => t.teamId === teamId) || null : null;
  });

export const useIsHost = () =>
  useStore((s) => !!s.identity?.teamId && s.hostTeamId === s.identity.teamId);

// Tempo do servidor "agora" (para countdowns)
export const serverNow = () => Date.now() + useStore.getState().clockOffset;
