import { useCallback, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { THEME } from '../../theme';
import { Beam, Burst, Plate, PopText, secondsSince } from '../effects';
import { makeMotion } from '../../players/cast';
import { Figure, clamp01, teamHex } from '../shared';
import { CLIP } from '../travel';
import { FixedCamera, Machine, Wall } from './Machine';
import { slotX } from './layout';
import { useReflexResult } from './useReflex';

// Reflexo: a máquina dos pares em cima, as equipas em fila com um botão cada.
// Combinava → o mais rápido esmaga o botão e salta em festa no foco. Não
// combinava → a mola debaixo de quem carregou atira-o ao ar numa nuvem de pó.
// Quem carrega num par errado NÃO se denuncia antes do desfecho: nas regras, as
// outras equipas ainda podem cair na mesma armadilha até a janela fechar.

const C = THEME.rounds.reflex;
const TOSS = { from: 0.18, seconds: 0.95, height: 1.5 };
// o resultado chega com o botão já a afundar: entra-se no clip mesmo antes do embate
const SLAM_LEAD = CLIP.slam - 0.1;
const SLAM_SECONDS = 0.8;
const PLINTH = { width: 1.42, height: 0.76, depth: 0.5, z: 0.92 };

function Contestant({ team, x, role, points, since, reducedMotion }) {
  const mover = useRef(null);
  const pivot = useRef(null);
  const button = useRef(null);
  const board = useRef(null);
  const [mood, setMood] = useState('buzz');
  const motion = useRef(makeMotion());
  const color = teamHex(team);

  useFrame((_, rawDelta) => {
    const time = role ? since() : null;
    const k = reducedMotion ? 1 : 1 - Math.exp(-22 * Math.min(rawDelta, 0.1));
    let y = 0;
    let flip = 0;
    let kick = 0;
    let action = null;
    let nextMood = 'buzz'; // à espreita, aos saltinhos
    if (role === 'winner') {
      nextMood = 'win';
      if (time < SLAM_SECONDS) action = { name: 'SlamButton', time: time + SLAM_LEAD };
    } else if (role === 'fooled') {
      nextMood = time < 4 ? 'dizzy' : 'wrong';
      const landed = time - TOSS.from - TOSS.seconds;
      action = time < TOSS.from ? { name: 'SlamButton', time: time + SLAM_LEAD }
        : landed < 0 ? { name: 'Fall', time: time - TOSS.from }
        : { name: 'Land', time: landed };
      const u = clamp01((time - TOSS.from) / TOSS.seconds);
      if (!reducedMotion) {
        y = 4 * u * (1 - u) * TOSS.height;
        flip = u * Math.PI * 2;
        kick = u > 0 && u < 1 ? Math.max(0, 1 - u * 2.4) : 0;
      }
    }
    motion.current.action = action;
    mover.current.position.y = y;
    pivot.current.rotation.x = -flip;
    board.current.rotation.x = kick * 0.7;
    const pressed = role ? 0.13 : 0;
    button.current.position.y += (PLINTH.height + 0.09 - pressed - button.current.position.y) * k;
    if (nextMood !== mood) setMood(nextMood);
  });

  return (
    <group position={[x, 0, 0]}>
      {/* prancha com mola */}
      <group ref={board} position={[0, 0.04, -0.5]}>
        <mesh position={[0, 0, 0.5]}>
          <boxGeometry args={[0.95, 0.08, 0.9]} />
          <meshStandardMaterial color={C.plinth} roughness={0.5} />
        </mesh>
      </group>
      <group ref={mover}>
        <group position={[0, 0.98, 0]}>
          <group ref={pivot}>
            <group position={[0, -0.9, 0]}>
              <Figure team={team} mood={mood} motion={motion} dimmed={!team.connected} tag={false} scale={0.8} />
            </group>
          </group>
        </group>
      </group>
      {/* púlpito com o botão vermelho */}
      <mesh position={[0, PLINTH.height / 2, PLINTH.z]}>
        <boxGeometry args={[PLINTH.width, PLINTH.height, PLINTH.depth]} />
        <meshStandardMaterial color={C.plinth} roughness={0.55} />
      </mesh>
      <mesh position={[0, PLINTH.height + 0.03, PLINTH.z]}>
        <cylinderGeometry args={[0.36, 0.4, 0.08, 24]} />
        <meshStandardMaterial color={C.buttonBase} roughness={0.5} />
      </mesh>
      <mesh ref={button} position={[0, PLINTH.height + 0.09, PLINTH.z]} scale={[1, 0.75, 1]}>
        <sphereGeometry args={[0.29, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={C.button} emissive={C.button} emissiveIntensity={role ? 1.1 : 0.35} roughness={0.3} />
      </mesh>
      <group position={[0, PLINTH.height * 0.5, PLINTH.z + PLINTH.depth / 2 + 0.02]}>
        <Plate name={team.name || '?'} color={color} dimmed={!team.connected} width={PLINTH.width - 0.04} height={0.5} />
      </group>
      {role === 'winner' && <Beam color={C.bulb} radius={0.85} height={3.1} opacity={0.4} floor={0.1} />}
      {role === 'fooled' && (
        <group position={[0, 0.2, 0]}>
          <Burst seconds={since} colors={C.dust} count={reducedMotion ? 8 : 18} spread={1.05} rise={0.7} size={0.3} life={1.4} />
        </group>
      )}
      {role === 'winner' && <PopText text={`+${points}`} color={C.match} y={2.95} width={1.6} reducedMotion={reducedMotion} />}
      {role === 'fooled' && <PopText text={`−${Math.abs(points)}`} color={C.miss} y={2.95} width={1.7} reducedMotion={reducedMotion} />}
    </group>
  );
}

export function ReflexStage({ round, teams, reducedMotion }) {
  const result = useReflexResult(round);
  const at = result?.at;
  const since = useCallback(() => secondsSince(at) ?? 0, [at]);
  const state = !result ? 'idle' : result.isMatch ? 'match' : 'miss';
  const roleOf = (id) => {
    if (!result) return null;
    if (result.winnerId === id) return 'winner';
    return result.penalizedIds?.includes(id) ? 'fooled' : null;
  };
  return (
    <>
      <FixedCamera />
      <color attach="background" args={[C.floor]} />
      <hemisphereLight args={[C.sky, C.ground, 1.6]} />
      <directionalLight position={[3, 7, 9]} intensity={2} color={THEME.key} />
      <Wall state={state} reducedMotion={reducedMotion} />
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0, 2]}>
        <planeGeometry args={[44, 10.4]} />
        <meshStandardMaterial color={C.floor} roughness={0.7} />
      </mesh>
      <Machine state={state} flashNo={round.phaseData?.flashNo} reducedMotion={reducedMotion} />
      {teams.map((team, i) => (
        <Contestant key={team.teamId} team={team} x={slotX(i, teams.length)} role={roleOf(team.teamId)} points={result?.points ?? 0} since={since} reducedMotion={reducedMotion} />
      ))}
    </>
  );
}
