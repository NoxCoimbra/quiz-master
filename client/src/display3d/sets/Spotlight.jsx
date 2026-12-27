import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils } from 'three';
import { Beam } from '../rounds/effects';
import { phaseElapsedMs } from '../rounds/shared';
import { THEME } from '../theme';

// Foco que salta de equipa em equipa (sorteio, escolha da vítima) e acaba na
// certa. O passeio é encenação: quem é a certa vem sempre do servidor.
//   stops   posições [x, y, z] por onde pode passar
//   target  posição final, ou null enquanto se hesita
//   slowMs  instante da fase em que o sorteio para (abranda até lá)
export function Spotlight({ stops, target, round, slowMs = 0, reducedMotion }) {
  const group = useRef(null);
  useFrame((_, rawDelta) => {
    if (!group.current || !(target || stops.length)) return;
    let goal = target;
    if (!goal) {
      const ms = phaseElapsedMs(round);
      // hesitação: 2 saltos por segundo; sorteio: começa depressa e abranda
      const hop = Math.floor(slowMs ? Math.sqrt(Math.min(1, ms / slowMs)) * 9 : ms / 520);
      goal = stops[(hop * 3 + Math.floor(hop / stops.length)) % stops.length];
    }
    const k = reducedMotion ? 1 : 1 - Math.exp(-13 * Math.min(rawDelta, 0.2));
    const { position } = group.current;
    position.set(MathUtils.lerp(position.x, goal[0], k), MathUtils.lerp(position.y, goal[1], k), MathUtils.lerp(position.z, goal[2], k));
  });
  return (
    <group ref={group} position={target || stops[0]}>
      <Beam color={THEME.key} radius={0.95} height={13} opacity={0.36} />
    </group>
  );
}

// Tambor de circo onde sobe quem está em destaque.
export function Drum({ position, top }) {
  return (
    <group position={[position[0], 0, position[2]]}>
      <mesh position={[0, top / 2, 0]}>
        <cylinderGeometry args={[0.86, 0.98, top, 32]} />
        <meshStandardMaterial color={THEME.drum.side} roughness={0.5} />
      </mesh>
      {[0.05, top - 0.05].map((y) => (
        <mesh key={y} position={[0, y, 0]}>
          <cylinderGeometry args={[y < 0.1 ? 1.02 : 0.91, y < 0.1 ? 1.02 : 0.91, 0.08, 32]} />
          <meshStandardMaterial color={y < 0.1 ? THEME.drum.band : THEME.drum.top} roughness={0.45} />
        </mesh>
      ))}
    </group>
  );
}
