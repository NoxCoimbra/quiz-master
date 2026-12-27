import { useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, MathUtils, Object3D, Vector3 } from 'three';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { THEME } from '../../theme';
import { Figure, NameTag, clamp01, teamHex } from '../shared';
import { DeltaTag, Mover, slotX, stageElapsedMs, useBeats } from '../motion';
import { CLIP } from '../travel';
import { BALLOON, FIGURE, HIT_MS, HOME_MS, LEAVE_MS, MARK_Z, REST_Y, TARGET_Z, THROW_MS, balloonAt, markX } from './layout';

// Lança o Dardo: barraca de feira. Cada equipa tem um posto com um balão por
// vida. Quem acerta primeiro vai à marca com o dardo; o alvo corre no carril por
// trás dos balões e o dardo crava-se onde ele estiver. Sem balões, o posto abre-se.

const COLORS = THEME.rounds.dart;
const BEATS = [HIT_MS, LEAVE_MS, HOME_MS];
const MAX = { teams: 8, lives: 2 };
const SHARDS = 14;
const PARKED_Y = 5.6;

// Braço armado enquanto aponta; no reveal larga em THROW_MS.
const throwPose = (ms) => ({ name: 'Throw', time: ms === null ? 0.36 : ms / 1000 - THROW_MS / 1000 + CLIP.release, hold: ms === null });
const UP = new Vector3(0, 1, 0);

// Todos os balões e fios em duas malhas instanciadas.
function Balloons({ teams, livesOf, reducedMotion }) {
  const skins = useRef(null);
  const strings = useRef(null);
  const sizes = useRef([]);
  const tools = useMemo(() => ({ dummy: new Object3D(), color: new Color(), top: new Vector3(), foot: new Vector3(), dir: new Vector3() }), []);
  const count = MAX.teams * MAX.lives;

  useFrame(({ clock }, rawDelta) => {
    if (!skins.current || !strings.current) return;
    const { dummy, color, top, foot, dir } = tools;
    const k = reducedMotion ? 1 : 1 - Math.exp(-7 * Math.min(rawDelta, 0.1));
    for (let i = 0; i < count; i++) {
      const index = Math.floor(i / MAX.lives);
      const slot = i % MAX.lives;
      const team = teams[index];
      const lives = team ? livesOf(team.teamId) : 0;
      const alive = slot < lives;
      const [x, y, z] = team ? balloonAt(index, teams.length, slot, lives) : [0, 0, 0];
      // rebenta de uma vez; o que sobra desliza para o meio
      const now = (sizes.current[i] ??= { size: alive ? 1 : 0, x });
      now.size = alive ? MathUtils.lerp(now.size, 1, k) : 0;
      now.x = MathUtils.lerp(now.x, x, k);
      const sway = reducedMotion ? 0 : Math.sin(clock.elapsedTime * 1.4 + i * 1.7) * 0.05;
      const bob = reducedMotion ? 0 : Math.sin(clock.elapsedTime * 1.9 + i) * 0.04;
      top.set(now.x + sway, y + bob, z);
      dummy.rotation.set(0, 0, -sway * 1.5);
      dummy.position.copy(top);
      dummy.scale.set(now.size * BALLOON.radius, now.size * BALLOON.radius * 1.18, now.size * BALLOON.radius);
      dummy.updateMatrix();
      skins.current.setMatrixAt(i, dummy.matrix);
      skins.current.setColorAt(i, color.set(team ? teamHex(team) : '#000000').multiplyScalar(1.45));

      top.y -= BALLOON.radius * 1.15;
      foot.set(team ? slotX(index, teams.length) : 0, 0.1, z - 0.15);
      dir.subVectors(top, foot);
      dummy.position.addVectors(top, foot).multiplyScalar(0.5);
      dummy.scale.set(now.size, now.size * dir.length(), now.size);
      dummy.quaternion.setFromUnitVectors(UP, dir.normalize());
      dummy.updateMatrix();
      strings.current.setMatrixAt(i, dummy.matrix);
    }
    skins.current.instanceMatrix.needsUpdate = true;
    skins.current.instanceColor.needsUpdate = true;
    strings.current.instanceMatrix.needsUpdate = true;
  });

  return (
    <>
      <instancedMesh ref={skins} args={[undefined, undefined, count]} frustumCulled={false}>
        <sphereGeometry args={[1, 24, 18]} />
        <meshStandardMaterial roughness={0.18} metalness={0.05} />
      </instancedMesh>
      <instancedMesh ref={strings} args={[undefined, undefined, count]} frustumCulled={false}>
        <cylinderGeometry args={[0.012, 0.012, 1, 5]} />
        <meshBasicMaterial color={COLORS.string} toneMapped={false} />
      </instancedMesh>
    </>
  );
}

