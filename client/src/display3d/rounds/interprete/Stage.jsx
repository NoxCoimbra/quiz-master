import { useCallback, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { AdditiveBlending, Color, DoubleSide, MathUtils } from 'three';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { Confetti } from '../../Confetti';
import { THEME } from '../../theme';
import { fitText, useCanvasTexture } from '../../useCanvasTexture';
import { Actor, Mover, msSince, tagHeight, useBeats } from '../acting';
import { clamp01, smooth } from '../shared';
import { BACK, CARD, CENTRE, FIGURE, FLIP_MS, GAG, MIC, PODIUM, VERDICT, seats, spacingOf } from './layout';

// Palavras Proibidas: quem descreve está num estrado redondo, ao microfone, com
// a carta secreta pendurada por cima (de costas!). A bancada ouve; cada equipa
// acende a lâmpada quando responde. No reveal a carta vira, as lâmpadas ficam
// verdes ou vermelhas e o descritor sobe em glória — ou cai pelo alçapão se
// ninguém percebeu nada.

const COLORS = THEME.rounds.interprete;

function SecretCard({ answer, open, revealAt, reducedMotion }) {
  const pivot = useRef(null);
  const drawBack = useCallback((ctx, w, h) => {
    ctx.fillStyle = COLORS.cardBack;
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = COLORS.edge;
    ctx.lineWidth = 16;
    ctx.strokeRect(22, 22, w - 44, h - 44);
    ctx.fillStyle = COLORS.card;
    fitText(ctx, '?', { x: w / 2, y: h * 0.43, maxWidth: w, size: 260 });
    fitText(ctx, t('CARTA SECRETA', 'SECRET CARD'), { x: w / 2, y: h * 0.82, maxWidth: w - 100, size: 60 });
  }, []);
  const drawFront = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = COLORS.card;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = COLORS.cardBack;
      ctx.fillRect(0, 0, w, h * 0.2);
      ctx.fillStyle = COLORS.card;
      fitText(ctx, t('ERA…', 'IT WAS…'), { x: w / 2, y: h * 0.11, maxWidth: w - 80, size: 62 });
      ctx.fillStyle = COLORS.cardInk;
      fitText(ctx, answer || '', { x: w / 2, y: h * 0.6, maxWidth: w - 60, size: 130 });
    },
    [answer]
  );
  const back = useCanvasTexture(768, 464, drawBack);
  const front = useCanvasTexture(768, 464, drawFront);
  useFrame(({ clock }) => {
    if (!pivot.current) return;
    const u = open ? (reducedMotion ? 1 : smooth(msSince(revealAt) / FLIP_MS)) : 0;
    pivot.current.rotation.y = u * Math.PI + (reducedMotion ? 0 : Math.sin(clock.elapsedTime * 1.1) * 0.05);
  });
  return (
    <group ref={pivot} position={[CARD.x, CARD.y, CARD.z]}>
      <mesh>
        <boxGeometry args={[CARD.width + 0.14, CARD.height + 0.14, 0.08]} />
        <meshStandardMaterial color={COLORS.riser} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, 0.05]}>
        <planeGeometry args={[CARD.width, CARD.height]} />
        <meshBasicMaterial map={back} toneMapped={false} />
      </mesh>
      {open && (
        <mesh position={[0, 0, -0.05]} rotation={[0, Math.PI, 0]}>
          <planeGeometry args={[CARD.width, CARD.height]} />
          <meshBasicMaterial map={front} toneMapped={false} />
        </mesh>
      )}
      {[-1.2, 1.2].map((x) => (
        <mesh key={x} position={[x, 2.4, 0]}>
          <cylinderGeometry args={[0.02, 0.02, 3, 6]} />
          <meshBasicMaterial color={THEME.lamp} />
        </mesh>
      ))}
    </group>
  );
}

