import { useCallback, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { RoundedBox } from '@react-three/drei';
import { MathUtils } from 'three';
import { SAFE_Y } from '../formation';
import { THEME } from '../theme';
import { fitText, useCanvasTexture } from '../useCanvasTexture';

// Apostas Altas: um cofre por equipa, pendurado por cima da cabeça. Aberto e
// vazio enquanto ela pensa; fecha-se com estrondo quando aposta (o valor é
// segredo — o servidor nem o manda) e abre no reveal com o que ganhou ou perdeu.

const S = THEME.safe;
const W = 1.06;
const H = 0.84;
const AJAR = -1.72; // a porta abre para cima, como um toldo: não tapa os vizinhos

function Safe({ position, turn, state, prize, index, reducedMotion }) {
  const group = useRef(null);
  const door = useRef(null);
  const jolt = useRef(0);
  const was = useRef(state);
  const inside = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = S.inside;
      ctx.fillRect(0, 0, w, h);
      if (state === 'open') {
        ctx.fillStyle = prize > 0 ? THEME.board.good : THEME.board.bad;
        ctx.fillRect(0, 0, w, h);
        ctx.fillStyle = '#ffffff';
        fitText(ctx, prize ? `${prize > 0 ? '+' : '−'}${Math.abs(prize)}` : '0', { x: w / 2, y: h * 0.54, maxWidth: w - 24, size: 150 });
        return;
      }
      ctx.fillStyle = S.trim;
      fitText(ctx, '?', { x: w / 2, y: h * 0.54, maxWidth: w, size: 170 });
    },
    [state, prize]
  );
  const face = useCallback((ctx, w, h) => {
    ctx.fillStyle = S.door;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(255,255,255,0.35)';
    ctx.lineWidth = 8;
    ctx.strokeRect(14, 14, w - 28, h - 28);
    ctx.fillStyle = S.trim;
    for (const [x, y] of [[34, 34], [w - 34, 34], [34, h - 34], [w - 34, h - 34]]) {
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.fill();
    }
  }, []);
  const insideMap = useCanvasTexture(256, 200, inside);
  const doorMap = useCanvasTexture(256, 200, face);

  useFrame(({ clock }, rawDelta) => {
    if (!group.current) return;
    const delta = Math.min(rawDelta, 0.2);
    if (was.current !== state) {
      was.current = state;
      jolt.current = 1;
    }
    jolt.current = Math.max(0, jolt.current - delta * 1.8);
    const closed = state === 'locked';
    const k = reducedMotion ? 1 : 1 - Math.exp(-(closed ? 16 : 7) * delta);
    door.current.rotation.x = MathUtils.lerp(door.current.rotation.x, closed ? 0 : AJAR, k);
    const calm = reducedMotion ? 0 : 1;
    group.current.rotation.z = calm * (Math.sin(clock.elapsedTime * 1.3 + index) * 0.035 + Math.sin(clock.elapsedTime * 26) * 0.09 * jolt.current);
  });

  return (
    <group position={position} rotation-y={turn}>
      {/* pendura-se do gancho: roda em torno do topo da corda */}
      <group ref={group} position={[0, 3.2, 0]}>
        <group position={[0, -3.2, 0]}>
          <mesh position={[0, 1.95, 0]}>
            <cylinderGeometry args={[0.025, 0.025, 3.1, 6]} />
            <meshStandardMaterial color={S.rope} roughness={0.5} />
          </mesh>
          <RoundedBox args={[W, H, 0.5]} radius={0.06} smoothness={2} position={[0, 0, -0.26]}>
            <meshStandardMaterial color={S.body} roughness={0.5} metalness={0.2} />
          </RoundedBox>
          <mesh position={[0, 0, 0.005]}>
            <planeGeometry args={[W - 0.14, H - 0.14]} />
            <meshBasicMaterial map={insideMap} toneMapped={false} fog={false} />
          </mesh>
          <mesh position={[0, H / 2 + 0.05, -0.1]}>
            <sphereGeometry args={[0.09, 14, 10]} />
            <meshBasicMaterial color={state === 'waiting' ? S.lampOff : S.lamp} toneMapped={false} />
          </mesh>
          <group ref={door} position={[0, H / 2 - 0.03, 0.04]} rotation-x={state === 'locked' ? 0 : AJAR}>
            <mesh position={[0, 0.03 - H / 2, 0]}>
              <boxGeometry args={[W - 0.06, H - 0.06, 0.07]} />
              <meshStandardMaterial map={doorMap} roughness={0.45} metalness={0.2} />
            </mesh>
            <mesh position={[0, 0.03 - H / 2, 0.06]}>
              <torusGeometry args={[0.17, 0.035, 8, 24]} />
              <meshStandardMaterial color={S.trim} metalness={0.4} roughness={0.3} />
            </mesh>
            {[0, Math.PI / 2].map((spoke) => (
              <mesh key={spoke} position={[0, 0.03 - H / 2, 0.06]} rotation={[0, 0, spoke + Math.PI / 4]}>
                <boxGeometry args={[0.34, 0.04, 0.04]} />
                <meshStandardMaterial color={S.trim} metalness={0.4} roughness={0.3} />
              </mesh>
            ))}
          </group>
        </group>
      </group>
    </group>
  );
}

export function Safes({ teams, slots, round, lockedIds, reducedMotion }) {
  const perTeam = Object.fromEntries((round?.phaseData?.perTeam || []).map((entry) => [entry.teamId, entry]));
  const picking = round?.phase === 'stakePick';
  return teams.map((team, i) => {
    const slot = slots[team.teamId];
    if (!slot || slot.bare) return null;
    const mine = perTeam[team.teamId];
    const state = mine?.stake != null ? 'open' : !picking || lockedIds.includes(team.teamId) ? 'locked' : 'waiting';
    const [x, , z] = slot.position;
    return <Safe key={team.teamId} index={i} position={[x, SAFE_Y, z - 0.3]} turn={slot.rotationY} state={state} prize={mine?.delta ?? 0} reducedMotion={reducedMotion} />;
  });
}
