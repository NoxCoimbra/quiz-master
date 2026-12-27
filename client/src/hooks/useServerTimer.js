import { useEffect, useState } from 'react';
import { useStore } from '../state/store';

// Countdown a partir de um deadline absoluto do servidor, corrigido pelo
// clockOffset. rAF só quando há deadline; devolve segundos restantes (float).
export function useServerTimer(deadline) {
  const [remainingMs, setRemainingMs] = useState(0);

  useEffect(() => {
    if (!deadline) return undefined;
    let raf;
    const tick = () => {
      // em pausa o relógio fica onde estava; ao retomar vem um deadline novo
      if (useStore.getState().game?.paused) {
        raf = requestAnimationFrame(tick);
        return;
      }
      const offset = useStore.getState().clockOffset;
      const remaining = deadline - (Date.now() + offset);
      setRemainingMs(Math.max(0, remaining));
      if (remaining > 0) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [deadline]);

  return remainingMs;
}
