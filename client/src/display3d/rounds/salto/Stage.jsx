import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils, Vector3 } from 'three';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { Confetti } from '../../Confetti';
import { THEME } from '../../theme';
import { makeMotion } from '../../players/cast';
import { Figure, TagLayer, smooth } from '../shared';
import { CLIP } from '../travel';
import { Canyon, EdgeFlag, FogSea, Runway, ScalePosts, Sky } from './Scenery';
import { BEAT, EDGE_FLAG, FOG_HOME, RUNWAY, SCALE_BOARD, START_X, boardGrow, fogFront, formatSalto, fractionOf, jumpScript, poseAt, revealProgress, uncoveredAt } from './model';

// O Salto: cada equipa na sua pista (em Z) à beira da falésia. No reveal saltam
// todas ao mesmo tempo para dentro do nevoeiro; o nevoeiro recua e mostra onde
// acaba a plataforma — quem passou fica um instante no ar e cai.
// Tudo é função de u = fração do reveal já passada (relógio do servidor).

const C = THEME.rounds.salto;
const NO_DATA = {};
const WAITING = { jumps: false }; // guião de quem está à espera na falésia

const MOOD = { cliff: 'nervous', windup: 'buzz', air: 'idle', fog: 'nervous', safe: 'correct', winner: 'win', hang: 'nervous', fallen: 'nervous' };

// Que faz o corpo em cada momento do guião (segundos contados a partir de u).
function bodyAt(script, u, seconds) {
  if (!script.jumps) return null;
  const until = (at) => (at - u) * seconds;
  if (u < BEAT.windup) return { name: 'JumpStart', time: CLIP.takeOff - until(BEAT.windup) };
  if (u < script.landAt) return { name: 'JumpAir', time: -until(BEAT.windup) };
  if (-until(script.landAt) < CLIP.land) return { name: 'Land', time: -until(script.landAt) };
  if (!script.over || u < script.seenAt) return null;
  // coiote: ainda pedala no ar antes de perceber
  return u < script.dropAt ? { name: 'Run', time: -until(script.seenAt) * 1.5 } : { name: 'Fall', time: -until(script.dropAt) };
}
const TONE = { safe: 'safe', winner: 'safe', hang: 'over', fallen: 'over' };

function Jumper({ team, z, script, progress, seconds, answered, reducedMotion }) {
  const group = useRef(null);
  const [phase, setPhase] = useState('cliff');
  const motion = useRef(makeMotion());

  useFrame(() => {
    if (!group.current) return;
    const u = progress();
    const pose = poseAt(u === null ? WAITING : script, u ?? 0, seconds, reducedMotion);
    group.current.visible = pose.visible;
    group.current.position.set(pose.x, pose.y, z);
    group.current.rotation.set(0, 0, pose.lean * 0.6 - pose.spin);
    motion.current.action = u === null ? null : bodyAt(script, u, seconds);
    if (pose.phase !== phase) setPhase(pose.phase);
  });

  const mood = phase === 'cliff' && answered ? 'answered' : MOOD[phase];
  return (
    <group ref={group} position={[START_X, 0, z]}>
      {/* a personagem olha para +Z; o salto é para +X */}
      <group rotation={[0, Math.PI / 2, 0]}>
        <Figure team={team} mood={mood} motion={motion} dimmed={!team.connected} tag={false} />
      </group>
    </group>
  );
}

// ── Câmara ──
// Cada plano é uma direção (az, el), os pontos do cenário que têm de se ver e a
// zona do ecrã onde têm de cair; a posição sai das contas.
// O salto vê-se em três-quartos: palpites iguais ficam lado a lado (em
// diagonal) em vez de umas personagens taparem as outras.
const SIDE = { az: 0.75, el: 0.38 };
const CLOSE = { az: 0.8, el: 0.42 };
const ANGLES = [0, -0.1, 0.1, -0.2, 0.2, -0.3, 0.3];
const TILTS = [0, 0.08, 0.16];
const SAFE_WIDE = { x0: 0.05, x1: 0.95, y0: 0.36, y1: 0.95 }; // por cima ficam a pergunta e as etiquetas
const SAFE_CLIFF = { x0: 0.06, x1: 0.94, y0: 0.36, y1: 0.8 };
const SAFE_CLOSE = { x0: 0.04, x1: 0.64, y0: 0.42, y1: 0.94 }; // a classificação ocupa a direita
const HEAD = 1.75;
const SWING = [0.055, 0.15]; // em fração do reveal
const MIN_DISTANCE = 11;

