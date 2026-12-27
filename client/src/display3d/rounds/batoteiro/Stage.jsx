import { useCallback, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, Color, DoubleSide, MathUtils, QuadraticBezierCurve3, Quaternion, Vector3 } from 'three';
import { ANSWER_LABELS } from '../../../config';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { Confetti } from '../../Confetti';
import { THEME } from '../../theme';
import { fitText, useCanvasTexture } from '../../useCanvasTexture';
import { Actor, msSince, useBeats } from '../acting';
import { Mover, Slide } from '../motion';
import { clamp01, smooth, teamHex } from '../shared';
import { ARROW_MS, FIGURE, HUNT_MS, LAMP_Y, ROW_Z, STEP, arrowAt, rowWidth, slotX, timeline } from './layout';

// O Batoteiro: a linha de suspeitos. Cada equipa debaixo do seu candeeiro,
// encostada à parede de medir. Na votação toda a gente fica de máscara e os
// votos caem na urna (anónimos: quem não vota é o batoteiro). No fim saem as
// setas de quem acusou quem, apagam-se as luzes, o holofote varre a fila e as
// máscaras caem — jaula para o apanhado, pódio para o que escapou.

const COLORS = THEME.rounds.batoteiro;
const UP = new Vector3(0, 1, 0);

function Wall({ count }) {
  const width = rowWidth(count) + 1.2;
  const squeeze = (rowWidth(8) + 1.2) / width; // a textura estica com a parede: os números não
  const draw = useCallback((ctx, w, h) => {
    ctx.fillStyle = COLORS.wall;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = COLORS.wallBand;
    ctx.fillRect(0, h * 0.94, w, h * 0.06);
    ctx.fillRect(0, 0, w, h * 0.03);
    for (let i = 1; i < 10; i++) {
      const y = h * (0.94 - i * 0.095);
      ctx.fillStyle = COLORS.wallLine;
      ctx.fillRect(0, y, w, i % 2 ? 4 : 9);
      if (i !== 8) continue; // mais abaixo ficavam atrás das etiquetas
      ctx.save();
      ctx.scale(squeeze, 1);
      ctx.fillStyle = COLORS.wallText;
      ctx.font = '900 44px "Nunito", sans-serif';
      ctx.textBaseline = 'bottom';
      ctx.textAlign = 'left';
      ctx.fillText(`${i * 20 + 40}`, 24, y - 2);
      ctx.textAlign = 'right';
      ctx.fillText(`${i * 20 + 40}`, w / squeeze - 24, y - 2);
      ctx.restore();
    }
  }, [squeeze]);
  const texture = useCanvasTexture(2048, 640, draw);
  return (
    <group>
      <mesh position={[0, 2.1, ROW_Z - 1.35]}>
        <boxGeometry args={[width, 4.2, 0.16]} />
        <meshStandardMaterial map={texture} roughness={0.8} />
      </mesh>
      <mesh position={[0, STEP / 2, ROW_Z]}>
        <boxGeometry args={[width, STEP, 2.2]} />
        <meshStandardMaterial color={COLORS.step} roughness={0.6} />
      </mesh>
      <mesh position={[0, STEP - 0.03, ROW_Z + 1.12]}>
        <boxGeometry args={[width, 0.07, 0.05]} />
        <meshBasicMaterial color={COLORS.edge} toneMapped={false} />
      </mesh>
    </group>
  );
}

