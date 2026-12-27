import { useEffect, useRef, useState } from 'react';

// Anima o número mostrado até ao valor alvo (contagem de pontos).
export function useAnimatedNumber(target, { durationMs = 600 } = {}) {
  const [display, setDisplay] = useState(target);
  const fromRef = useRef(target);

  useEffect(() => {
    const from = fromRef.current;
    if (from === target) return undefined;
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : durationMs;
    let raf;
    const start = performance.now();
    const step = (now) => {
      const t = duration > 0 ? Math.min(1, (now - start) / duration) : 1;
      const eased = 1 - (1 - t) ** 3;
      const value = Math.round(from + (target - from) * eased);
      setDisplay(value);
      if (t < 1) {
        raf = requestAnimationFrame(step);
      } else {
        fromRef.current = target;
      }
    };
    raf = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(raf);
      fromRef.current = target;
    };
  }, [target, durationMs]);

  return display;
}
