import { useCallback, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils } from 'three';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { Confetti } from '../../Confetti';
import { THEME } from '../../theme';
import { fitText, useCanvasTexture } from '../../useCanvasTexture';
import { Figure, phaseElapsedMs } from '../shared';

// O Chão Cai: dois alçapões (VERDADEIRO à esquerda, FALSO à direita) e uma
// linha de partida à frente. Na pergunta as equipas esperam na linha; no reveal
// correm para o lado que escolheram e o chão do lado errado abre-se — tal como
// o da linha de partida, para quem não escolheu. Quem cai só volta na onda seguinte.

const COLORS = THEME.rounds.chaoCai;
const SIDE = { width: 4.7, depth: 3.1, x: 3.35, z: -0.55 };
const START = { width: 10.4, depth: 1.25, z: 2.55 };
const DROP_AT = 2.3; // s depois do reveal: tempo para correrem até ao seu lado
const GRAVITY = 16;
const SKY = 7; // altura de onde caem os que regressam numa onda nova

const startSlot = (index, count) => [(index - (count - 1) / 2) * Math.min(1.35, (START.width - 0.9) / Math.max(1, count)), START.z];

function sideSlot(side, index, count) {
  const perRow = Math.min(4, count);
  const row = Math.floor(index / 4);
  const inRow = row === Math.floor((count - 1) / 4) ? count - row * 4 : perRow;
  const col = index % 4;
  return [side * SIDE.x + (col - (inRow - 1) / 2) * 1.08, SIDE.z + (row === 0 ? 0.55 : -0.6)];
}

// Buraco no chão com duas portas que abrem para baixo. O que desce abaixo de
// y=0 fica tapado pelo chão do estúdio: parece que cai mesmo lá para dentro.
function Trapdoor({ position, width, depth, color, open }) {
  const leaves = useRef([]);
  const amount = useRef(0);
  useFrame((_, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    amount.current = MathUtils.lerp(amount.current, open ? 1 : 0, 1 - Math.exp(-(open ? 7 : 3) * delta));
    leaves.current.forEach((leaf, i) => {
      if (leaf) leaf.rotation.z = (i === 0 ? -1 : 1) * amount.current * 1.5;
    });
  });
  return (
    <group position={position}>
      <mesh position={[0, 0.02, 0]} rotation={[-Math.PI / 2, 0, 0]}>
        <planeGeometry args={[width, depth]} />
        <meshBasicMaterial color={COLORS.pit} toneMapped={false} />
      </mesh>
      {[-1, 1].map((side, i) => (
        <group
          key={side}
          position={[(side * width) / 2, 0.07, 0]}
          ref={(leaf) => {
            leaves.current[i] = leaf;
          }}
        >
          <mesh position={[(-side * width) / 4, 0, 0]}>
            <boxGeometry args={[width / 2 - 0.03, 0.1, depth - 0.04]} />
            <meshStandardMaterial color={color} roughness={0.5} metalness={0.1} />
          </mesh>
        </group>
      ))}
      {/* aro: dois lados compridos + dois curtos */}
      {[-1, 1].map((side) => (
        <mesh key={`x${side}`} position={[0, 0.08, (side * (depth + 0.12)) / 2]}>
          <boxGeometry args={[width + 0.24, 0.16, 0.12]} />
          <meshStandardMaterial color={COLORS.rim} roughness={0.4} metalness={0.3} />
        </mesh>
      ))}
      {[-1, 1].map((side) => (
        <mesh key={`z${side}`} position={[(side * (width + 0.12)) / 2, 0.08, 0]}>
          <boxGeometry args={[0.12, 0.16, depth]} />
          <meshStandardMaterial color={COLORS.rim} roughness={0.4} metalness={0.3} />
        </mesh>
      ))}
    </group>
  );
}