// Candeeiro de teto a baloiçar, com o cone de luz pendurado nele.
function Lamp({ x, seed, level, color, swing, reducedMotion }) {
  const pivot = useRef(null);
  const cone = useRef(null);
  const bulb = useRef(null);
  const goal = useMemo(() => new Color(level > 0 ? color : COLORS.bulbOff), [level, color]);
  const glow = useMemo(() => new Color(color), [color]);
  useFrame(({ clock }, rawDelta) => {
    if (!pivot.current) return;
    const k = 1 - Math.exp(-10 * Math.min(rawDelta, 0.1));
    const time = clock.elapsedTime;
    pivot.current.rotation.z = reducedMotion ? 0 : Math.sin(time * 1.7 + seed) * swing;
    cone.current.opacity = MathUtils.lerp(cone.current.opacity, 0.1 * level, k);
    cone.current.color.lerp(glow, k);
    bulb.current.color.lerp(goal, k);
  });
  return (
    <group ref={pivot} position={[x, 7.4, ROW_Z + 0.1]}>
      <mesh position={[0, (LAMP_Y - 7.4) / 2, 0]}>
        <cylinderGeometry args={[0.02, 0.02, 7.4 - LAMP_Y, 6]} />
        <meshBasicMaterial color={THEME.lamp} />
      </mesh>
      <group position={[0, LAMP_Y - 7.4, 0]}>
        <mesh>
          <cylinderGeometry args={[0.1, 0.42, 0.34, 20, 1, true]} />
          <meshStandardMaterial color={COLORS.shade} roughness={0.4} metalness={0.2} side={DoubleSide} />
        </mesh>
        <mesh position={[0, -0.12, 0]}>
          <sphereGeometry args={[0.15, 14, 10]} />
          <meshBasicMaterial ref={bulb} color={COLORS.bulb} toneMapped={false} />
        </mesh>
        <mesh renderOrder={-1} position={[0, -2.3, 0]}>
          <cylinderGeometry args={[0.36, 0.95, 4.4, 24, 1, true]} />
          <meshBasicMaterial ref={cone} color={COLORS.bulb} transparent opacity={0} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
        </mesh>
      </group>
    </group>
  );
}

