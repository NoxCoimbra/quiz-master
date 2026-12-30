import { useEffect } from 'react';
import { socket } from '../net/socket';
import { S2C, Phase } from '../net/protocol';
import { soundManager } from './SoundManager';
import { createHostBrain } from './hostBrain';
import { createPausableTimers } from './pausableTimers';
import { useStore, serverNow } from '../state/store';
import { baselineScores, readBaseline } from '../state/roundBaseline';
import { getLang } from '../i18n';

const BANTER_GAP_MS = 8000; // bocas (prio 1) só com este silêncio antes
const LOBBY_EVERY_MS = 40000;
const idOf = (line) => (typeof line === 'string' ? line : line.id);

// Dá voz ao apresentador: o hostBrain decide O QUE dizer, aqui decide-se SE cabe
// (prioridades, silêncios mínimos, falas atrasadas que perderam o sentido).
export function useHost() {
  useEffect(() => {
    if (getLang() !== 'pt') return undefined; // o guião só existe em português

    let speaking = 0; // prioridade da fala atual (0 = calado)
    let current = null; // identifica a fala atual (o fim das antigas não conta)
    let held = null; // { current, speaking } da fala parada pela pausa
    let quietSince = 0;
    let pending = null; // fala agendada: { cancel, keep }
    const timers = createPausableTimers();
    const lastSaid = new Map(); // id -> instante (para cooldown)

    const cancelPending = () => {
      pending?.cancel();
      pending = null;
    };
    const speak = (ids, { prio, cooldown = 0 }) => {
      if (!ids.length) return;
      const first = idOf(ids[0]);
      const now = Date.now();
      if (!soundManager.enabled || !soundManager.prefs.voice) return;
      if (useStore.getState().game?.paused && first !== 'pausa') return;
      if (cooldown && now - (lastSaid.get(first) || 0) < cooldown * 1000) return;
      // uma fala essencial (3) corta qualquer outra; as restantes esperam vez
      if (speaking && (prio < speaking || (prio === speaking && prio < 3))) return;
      if (prio === 1 && now - quietSince < BANTER_GAP_MS) return;
      lastSaid.set(first, now);
      const token = {};
      current = token;
      speaking = prio;
      soundManager.say(ids, {
        onEnd: () => {
          if (current !== token) return; // já há outra fala em curso
          speaking = 0;
          quietSince = Date.now();
        },
      });
    };
    const say = (ids, opts) => {
      // há uma fala a continuar ou um resultado por comentar
      if (ids[0] === 'retoma' && (speaking || pending)) return undefined;
      if (!opts.delay) return speak(ids, opts);
      cancelPending();
      pending = {
        keep: opts.keep,
        cancel: timers.set(() => {
          pending = null;
          if (!opts.unless?.()) speak(ids, opts);
        }, opts.delay),
      };
      return undefined;
    };
    const stop = () => {
      cancelPending();
      soundManager.stopVoice();
    };

    const hush = (ms, delay = 0) => (delay > 0 ? void timers.set(() => soundManager.hush(ms), delay) : soundManager.hush(ms));
    const brain = createHostBrain({ say, stop, hush, getState: useStore.getState, roundStart: (type) => baselineScores(readBaseline(), type) });
    // mudar de fase anula o que estava agendado para a anterior. `keep` protege
    // o que é agendado pelo evento que vem logo antes da fase (início, explosão).
    const dropStale = () => {
      soundManager.dropHeldVoice(); // avançaram de fase com o jogo em pausa
      if (pending?.keep) pending.keep = false;
      else cancelPending();
    };
    const onPaused = ({ paused }) => {
      if (paused) {
        timers.pause();
        if (!speaking) return;
        held = { current, speaking };
        speaking = 0;
        soundManager.holdVoice();
        return;
      }
      timers.resume();
      const resumed = soundManager.resumeVoice();
      speaking = 0;
      if (resumed && held) ({ current, speaking } = held);
      held = null;
    };
    const onReset = () => timers.resume(); // reiniciar em pausa não manda game:paused
    socket.on(S2C.GAME_PAUSED, onPaused);
    socket.on(S2C.GAME_RESET, onReset);
    socket.on(S2C.PHASE, dropStale);
    socket.on(S2C.ROUND_ENDED, stop);
    for (const [event, handler] of Object.entries(brain.handlers)) socket.on(event, handler);

    let warnedPhase = null;
    let lobbyAt = 0;
    const clock = setInterval(() => {
      const { round, game } = useStore.getState();
      if (game?.paused || !soundManager.enabled) return;
      if (game?.phase === 'lobby' && Date.now() - lobbyAt > LOBBY_EVERY_MS) {
        lobbyAt = Date.now();
        brain.onLobbyIdle();
      }
      if (round?.phase === Phase.QUESTION && round.deadline && warnedPhase !== round.phaseId) {
        const left = round.deadline - serverNow();
        if (left <= 5500 && left > 3000) {
          warnedPhase = round.phaseId;
          brain.onTimeAlmostUp(round);
        }
      }
    }, 250);

    return () => {
      clearInterval(clock);
      stop();
      socket.off(S2C.GAME_PAUSED, onPaused);
      socket.off(S2C.GAME_RESET, onReset);
      socket.off(S2C.PHASE, dropStale);
      socket.off(S2C.ROUND_ENDED, stop);
      for (const [event, handler] of Object.entries(brain.handlers)) socket.off(event, handler);
    };
  }, []);
}
