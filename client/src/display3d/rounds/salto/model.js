import { useEffect, useState } from 'react';
import { stageNow } from '../../../state/stageClock';

// Relógio do reveal d'O Salto para React (sem three: também vai no bundle dos telemóveis).
export * from './timeline';

// Fração do reveal já passada. Sem revealAt (não devia acontecer) mostra o fim.
export function revealProgress(round) {
  const data = round?.phaseData;
  if (!data?.revealAt || !data.revealMs) return 1;
  return Math.min(1, Math.max(0, (stageNow() - data.revealAt) / data.revealMs));
}

// Passo atual do reveal para as camadas DOM: quantos limiares já passaram.
// Só re-renderiza quando o passo muda.
export function useRevealStep(round, thresholds) {
  const key = thresholds.join(',');
  const passed = () => thresholds.filter((at) => revealProgress(round) >= at).length;
  const [step, setStep] = useState(passed);

  useEffect(() => {
    const marks = key.split(',').map(Number);
    let raf;
    const tick = () => {
      const u = revealProgress(round);
      const now = marks.filter((at) => u >= at).length;
      setStep(now);
      if (now < marks.length) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [key, round]);

  return step;
}