function Microphone() {
  return (
    <group position={[MIC.x, 0, MIC.z]}>
      <mesh position={[0, 0.03, 0]}>
        <cylinderGeometry args={[0.26, 0.3, 0.06, 24]} />
        <meshStandardMaterial color={COLORS.mic} roughness={0.4} metalness={0.4} />
      </mesh>
      <mesh position={[0, 0.82, 0]}>
        <cylinderGeometry args={[0.028, 0.028, 1.6, 8]} />
        <meshStandardMaterial color={COLORS.metal} roughness={0.25} metalness={0.7} />
      </mesh>
      <group position={[-0.05, 1.7, 0]} rotation={[0, 0, 0.35]}>
        <mesh>
          <capsuleGeometry args={[0.13, 0.17, 6, 16]} />
          <meshStandardMaterial color={COLORS.metal} roughness={0.25} metalness={0.65} />
        </mesh>
        {[-0.08, 0, 0.08].map((y) => (
          <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}>
            <torusGeometry args={[0.135, 0.014, 6, 24]} />
            <meshStandardMaterial color={COLORS.mic} />
          </mesh>
        ))}
      </group>
    </group>
  );
}

// Balões de fala a voar do microfone para a bancada — sem dizer nada de útil.
const SYMBOLS = ['…', '?', '!', '♪', '#@!'];
function Bubble({ symbol, index, reducedMotion }) {
  const group = useRef(null);
  const material = useRef(null);
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = COLORS.bubble;
      ctx.beginPath();
      ctx.ellipse(w / 2, h * 0.44, w * 0.46, h * 0.38, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.moveTo(w * 0.18, h * 0.68);
      ctx.lineTo(w * 0.1, h * 0.98);
      ctx.lineTo(w * 0.42, h * 0.78);
      ctx.fill();
      ctx.fillStyle = COLORS.bubbleInk;
      fitText(ctx, symbol, { x: w / 2, y: h * 0.46, maxWidth: w * 0.72, size: 110 });
    },
    [symbol]
  );
  const texture = useCanvasTexture(192, 160, draw);
  useFrame(({ clock }) => {
    if (!group.current) return;
    const u = reducedMotion ? (index + 0.5) / SYMBOLS.length : (clock.elapsedTime * 0.28 + index / SYMBOLS.length) % 1;
    group.current.position.set(
      MathUtils.lerp(MIC.x + 0.35, -0.9, u),
      1.9 + u * 2.0 + Math.sin(u * 9 + index) * 0.12,
      MIC.z - u * 0.8
    );
    group.current.scale.setScalar(0.35 + smooth(u * 2.2) * 0.75);
    material.current.opacity = Math.min(1, u * 8) * clamp01((1 - u) * 4);
  });
  return (
    <group ref={group}>
      <Billboard>
        <mesh>
          <planeGeometry args={[0.72, 0.6]} />
          <meshBasicMaterial ref={material} map={texture} transparent depthWrite={false} toneMapped={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

// Estrado com alçapão: `open` escurece o tampo e o descritor afunda-se até ao pescoço.
function Podium({ open }) {
  const lids = useRef([]);
  useFrame((_, rawDelta) => {
    const k = 1 - Math.exp(-8 * Math.min(rawDelta, 0.1));
    lids.current.forEach((lid, i) => {
      if (lid) lid.rotation.z = MathUtils.lerp(lid.rotation.z, open ? (i ? 1 : -1) * 1.9 : 0, k);
    });
  });
  return (
    <group position={[PODIUM.x, 0, PODIUM.z]}>
      <mesh position={[0, PODIUM.height / 2, 0]}>
        <cylinderGeometry args={[PODIUM.radius, PODIUM.radius + 0.1, PODIUM.height, 40]} />
        <meshStandardMaterial color={COLORS.podium} roughness={0.5} />
      </mesh>
      <mesh position={[0, PODIUM.height + 0.005, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <circleGeometry args={[PODIUM.radius - 0.08, 40]} />
        <meshBasicMaterial color={COLORS.pit} toneMapped={false} />
      </mesh>
      <mesh position={[0, PODIUM.height, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[PODIUM.radius - 0.03, 0.055, 8, 48]} />
        <meshBasicMaterial color={COLORS.edge} toneMapped={false} />
      </mesh>
      {[-1, 1].map((side, i) => (
        <group key={side} position={[side * (PODIUM.radius - 0.1), PODIUM.height + 0.03, 0]} ref={(lid) => { lids.current[i] = lid; }}>
          <mesh position={[-side * (PODIUM.radius - 0.1), 0, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <circleGeometry args={[PODIUM.radius - 0.1, 24, side > 0 ? -Math.PI / 2 : Math.PI / 2, Math.PI]} />
            <meshStandardMaterial color={COLORS.podiumTop} roughness={0.5} side={DoubleSide} />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// Sirene do censor, ao lado da carta: roda e acende quando corre mal.
function Siren({ alarm, reducedMotion }) {
  const beam = useRef(null);
  useFrame(({ clock }) => {
    if (!beam.current) return;
    beam.current.visible = alarm;
    beam.current.rotation.y = reducedMotion ? 0.6 : clock.elapsedTime * 7;
  });
  return (
    <group position={[CARD.x + 2.05, CARD.y + 0.35, CARD.z]}>
      <mesh position={[0, 1.6, 0]}>
        <cylinderGeometry args={[0.025, 0.025, 2.6, 6]} />
        <meshBasicMaterial color={THEME.lamp} />
      </mesh>
      <mesh position={[0, 0.24, 0]}>
        <cylinderGeometry args={[0.3, 0.3, 0.14, 24]} />
        <meshStandardMaterial color={COLORS.mic} metalness={0.4} roughness={0.4} />
      </mesh>
      <mesh rotation={[Math.PI, 0, 0]} position={[0, 0.17, 0]}>
        <sphereGeometry args={[0.25, 20, 12, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <meshStandardMaterial color={COLORS.wrong} emissive={COLORS.wrong} emissiveIntensity={alarm ? 1.5 : 0.15} side={DoubleSide} />
      </mesh>
      <group ref={beam} visible={false}>
        {[0, Math.PI].map((a) => (
          <group key={a} rotation={[0, a, 0]}>
            <mesh renderOrder={-1} position={[0.95, 0, 0]} rotation={[0, 0, Math.PI / 2]}>
              <coneGeometry args={[0.5, 1.8, 18, 1, true]} />
              <meshBasicMaterial color={COLORS.wrong} transparent opacity={0.35} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
            </mesh>
          </group>
        ))}
      </group>
    </group>
  );
}

function Bleachers({ rows, columns }) {
  const width = columns * spacingOf(columns) + 0.2;
  return (
    <group position={[CENTRE, 0, 0]}>
      <mesh position={[0, 0.06, 0.75]}>
        <boxGeometry args={[width, 0.12, 1.35]} />
        <meshStandardMaterial color={COLORS.riserTop} roughness={0.6} />
      </mesh>
      {rows > 1 && (
        <>
          <mesh position={[0, BACK.y / 2, BACK.z]}>
            <boxGeometry args={[width, BACK.y, 1.3]} />
            <meshStandardMaterial color={COLORS.riser} roughness={0.6} />
          </mesh>
          <mesh position={[0, BACK.y - 0.05, BACK.z + 0.66]}>
            <boxGeometry args={[width, 0.09, 0.05]} />
            <meshBasicMaterial color={COLORS.edge} toneMapped={false} />
          </mesh>
        </>
      )}
    </group>
  );
}

// Lâmpada-ideia por cima de cada ouvinte.
function Bulb({ color, lit, reducedMotion }) {
  const material = useRef(null);
  const halo = useRef(null);
  const goal = useMemo(() => new Color(color), [color]);
  useFrame(({ clock }, rawDelta) => {
    if (!material.current) return;
    material.current.color.lerp(goal, 1 - Math.exp(-10 * Math.min(rawDelta, 0.1)));
    halo.current.visible = lit;
    halo.current.scale.setScalar(reducedMotion ? 1 : 1 + Math.sin(clock.elapsedTime * 5) * 0.12);
  });
  return (
    <group position={[0, tagHeight(FIGURE) + 0.36, 0]}>
      <mesh>
        <sphereGeometry args={[0.15, 16, 12]} />
        <meshBasicMaterial ref={material} color={COLORS.off} toneMapped={false} />
      </mesh>
      <mesh position={[0, -0.17, 0]}>
        <cylinderGeometry args={[0.07, 0.06, 0.1, 10]} />
        <meshStandardMaterial color={COLORS.metal} metalness={0.6} roughness={0.3} />
      </mesh>
      <Billboard>
        <mesh renderOrder={-1} ref={halo} visible={false} position={[0, 0, -0.05]}>
          <circleGeometry args={[0.3, 24]} />
          <meshBasicMaterial color={color} transparent opacity={0.4} blending={AdditiveBlending} depthWrite={false} toneMapped={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

// O descritor "fala": inclina-se e balança ao ritmo, e um foco segue-o.
function Speaker({ team, target, drop, mood, speaking, reducedMotion }) {
  const body = useRef(null);
  useFrame(({ clock }) => {
    if (!body.current) return;
    const time = clock.elapsedTime;
    const on = speaking && !reducedMotion ? 1 : 0;
    body.current.rotation.x = on * (0.06 + Math.sin(time * 7) * 0.035);
    body.current.rotation.z = on * Math.sin(time * 3.1) * 0.05;
    body.current.position.y = on * Math.abs(Math.sin(time * 5.5)) * 0.05;
  });
  return (
    <Mover target={target} drop={drop} rotationY={speaking ? 0.42 : 0.1} reducedMotion={reducedMotion}>
      <group ref={body}>
        <Actor team={team} mood={mood} dimmed={!team.connected} scale={FIGURE} />
      </group>
    </Mover>
  );
}

export function InterpreteStage({ round, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const isReveal = round.phase === Phase.REVEAL;
  const beat = useBeats(isReveal ? data.revealAt : null, [VERDICT, GAG]);
  const describer = teams.find((team) => team.teamId === data.describerTeamId);
  const guessers = teams.filter((team) => team !== describer);
  const places = useMemo(() => seats(guessers.length), [guessers.length]);
  const perTeam = Object.fromEntries((data.perTeam || []).map((p) => [p.teamId, p]));
  const flopped = isReveal && beat >= 2 && !data.nCorrect;
  const glory = isReveal && beat >= 2 && data.nCorrect > 0;
  const columns = Math.max(1, places.filter((p) => !p.back).length);

  return (
    <group>
      <Bleachers rows={places.some((p) => p.back) ? 2 : 1} columns={columns} />
      <Podium open={flopped} />
      <Microphone />
      <SecretCard
        key={round.questionNumber}
        answer={isReveal ? lastQuestion?.options?.[data.correct] : null}
        open={isReveal && !!lastQuestion}
        revealAt={data.revealAt}
        reducedMotion={reducedMotion}
      />
      <Siren alarm={flopped} reducedMotion={reducedMotion} />

      {/* foco do descritor */}
      <mesh renderOrder={-1} position={[PODIUM.x, 3.6, PODIUM.z]}>
        <coneGeometry args={[1.15, 6.6, 28, 1, true]} />
        <meshBasicMaterial color={flopped ? COLORS.wrong : COLORS.card} transparent opacity={0.09} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
      </mesh>
      {describer && (
        <Speaker
          key={describer.teamId}
          team={describer}
          target={[PODIUM.x, PODIUM.height + (flopped ? -1.25 : 0), PODIUM.z]}
          drop={flopped}
          mood={flopped ? 'lose' : glory ? 'win' : 'idle'}
          speaking={!isReveal}
          reducedMotion={reducedMotion}
        />
      )}
      {!isReveal && SYMBOLS.map((symbol, i) => <Bubble key={symbol} symbol={symbol} index={i} reducedMotion={reducedMotion} />)}

      {guessers.map((team, i) => {
        const place = places[i];
        const mine = perTeam[team.teamId];
        const judged = isReveal && beat >= 1;
        const answered = isReveal ? mine?.answered : answeredTeamIds.includes(team.teamId);
        const color = judged ? (mine?.correct ? COLORS.right : COLORS.wrong) : answered ? COLORS.ready : COLORS.off;
        const mood = judged ? (mine?.correct ? 'win' : 'wrong') : answered ? 'answered' : 'idle';
        return (
          <Mover key={team.teamId} target={[place.x, place.y, place.z]} rotationY={isReveal ? 0 : -0.3} reducedMotion={reducedMotion}>
            <Actor team={team} mood={mood} dimmed={!team.connected} scale={FIGURE} />
            <Bulb color={color} lit={judged ? !!mine?.correct : !!answered} reducedMotion={reducedMotion} />
          </Mover>
        );
      })}
      {glory && !reducedMotion && <Confetti count={110} />}
    </group>
  );
}
