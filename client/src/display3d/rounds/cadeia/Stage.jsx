import { useCallback, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, CatmullRomCurve3, DoubleSide, MathUtils, TorusGeometry, TubeGeometry, Vector3 } from 'three';
import { Phase } from '../../../net/protocol';
import { t } from '../../../i18n';
import { Confetti } from '../../Confetti';
import { THEME } from '../../theme';
import { fitText, useCanvasTexture } from '../../useCanvasTexture';
import { Actor, msSince, useBeats } from '../acting';
import { Mover } from '../motion';
import { CLIP } from '../travel';
import { clamp01, phaseElapsedMs, smooth, teamHex } from '../shared';
import {
  ANCHOR, CLOSE, COUNTER, FALL, FIGURE, HOLE_Y, LAND, LET_GO, PITCH, POST_X, RAIL_Y, ROW_Z, SNAP, STEP_UP, TIMEOUT_FALL, linkAt, moveToPlay, slotX,
} from './layout';

// A Cadeia: um pórtico de estaleiro. A corrente sai do tambor da esquerda e o
// carrinho segura-lhe a ponta; cada item certo é um elo, na cor de quem o pôs,
// atirado pela personagem. Um intruso é um elo enferrujado: encaixa, treme,
// parte-se e quem o pôs cai num buraco (fica com a cabeça de fora). Fechar na
// hora certa prende o cadeado; fechar cedo demais rebenta a corrente ao meio.

const COLORS = THEME.rounds.cadeia;

// Elo comprido (dois lados direitos + duas pontas redondas), partilhado por todos.
const LINK = (() => {
  const points = [];
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    points.push(new Vector3(Math.cos(a) * 0.26 + Math.sign(Math.cos(a)) * 0.2, Math.sin(a) * 0.26, 0));
  }
  return new TubeGeometry(new CatmullRomCurve3(points, true), 40, 0.085, 8, true);
})();
const HALF = new TorusGeometry(0.28, 0.085, 8, 16, Math.PI);

const tiltOf = (i) => (i % 2 ? 0.95 : -0.25);
const isBroken = (data, isReveal) => isReveal && data.reason === 'declarada_cedo';

// ms desde a jogada: os turnos têm prazo; o reveal traz o instante.
const moveClock = (round) => (round.phase === Phase.REVEAL ? msSince(round.phaseData?.revealAt) : phaseElapsedMs(round));

// Quantos elos (fracionário) tem a corrente agora: o último só conta ao encaixar.
function liveLength(round, total, flying) {
  if (!flying) return total;
  return total - 1 + smooth((moveClock(round) - LAND + 150) / 300);
}

// Abanão da corrente depois de encaixar ou de partir.
function shake(round, move) {
  if (!move || move.kind === 'tempo') return 0;
  const s = (moveClock(round) - (move.kind === 'intruso' ? SNAP : LAND)) / 1000;
  return s < 0 ? 0 : Math.sin(s * 15) * Math.exp(-s * 2.6) * (move.kind === 'intruso' ? 0.3 : 0.14);
}

function Gantry() {
  const draw = useCallback((ctx, w, h) => {
    ctx.fillStyle = COLORS.beam;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = COLORS.stripe;
    for (let x = -h; x < w; x += h * 2) {
      ctx.beginPath();
      ctx.moveTo(x, h);
      ctx.lineTo(x + h, 0);
      ctx.lineTo(x + h * 2, 0);
      ctx.lineTo(x + h, h);
      ctx.fill();
    }
  }, []);
  const texture = useCanvasTexture(1536, 32, draw);
  return (
    <group>
      <mesh position={[0, RAIL_Y, -0.1]}>
        <boxGeometry args={[POST_X * 2 + 0.3, 0.28, 0.3]} />
        <meshStandardMaterial map={texture} roughness={0.5} />
      </mesh>
      {[-POST_X, POST_X].map((x) => (
        <mesh key={x} position={[x, RAIL_Y / 2, -0.1]}>
          <boxGeometry args={[0.3, RAIL_Y, 0.3]} />
          <meshStandardMaterial color={COLORS.post} roughness={0.6} />
        </mesh>
      ))}
    </group>
  );
}