const right = new Vector3();
const up = new Vector3();
const forward = new Vector3();

// Desvia um pouco o ângulo `view` até ninguém tapar a cara de quem está atrás.
function clearView(view, lanes) {
  const spots = lanes.filter((lane) => lane.script.jumps).map(({ script, z }) => [script.landX, z]);
  let best = view;
  let least = Infinity;
  for (const tilt of TILTS) {
    for (const turn of ANGLES) {
      const az = view.az + turn;
      const el = view.el + tilt;
      let score = Math.abs(turn) * 0.02 + tilt * 0.06;
      spots.forEach(([x1, z1], i) => {
        for (const [x2, z2] of spots.slice(i + 1)) {
          const across = Math.abs((x1 - x2) * Math.cos(az) - (z1 - z2) * Math.sin(az));
          const above = Math.abs((x1 - x2) * Math.sin(az) + (z1 - z2) * Math.cos(az)) * Math.sin(el);
          score += Math.max(0, 0.85 - across) * Math.max(0, 1 - above);
        }
      });
      if (score < least - 1e-9) [best, least] = [{ az, el }, score];
    }
  }
  return best;
}

// Posição da câmara mais próxima que mete todos os `points` dentro de `zone`:
// em eixos da câmara cada lado da zona é um plano, e basta o ponto mais apertado.
function fitCamera({ az, el, points, zone }, tan, aspect) {
  forward.set(-Math.sin(az) * Math.cos(el), -Math.sin(el), -Math.cos(az) * Math.cos(el));
  right.set(Math.cos(az), 0, -Math.sin(az));
  up.crossVectors(right, forward);
  const solve = (axis, lo, hi) => {
    let least = Infinity;
    let most = -Infinity;
    for (const point of points) {
      const across = axis.dot(point);
      const depth = forward.dot(point);
      most = Math.max(most, across - hi * depth);
      least = Math.min(least, across - lo * depth);
    }
    return { depth: (least - most) / (hi - lo), at: (depth) => (most + hi * depth + least + lo * depth) / 2 };
  };
  const horizontal = solve(right, (zone.x0 * 2 - 1) * tan * aspect, (zone.x1 * 2 - 1) * tan * aspect);
  const vertical = solve(up, (1 - zone.y1 * 2) * tan, (1 - zone.y0 * 2) * tan);
  const middle = points.reduce((sum, point) => sum + forward.dot(point), 0) / points.length;
  const depth = Math.min(horizontal.depth, vertical.depth, middle - MIN_DISTANCE);
  const position = new Vector3()
    .addScaledVector(right, horizontal.at(depth))
    .addScaledVector(up, vertical.at(depth))
    .addScaledVector(forward, depth);
  return { position, az, el };
}

const isNear = (script, top) => script.jumps && !script.over && script.landX > top - 4;

const blend = (a, b, k) => ({
  position: a.position.clone().lerp(b.position, k),
  az: MathUtils.lerp(a.az, b.az, k),
  el: MathUtils.lerp(a.el, b.el, k),
});
// pés e cabeça de alguém em (x, z)
const standing = (x, z, y = 0) => [new Vector3(x, y, z), new Vector3(x, y + HEAD, z)];

