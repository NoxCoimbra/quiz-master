import { socket } from '../net/socket';
import { S2C, Phase } from '../net/protocol';
import { useStore } from './store';
import { loadIdentity, saveIdentity, clearIdentity, saveLastProfile } from './identity';

// ÚNICO sítio com socket.on: cada evento do servidor vira uma escrita na store.

const set = useStore.setState;
const get = useStore.getState;

let cueSeq = 0;

// Esta equipa deixou de ser nossa. joinResult também: senão o Join via o "ok"
// antigo e saltava logo de volta para /play.
const dropIdentity = () => set({ identity: null, you: null, joinResult: null });

const profilesChanged = () => set({ profilesVersion: get().profilesVersion + 1 });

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
    const { round } = snapshot;
    const eliminated = round?.roundType === 'finalCountdown' ? round.eliminated : null;
    set({
      clockOffset: snapshot.serverTime - Date.now(),
      game: snapshot.game,
      teams: snapshot.teams,
      round,
      you: snapshot.you,
      hostTeamId: snapshot.game?.hostTeamId ?? null,
      catalog: snapshot.catalog || get().catalog,
      show: snapshot.show || null,
      showPresets: snapshot.showPresets || get().showPresets,
      themes: snapshot.themes || get().themes,
      gameResult: snapshot.game?.result || null,
      // o que se acumula por eventos e se perdeu enquanto estivemos desligados
      answeredTeamIds: round?.answeredTeamIds || [],
      lastQuestion: round?.lastQuestion || null,
      buzzQueue: round?.phaseData?.queueState || null,
      reflexFlash: null, // o par atual vem no phaseData
      wheelTaps: null,
      reflexResult: null,
      drain: eliminated ? { scores: {}, frozen: [], ...get().drain, eliminatedAll: eliminated } : null,
    });
    // identidade morta (servidor não a reconhece): limpa para voltar ao Join.
    // Só como jogador — a TV e o admin nunca têm equipa, e abri-los no mesmo
    // browser não pode expulsar o jogador.
    if (snapshot.role === 'player' && get().identity && snapshot.you === null) {
      clearIdentity();
      dropIdentity();
    }
  });

  socket.on(S2C.JOINED, (payload) => {
    set({ joinResult: payload });
    if (payload.ok) {
      const identity = { teamId: payload.teamId, name: payload.team?.name };
      saveIdentity(identity);
      if (payload.team?.profileId) saveLastProfile(payload.team.profileId);
      set({ identity });
    }
  });

  socket.on(S2C.PROFILE_SAVED, (payload) => {
    set({ profileSaved: payload });
    if (payload.ok) saveLastProfile(payload.profileId);
  });
  socket.on(S2C.PROFILES_CHANGED, profilesChanged);

  socket.on(S2C.SESSION_REPLACED, () => {
    // outro separador/telemóvel assumiu esta equipa (ou fomos expulsos). Não se
    // apaga o localStorage: pode ser o MESMO browser e a identidade é do outro.
    dropIdentity();
  });

  socket.on(S2C.SHOW, ({ show }) => set({ show }));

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
      answeredTeamIds: [],
      buzzQueue: payload.phaseData?.queueState || null,
      dartTarget: null, // novo alvo chega por dart:target
      inputRejected: null,
      wheelTaps: null, // a contagem inicial vem no phaseData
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
      const deciding = payload.phase === Phase.DECISION && !payload.phaseData?.done; // O Cofre: sair ou ficar
      const voting = payload.phase === Phase.VOTE && !payload.phaseData?.done;
      if (payload.phase === Phase.QUESTION || payload.phase === Phase.STAKE_PICK || deciding || voting) {
        next.you = { ...prev.you, answered: false, answer: null };
      }
    }
    // guarda a última pergunta vista — o REVEAL não a transporta
    if (payload.phaseData?.question) {
      next.lastQuestion = payload.phaseData.question;
    }
    set(next);
  });

  socket.on(S2C.ANSWERED, ({ teamId }) => {
    const prev = get().answeredTeamIds;
    if (!prev.includes(teamId)) set({ answeredTeamIds: [...prev, teamId] });
  });

  socket.on(S2C.ANSWER_ACK, (ack) => {
    // ack de uma resposta à fase anterior: não pode bloquear a pergunta nova
    if (ack.phaseId && ack.phaseId !== get().round?.phaseId) return;
    if (ack.accepted) {
      const you = get().you;
      if (you) set({ you: { ...you, answered: true } });
    } else {
      set({ inputRejected: { reason: ack.reason, phaseId: ack.phaseId } });
    }
  });

  socket.on(S2C.SCORE, (payload) => {
    // atualiza o saldo da equipa em vivo + deixa um cue transiente para animações
    const teams = get().teams.map((t) =>
      t.teamId === payload.teamId ? { ...t, score: payload.balance } : t
    );
    set({ teams, lastScoreCue: { seq: ++cueSeq, ...payload } });
  });

  socket.on(S2C.ROUND_ENDED, ({ summary }) => {
    set({ lastRoundSummary: summary, round: null });
    profilesChanged();
  });

  socket.on(S2C.GAME_ENDED, (result) => {
    set({ gameResult: result, round: null });
    profilesChanged();
  });

  socket.on(S2C.GAME_RESET, () => {
    clearIdentity();
    dropIdentity();
    set({ round: null, lastRoundSummary: null, gameResult: null, profileSaved: null });
    profilesChanged();
  });

  socket.on(S2C.GAME_PAUSED, ({ paused, pausedBy, pausedAt }) => {
    const game = get().game;
    if (game) set({ game: { ...game, paused, pausedBy, pausedAt } });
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
  socket.on(S2C.WHEEL_TAPS, ({ taps }) => set({ wheelTaps: taps }));
  socket.on(S2C.BATOTEIRO_SECRET, (payload) => set({ batoteiroSecret: payload }));
  socket.on(S2C.MENTIRA_OWN, (payload) => set({ mentiraOwn: payload }));
  socket.on(S2C.INTERPRETE_SECRET, (payload) => set({ interpreteSecret: payload }));

  // O socket abre no import de net/socket.js e o boot() ainda espera por outros
  // chunks: se já ligou antes de chegarmos aqui, o 'connect' passou sem listener.
  if (socket.connected) set({ connection: 'online' });
}
