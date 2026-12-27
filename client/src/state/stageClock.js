import { serverNow, useStore } from './store';

// Relógio das animações da TV: a hora do servidor, parada enquanto o jogo está em
// pausa. Ao retomar, o servidor empurra para a frente os instantes das fases
// (startedAt, revealAt, …) e reenvia o estado: entre o aviso e esse reenvio
// continua-se parado, para nada dar um salto.
const RESYNC_MS = 250;
let hold = null; // { at, round, until }

// a fase é a mesma, mas os instantes dela já foram empurrados
const shifted = (before, after) =>
  !!before && !!after && before !== after && before.phaseId === after.phaseId && (after.startedAt || 0) > (before.startedAt || 0);

function frozenAt() {
  const { game, round } = useStore.getState();
  if (game?.paused) {
    // sem pausedAt (servidor antigo): o instante em que esta TV soube da pausa
    hold ??= { at: serverNow(), round, until: null };
    if (shifted(hold.round, round)) return null;
    hold.round = round;
    hold.until = null;
    hold.at = game.pausedAt ?? hold.at;
    return hold.at;
  }
  if (!hold) return null;
  hold.until ??= Date.now() + RESYNC_MS;
  if (round === hold.round && Date.now() < hold.until) return hold.at;
  hold = null;
  return null;
}

export const stageNow = () => frozenAt() ?? serverNow();
export const isStageFrozen = () => frozenAt() !== null;

// O relógio do Canvas também pára (elapsedTime quieto, delta 0): com ele param
// personagens, partículas, molas e câmara. Basta chamar uma vez por Canvas.
const patched = new WeakSet();
export function pauseWithGame(clock) {
  if (patched.has(clock)) return;
  patched.add(clock);
  const advance = clock.getDelta.bind(clock);
  clock.getDelta = () => {
    const { elapsedTime } = clock;
    const delta = advance();
    if (!isStageFrozen()) return delta;
    clock.elapsedTime = elapsedTime;
    return 0;
  };
}
