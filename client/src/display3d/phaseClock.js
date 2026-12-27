import { serverNow, useStore } from '../state/store';

// Relógio das animações: milissegundos dentro da fase atual, pela hora do
// servidor. Para com o jogo em pausa e retoma do mesmo ponto — nada salta —, e
// um sync a meio da fase não o faz voltar ao princípio.
const clock = { phaseId: null, start: 0, pausedAt: null, pausedMs: 0, heldDeadline: null };

function follow({ round, game }) {
  if (round?.phaseId !== clock.phaseId) {
    Object.assign(clock, { phaseId: round?.phaseId, start: round?.serverTime || serverNow(), pausedMs: 0, heldDeadline: null });
    if (clock.pausedAt) clock.pausedAt = serverNow();
  }
  const paused = !!game?.paused;
  if (paused && !clock.pausedAt) {
    clock.pausedAt = serverNow();
    clock.heldDeadline = round?.deadline ?? null;
  } else if (!paused && clock.pausedAt) {
    clock.pausedMs += serverNow() - clock.pausedAt;
    clock.pausedAt = null;
  }
}
follow(useStore.getState());
useStore.subscribe(follow);

export function phaseElapsedMs(round) {
  if (!round) return 0;
  const now = clock.pausedAt ?? serverNow();
  if (round.deadline && round.durationMs) {
    // ao retomar o servidor manda um prazo novo; até lá desconta-se a pausa ao antigo
    const stale = !clock.pausedAt && round.deadline === clock.heldDeadline ? clock.pausedMs : 0;
    return Math.max(0, round.durationMs - (round.deadline - now) - stale);
  }
  const start = round.phaseId === clock.phaseId ? clock.start : round.serverTime || now;
  return Math.max(0, now - start - (round.phaseId === clock.phaseId ? clock.pausedMs : 0));
}