function Drum({ round, move }) {
  const wheel = useRef(null);
  useFrame(() => {
    if (wheel.current) wheel.current.rotation.z = shake(round, move) * 2;
  });
  return (
    <group position={[ANCHOR.x - 0.42, ANCHOR.y, 0]}>
      <group ref={wheel}>
        <mesh rotation={[Math.PI / 2, 0, 0]}>
          <cylinderGeometry args={[0.52, 0.52, 0.5, 28]} />
          <meshStandardMaterial color={COLORS.drum} roughness={0.45} />
        </mesh>
        {[0, 1, 2].map((i) => (
          <mesh key={i} position={[0, 0, 0.27]} rotation={[0, 0, (i * Math.PI) / 3]}>
            <boxGeometry args={[0.86, 0.1, 0.05]} />
            <meshBasicMaterial color={COLORS.stripe} toneMapped={false} />
          </mesh>
        ))}
      </group>
      <mesh position={[0, 0.8, 0]}>
        <boxGeometry args={[0.16, 0.7, 0.2]} />
        <meshStandardMaterial color={COLORS.post} />
      </mesh>
    </group>
  );
}

// Carrinho no carril: agarra a ponta livre da corrente.
function Trolley({ round, total, flying, move, broken }) {
  const group = useRef(null);
  const hook = useRef(null);
  useFrame((_, rawDelta) => {
    if (!group.current) return;
    const goal = ANCHOR.x + liveLength(round, total, flying) * PITCH + 0.2;
    const k = 1 - Math.exp(-9 * Math.min(rawDelta, 0.1));
    group.current.position.x = MathUtils.lerp(group.current.position.x, goal, group.current.userData.placed ? k : 1);
    group.current.userData.placed = true;
    hook.current.rotation.z = shake(round, move) * (broken ? 0 : 0.7);
  });
  return (
    <group ref={group} position={[ANCHOR.x, 0, 0]}>
      <mesh position={[0, RAIL_Y - 0.24, 0.02]}>
        <boxGeometry args={[0.62, 0.3, 0.42]} />
        <meshStandardMaterial color={COLORS.trolley} roughness={0.4} />
      </mesh>
      <group ref={hook} position={[0, RAIL_Y - 0.3, 0]}>
        <mesh position={[0, (ANCHOR.y - RAIL_Y + 0.3) / 2, 0]}>
          <cylinderGeometry args={[0.04, 0.04, RAIL_Y - ANCHOR.y - 0.3, 8]} />
          <meshStandardMaterial color={COLORS.hook} metalness={0.6} roughness={0.3} />
        </mesh>
        <mesh position={[0, ANCHOR.y - RAIL_Y + 0.3, 0]} rotation={[0, 0, Math.PI * 0.6]}>
          <torusGeometry args={[0.17, 0.05, 8, 20, Math.PI * 1.6]} />
          <meshStandardMaterial color={COLORS.hook} metalness={0.6} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}

// Um elo certo. O último (`flying`) vem da mão de quem jogou. Numa corrente
// rebentada, cada metade roda à volta da ponta que a segura.
function Link({ index, total, color, from, round, move, broken, sealed, reducedMotion }) {
  const group = useRef(null);
  const material = useRef(null);
  useFrame(({ clock }) => {
    if (!group.current) return;
    const ms = reducedMotion ? Infinity : moveClock(round);
    const length = reducedMotion ? total : liveLength(round, total, !!from || move?.kind === 'certa');
    let [x, y, z] = linkAt(index, Math.max(length, index + 1));
    y += shake(round, move) * Math.sin(((index + 1) / (total + 1)) * Math.PI) * (reducedMotion ? 0 : 1);
    let roll = 0;
    let spin = 0;

    if (from && ms < LAND) {
      const u = smooth((ms - LET_GO) / (LAND - LET_GO));
      x = MathUtils.lerp(from[0], x, u);
      y = MathUtils.lerp(from[1], y, u) + Math.sin(u * Math.PI) * 0.7;
      z = MathUtils.lerp(from[2], z, u);
      spin = (1 - u) * 9;
    }
    if (broken) {
      const s = Math.max(0, (ms - CLOSE) / 1000);
      const half = Math.ceil(total / 2);
      const left = index < half;
      const pivotX = left ? ANCHOR.x : ANCHOR.x + total * PITCH + 0.2;
      // pêndulo amortecido até à vertical
      const swing = s === Infinity ? 1 : 1 - Math.cos(s * 4.2) * Math.exp(-s * 1.5);
      const angle = (left ? -1 : 1) * (Math.PI / 2) * Math.max(0, swing);
      const reach = x - pivotX;
      x = pivotX + Math.cos(angle) * reach;
      y = ANCHOR.y + Math.sin(angle) * reach + (y - ANCHOR.y) * (1 - clamp01(s * 3));
      roll = angle;
    }
    group.current.position.set(x, y, z);
    group.current.rotation.set(tiltOf(index) + spin, 0, roll);
    const wave = sealed && !reducedMotion ? Math.max(0, Math.sin(clock.elapsedTime * 5 - index * 0.7)) * 0.7 : 0;
    const flash = from && ms >= LAND ? Math.max(0, 1 - (ms - LAND) / 700) : 0;
    material.current.emissiveIntensity = 0.32 + wave + flash;
  });
  return (
    <group ref={group}>
      <mesh geometry={LINK}>
        <meshStandardMaterial ref={material} color={color} emissive={color} emissiveIntensity={0.32} roughness={0.3} metalness={0.3} />
      </mesh>
    </group>
  );
}

// Elo falso: voa, encaixa na ponta, treme e parte-se em dois.
const SPARKS = Array.from({ length: 10 }, (_, i) => (i / 10) * Math.PI * 2);
function RustyLink({ slot, total, from, round }) {
  const whole = useRef(null);
  const halves = useRef([]);
  const sparks = useRef(null);
  useFrame(() => {
    if (!whole.current) return;
    const ms = moveClock(round);
    const [tx, ty, tz] = linkAt(slot, total + 1);
    const u = smooth((ms - LET_GO) / (LAND - LET_GO));
    const jitter = ms > LAND ? Math.sin(ms * 0.09) * 0.06 * clamp01((ms - LAND) / 500) : 0;
    whole.current.visible = ms < SNAP;
    whole.current.position.set(MathUtils.lerp(from[0], tx, u), MathUtils.lerp(from[1], ty, u) + Math.sin(u * Math.PI) * 0.7 + jitter, MathUtils.lerp(from[2], tz, u));
    whole.current.rotation.set(tiltOf(slot) + (1 - u) * 9, 0, jitter * 2);
    const s = (ms - SNAP) / 1000;
    halves.current.forEach((half, i) => {
      if (!half) return;
      half.visible = s >= 0 && s < 1.6;
      const side = i ? 1 : -1;
      half.position.set(tx + side * (0.12 + s * 1.1), ty + s * 1.4 - s * s * 6, tz + 0.4 * s);
      half.rotation.z = side * (-Math.PI / 2 - s * 5);
    });
    sparks.current.visible = s >= 0 && s < 0.5;
    sparks.current.position.set(tx, ty, tz + 0.2);
    sparks.current.children.forEach((spark, i) => spark.position.set(Math.cos(SPARKS[i]) * s * 3, Math.sin(SPARKS[i]) * s * 3 - s * s * 3, 0));
  });
  return (
    <group>
      <mesh ref={whole} geometry={LINK} visible={false}>
        <meshStandardMaterial color={COLORS.rust} emissive={COLORS.rust} emissiveIntensity={0.5} roughness={0.9} />
      </mesh>
      {[0, 1].map((i) => (
        <mesh key={i} geometry={HALF} visible={false} ref={(half) => { halves.current[i] = half; }}>
          <meshStandardMaterial color={COLORS.rust} emissive={COLORS.rust} emissiveIntensity={0.5} roughness={0.9} />
        </mesh>
      ))}
      <group ref={sparks} visible={false}>
        {SPARKS.map((a) => (
          <mesh key={a}>
            <sphereGeometry args={[0.055, 6, 5]} />
            <meshBasicMaterial color={COLORS.spark} toneMapped={false} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// Cadeado dourado que cai na ponta quando a lista fecha na hora certa.
function Padlock({ total, revealAt, reducedMotion }) {
  const group = useRef(null);
  useFrame(() => {
    if (!group.current) return;
    const s = reducedMotion ? Infinity : (msSince(revealAt) - CLOSE) / 1000;
    group.current.visible = s >= 0;
    const fall = Math.max(0, 2.4 - 9 * s * s);
    const settle = s > 0.5 && s !== Infinity ? Math.sin(s * 9) * Math.exp(-(s - 0.5) * 2.4) * 0.35 : 0;
    group.current.position.set(ANCHOR.x + total * PITCH + 0.2, ANCHOR.y - 0.05 + (Number.isFinite(fall) ? fall : 0), 0.22);
    group.current.rotation.z = settle;
  });
  return (
    <group ref={group} visible={false}>
      <mesh position={[0, -0.22, 0]}>
        <torusGeometry args={[0.22, 0.06, 8, 20, Math.PI]} />
        <meshStandardMaterial color={COLORS.shackle} metalness={0.7} roughness={0.25} />
      </mesh>
      <mesh position={[0, -0.52, 0]}>
        <boxGeometry args={[0.72, 0.6, 0.24]} />
        <meshStandardMaterial color={COLORS.gold} emissive={COLORS.gold} emissiveIntensity={0.35} metalness={0.3} roughness={0.35} />
      </mesh>
      <mesh position={[0, -0.5, 0.13]}>
        <circleGeometry args={[0.09, 16]} />
        <meshBasicMaterial color={COLORS.board} />
      </mesh>
    </group>
  );
}

// Contador de palhetas: quantos elos tem a corrente. O número só vira ao encaixar.
function Counter({ value, bumped }) {
  const card = useRef(null);
  const label = t('ELOS', 'LINKS');
  const digits = String(value).padStart(2, '0');
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = COLORS.board;
      ctx.beginPath();
      ctx.roundRect(4, 4, w - 8, h - 8, 34);
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.strokeStyle = COLORS.digit;
      ctx.stroke();
      ctx.fillStyle = COLORS.digit;
      fitText(ctx, label, { x: w / 2, y: h * 0.17, maxWidth: w - 80, size: 58 });
      [...digits].forEach((digit, i) => {
        const x = w / 2 + (i ? 1 : -1) * w * 0.21;
        ctx.fillStyle = COLORS.digitCard;
        ctx.beginPath();
        ctx.roundRect(x - w * 0.18, h * 0.3, w * 0.36, h * 0.6, 20);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        fitText(ctx, digit, { x, y: h * 0.62, maxWidth: w * 0.34, size: 190 });
        ctx.fillStyle = COLORS.board;
        ctx.fillRect(x - w * 0.18, h * 0.595, w * 0.36, 5);
      });
    },
    [digits, label]
  );
  const texture = useCanvasTexture(448, 384, draw);
  useFrame((_, rawDelta) => {
    if (!card.current) return;
    const data = card.current.userData;
    if (data.value !== undefined && data.value !== value) data.kick = bumped ? 1 : 0;
    data.value = value;
    data.kick = Math.max(0, (data.kick || 0) - Math.min(rawDelta, 0.1) * 2.2);
    card.current.scale.setScalar(1 + data.kick * 0.18);
  });
  return (
    <group position={[COUNTER.x, COUNTER.y, COUNTER.z]}>
      {[-0.7, 0.7].map((x) => (
        <mesh key={x} position={[x, 1.05, -0.06]}>
          <cylinderGeometry args={[0.03, 0.03, 0.6, 6]} />
          <meshStandardMaterial color={COLORS.hook} metalness={0.6} roughness={0.3} />
        </mesh>
      ))}
      <group ref={card}>
        <mesh position={[0, 0, -0.1]}>
          <boxGeometry args={[1.98, 1.7, 0.18]} />
          <meshStandardMaterial color={COLORS.post} roughness={0.6} />
        </mesh>
        <mesh>
          <planeGeometry args={[1.92, 1.645]} />
          <meshBasicMaterial map={texture} transparent toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

function Player({ team, x, active, down, mood, forward, turn, action, look, reducedMotion }) {
  const beam = useRef(null);
  const color = teamHex(team);
  useFrame(({ clock }) => {
    if (beam.current) beam.current.scale.setScalar(reducedMotion ? 1 : 1 + Math.sin(clock.elapsedTime * 6) * 0.07);
  });
  return (
    <group>
      {down && (
        <group position={[x, 0.015, ROW_Z]} rotation={[-Math.PI / 2, 0, 0]}>
          <mesh>
            <circleGeometry args={[0.6, 32]} />
            <meshBasicMaterial color={COLORS.pit} toneMapped={false} />
          </mesh>
          <mesh position={[0, 0, 0.004]}>
            <ringGeometry args={[0.58, 0.68, 32]} />
            <meshBasicMaterial color={COLORS.rim} toneMapped={false} />
          </mesh>
        </group>
      )}
      <Mover target={[forward && !down ? x * 0.95 : x, down ? HOLE_Y : 0, ROW_Z + (forward && !down ? STEP_UP : 0)]} fall={down} turn={turn} action={action} look={look} reducedMotion={reducedMotion}>
        <Actor team={team} mood={mood} dimmed={down || !team.connected} scale={FIGURE} />
        {active && (
          <>
            <mesh ref={beam} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
              <ringGeometry args={[0.55, 0.74, 40]} />
              <meshBasicMaterial color={color} toneMapped={false} />
            </mesh>
            <mesh renderOrder={-1} position={[0, 2.4, 0]}>
              <cylinderGeometry args={[0.3, 0.85, 4.8, 24, 1, true]} />
              <meshBasicMaterial color={COLORS.beamLight} transparent opacity={0.15} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
            </mesh>
          </>
        )}
      </Mover>
    </group>
  );
}

export function CadeiaStage({ round, teams, reducedMotion }) {
  const data = useMemo(() => round.phaseData || {}, [round.phaseData]);
  const isReveal = round.phase === Phase.REVEAL;
  const move = moveToPlay(data, isReveal);
  // instante (relógio do servidor) em que a jogada começou a contar
  const startedAt = isReveal ? data.revealAt : round.deadline ? round.deadline - round.durationMs : null;
  const beat = useBeats(startedAt, [TIMEOUT_FALL, LAND, FALL, 2600]);
  const links = useMemo(() => (data.picked || []).filter((p) => p.correct), [data.picked]);
  const teamOf = (id) => teams.find((team) => team.teamId === id);
  const handOf = (id) => {
    const index = teams.findIndex((team) => team.teamId === id);
    return [index < 0 ? 0 : slotX(index, teams.length) * 0.95 + 0.3, 1.45, ROW_Z + STEP_UP - 0.35];
  };

  const added = move?.kind === 'certa';
  const broken = isBroken(data, isReveal);
  const sealed = isReveal && data.reason === 'declarada_certa';
  const shown = added && beat < 2 ? links.length - 1 : links.length;
  const falling = move && move.kind !== 'certa' ? move.teamId : null;
  const fallen = beat >= (move?.kind === 'tempo' ? 1 : 3);
  const eliminated = data.eliminatedIds || [];
  const declarer = data.declaration?.teamId;
  const celebrate = isReveal && !broken && data.reason !== 'skip' && data.survivors?.length > 0 && (!falling || fallen);

  const moodOf = (id, down) => {
    if (down) return 'wrong'; // salta uma vez e fica a espreitar, triste
    if (id === falling) return beat >= 2 ? 'cower' : move.kind === 'tempo' ? 'cower' : 'nervous';
    if (isReveal) {
      if (broken) return id === declarer ? 'lose' : beat >= 3 ? 'correct' : 'idle';
      return celebrate ? 'win' : 'idle';
    }
    if (id === data.currentTeamId) return 'buzz';
    return added && id === move.teamId && beat >= 2 ? 'correct' : 'idle';
  };

  // quem jogou atira o elo para a ponta da corrente antes de voltar ao lugar
  const throwerId = move && move.kind !== 'tempo' && !reducedMotion ? move.teamId : null;
  const tip = [ANCHOR.x + links.length * PITCH, ANCHOR.y, 0];
  const throwPose = () => ({ name: 'Throw', time: (moveClock(round) - LET_GO) / 1000 + CLIP.release });

  return (
    <group>
      <Gantry />
      <Drum round={round} move={move} />
      <Trolley round={round} total={links.length} flying={added && !reducedMotion} move={reducedMotion ? null : move} broken={broken} />
      {links.map((link, i) => (
        <Link
          key={link.index}
          index={i}
          total={links.length}
          color={teamOf(link.teamId) ? teamHex(teamOf(link.teamId)) : COLORS.hook}
          from={added && i === links.length - 1 ? handOf(link.teamId) : null}
          round={round}
          move={move}
          broken={broken}
          sealed={sealed}
          reducedMotion={reducedMotion}
        />
      ))}
      {move?.kind === 'intruso' && !reducedMotion && (
        <RustyLink key={`${round.questionNumber}-${move.index}`} slot={links.length} total={links.length} from={handOf(move.teamId)} round={round} />
      )}
      {sealed && <Padlock total={links.length} revealAt={data.revealAt} reducedMotion={reducedMotion} />}
      <Counter value={shown} bumped={added && !reducedMotion} />
      {teams.map((team, i) => {
        const id = team.teamId;
        const down = eliminated.includes(id) && (id !== falling || fallen);
        const x = slotX(i, teams.length);
        const active = !isReveal && id === data.currentTeamId;
        const throwing = id === throwerId && beat < 2;
        // o intruso apanha-o ainda à frente; depois cai no buraco do seu lugar
        const forward = active || throwing;
        return (
          <Player
            key={id}
            team={team}
            x={x}
            active={active && !throwing}
            forward={forward}
            turn={throwing ? Math.atan2(tip[0] - x, tip[2] - ROW_Z - STEP_UP) : 0}
            action={throwing ? throwPose : null}
            look={!throwing && !down && move && move.kind !== 'tempo' && beat < 3 ? tip : null}
            down={down}
            mood={moodOf(id, down)}
            reducedMotion={reducedMotion}
          />
        );
      })}
      {celebrate && (sealed || data.survivors.length === 1) && !reducedMotion && <Confetti count={110} />}
    </group>
  );
}
