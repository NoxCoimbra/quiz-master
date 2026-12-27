import { memo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { smooth } from './rounds/shared';

// Enquanto sai de cena, uma peça mostra o que tinha: o estado novo já é de outra fase.
const Held = memo(({ children }) => children, (_, next) => next.held);

// Peça de cenário que entra e sai (desce da teia, sobe do chão…) em vez de
// aparecer. `from` = deslocamento quando está fora do plano.
export function SetPiece({ open, from = [0, 7, 0], seconds = 0.8, reducedMotion, children }) {
  const group = useRef(null);
  const travel = useRef(0);
  const [used, setUsed] = useState(open);
  if (open && !used) setUsed(true);

  useFrame((_, delta) => {
    if (!group.current) return;
    const step = reducedMotion ? 1 : Math.min(delta, 0.2) / seconds;
    travel.current = Math.min(1, Math.max(0, travel.current + (open ? step : -step)));
    const out = 1 - smooth(travel.current);
    group.current.position.set(from[0] * out, from[1] * out, from[2] * out);
    group.current.visible = travel.current > 0;
  });

  if (!used) return null;
  return (
    <group ref={group} visible={false}>
      <Held held={!open}>{children}</Held>
    </group>
  );
}
