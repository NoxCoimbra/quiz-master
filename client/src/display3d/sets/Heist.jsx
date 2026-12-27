import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Object3D } from 'three';
import { PopText } from '../rounds/effects';
import { clamp01, phaseElapsedMs } from '../rounds/shared';
import { THEME } from '../theme';
import { Drum, Spotlight } from './Spotlight';

// Ladrão de Pontos: o ladrão em cima do tambor, o foco a passear pelas vítimas
// possíveis e, feita a escolha, os pontos a voar em moedas de uma para o outro.

const COINS = 16;
const FLIGHT = 0.95; // s de voo de cada moeda
const GAP = 0.07;

function Coins({ from, to, round, reducedMotion }) {
  const mesh = useRef(null);
  const dummy = useMemo(() => new Object3D(), []);
  useFrame(() => {
    if (!mesh.current) return;
    const time = phaseElapsedMs(round) / 1000 - 0.35;
    for (let i = 0; i < COINS; i++) {
      const u = (time - i * GAP) / FLIGHT;
      const flying = u > 0 && u < 1 && !reducedMotion;
      const at = clamp01(u);
      dummy.position.set(
        from[0] + (to[0] - from[0]) * at,
        from[1] + (to[1] - from[1]) * at + Math.sin(at * Math.PI) * (1.5 + (i % 4) * 0.22),
        from[2] + (to[2] - from[2]) * at + 0.7
      );
      dummy.rotation.set(Math.PI / 2, 0, u * 9 + i);
      dummy.scale.setScalar(flying ? 1 : 0.0001);
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, COINS]} frustumCulled={false}>
      <cylinderGeometry args={[0.2, 0.2, 0.06, 20]} />
      <meshStandardMaterial color={THEME.coin} emissive={THEME.coin} emissiveIntensity={0.45} metalness={0.3} roughness={0.3} />
    </instancedMesh>
  );
}

export function Heist({ round, slots, reducedMotion }) {
  const { thiefTeamId, candidates = [], done } = round.phaseData || {};
  const thief = slots[thiefTeamId];
  const victim = slots[done?.victimId];
  const stops = useMemo(() => candidates.map((entry) => slots[entry.teamId]?.position).filter(Boolean), [candidates, slots]);
  return (
    <group>
      {thief && <Drum position={thief.position} top={thief.position[1]} />}
      {!done?.skipped && (victim || stops.length > 0) && <Spotlight stops={stops} target={victim?.position ?? null} round={round} reducedMotion={reducedMotion} />}
      {victim && thief && (
        <>
          <Coins from={[victim.position[0], 1.6, victim.position[2]]} to={[thief.position[0], 1.9, thief.position[2]]} round={round} reducedMotion={reducedMotion} />
          <group position={victim.position}>
            <PopText text={`−${done.amount}`} color={THEME.board.bad} y={3.35} width={1.7} reducedMotion={reducedMotion} />
          </group>
          <group position={thief.position}>
            <PopText text={`+${done.amount}`} color={THEME.board.good} y={3.6} width={1.8} reducedMotion={reducedMotion} />
          </group>
        </>
      )}
    </group>
  );
}
