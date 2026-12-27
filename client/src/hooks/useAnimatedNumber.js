import { useEffect, useRef, useState } from 'react';

// Anima o número mostrado até ao valor alvo (contagem de pontos). Interrompido a
// meio (alvo ou duração novos), continua do número que estava à vista.
export function useAnimatedNumber(target, { durationMs = 600 } = {}) {
  const [display, setDisplay] = useState(target);
  const shown = useRef(target);

  useEffect(() => {
    const from = shown.current;
    if (from === target) return undefined;
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : durationMs;
    let raf;
    const start = performance.now();
    const step = (now) => {
      const t = duration > 0 ? Math.min(1, (now - start) / duration) : 1;
      shown.current = Math.round(from + (target - from) * (1 - (1 - t) ** 3));
      setDisplay(shown.current);
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [target, durationMs]);

  return display;
}
