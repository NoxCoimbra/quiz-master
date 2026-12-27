// Temporizadores que param com o jogo: na pausa guardam o tempo que faltava e
// ao retomar continuam daí. Usados por tudo o que espera por uma animação da TV.
export function createPausableTimers({ now = () => Date.now(), start = setTimeout, stop = clearTimeout } = {}) {
  const active = new Set();
  let paused = false;

  const run = (timer) => {
    timer.startedAt = now();
    timer.id = start(() => {
      active.delete(timer);
      timer.fn();
    }, timer.left);
  };

  return {
    set(fn, ms) {
      const timer = { fn, left: ms, startedAt: 0, id: null };
      active.add(timer);
      if (!paused) run(timer);
      return () => {
        stop(timer.id);
        active.delete(timer);
      };
    },
    clear() {
      active.forEach((timer) => stop(timer.id));
      active.clear();
    },
    pause() {
      if (paused) return;
      paused = true;
      active.forEach((timer) => {
        stop(timer.id);
        timer.left = Math.max(0, timer.left - (now() - timer.startedAt));
      });
    },
    resume() {
      if (!paused) return;
      paused = false;
      active.forEach(run);
    },
  };
}