// Câmara própria: de frente para a falésia na pergunta; no reveal acompanha o
// salto em três-quartos, abre para o nevoeiro a recuar e fecha no vencedor à borda.
function SaltoCamera({ plan, progress }) {
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    camera.clearViewOffset();
  }, [camera]);

  useFrame(({ size }) => {
    const u = progress();
    const tan = Math.tan(MathUtils.degToRad(camera.fov / 2));
    const aspect = size.width / Math.max(1, size.height);
    const half = plan.span / 2 + 0.7;
    const shotOf = (view, points, zone) => fitCamera({ ...view, points, zone }, tan, aspect);

    const question = () => shotOf({ az: 1.28, el: 0.2 }, [...standing(START_X, -half), ...standing(START_X, half)], SAFE_CLIFF);
    const flight = () => {
      const at = Math.min(u, BEAT.land);
      const points = plan.lanes.flatMap(({ script, z }) => {
        const pose = poseAt(script, at, plan.seconds, true);
        return [...standing(pose.x - 1.5, z, pose.y), ...standing(pose.x + 1.5, z, pose.y)];
      });
      return shotOf(plan.side, points, SAFE_WIDE);
    };
    const wide = () => {
      // todos os aterrados e a borda; quanto mais juntos, mais perto fica a câmara
      const end = Math.max(plan.farthest, plan.edgeX) + 1.2;
      // e quem ficou na falésia, se houver
      const start = plan.lanes.every((lane) => lane.script.jumps) ? Math.min(plan.nearest - 1.5, end - 10) : START_X - 0.8;
      return shotOf(plan.side, [start, end].flatMap((x) => [...standing(x, -half), ...standing(x, half)]).concat(plan.flag), SAFE_WIDE);
    };
    const close = () => {
      const top = plan.winners[0]?.script.landX ?? plan.edgeX;
      // com o vencedor, quem aterrou perto dele e a borda (se não estiver longe)
      const near = plan.lanes.filter(({ script }) => isNear(script, top));
      const points = near.flatMap(({ script, z }) => [...standing(script.landX - 0.8, z), ...standing(script.landX + 0.8, z)]);
      if (plan.edgeX - top < 7) points.push(new Vector3(plan.edgeX, 0, -half), new Vector3(plan.edgeX, 0, half));
      if (plan.edgeX - top < 7) points.push(plan.flag);
      if (!near.length) points.push(...standing(plan.edgeX - 7, 0), ...standing(plan.edgeX + 1, 0));
      return shotOf(plan.close, points, SAFE_CLOSE);
    };

    let shot;
    if (u === null) shot = question();
    // agacham-se ainda vistos de frente; a câmara roda para o lado já com eles no ar
    else if (u < SWING[1]) shot = blend(question(), flight(), smooth((u - SWING[0]) / (SWING[1] - SWING[0])));
    else if (u < BEAT.settle) shot = blend(flight(), wide(), smooth((u - BEAT.land) / (BEAT.fogStart - BEAT.land)));
    else shot = blend(wide(), close(), smooth((u - BEAT.settle) / (0.97 - BEAT.settle)));

    camera.position.copy(shot.position);
    camera.rotation.set(-shot.el, shot.az, 0, 'YXZ');
  });
  return null;
}

// Placas do palpite por fase do salto.
const plateOf = (text, tone) => ({
  text,
  bg: tone === 'safe' ? C.safe : tone === 'over' ? C.over : C.board,
  fg: tone ? '#ffffff' : C.boardText,
  border: tone ? C.board : C.boardText,
});

// Nome + palpite de cada equipa. Quem cai deixa a etiqueta no sítio do salto,
// para se ler até a câmara fechar no vencedor.
function JumperTags({ plan, data, progress, isReveal, answeredTeamIds, solids, reducedMotion }) {
  const [phases, setPhases] = useState('');
  useFrame(() => {
    const u = progress();
    const now = plan.lanes.map(({ script }) => (u === null ? 'cliff' : poseAt(script, u, plan.seconds, true).phase)).join(',');
    if (now !== phases) setPhases(now);
  });

  const tags = useMemo(() => {
    const list = phases.split(',');
    return plan.lanes.map(({ team, z, script, entry }, i) => {
      const phase = list[i] || 'cliff';
      let value = null;
      if (phase === 'cliff' || phase === 'windup') {
        if (!isReveal && answeredTeamIds.includes(team.teamId)) value = plateOf('✓', 'safe');
      } else if (entry?.answered) value = plateOf(formatSalto(entry.guess, data.unit), TONE[phase]);
      return {
        id: team.teamId,
        team,
        value,
        dimmed: !team.connected,
        strict: phase === 'cliff' || phase === 'windup',
        tall: phase === 'cliff' || phase === 'windup' ? 2 : HEAD,
        read: (out) => {
          const u = progress();
          const pose = poseAt(u === null ? WAITING : script, u ?? 0, plan.seconds, true);
          if (pose.phase === 'fallen' && u >= BEAT.settle) return false;
          out.set(pose.x, pose.phase === 'fallen' ? 0 : pose.y, z);
          return true;
        },
      };
    });
  }, [phases, plan, data.unit, isReveal, answeredTeamIds, progress]);

  return <TagLayer tags={tags} solids={solids} reducedMotion={reducedMotion} />;
}