// Bocados de balão a voar a partir do ponto de impacto.
function Burst({ at, color, round }) {
  const mesh = useRef(null);
  const dummy = useMemo(() => new Object3D(), []);
  useFrame(() => {
    if (!mesh.current) return;
    const s = (stageElapsedMs(round) - HIT_MS) / 1000;
    mesh.current.visible = s > 0 && s < 1.4;
    for (let i = 0; i < SHARDS; i++) {
      const a = (i / SHARDS) * Math.PI * 2;
      const speed = 1.7 + (i % 3) * 0.7;
      dummy.position.set(at[0] + Math.cos(a) * speed * s, at[1] + Math.sin(a) * speed * s - 3.4 * s * s, at[2] + 0.3 + (i % 4) * 0.3 * s);
      dummy.rotation.set(s * 9 + i, s * 7, a);
      dummy.scale.setScalar(Math.max(0, 1 - s / 1.4));
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, SHARDS]} frustumCulled={false} visible={false}>
      <boxGeometry args={[0.24, 0.17, 0.03]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </instancedMesh>
  );
}

// O alvo, pendurado no carril. x = null → recolhido para fora do quadro.
function Bullseye({ x, halfWidth, reducedMotion }) {
  const group = useRef(null);
  useFrame(({ clock }, rawDelta) => {
    if (!group.current) return;
    const { position, scale } = group.current;
    const k = reducedMotion ? 1 : 1 - Math.exp(-16 * Math.min(rawDelta, 0.1));
    if (x !== null) position.x = MathUtils.lerp(position.x, x, k);
    position.y = MathUtils.lerp(position.y, x === null ? PARKED_Y : BALLOON.y + 0.06, reducedMotion ? 1 : 1 - Math.exp(-7 * Math.min(rawDelta, 0.1)));
    group.current.visible = position.y < PARKED_Y - 0.3;
    scale.setScalar(reducedMotion ? 1 : 1 + Math.sin(clock.elapsedTime * 10) * 0.025);
  });
  return (
    <>
      <mesh position={[0, 4.02, TARGET_Z - 0.1]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.07, 0.07, halfWidth * 2 + 0.6, 10]} />
        <meshStandardMaterial color={COLORS.rail} roughness={0.5} />
      </mesh>
      <group ref={group} position={[x ?? 0, PARKED_Y, TARGET_Z]} visible={false}>
        <mesh position={[0, 0.95, -0.08]}>
          <boxGeometry args={[0.09, 0.8, 0.06]} />
          <meshStandardMaterial color={COLORS.rail} roughness={0.5} />
        </mesh>
        {[0.88, 0.7, 0.5, 0.3, 0.13].map((radius, i) => (
          <mesh key={radius} position={[0, 0, i * 0.012]}>
            <circleGeometry args={[radius, 40]} />
            <meshBasicMaterial color={i === 4 ? COLORS.bull : i % 2 ? COLORS.ringB : COLORS.ringA} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </>
  );
}

// Dardo com a ponta em +Z local (lookAt aponta-o ao destino).
function DartModel() {
  return (
    <group rotation={[Math.PI / 2, 0, 0]}>
      <mesh position={[0, 0.42, 0]}>
        <coneGeometry args={[0.055, 0.34, 10]} />
        <meshStandardMaterial color={COLORS.tip} roughness={0.3} metalness={0.4} />
      </mesh>
      <mesh>
        <cylinderGeometry args={[0.085, 0.06, 0.52, 12]} />
        <meshStandardMaterial color={COLORS.body} roughness={0.35} metalness={0.4} />
      </mesh>
      {[0, Math.PI / 2].map((angle) => (
        <mesh key={angle} position={[0, -0.42, 0]} rotation={[0, angle, 0]}>
          <boxGeometry args={[0.44, 0.4, 0.02]} />
          <meshBasicMaterial color={COLORS.flight} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

// Mão direita de quem lança: o dardo anda nela até ao instante de largar.
const palm = new Vector3();
function readHand(thrower, out) {
  const bone = thrower?.getObjectByName('hand_R');
  if (!bone) return false;
  bone.updateWorldMatrix(true, false);
  out.copy(palm.set(-0.1, -0.12, 0.05).applyMatrix4(bone.matrixWorld));
  return true;
}

// mode: 'rest' (a rodar por baixo do carril, à espera de dono) · 'aim' (na mão, a seguir o alvo)
//       'fly' (reveal: até ao balão) · 'lost' (foge por cima do cenário)
function Dart({ mode, thrower, hand, goal, round, reducedMotion }) {
  const group = useRef(null);
  const spin = useRef(null);
  const tools = useMemo(() => ({ from: new Vector3(), to: new Vector3(), next: new Vector3(), held: null, aim: null }), []);
  useFrame(({ clock }, rawDelta) => {
    if (!group.current) return;
    const { from, to, next } = tools;
    const { position } = group.current;
    if (mode === 'rest') {
      position.set(0, REST_Y + (reducedMotion ? 0 : Math.sin(clock.elapsedTime * 2) * 0.05), 0);
      group.current.rotation.set(0, reducedMotion ? Math.PI / 2 : clock.elapsedTime * 0.9, 0);
      group.current.visible = true;
      return;
    }
    // antes de largar segue a mão; depois parte de onde a mão estava
    const holding = mode === 'aim' || stageElapsedMs(round) < THROW_MS;
    if (holding && !reducedMotion && readHand(thrower.current, from)) tools.held = (tools.held || new Vector3()).copy(from);
    else if (holding) from.set(...hand);
    else if (tools.held) from.copy(tools.held);
    else from.set(...hand);
    to.set(...goal);
    tools.aim ??= to.clone();
    tools.aim.lerp(to, reducedMotion ? 1 : 1 - Math.exp(-12 * Math.min(rawDelta, 0.1)));
    if (mode === 'aim') {
      position.copy(from);
      group.current.lookAt(tools.aim);
      group.current.visible = true;
      return;
    }
    const raw = (stageElapsedMs(round) - THROW_MS) / (HIT_MS - THROW_MS);
    const u = clamp01(reducedMotion ? (raw >= 1 ? 1 : 0) : raw);
    // voo em arco, e fica cravado no alvo
    const arc = (at) => Math.sin(at * Math.PI) * 0.5;
    position.lerpVectors(from, to, u);
    position.y += arc(u);
    if (u < 1) {
      next.lerpVectors(from, to, Math.min(1, u + 0.05));
      next.y += arc(Math.min(1, u + 0.05));
      group.current.lookAt(next);
    } else {
      group.current.lookAt(to.x * 2 - from.x, to.y * 2 - from.y, to.z * 2 - from.z);
    }
    if (spin.current) spin.current.rotation.z = u * 9;
    group.current.visible = !(mode === 'lost' && u >= 1);
  });
  return (
    <group ref={group} visible={false}>
      <group ref={spin} scale={1.35}>
        <DartModel />
      </group>
    </group>
  );
}

// O posto de uma equipa: estrado que desce (alçapão) quando fica sem vidas.
function Station({ team, x, sunk, sinkMs, targeted, children }) {
  const lift = useRef(null);
  const ring = useRef(null);
  useFrame(({ clock }) => {
    if (!lift.current) return;
    // sinkMs(): ms desde que o alçapão abriu, só enquanto se vê a queda
    const seconds = (sinkMs?.() ?? Infinity) / 1000;
    const y = !sunk ? 0 : Math.max(-3, -6 * seconds * seconds);
    lift.current.position.y = y;
    lift.current.visible = y > -2.6;
    if (ring.current) ring.current.material.opacity = 0.7 + Math.sin(clock.elapsedTime * 14) * 0.3;
  });
  return (
    <group position={[x, 0, 0]}>
      <mesh position={[0, 0.05, 0]}>
        <cylinderGeometry args={[0.68, 0.74, 0.1, 32]} />
        <meshStandardMaterial color={sunk ? COLORS.baseOff : COLORS.base} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0.106, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.58, 32]} />
        <meshBasicMaterial color={sunk ? COLORS.bull : teamHex(team)} toneMapped={false} />
      </mesh>
      {targeted && (
        <mesh ref={ring} position={[0, 0.12, 0]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.6, 0.78, 40]} />
          <meshBasicMaterial color={COLORS.ringA} transparent toneMapped={false} />
        </mesh>
      )}
      <group ref={lift}>{children}</group>
      {/* nome ao pé do posto: não foge com o atirador nem fica atrás dos chapéus */}
      <group position={[0, 0, 0.8]}>
        <NameTag team={team} y={0.2} width={1.3} dimmed={sunk} />
      </group>
    </group>
  );
}

export function DartStage({ round, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const liveTarget = useStore((s) => s.dartTarget);
  const data = round.phaseData || {};
  const inDart = round.phase === Phase.DART;
  const isReveal = round.phase === Phase.REVEAL;
  const beats = useBeats(round, BEATS);
  const result = isReveal ? data.dartResult : null;
  const popped = beats >= 1;

  const lives = useMemo(() => {
    const now = Object.fromEntries((data.lives || []).map((entry) => [entry.teamId, entry.lives]));
    // até o dardo cravar, o balão ainda lá está
    if (result?.targetTeamId && !popped) now[result.targetTeamId] = result.livesLeft + 1;
    return now;
  }, [data.lives, result, popped]);
  const livesOf = (id) => lives[id] ?? 0;

  const throwerId = inDart ? data.throwerTeamId : result && beats < 3 ? result.throwerTeamId : null;
  const targetId = inDart ? liveTarget || data.targetTeamId : result?.targetTeamId || null;
  const targetIndex = teams.findIndex((team) => team.teamId === targetId);
  const count = teams.length;
  const mark = markX(count);
  const thrower = useRef(null);
  const onStage = inDart || (isReveal && !!result);

  const mode = inDart ? 'aim' : result?.wasted ? 'lost' : result ? 'fly' : 'rest';
  // o balão que rebenta é o último da fila de vidas que a equipa ainda tinha
  const hitAt = result && targetIndex >= 0 ? balloonAt(targetIndex, count, result.livesLeft, result.livesLeft + 1) : null;
  const goal = hitAt ? [hitAt[0], hitAt[1], TARGET_Z + 0.35]
    : mode === 'lost' ? [mark + 3, 8, -6]
    : [targetIndex >= 0 ? slotX(targetIndex, count) : 0, BALLOON.y, TARGET_Z];

  return (
    <group>
      <Bullseye x={targetIndex >= 0 ? slotX(targetIndex, count) : null} halfWidth={slotX(count - 1, count) + 0.7} reducedMotion={reducedMotion} />
      <Balloons teams={teams} livesOf={livesOf} reducedMotion={reducedMotion} />
      {hitAt && <Burst at={hitAt} color={teamHex(teams[targetIndex])} round={round} />}

      {teams.map((team, index) => {
        const id = team.teamId;
        const x = slotX(index, count);
        const hit = result?.targetTeamId === id;
        const leaving = hit && result.eliminated;
        const out = livesOf(id) <= 0;
        const sunk = out && (!leaving || beats >= 2);
        const throwing = throwerId === id;
        const targeted = inDart && targetId === id;
        let mood = 'idle';
        if (hit && popped) mood = leaving ? 'cower' : 'wrong';
        else if (throwing) mood = isReveal && popped && !result.wasted ? 'correct' : 'buzz';
        else if (targeted) mood = 'nervous';
        else if (round.phase === Phase.QUESTION && answeredTeamIds.includes(id)) mood = 'answered';
        return (
          <Station key={id} team={team} x={x} sunk={sunk} sinkMs={leaving && !reducedMotion ? () => stageElapsedMs(round) - LEAVE_MS : null} targeted={targeted}>
            <Mover
              target={throwing ? [mark - x, 0, MARK_Z] : [0, 0.1, 0]}
              turn={throwing ? Math.PI - 0.35 : 0}
              action={sunk ? () => ({ name: 'Fall', time: (stageElapsedMs(round) - LEAVE_MS) / 1000 }) : throwing ? () => throwPose(isReveal ? stageElapsedMs(round) : null) : null}
              look={throwing || !onStage ? null : inDart || !popped ? [mark, 1.5, MARK_Z] : null}
              reducedMotion={reducedMotion}
            >
              <group ref={throwing ? thrower : null}>
                <Figure team={team} mood={mood} dimmed={!team.connected} scale={FIGURE} tag={false} />
              </group>
            </Mover>
            {leaving && popped && result.penalty > 0 && <DeltaTag text={`−${result.penalty}`} tone="bad" y={2.5} reducedMotion={reducedMotion} />}
          </Station>
        );
      })}

      {/* marca de lançamento */}
      {mode !== 'rest' && (
        <mesh position={[mark, 0.03, MARK_Z]} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.6, 0.76, 40]} />
          <meshBasicMaterial color={COLORS.mark} toneMapped={false} />
        </mesh>
      )}
      <Dart mode={mode} thrower={thrower} hand={[mark + 0.62, 1.35, MARK_Z - 0.3]} goal={goal} round={round} reducedMotion={reducedMotion} />
    </group>
  );
}