// Máscara presa à cara (segue os olhos do esqueleto). Ao cair, salta e roda.
function Mask({ on, fallAt, resolvedAt, lift, reducedMotion }) {
  const holder = useRef(null);
  const card = useRef(null);
  const scratch = useMemo(() => ({ a: new Vector3(), b: new Vector3(), q: new Quaternion(), p: new Quaternion() }), []);
  const eyes = useRef(null);
  const draw = useCallback((ctx, w, h) => {
    ctx.fillStyle = COLORS.mask;
    ctx.beginPath();
    ctx.moveTo(w * 0.02, h * 0.3);
    ctx.bezierCurveTo(w * 0.2, -h * 0.08, w * 0.4, h * 0.12, w * 0.5, h * 0.26);
    ctx.bezierCurveTo(w * 0.6, h * 0.12, w * 0.8, -h * 0.08, w * 0.98, h * 0.3);
    ctx.bezierCurveTo(w * 1.0, h * 0.95, w * 0.66, h * 1.12, w * 0.5, h * 0.66);
    ctx.bezierCurveTo(w * 0.34, h * 1.12, 0, h * 0.95, w * 0.02, h * 0.3);
    ctx.fill();
    ctx.globalCompositeOperation = 'destination-out';
    for (const x of [0.28, 0.72]) {
      ctx.beginPath();
      ctx.ellipse(w * x, h * 0.5, w * 0.115, h * 0.2, x < 0.5 ? 0.18 : -0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  }, []);
  const texture = useCanvasTexture(256, 128, draw);

  useFrame(() => {
    const group = holder.current;
    if (!group) return;
    // movimento reduzido: sem queda, a máscara sai de uma vez
    const since = fallAt === null ? -1 : reducedMotion ? Infinity : (msSince(resolvedAt) - fallAt) / 1000;
    group.visible = on && since < 1.3;
    if (!group.visible) return;
    const actor = group.parent;
    if (!eyes.current?.[0]?.parent) {
      const found = ['eye_L', 'eye_R'].map((name) => actor.getObjectByName(name));
      eyes.current = found[0] && found[1] ? found : null;
    }
    if (eyes.current) {
      const [left, right] = eyes.current;
      left.getWorldPosition(scratch.a);
      right.getWorldPosition(scratch.b);
      scratch.a.add(scratch.b).multiplyScalar(0.5);
      actor.worldToLocal(scratch.a);
      group.position.copy(scratch.a);
      left.parent.getWorldQuaternion(scratch.q);
      group.quaternion.copy(actor.getWorldQuaternion(scratch.p).invert().multiply(scratch.q));
    } else {
      group.position.set(0, 1.7 * FIGURE, 0.12);
    }
    const s = Math.max(0, since);
    card.current.position.set(s * 0.5, s * 2.6 - s * s * 5, lift + s * 0.9);
    card.current.rotation.set(0, 0, -s * 7);
  });

  return (
    <group ref={holder} visible={false}>
      <mesh ref={card}>
        <planeGeometry args={[0.64, 0.32]} />
        <meshBasicMaterial map={texture} transparent alphaTest={0.4} side={DoubleSide} toneMapped={false} />
      </mesh>
    </group>
  );
}

// Letra que a equipa respondeu, num cartaz à frente do peito (só no reveal).
function Placard({ value, correct }) {
  const answered = value !== null && value !== undefined;
  const label = answered ? ANSWER_LABELS[value] : '–';
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = answered ? (correct ? '#2f8a4c' : '#c9401c') : '#4a5a60';
      ctx.beginPath();
      ctx.roundRect(5, 5, w - 10, h - 10, 24);
      ctx.fill();
      ctx.lineWidth = 9;
      ctx.strokeStyle = COLORS.paper;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      fitText(ctx, label, { x: w / 2, y: h * 0.55, maxWidth: w - 20, size: 92 });
    },
    [answered, correct, label]
  );
  const texture = useCanvasTexture(128, 128, draw);
  return (
    <mesh position={[0, 0.55, 0.62]} rotation={[-0.12, 0, 0]}>
      <planeGeometry args={[0.56, 0.56]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  );
}

// Seta de quem votou para quem acusou: um arco por cima das cabeças.
function Accusation({ from, to, offset, color, startMs, resolvedAt, missed, reducedMotion }) {
  const tube = useRef(null);
  const head = useRef(null);
  const curve = useMemo(() => {
    const apex = 3.45 + Math.min(1.5, Math.abs(to - from) * 0.17);
    return new QuadraticBezierCurve3(
      new Vector3(from, 2.8 + STEP, ROW_Z + 0.5),
      new Vector3((from + to) / 2 + offset, apex * 2 - 2.85, ROW_Z + 0.9),
      new Vector3(to + offset, 3.0 + STEP, ROW_Z + 0.5)
    );
  }, [from, to, offset]);
  const tilt = useMemo(() => new Quaternion().setFromUnitVectors(UP, curve.getTangent(1)), [curve]);
  useFrame(({ clock }) => {
    if (!tube.current) return;
    const u = reducedMotion ? 1 : clamp01((msSince(resolvedAt) - startMs) / ARROW_MS);
    const { geometry } = tube.current;
    geometry.setDrawRange(0, Math.floor(28 * smooth(u)) * 6 * 6);
    head.current.visible = u >= 1;
    head.current.scale.setScalar(missed || reducedMotion ? 1 : 1.1 + Math.sin(clock.elapsedTime * 6 + offset * 9) * 0.12);
  });
  const paint = missed ? COLORS.missed : color;
  return (
    <group>
      <mesh ref={tube}>
        <tubeGeometry args={[curve, 28, 0.05, 6]} />
        <meshBasicMaterial color={paint} transparent opacity={missed ? 0.4 : 1} toneMapped={false} />
      </mesh>
      <mesh ref={head} position={curve.getPoint(1)} quaternion={tilt} visible={false}>
        <coneGeometry args={[0.16, 0.34, 14]} />
        <meshBasicMaterial color={paint} transparent opacity={missed ? 0.4 : 1} toneMapped={false} />
      </mesh>
    </group>
  );
}

// Holofote: passeia pela fila na votação; no escuro acelera e pára no batoteiro.
function SearchLight({ width, targetX, darkMs, resolvedAt, color, reducedMotion }) {
  const group = useRef(null);
  useFrame(({ clock }) => {
    if (!group.current) return;
    const roam = Math.sin(clock.elapsedTime * 0.8) * (width / 2);
    let x = reducedMotion ? 0 : roam;
    if (targetX !== null) {
      const u = clamp01((msSince(resolvedAt) - darkMs) / HUNT_MS);
      x = reducedMotion ? targetX : targetX + Math.sin(u * Math.PI * 3) * (1 - u) * (width / 2);
      group.current.visible = msSince(resolvedAt) >= darkMs;
    }
    group.current.position.x = x;
  });
  return (
    <group ref={group} position={[0, 0, ROW_Z]}>
      <mesh renderOrder={-1} position={[0, 3.6, 0.2]}>
        <coneGeometry args={[1.0, 7, 28, 1, true]} />
        <meshBasicMaterial color={color} transparent opacity={0.16} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
      <mesh renderOrder={-1} position={[0, STEP + 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[0.95, 32]} />
        <meshBasicMaterial color={color} transparent opacity={0.4} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
      </mesh>
    </group>
  );
}

// Jaula: cai do teto em cima do batoteiro apanhado.
const BARS = Array.from({ length: 10 }, (_, i) => ((i + 0.5) / 10) * Math.PI * 2);
function Cage({ x, atMs, resolvedAt, reducedMotion }) {
  const group = useRef(null);
  useFrame(() => {
    if (!group.current) return;
    const s = (msSince(resolvedAt) - atMs) / 1000;
    const fall = reducedMotion ? 0 : Math.max(0, 6 - 11 * s * s);
    const bounce = fall > 0 || reducedMotion ? 0 : Math.abs(Math.sin((s - 0.74) * 9)) * Math.exp(-(s - 0.74) * 5) * 0.35;
    group.current.position.y = STEP + fall + bounce;
  });
  return (
    <group ref={group} position={[x, 8, ROW_Z]}>
      {BARS.map((a) => (
        <mesh key={a} position={[Math.sin(a) * 0.78, 1.02, Math.cos(a) * 0.78]}>
          <cylinderGeometry args={[0.035, 0.035, 2.04, 6]} />
          <meshStandardMaterial color={COLORS.cage} metalness={0.6} roughness={0.35} />
        </mesh>
      ))}
      {[0.04, 2.04].map((y) => (
        <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[0.78, 0.055, 8, 32]} />
          <meshStandardMaterial color={COLORS.wallBand} metalness={0.4} roughness={0.4} />
        </mesh>
      ))}
    </group>
  );
}

// Urna à frente da fila: um envelope por voto. Sem dizer de quem é.
function BallotBox({ votes, open, reducedMotion }) {
  const label = t('VOTOS', 'VOTES');
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = COLORS.box;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = COLORS.edge;
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, w - 14, h - 14);
      ctx.fillStyle = COLORS.paper;
      fitText(ctx, label, { x: w / 2, y: h * 0.27, maxWidth: w - 60, size: 60 });
      fitText(ctx, String(votes), { x: w / 2, y: h * 0.67, maxWidth: w - 60, size: 130 });
    },
    [votes, label]
  );
  const texture = useCanvasTexture(384, 256, draw);
  return (
    <Slide target={[0, open ? 0 : -1.4, 2.35]} reducedMotion={reducedMotion}>
      <mesh position={[0, 0.42, 0]}>
        <boxGeometry args={[1.3, 0.84, 0.6]} />
        <meshStandardMaterial color={COLORS.box} roughness={0.5} />
      </mesh>
      <mesh position={[0, 0.42, 0.31]}>
        <planeGeometry args={[1.28, 0.82]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
      {Array.from({ length: votes }, (_, i) => (
        <Envelope key={i} reducedMotion={reducedMotion} />
      ))}
    </Slide>
  );
}