export function SaltoStage({ round, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const isReveal = round.phase === Phase.REVEAL;
  const data = round.phaseData || NO_DATA;
  const scale = isReveal ? data : data.question || lastQuestion || {};
  const { min = 0, max = 100, step = 1, unit = '' } = scale;

  const plan = useMemo(() => {
    const gap = 1.65; // pistas largas: com palpites iguais ninguém tapa ninguém
    const perTeam = Object.fromEntries((isReveal ? data.perTeam || [] : []).map((p) => [p.teamId, p]));
    const lanes = teams.map((team, index) => {
      const entry = perTeam[team.teamId];
      return { team, index, z: (index - (teams.length - 1) / 2) * gap, entry, script: jumpScript(entry, data) };
    });
    const winners = lanes.filter((lane) => lane.entry?.rank === 1);
    const width = Math.max(1, teams.length) * gap + 0.5;
    const edgeX = isReveal ? fractionOf(data.answer, data.min, data.max) * RUNWAY : RUNWAY;
    return {
      lanes,
      span: Math.max(0, teams.length - 1) * gap,
      width,
      seconds: (data.revealMs || 16000) / 1000,
      edgeX,
      flag: new Vector3(edgeX + 0.75, EDGE_FLAG.y - 0.8, width / 2 + 0.2), // placa da resposta
      farthest: Math.max(0, ...lanes.map((lane) => (lane.script.jumps ? lane.script.landX : 0))),
      nearest: Math.min(RUNWAY, ...lanes.map((lane) => (lane.script.jumps ? lane.script.landX : RUNWAY))),
      winners,
      side: clearView(SIDE, lanes),
      close: clearView(CLOSE, winners.length ? lanes.filter((lane) => isNear(lane.script, winners[0].script.landX)) : []),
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
  const { x: flagX, z: flagZ } = plan.flag;
  // as etiquetas não tapam a placa da resposta e evitam as da escala
  const solids = useCallback(
    (project) => {
      const board = (x, y, z, width, weight) => {
        const at = project(x, y, z);
        const w = (width / 2) * at.scale * boardGrow(at.depth);
        return { box: { x0: at.x - w, x1: at.x + w, y0: at.y - w * 0.32, y1: at.y + w * 0.32 }, weight };
      };
      const list = [0, 0.25, 0.5, 0.75, 1].map((k) => board(k * RUNWAY, SCALE_BOARD.y, backZ, SCALE_BOARD.width, 350));
      if (beat >= 1) list.push(board(flagX, EDGE_FLAG.y, flagZ, EDGE_FLAG.width, 6000));
      return list;
    },
    [backZ, flagX, flagZ, beat]
  );
  return (
    <group>
      <Sky />
      <SaltoCamera plan={plan} progress={progress} />
      <Canyon width={plan.width} />
      <Runway length={plan.edgeX} width={plan.width} lanes={Math.max(1, teams.length)} edge={isReveal} />
      <ScalePosts min={min} max={max} step={step} unit={unit} z={backZ} />
      {isReveal && beat >= 1 && <EdgeFlag x={flagX} z={flagZ} text={formatSalto(data.answer, data.unit)} />}
      <FogSea frontOf={frontOf} width={plan.width} reducedMotion={reducedMotion} />
      {plan.lanes.map((lane) => (
        <Jumper
          key={lane.team.teamId}
          team={lane.team}
          z={lane.z}
          script={lane.script}
          progress={progress}
          seconds={plan.seconds}
          answered={!isReveal && answeredTeamIds.includes(lane.team.teamId)}
          reducedMotion={reducedMotion}
        />
      ))}
      <JumperTags plan={plan} data={data} progress={progress} isReveal={isReveal} answeredTeamIds={answeredTeamIds} solids={solids} reducedMotion={reducedMotion} />
      {isReveal && beat >= 2 && plan.winners.length > 0 && !reducedMotion && (
        <group position={[plan.winners[0].script.landX, 0, plan.winners[0].z]} scale={0.6}>
          <Confetti count={110} />
        </group>
      )}
    </group>
  );
}
