import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { MathUtils } from 'three';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { Confetti } from '../../Confetti';
import { THEME } from '../../theme';
import { fitText, useCanvasTexture } from '../../useCanvasTexture';
import { Figure, NameTag, smooth } from '../shared';
import { Canyon, EdgeFlag, FogSea, Runway, ScalePosts, Sky } from './Scenery';
import { BEAT, FOG_HOME, RUNWAY, START_X, fogFront, formatSalto, fractionOf, jumpScript, poseAt, revealProgress, uncoveredAt } from './model';

// O Salto: cada equipa na sua pista (em Z) à beira da falésia. No reveal saltam
// todas ao mesmo tempo para dentro do nevoeiro; o nevoeiro recua e mostra onde
// acaba a plataforma — quem passou fica um instante no ar e cai.
// Tudo é função de u = fração do reveal já passada (relógio do servidor).

const C = THEME.rounds.salto;
const NO_DATA = {};

const MOOD = { cliff: 'idle', windup: 'answered', air: 'answered', fog: 'answered', safe: 'correct', winner: 'win', hang: 'buzz', fallen: 'wrong' };
const TONE = { safe: 'safe', winner: 'safe', hang: 'over', fallen: 'over' };

// Palpite por cima da personagem.
function GuessTag({ text, tone }) {
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = tone === 'safe' ? C.safe : tone === 'over' ? C.over : C.board;
      ctx.beginPath();
      ctx.roundRect(5, 5, w - 10, h - 10, 30);
      ctx.fill();
      ctx.lineWidth = 7;
      ctx.strokeStyle = C.boardText;
      ctx.stroke();
      ctx.fillStyle = tone ? '#ffffff' : C.boardText;
      fitText(ctx, text, { x: w / 2, y: h * 0.55, maxWidth: w - 40, size: 84 });
    },
    [text, tone]
  );
  const texture = useCanvasTexture(384, 128, draw);
  return (
    <Billboard>
      <mesh>
        <planeGeometry args={[1.5, 0.5]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} fog={false} depthWrite={false} />
      </mesh>
    </Billboard>
  );
}

function Jumper({ team, index, z, script, progress, seconds, answered, guessText, reducedMotion }) {
  const group = useRef(null);
  const tags = useRef(null);
  const [phase, setPhase] = useState('cliff');

  useFrame(({ camera }) => {
    if (!group.current) return;
    const u = progress();
    const pose = u === null ? { x: START_X, y: 0, lean: 0, squash: 1, spin: 0, phase: 'cliff', visible: true } : poseAt(script, u, seconds, reducedMotion);
    group.current.visible = pose.visible;
    group.current.position.set(pose.x, pose.y, z);
    group.current.rotation.set(pose.spin * 0.55, 0, pose.lean * 0.8 - pose.spin);
    group.current.scale.set(1, pose.squash, 1);
    if (pose.phase !== phase) setPhase(pose.phase);
    // etiquetas legíveis também nos planos abertos: crescem com a distância
    if (tags.current) {
      const grow = MathUtils.clamp(camera.position.distanceTo(group.current.position) / 14, 1, 1.6);
      tags.current.scale.setScalar(grow);
      // pistas alternadas a alturas diferentes: palpites parecidos não se tapam
      tags.current.position.y = 2.05 + (pose.phase === 'cliff' || pose.phase === 'windup' ? 0 : (index % 2) * 0.95 * grow);
    }
  });

  const mood = phase === 'cliff' && answered ? 'answered' : MOOD[phase];
  return (
    <group ref={group} position={[START_X, 0, z]}>
      {/* a personagem olha para +Z; o salto é para +X */}
      <group rotation={[0, Math.PI / 2, 0]}>
        <Figure team={team} mood={mood} dimmed={!team.connected} tag={false} />
      </group>
      <group ref={tags} position={[0, 2.05, 0]}>
        <NameTag team={team} y={0.22} width={1.15} dimmed={!team.connected} />
        {guessText && phase !== 'cliff' && phase !== 'windup' && (
          <group position={[0, 0.72, 0]}>
            <GuessTag text={guessText} tone={TONE[phase]} />
          </group>
        )}
        {phase === 'cliff' && answered && (
          <group position={[0, 0.62, 0]} scale={0.62}>
            <GuessTag text="✓" tone="safe" />
          </group>
        )}
      </group>
    </group>
  );
}

const lerpShot = (a, b, k) => Object.fromEntries(Object.keys(a).map((key) => [key, MathUtils.lerp(a[key], b[key], k)]));
// Plano lateral que apanha [lo, hi] ao longo da plataforma.
const sideShot = (lo, hi, { ty = 1.8, el = 0.42, minHw = 4.6 } = {}) => ({ tx: (lo + hi) / 2, ty, tz: 0, hw: Math.max(minHw, (hi - lo) / 2), az: 0.1, el });
const FLIGHT = { ty: 2.6, el: 0.5, minHw: 7 };
const SWING = [0.055, 0.15]; // em fração do reveal

