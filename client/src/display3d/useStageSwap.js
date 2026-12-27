import { useCallback, useEffect, useState } from 'react';

const COVER_MS = 290; // a cortina atravessa o ecrã (ver show.css)
const GIVE_UP_MS = 6000; // nunca deixar a TV tapada por um recurso que não chega

// Troca de palco sem cortes nem frames pretos: enquanto a cortina entra, o
// palco antigo continua montado; troca-se atrás dela; e só se abre depois de o
// novo já ter sido desenhado (`onReady`, chamado por FrameGate).
//   shown    palco que o canvas deve desenhar agora
//   frozen   o canvas fica com as últimas props do palco antigo
//   curtain  'cover' | 'hold' | 'reveal'
export function useStageSwap(want) {
  const [stage, setStage] = useState({ name: want, take: 0 });
  const [readyTake, setReadyTake] = useState(-1);
  const leaving = want !== stage.name;

  useEffect(() => {
    if (!leaving) return undefined;
    const id = setTimeout(() => setStage((prev) => ({ name: want, take: prev.take + 1 })), COVER_MS);
    return () => clearTimeout(id);
  }, [leaving, want]);

  const onReady = useCallback((take) => setReadyTake((prev) => Math.max(prev, take)), []);
  useEffect(() => {
    const id = setTimeout(() => onReady(stage.take), GIVE_UP_MS);
    return () => clearTimeout(id);
  }, [stage.take, onReady]);

  const curtain = leaving ? 'cover' : readyTake >= stage.take ? 'reveal' : 'hold';
  return { shown: stage.name, take: stage.take, frozen: leaving, curtain, onReady };
}
