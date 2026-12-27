import { useCallback, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { MathUtils, Vector3 } from 'three';
import { Phase } from '../../../net/protocol';
import { THEME } from '../../theme';
import { useCanvasTexture } from '../../useCanvasTexture';
import { Beam, Burst, Plate, PopText, secondsSince } from '../effects';
import { Figure, clamp01, phaseElapsedMs, smooth, teamHex } from '../shared';
import { LivingRoom } from './Scenery';
import { HEAD, seatXZ } from './layout';

// A Bomba: as equipas em roda, cada uma no seu pufe; quem tem a bomba anda a
// dar-lhe toques de cabeça. Acertou → cabeçada em arco para a próxima vítima.
// Rebentou → fumarada, o portador vai ao ar e aterra chamuscado.
// O rastilho tem SEMPRE o mesmo aspeto: ninguém pode adivinhar quanto falta.

const C = THEME.rounds.bomb;
const POUF = 0.42; // altura do pufe
const SCALE = 0.78;
const TOSS = { from: 0.25, to: 1.05, peak: 2.1 }; // s dentro do salto (dura 1,8 s)
const HOP = { period: 0.85, height: 0.55 };
const BLAST_LIFT = { seconds: 0.95, height: 1.7 };
const SMOKE = [C.smoke, C.fire, C.smokeLight, C.spark, C.smoke];
const CALM_SMOKE = [C.smoke, C.smokeLight];

// 0→1→0 em cada toque; a bomba e a cabeça usam a mesma conta
const hopAt = (time) => {
  const u = (time / HOP.period) % 1;
  return 4 * u * (1 - u);
};

function Bomb({ flight, reducedMotion }) {
  const group = useRef(null);
  const body = useRef(null);
  const spark = useRef(null);
  const light = useRef(null);
  const at = useRef(null);
  const goal = useMemo(() => new Vector3(), []);

  useFrame(({ clock }, rawDelta) => {
    if (!group.current) return;
    group.current.visible = !!flight;
    if (!flight) {
      at.current = null;
      return;
    }
    const time = clock.elapsedTime;
    const { from, to, seconds } = flight;
    const u = seconds ? clamp01((seconds() - TOSS.from) / (TOSS.to - TOSS.from)) : 1;
    const resting = u >= 1 || u <= 0;
    const base = HEAD + POUF + 0.3;
    goal.set(
      MathUtils.lerp(from[0], to[0], u),
      base + (resting ? (reducedMotion ? 0 : hopAt(time) * HOP.height) : Math.sin(u * Math.PI) * TOSS.peak),
      MathUtils.lerp(from[1], to[1], u)
    );
    // fora do salto persegue o alvo (ex: o portador saiu do jogo a meio)
    if (!at.current || !resting || reducedMotion) at.current = goal.clone();
    else at.current.lerp(goal, 1 - Math.exp(-14 * Math.min(rawDelta, 0.1)));
    group.current.position.copy(at.current);
    body.current.rotation.z = resting ? Math.sin(time * 2.1) * (reducedMotion ? 0 : 0.22) : -u * Math.PI * 2 * Math.sign(to[0] - from[0] || 1);
    const flicker = reducedMotion ? 1 : 0.8 + Math.abs(Math.sin(time * 23) * Math.sin(time * 9.7)) * 0.5;
    spark.current.scale.setScalar(flicker);
    spark.current.rotation.z = reducedMotion ? 0 : time * 6;
    light.current.intensity = 14 * flicker;
  });

  const drawSpark = useCallback((ctx, w, h) => {
    ctx.translate(w / 2, h / 2);
    for (const [color, outer, inner] of [[C.fire, 0.49, 0.2], [C.spark, 0.38, 0.15], ['#ffffff', 0.2, 0.1]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 18; i++) {
        const r = w * (i % 2 ? inner : outer * (i % 4 ? 1 : 0.78));
        ctx.lineTo(Math.cos((i / 18) * Math.PI * 2) * r, Math.sin((i / 18) * Math.PI * 2) * r);
      }
      ctx.fill();
    }
  }, []);
  const sparkTexture = useCanvasTexture(128, 128, drawSpark);

  return (
    <group ref={group} visible={false}>
      <group ref={body} scale={0.86}>
        <mesh>
          <sphereGeometry args={[0.5, 28, 20]} />
          <meshStandardMaterial color={C.bomb} roughness={0.28} metalness={0.35} />
        </mesh>
        {/* cinta à volta, para se ver a bomba a rodar */}
        <mesh rotation={[Math.PI / 2, 0.35, 0]}>
          <torusGeometry args={[0.485, 0.05, 8, 36]} />
          <meshStandardMaterial color={C.band} roughness={0.4} />
        </mesh>
        <mesh position={[0.17, 0.5, 0]} rotation={[0, 0, -0.33]}>
          <cylinderGeometry args={[0.13, 0.16, 0.18, 14]} />
          <meshStandardMaterial color={C.band} roughness={0.4} />
        </mesh>
        <mesh position={[0.36, 0.6, 0]} rotation={[0, 0, 0.3]}>
          <torusGeometry args={[0.15, 0.035, 6, 14, Math.PI * 0.9]} />
          <meshStandardMaterial color={C.fuse} roughness={1} />
        </mesh>
        <group position={[0.51, 0.62, 0.05]}>
          <Billboard>
            <mesh ref={spark}>
              <planeGeometry args={[0.62, 0.62]} />
              <meshBasicMaterial map={sparkTexture} transparent toneMapped={false} depthWrite={false} />
            </mesh>
          </Billboard>
          <pointLight ref={light} color={C.spark} intensity={14} distance={6} decay={1.8} />
        </group>
      </group>
    </group>
  );
}

// Estrela de banda desenhada por trás de quem rebentou.
function BoomStar({ seconds, reducedMotion }) {
  const group = useRef(null);
  const draw = useCallback((ctx, w, h) => {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    [[C.fire, 0.5], [C.spark, 0.43]].forEach(([color, size]) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 28; i++) {
        const r = i % 2 ? size * 0.74 : size * (i % 4 ? 1 : 0.88);
        ctx.lineTo(Math.cos((i / 28) * Math.PI * 2) * r * w, Math.sin((i / 28) * Math.PI * 2) * r * h);
      }
      ctx.fill();
    });
    ctx.restore();
  }, []);
  const texture = useCanvasTexture(512, 512, draw);
  useFrame(() => {
    const time = seconds();
    group.current.visible = time !== null;
    if (time === null) return;
    // enche o ecrã no estoiro e encolhe logo a seguir, para não tapar os vizinhos
    const u = clamp01(time / 0.2);
    const scale = u < 1 ? 1.2 * Math.sin((u * Math.PI) / 1.7) : MathUtils.lerp(1, 0.56, smooth((time - 0.9) / 0.4));
    group.current.scale.setScalar(reducedMotion ? 0.56 : Math.max(0.01, scale));
  });
  return (
    <group ref={group} position={[0, 1.15, -0.9]} visible={false}>
      <Billboard>
        <mesh>
          <planeGeometry args={[3.7, 3.7]} />
          <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

function Seat({ team, xz, mood, holding, sooty, blast, penalty, startled, reducedMotion }) {
  const mover = useRef(null);
  const color = teamHex(team);

  useFrame(({ clock }, rawDelta) => {
    if (!mover.current) return;
    const k = 1 - Math.exp(-6 * Math.min(rawDelta, 0.1));
    let y = POUF;
    let squash = 1;
    let spin = 0;
    let lean = 0;
    const time = blast?.() ?? null;
    if (!reducedMotion) {
      if (sooty && time !== null && time < BLAST_LIFT.seconds) {
        const u = time / BLAST_LIFT.seconds;
        y += 4 * u * (1 - u) * BLAST_LIFT.height;
        spin = smooth(u) * Math.PI * 2;
      } else if (sooty && time !== null && time < BLAST_LIFT.seconds + 0.3) {
        squash = 1 - Math.sin(((time - BLAST_LIFT.seconds) / 0.3) * Math.PI) * 0.3;
      } else if (holding) {
        // encolhe quando a bomba lhe cai na cabeça
        squash = 1 - (1 - Math.min(1, hopAt(clock.elapsedTime) * 3)) * 0.12;
      } else if (startled && time !== null && time < 0.6) {
        lean = Math.sin((time / 0.6) * Math.PI) * 0.35;
      }
    }
    mover.current.position.y = y;
    mover.current.scale.set(2 - squash, squash, 2 - squash);
    mover.current.rotation.y = spin;
    mover.current.rotation.z = MathUtils.lerp(mover.current.rotation.z, lean * (startled || 0), k * 3 > 1 ? 1 : k * 3);
  });

  return (
    <group position={[xz[0], 0, xz[1]]}>
      <mesh position={[0, POUF / 2, 0]}>
        <cylinderGeometry args={[0.68, 0.74, POUF, 24]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
      <mesh position={[0, POUF - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.66, 0.05, 8, 28]} />
        <meshStandardMaterial color={holding ? C.spark : C.piping} emissive={holding ? C.spark : '#000000'} emissiveIntensity={0.8} roughness={0.6} />
      </mesh>
      <group ref={mover} position={[0, POUF, 0]} rotation={[0, 0, 0]}>
        {/* vira-se um pouco para a roda, sem dar as costas à câmara */}
        <group rotation={[0, -xz[0] * 0.09, 0]}>
          <Figure team={team} mood={mood} dimmed={!team.connected || sooty} tag={false} scale={SCALE} />
        </group>
      </group>
      <group position={[0, 0.2, 0.86]} rotation={[-0.35, 0, 0]}>
        <Plate name={team.name || '?'} color={color} dimmed={!team.connected} width={1.55} height={0.42} />
      </group>
      {holding && <Beam color={C.spark} radius={1.05} opacity={0.16} floor={POUF + 0.02} />}
      {sooty && <Burst seconds={blast} colors={reducedMotion ? CALM_SMOKE : SMOKE} count={26} spread={2.1} rise={1.4} size={0.62} life={2.4} />}
      {sooty && (
        <group position={[0, POUF, 0]}>
          <BoomStar seconds={blast} reducedMotion={reducedMotion} />
        </group>
      )}
      {sooty && penalty}
    </group>
  );
}

export function BombStage({ round, teams, reducedMotion }) {
  const data = round.phaseData || {};
  const explosion = round.phase === Phase.REVEAL ? data.explosion : null;
  const passing = round.phase === Phase.PASS_PICK;
  const explodedAt = explosion ? data.explodedAt || round.serverTime : null;
  const blast = useCallback(() => secondsSince(explodedAt), [explodedAt]);

  // momentos dentro da fase que mudam a expressão: a bomba a chegar, a poeira a assentar
  const [beat, setBeat] = useState(0);
  useFrame(() => {
    const now = passing ? (phaseElapsedMs(round) / 1000 >= TOSS.to ? 1 : 0) : explosion && blast() > 1.3 ? 1 : 0;
    if (now !== beat) setBeat(now);
  });

  const seats = Object.fromEntries(teams.map((team, i) => [team.teamId, seatXZ(i, teams.length)]));
  const holderId = explosion ? null : data.holderTeamId;
  const target = seats[holderId];
  const flight = useMemo(() => {
    if (!target) return null;
    const origin = passing ? seats[data.fromId] || target : target;
    return { from: origin, to: target, seconds: passing ? () => phaseElapsedMs(round) / 1000 : null };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- os lugares só mudam com o nº de equipas
  }, [round, holderId, teams.length]);

  const blastX = explosion ? seats[explosion.holderId]?.[0] ?? 0 : 0;
  const moodOf = (id) => {
    if (explosion) return id === explosion.holderId ? (beat ? 'lose' : 'wrong') : beat ? 'correct' : 'idle';
    if (passing) {
      if (id === data.fromId) return 'correct';
      return id === data.toId ? (beat ? 'buzz' : 'answered') : 'idle';
    }
    return id === holderId ? 'answered' : 'idle';
  };

  return (
    <>
      <color attach="background" args={[C.background]} />
      <LivingRoom tension={explosion ? 0 : 1} reducedMotion={reducedMotion} />
      {teams.map((team) => {
        const id = team.teamId;
        const sooty = explosion?.holderId === id;
        return (
          <Seat
            key={id}
            team={team}
            xz={seats[id]}
            mood={moodOf(id)}
            holding={!explosion && id === holderId && (!passing || beat === 1)}
            sooty={sooty}
            blast={explosion ? blast : null}
            startled={explosion && !sooty ? Math.sign(blastX - seats[id][0]) || 1 : 0}
            penalty={sooty && beat === 1 ? <PopText text={`−${explosion.penalty}`} color={C.fire} y={2.75} width={1.7} reducedMotion={reducedMotion} /> : null}
            reducedMotion={reducedMotion}
          />
        );
      })}
      <Bomb flight={flight} reducedMotion={reducedMotion} />
    </>
  );
}