// Câmara própria: de frente para a falésia na pergunta; no reveal acompanha o
// salto de lado, abre para o nevoeiro a recuar e fecha no vencedor à borda.
function SaltoCamera({ plan, progress }) {
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    camera.clearViewOffset();
  }, [camera]);

  useFrame(({ size }) => {
    const u = progress();
    const question = { tx: START_X, ty: 1.2, tz: 0, hw: Math.max(3.6, plan.span / 2 + 1.5), az: 1.28, el: 0.2 };
    let shot = question;
    if (u !== null) {
      const jumpers = plan.lanes.filter((lane) => lane.script.jumps);
      const xs = jumpers.map((lane) => poseAt(lane.script, Math.min(u, BEAT.land), plan.seconds, true).x);
      const flight = xs.length ? sideShot(Math.min(...xs) - 3, Math.max(...xs) + 3, FLIGHT) : sideShot(-3.5, 6, FLIGHT);
      const wide = sideShot(-3.5, Math.max(plan.farthest, plan.edgeX) + 4.5);
      // agacham-se ainda vistos de frente; a câmara roda para o lado já com eles no ar
      if (u < SWING[1]) shot = lerpShot(question, flight, smooth((u - SWING[0]) / (SWING[1] - SWING[0])));
      else if (u < BEAT.land) shot = flight;
      else if (u < BEAT.settle) shot = lerpShot(flight, wide, smooth((u - BEAT.land) / (BEAT.fogStart - BEAT.land)));
      else {
        // o painel da classificação ocupa a direita do ecrã: o motivo fica à esquerda
        const lo = plan.winner ? plan.winner.x - 3.2 : plan.edgeX - 7;
        const hi = plan.winner ? Math.max(plan.winner.x + 3.2, Math.min(plan.edgeX + 1.5, plan.winner.x + 7)) : plan.edgeX + 4;
        const close = { ...sideShot(lo, hi + (hi - lo) * 0.5, { minHw: 4.6 }), tz: plan.winner ? plan.winner.z : 0, ty: 1.1, az: 0.42, el: 0.3 };
        shot = lerpShot(wide, close, smooth((u - BEAT.settle) / (0.97 - BEAT.settle)));
      }
    }
    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const aspect = size.width / Math.max(1, size.height);
    const distance = Math.min(31, shot.hw / (tan * aspect) + plan.span * 0.35 + 1.5);
    const flat = Math.cos(shot.el) * distance;
    camera.position.set(shot.tx + Math.sin(shot.az) * flat, shot.ty + Math.sin(shot.el) * distance, shot.tz + Math.cos(shot.az) * flat);
    // o topo do ecrã é da pergunta (HUD): o motivo desce um pouco no enquadramento
    camera.lookAt(shot.tx, shot.ty + distance * tan * 0.3, shot.tz);
  });
  return null;
}

export function SaltoStage({ round, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const isReveal = round.phase === Phase.REVEAL;
  const data = round.phaseData || NO_DATA;
  const scale = isReveal ? data : data.question || lastQuestion || {};
  const { min = 0, max = 100, step = 1, unit = '' } = scale;

  const plan = useMemo(() => {
    const gap = teams.length > 6 ? 1.25 : 1.4;
    const perTeam = Object.fromEntries((isReveal ? data.perTeam || [] : []).map((p) => [p.teamId, p]));
    const lanes = teams.map((team, index) => {
      const entry = perTeam[team.teamId];
      return { team, index, z: (index - (teams.length - 1) / 2) * gap, entry, script: jumpScript(entry, data) };
    });
    const best = lanes.find((lane) => lane.entry?.rank === 1);
    return {
      lanes,
      span: Math.max(0, teams.length - 1) * gap,
      width: Math.max(1, teams.length) * gap + 0.5,
      seconds: (data.revealMs || 16000) / 1000,
      edgeX: isReveal ? fractionOf(data.answer, data.min, data.max) * RUNWAY : RUNWAY,
      farthest: Math.max(0, ...lanes.map((lane) => (lane.script.jumps ? lane.script.landX : 0))),
      winner: best ? { x: best.script.landX, z: best.z } : null,
    };
  }, [teams, data, isReveal]);

  // u do reveal (null na pergunta). Movimento reduzido: vai direto ao fim.
  const progress = useCallback(() => (isReveal ? (reducedMotion ? 1 : revealProgress(round)) : null), [isReveal, reducedMotion, round]);
  const frontOf = useCallback(() => {
    const u = progress();
    return u === null ? FOG_HOME : fogFront(u);
  }, [progress]);

  // o que só aparece a partir de certo momento: bandeira da resposta, confettis
  const edgeAt = uncoveredAt(plan.edgeX);
  const [beat, setBeat] = useState(0);
  useFrame(() => {
    const u = progress();
    const now = u === null ? 0 : u >= BEAT.settle ? 2 : u >= edgeAt ? 1 : 0;
    if (now !== beat) setBeat(now);
  });

  const backZ = -plan.width / 2 - 0.9;
  return (
    <group>
      <Sky />
      <SaltoCamera plan={plan} progress={progress} />
      <Canyon width={plan.width} />
      <Runway length={plan.edgeX} width={plan.width} lanes={Math.max(1, teams.length)} edge={isReveal} />
      <ScalePosts min={min} max={max} step={step} unit={unit} z={backZ} />
      {isReveal && beat >= 1 && <EdgeFlag x={plan.edgeX + 0.75} z={plan.width / 2 + 0.2} text={formatSalto(data.answer, data.unit)} />}
      <FogSea frontOf={frontOf} width={plan.width} reducedMotion={reducedMotion} />
      {plan.lanes.map((lane) => (
        <Jumper
          key={lane.team.teamId}
          team={lane.team}
          index={lane.index}
          z={lane.z}
          script={lane.script}
          progress={progress}
          seconds={plan.seconds}
          answered={!isReveal && answeredTeamIds.includes(lane.team.teamId)}
          guessText={lane.entry?.answered ? formatSalto(lane.entry.guess, data.unit) : null}
          reducedMotion={reducedMotion}
        />
      ))}
      {isReveal && beat >= 2 && plan.winner && !reducedMotion && (
        <group position={[plan.winner.x, 0, plan.winner.z]} scale={0.6}>
          <Confetti count={110} />
        </group>
      )}
    </group>
  );
}