// Placa de pé atrás de cada lado. `lit` = é a resposta certa (no reveal).
function Sign({ x, label, color, lit, faded }) {
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(8, 8, w - 16, h - 16, 40);
      ctx.fill();
      ctx.lineWidth = 12;
      ctx.strokeStyle = COLORS.signText;
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.5)';
      ctx.shadowBlur = 10;
      fitText(ctx, label, { x: w / 2, y: h * 0.54, maxWidth: w - 90, size: 150 });
    },
    [label, color]
  );
  const texture = useCanvasTexture(1024, 256, draw);
  const panel = useRef(null);
  useFrame(({ clock }) => {
    if (!panel.current) return;
    const pulse = lit ? 1.1 + Math.sin(clock.elapsedTime * 7) * 0.12 : faded ? 0.35 : 0.95;
    panel.current.color.setScalar(pulse);
  });
  return (
    <group position={[x, 0, SIDE.z - SIDE.depth / 2 - 0.55]}>
      {[-1.6, 1.6].map((post) => (
        <mesh key={post} position={[post, 0.8, -0.06]}>
          <cylinderGeometry args={[0.06, 0.06, 1.6, 10]} />
          <meshStandardMaterial color={THEME.truss} roughness={0.5} />
        </mesh>
      ))}
      <mesh position={[0, 2.05, 0]}>
        <planeGeometry args={[4.4, 1.1]} />
        <meshBasicMaterial ref={panel} map={texture} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

// Onde está e o que faz uma equipa. A posição persegue o alvo; a queda é
// física simples disparada pelo relógio do reveal.
function Runner({ team, plan, reducedMotion }) {
  const group = useRef(null);
  const motion = useRef(null);

  useFrame(({ clock }, rawDelta) => {
    if (!group.current) return;
    const delta = Math.min(rawDelta, 0.1);
    const { target, standing, falling } = plan;
    // 1.º frame: quem está em jogo aparece já no sítio; quem está no fundo fica escondido
    motion.current ??= { x: target[0], z: target[1], y: standing ? 0 : -9, vy: 0, down: !standing, spin: 0 };
    const now = motion.current;

    if (falling && !now.down) {
      now.vy -= GRAVITY * delta;
      now.y += now.vy * delta;
      now.spin += delta * (reducedMotion ? 0 : 5);
      if (now.y < -8) now.down = true;
    } else if (now.down && standing && !falling) {
      // onda nova: volta a entrar, a cair do céu para a linha de partida
      Object.assign(now, { down: false, x: target[0], z: target[1], y: reducedMotion ? 0 : SKY, vy: 0, spin: 0 });
    } else if (!now.down) {
      if (now.y > 0) {
        now.vy -= GRAVITY * delta;
        now.y = Math.max(0, now.y + now.vy * delta);
        if (now.y === 0) now.vy = 0;
      }
      if (!standing) now.down = true; // (re)ligação a meio: já tinha caído
      const k = reducedMotion ? 1 : 1 - Math.exp(-3.2 * delta);
      now.x = MathUtils.lerp(now.x, target[0], k);
      now.z = MathUtils.lerp(now.z, target[1], k);
    }

    const moving = Math.hypot(target[0] - now.x, target[1] - now.z);
    const hop = !now.down && now.y === 0 && moving > 0.15 && !reducedMotion ? Math.abs(Math.sin(clock.elapsedTime * 11)) * 0.12 : 0;
    group.current.visible = !now.down;
    group.current.position.set(now.x, now.y + hop, now.z);
    group.current.rotation.set(now.spin * 0.6, 0, now.spin);
  });

  return (
    <group ref={group} visible={false}>
      <Figure team={team} mood={plan.mood} dimmed={!team.connected} />
    </group>
  );
}

export function ChaoCaiStage({ round, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const data = round.phaseData;
  const isReveal = round.phase === Phase.REVEAL;
  // o chão só abre DROP_AT segundos depois do reveal (relógio do servidor)
  const [dropKey, setDropKey] = useState(null);
  const revealKey = isReveal ? round.phaseId : null;
  const dropped = isReveal && dropKey === revealKey;
  useFrame(() => {
    if (isReveal && dropKey !== revealKey && phaseElapsedMs(round) >= DROP_AT * 1000) setDropKey(revealKey);
  });

  const plans = useMemo(() => {
    const perTeam = Object.fromEntries((data?.perTeam || []).map((p) => [p.teamId, p]));
    const alive = data?.alive || [];
    const inWave = teams.filter((team) => (isReveal ? perTeam[team.teamId]?.inWave : alive.includes(team.teamId)));
    const sides = { true: [], false: [] };
    if (isReveal) inWave.forEach((team) => sides[perTeam[team.teamId].value]?.push(team.teamId));
    const winners = data?.waveOver ? data.waveWinnerIds || [] : [];

    return Object.fromEntries(
      teams.map((team) => {
        const id = team.teamId;
        const order = inWave.findIndex((other) => other.teamId === id);
        if (order < 0) return [id, { target: startSlot(0, 1), standing: false, falling: false, mood: 'idle' }];
        const start = startSlot(order, inWave.length);
        if (!isReveal) {
          return [id, { target: start, standing: true, falling: false, mood: answeredTeamIds.includes(id) ? 'answered' : 'idle' }];
        }
        const mine = perTeam[id];
        const side = sides[mine.value];
        const target = side ? sideSlot(mine.value ? -1 : 1, side.indexOf(id), side.length) : start;
        const mood = !dropped ? 'answered' : mine.fell ? 'wrong' : winners.includes(id) ? 'win' : 'correct';
        return [id, { target, standing: true, falling: dropped && mine.fell, mood }];
      })
    );
  }, [teams, data, isReveal, dropped, answeredTeamIds]);

  const correct = isReveal ? data.correct : null;
  const undecided = isReveal && (data.perTeam || []).some((p) => p.inWave && !p.answered);
  const celebrate = dropped && data.waveOver && data.waveWinnerIds?.length > 0 && !reducedMotion;

  return (
    <group>
      <Trapdoor position={[-SIDE.x, 0, SIDE.z]} width={SIDE.width} depth={SIDE.depth} color={COLORS.yes} open={dropped && correct === false} />
      <Trapdoor position={[SIDE.x, 0, SIDE.z]} width={SIDE.width} depth={SIDE.depth} color={COLORS.no} open={dropped && correct === true} />
      <Trapdoor position={[0, 0, START.z]} width={START.width} depth={START.depth} color={COLORS.wait} open={dropped && undecided} />
      <Sign x={-SIDE.x} label={t('✓ VERDADEIRO', '✓ TRUE')} color={COLORS.yes} lit={dropped && correct === true} faded={dropped && correct === false} />
      <Sign x={SIDE.x} label={t('✗ FALSO', '✗ FALSE')} color={COLORS.no} lit={dropped && correct === false} faded={dropped && correct === true} />
      {teams.map((team) => (
        <Runner key={team.teamId} team={team} plan={plans[team.teamId]} reducedMotion={reducedMotion} />
      ))}
      {celebrate && <Confetti count={120} />}
    </group>
  );
}