function Envelope({ reducedMotion }) {
  const mesh = useRef(null);
  const y = useRef(reducedMotion ? 0 : 3.4);
  useFrame(({ clock }, rawDelta) => {
    if (!mesh.current) return;
    y.current = Math.max(0.5, y.current - Math.min(rawDelta, 0.1) * 2.6);
    mesh.current.visible = y.current > 0.5;
    mesh.current.position.y = y.current;
    mesh.current.rotation.z = Math.sin(clock.elapsedTime * 5) * 0.35 * clamp01(y.current - 1.2);
  });
  return (
    <mesh ref={mesh} visible={false}>
      <boxGeometry args={[0.6, 0.38, 0.03]} />
      <meshBasicMaterial color={COLORS.paper} toneMapped={false} />
    </mesh>
  );
}

export function BatoteiroStage({ round, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const data = round.phaseData || {};
  const count = teams.length;
  const isReveal = round.phase === Phase.REVEAL;
  const isVote = round.phase === Phase.VOTE;
  const done = isVote && data.done && !data.done.aborted ? data.done : null;
  const { dark, unmask } = timeline(done);
  const beat = useBeats(done?.resolvedAt, [dark, unmask]);
  const hunting = !!done && beat >= 1;
  const unmasked = !!done && beat >= 2;
  const caught = !!done?.caughtBy?.length;
  const xOf = (id) => {
    const index = teams.findIndex((team) => team.teamId === id);
    return index < 0 ? null : slotX(index, count);
  };
  const cheaterX = done ? xOf(done.batoteiroId) : null;
  const perTeam = Object.fromEntries((isReveal ? data.perTeam || [] : []).map((p) => [p.teamId, p]));

  // várias setas no mesmo alvo abrem em leque
  const arrows = useMemo(() => {
    if (!done) return [];
    const total = {};
    done.votes.forEach((v) => (total[v.votedId] = (total[v.votedId] || 0) + 1));
    const seen = {};
    return done.votes.map((vote, i) => {
      const order = (seen[vote.votedId] = (seen[vote.votedId] || 0) + 1) - 1;
      return { ...vote, startMs: arrowAt(i), offset: (order - (total[vote.votedId] - 1) / 2) * Math.min(0.3, 1.1 / total[vote.votedId]) };
    });
  }, [done]);

  const moodOf = (id) => {
    if (isReveal) return perTeam[id]?.correct ? 'correct' : 'wrong';
    if (unmasked) {
      if (id === done.batoteiroId) return caught ? 'cower' : 'win';
      return done.caughtBy.includes(id) ? 'win' : 'wrong';
    }
    if (done && beat >= 1) return 'nervous'; // luzes apagadas: quem será?
    return !isVote && answeredTeamIds.includes(id) ? 'answered' : 'idle';
  };

  return (
    <group>
      <Wall count={count} />
      {teams.map((team, i) => {
        const id = team.teamId;
        const x = slotX(i, count);
        const isCheater = !!done && id === done.batoteiroId;
        const raised = unmasked && isCheater && !caught;
        const level = hunting ? (unmasked && isCheater ? 1 : 0) : isVote ? 0.75 : answeredTeamIds.includes(id) && !isReveal ? 1.25 : 0.8;
        return (
          <group key={id}>
            <Lamp x={x} seed={i * 0.9} level={level} color={unmasked && isCheater ? COLORS.alarm : COLORS.bulb} swing={isVote ? 0.045 : 0.012} reducedMotion={reducedMotion} />
            <Mover target={[x, STEP + (raised ? 0.6 : 0), ROW_Z + (raised ? 0.35 : 0)]} look={unmasked && !isCheater && cheaterX !== null ? [cheaterX, 1.6 + STEP, ROW_Z + 0.4] : null} reducedMotion={reducedMotion}>
              <Actor team={team} mood={moodOf(id)} dimmed={!team.connected} scale={FIGURE} />
              <Mask on={isVote && !data.done?.aborted} fallAt={done ? (isCheater ? unmask : dark + 250 + i * 210) : null} resolvedAt={done?.resolvedAt} lift={0.25} reducedMotion={reducedMotion} />
              {isReveal && perTeam[id] && <Placard value={perTeam[id].value} correct={perTeam[id].correct} />}
            </Mover>
            {/* o pódio sobe do estrado e ele salta-lhe para cima */}
            {raised && (
              <Slide from={[x, STEP - 0.35, ROW_Z + 0.35]} target={[x, STEP + 0.3, ROW_Z + 0.35]} reducedMotion={reducedMotion}>
                <mesh>
                  <cylinderGeometry args={[0.72, 0.78, 0.6, 28]} />
                  <meshStandardMaterial color={COLORS.wallBand} roughness={0.45} />
                </mesh>
              </Slide>
            )}
          </group>
        );
      })}
      {isVote && !data.done && <SearchLight width={rowWidth(count)} targetX={null} color={COLORS.bulb} reducedMotion={reducedMotion} />}
      {hunting && cheaterX !== null && (
        <SearchLight width={rowWidth(count)} targetX={cheaterX} darkMs={dark} resolvedAt={done.resolvedAt} color={unmasked ? COLORS.alarm : COLORS.bulb} reducedMotion={reducedMotion} />
      )}
      {arrows.map((arrow) => {
        const from = xOf(arrow.voterId);
        const to = xOf(arrow.votedId);
        if (from === null || to === null) return null;
        const missed = unmasked && arrow.votedId !== done.batoteiroId;
        return (
          <Accusation
            key={arrow.voterId}
            from={from}
            to={to}
            offset={arrow.offset}
            color={teamHex(teams.find((team) => team.teamId === arrow.voterId))}
            startMs={arrow.startMs}
            resolvedAt={done.resolvedAt}
            missed={missed}
            reducedMotion={reducedMotion}
          />
        );
      })}
      {unmasked && caught && cheaterX !== null && <Cage x={cheaterX} atMs={unmask + 200} resolvedAt={done.resolvedAt} reducedMotion={reducedMotion} />}
      <BallotBox votes={isVote && !data.done ? answeredTeamIds.length : 0} open={isVote && !data.done} reducedMotion={reducedMotion} />
      {unmasked && (caught || done.bonus > 0) && !reducedMotion && <Confetti count={100} />}
    </group>
  );
}
