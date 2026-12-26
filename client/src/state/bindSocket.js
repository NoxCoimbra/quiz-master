import { socket } from '../net/socket';
import { S2C, Phase } from '../net/protocol';
import { useStore } from './store';
import { loadIdentity, saveIdentity, clearIdentity } from './identity';

// ÚNICO sítio com socket.on: cada evento do servidor vira uma escrita na store.

const set = useStore.setState;
const get = useStore.getState;

let cueSeq = 0;

export function bindSocket() {
  set({ identity: loadIdentity() });

  socket.on('connect', () => {
    set({ connection: 'online' });
    // cada página re-anuncia o papel no seu efeito (hello) — ver useHello
  });

  socket.on('disconnect', () => set({ connection: 'reconnecting' }));
  socket.io.on('reconnect_attempt', () => set({ connection: 'reconnecting' }));

  socket.on(S2C.HELLO_ACK, (payload) => set({ helloAck: payload }));

  socket.on(S2C.SYNC, (snapshot) => {
    set({
      clockOffset: snapshot.serverTime - Date.now(),
      game: snapshot.game,
      teams: snapshot.teams,
      round: snapshot.round,
      you: snapshot.you,
      hostTeamId: snapshot.game?.hostTeamId ?? null,
      catalog: snapshot.catalog || get().catalog,
      themes: snapshot.themes || get().themes,
      gameResult: snapshot.game?.result || null,
      answeredCount: 0,
      eligibleCount: 0,
    });
    // identidade morta (servidor não conhece o teamId): limpa para voltar ao Join
    const identity = get().identity;
    if (identity && snapshot.you === null) {
      clearIdentity();
      set({ identity: null });
    }
  });

  socket.on(S2C.JOINED, (payload) => {
    set({ joinResult: payload });
    if (payload.ok) {
      const identity = { teamId: payload.teamId, name: payload.team?.name };
      saveIdentity(identity);
      set({ identity });
    }
  });

  socket.on(S2C.SESSION_REPLACED, () => {
    // outro telemóvel assumiu esta equipa — este deixa de controlar
    set({ you: null });
  });

  socket.on(S2C.TEAMS, ({ teams, hostTeamId }) =>
    set(hostTeamId !== undefined ? { teams, hostTeamId } : { teams })
  );

  socket.on(S2C.ROUND_STARTED, () => {
    set({ lastRoundSummary: null, gameResult: null, drain: null, buzzQueue: null, reflexFlash: null, reflexResult: null });
  });

  socket.on(S2C.PHASE, (payload) => {
    const prev = get();
    const next = {
      round: payload,
      clockOffset: payload.serverTime - Date.now(),
      answeredCount: 0,
      eligibleCount: 0,
      answeredTeamIds: [],
      buzzQueue: payload.phaseData?.queueState || null,
      dartTarget: null, // novo alvo chega por dart:target
    };
    // Os segredos (batoteiro/intérprete) só se limpam quando ARRANCA uma pergunta
    // nova — o evento privado chega logo a seguir a este PHASE. Se limpássemos em
    // todas as fases, o telemóvel esquecia-se de que era o batoteiro na votação.
    if (payload.phase === Phase.QUESTION) {
      next.batoteiroSecret = null;
      next.interpreteSecret = null;
    }
    // nova pergunta/fase de escolha: limpa o estado pessoal de resposta
    if (prev.you) {
      if (payload.phase === Phase.QUESTION || payload.phase === Phase.STAKE_PICK) {
        next.you = { ...prev.you, answered: false, answer: null };
      }
    }
    // guarda a última pergunta vista — o REVEAL não a transporta
    if (payload.phaseData?.question) {
      next.lastQuestion = payload.phaseData.question;
    }
    set(next);
  });

  socket.on(S2C.ANSWERED, ({ teamId, answeredCount, eligibleCount }) => {
    const prev = get().answeredTeamIds;
    set({
      answeredCount,
      eligibleCount,
      answeredTeamIds: prev.includes(teamId) ? prev : [...prev, teamId],
    });
  });

  socket.on(S2C.ANSWER_ACK, (ack) => {
    // retry (roleta "Duas chances"): a 1.ª errada foi perdoada — NÃO fica respondido
    if (ack.retry) {
      set({ answerRetryCue: { seq: ++cueSeq } });
      return;
    }
    if (ack.accepted) {
      const you = get().you;
      if (you) set({ you: { ...you, answered: true } });
    }
  });

  socket.on(S2C.SCORE, (payload) => {
    // atualiza o saldo da equipa em vivo + deixa um cue transiente para animações
    const teams = get().teams.map((t) =>
      t.teamId === payload.teamId ? { ...t, score: payload.balance } : t
    );
    set({ teams, lastScoreCue: { seq: ++cueSeq, ...payload } });
  });

  socket.on(S2C.ROUND_ENDED, ({ summary }) => set({ lastRoundSummary: summary, round: null }));

  socket.on(S2C.GAME_ENDED, (result) => set({ gameResult: result, round: null }));

  socket.on(S2C.GAME_RESET, () => {
    clearIdentity();
    set({ identity: null, you: null, round: null, lastRoundSummary: null, gameResult: null });
  });

  socket.on(S2C.GAME_PAUSED, ({ paused }) => {
    const game = get().game;
    if (game) set({ game: { ...game, paused } });
  });

  socket.on(S2C.ERROR, (err) => set({ lastError: { ...err, at: Date.now() } }));

  // ── extras por ronda ──────────────────────────────────────────────
  socket.on(S2C.BUZZ_QUEUE, (payload) => set({ buzzQueue: payload }));
  socket.on(S2C.DRAIN_TICK, (payload) => {
    // atualiza scores das torres em vivo + acumula eliminados
    const prev = get();
    const teams = prev.teams.map((t) =>
      payload.scores[t.teamId] !== undefined ? { ...t, score: payload.scores[t.teamId] } : t
    );
    const eliminatedSet = new Set([...(prev.drain?.eliminatedAll || []), ...(payload.eliminated || [])]);
    set({ teams, drain: { scores: payload.scores, eliminatedAll: [...eliminatedSet], frozen: payload.frozen || [] } });
  });
  socket.on(S2C.REFLEX_FLASH, (payload) => set({ reflexFlash: payload, reflexResult: null }));
  socket.on(S2C.REFLEX_RESULT, (payload) => set({ reflexResult: payload }));
  socket.on(S2C.DART_TARGET, ({ targetTeamId }) => set({ dartTarget: targetTeamId }));
  socket.on(S2C.BATOTEIRO_SECRET, (payload) => set({ batoteiroSecret: payload }));
  socket.on(S2C.INTERPRETE_SECRET, (payload) => set({ interpreteSecret: payload }));

  // O socket abre no import de net/socket.js e o boot() ainda espera por outros
  // chunks: se já ligou antes de chegarmos aqui, o 'connect' passou sem listener.
  if (socket.connected) set({ connection: 'online' });
}
