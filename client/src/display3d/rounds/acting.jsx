/* eslint-disable react-refresh/only-export-components */
import { useEffect, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils } from 'three';
import { serverNow } from '../../state/store';
import { useReducedMotion } from '../useReducedMotion';
import { Figure, NameTag } from './shared';

// Encenação partilhada pelos palcos do Batoteiro, das Palavras Proibidas e da
// Cadeia: tempo desde um instante do servidor, marcas de tempo para React e um
// grupo que anda até ao seu lugar.

// ms desde `at` (instante do servidor vindo no phaseData, ex: revealAt). Sem
// instante devolve Infinity: mostra-se o estado final, nunca uma animação a meio.
export const msSince = (at) => (at ? Math.max(0, serverNow() - at) : Infinity);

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

// Leva os filhos até `target`, aos saltinhos. Em queda (`drop`) acelera em vez de deslizar.
export function Mover({ target, rotationY = 0, drop = false, reducedMotion, children }) {
  const group = useRef(null);
  const now = useRef(null);
  useFrame(({ clock }, rawDelta) => {
    if (!group.current) return;
    const delta = Math.min(rawDelta, 0.1);
    now.current ??= { x: target[0], y: target[1], z: target[2], r: rotationY, vy: 0 };
    const p = now.current;
    const k = reducedMotion ? 1 : 1 - Math.exp(-4.5 * delta);
    p.x = MathUtils.lerp(p.x, target[0], k);
    p.z = MathUtils.lerp(p.z, target[2], k);
    p.r = MathUtils.lerp(p.r, rotationY, k);
    if (drop && p.y > target[1] && !reducedMotion) {
      p.vy -= 14 * delta;
      p.y = Math.max(target[1], p.y + p.vy * delta);
    } else {
      p.vy = 0;
      p.y = MathUtils.lerp(p.y, target[1], k);
    }
    const walking = Math.hypot(target[0] - p.x, target[2] - p.z) > 0.12 && !reducedMotion;
    group.current.position.set(p.x, p.y + (walking ? Math.abs(Math.sin(clock.elapsedTime * 11)) * 0.1 : 0), p.z);
    group.current.rotation.y = p.r;
  });
  return <group ref={group} position={target}>{children}</group>;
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
