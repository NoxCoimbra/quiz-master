/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState } from 'react';
import { stageNow } from '../../state/stageClock';
import { useReducedMotion } from '../useReducedMotion';
import { Figure, NameTag } from './shared';

// Encenação partilhada pelos palcos do Batoteiro, das Palavras Proibidas e da
// Cadeia: tempo desde um instante do servidor e marcas de tempo para React. Quem
// desloca as personagens é o <Mover> de motion.jsx.

// ms desde `at` (instante do servidor vindo no phaseData, ex: revealAt). Sem
// instante devolve Infinity: mostra-se o estado final, nunca uma animação a meio.
export const msSince = (at) => (at ? Math.max(0, stageNow() - at) : Infinity);

// Quantas das marcas (ms crescentes) já passaram desde `at`. Só re-renderiza
// quando o número muda; com movimento reduzido salta logo para o fim.
export function useBeats(at, marks) {
  const reducedMotion = useReducedMotion();
  const key = marks.join(',');
  const count = () => marks.filter((mark) => msSince(at) >= mark).length;
  const [state, setState] = useState(() => ({ at, count: count() }));

  useEffect(() => {
    if (!at) return undefined;
    const limits = key.split(',').map(Number);
    let raf;
    const tick = () => {
      const now = limits.filter((mark) => msSince(at) >= mark).length;
      setState((prev) => (prev.at === at && prev.count === now ? prev : { at, count: now }));
      if (now < limits.length) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [at, key]);

  if (!at) return 0;
  if (reducedMotion) return marks.length;
  return state.at === at ? state.count : 0;
}

// Altura da etiqueta: por cima dos chapéus mais altos (chef, cowboy).
export const tagHeight = (scale) => 3.12 * scale;

// Personagem + etiqueta larga por cima do chapéu. Os cones de luz dos palcos usam
// renderOrder -1 para nunca lavarem o nome.
export function Actor({ team, scale, dimmed = false, mood }) {
  return (
    <group>
      <Figure team={team} mood={mood} dimmed={dimmed} scale={scale} tag={false} />
      <NameTag team={team} y={tagHeight(scale)} width={1.45} dimmed={dimmed} />
    </group>
  );
}
