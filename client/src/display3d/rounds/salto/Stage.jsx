import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import { MathUtils } from 'three';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { Confetti } from '../../Confetti';
import { THEME } from '../../theme';
import { makeMotion } from '../../players/cast';
import { Figure, smooth, teamHex } from '../shared';
import { CLIP, turnTo } from '../travel';
import { Bridge, Canyon, NamePlate, Plate, Sky } from './Scenery';
import { BEAT, BRIDGE, DECK, FACE_Z, STEP_UP, counterAt, formatSalto, frontAt, phaseOf, planReveal, revealProgress, sizeFor } from './model';

// O Salto, de frente e sem voltas de câmara: a ponte é uma reta de números. Cada
// equipa salta para o seu; a ponte desfaz-se a partir do máximo, com um contador
// agarrado à ponta, e pára no número certo. Tudo é função de u (relógio do servidor).

const C = THEME.rounds.salto;
const MOOD = { waiting: 'idle', windup: 'buzz', air: 'idle', landed: 'nervous', hang: 'nervous', fallen: 'nervous', safe: 'correct', winner: 'win' };
const AWAY = 0.75; // folga até à ponte: quem não salta fica fora do plano do salto
const SIDEWAYS = Math.PI / 2;

// Que faz o corpo em cada momento (segundos contados a partir de u).
function bodyAt(jump, phase, u, seconds) {
  const since = (at) => (u - at) * seconds;
  if (phase === 'windup') return since(jump.takeOff) > -CLIP.takeOff ? { name: 'JumpStart', time: CLIP.takeOff + since(jump.takeOff) } : null;
  if (phase === 'air') return { name: 'JumpAir', time: since(jump.takeOff) };
  if (phase === 'hang') return { name: 'Run', time: since(jump.dropAt - BEAT.hang) * 1.6 };
  if (phase === 'fallen') return { name: 'Fall', time: since(jump.dropAt) };
  return phase !== 'waiting' && since(jump.landAt) < CLIP.land ? { name: 'Land', time: since(jump.landAt) } : null;
}

function Jumper({ team, home, jump, size, progress, seconds, answered, reducedMotion }) {
  const group = useRef(null);
  const body = useRef(null);
  const motion = useRef(makeMotion());
  const [phase, setPhase] = useState('waiting');

  useFrame(() => {
    if (!group.current) return;
    const u = progress();
    const now = u === null ? 'waiting' : phaseOf(jump, u);
    let [x, y, z] = home;
    let turn = 0.3; // à espera, já meio virados para a ponte
    let roll = 0;
    if (now === 'windup') turn = turnTo(turn, SIDEWAYS, smooth((u - jump.takeOff) * seconds * 3 + 1));
    else if (now !== 'waiting') {
      const k = Math.min(1, (u - jump.takeOff) / (jump.landAt - jump.takeOff));
      x = MathUtils.lerp(home[0], jump.x, k);
      y = MathUtils.lerp(home[1], 0, k) + 4 * 1.5 * k * (1 - k);
      z = MathUtils.lerp(home[2], 0, smooth(k));
      // aterra e vira-se para a sala
      turn = turnTo(SIDEWAYS, 0, smooth(((u - jump.landAt) * seconds) / 0.4));
      if (now === 'hang' && !reducedMotion) x += Math.sin(u * seconds * 38) * 0.04;
      if (now === 'fallen') {
        const fall = (u - jump.dropAt) * seconds;
        y = -5.5 * fall * fall;
        roll = fall * 0.9;
      }
    }
    group.current.visible = y > -14;
    group.current.position.set(x, y, z);
    body.current.rotation.set(0, turn, -roll);
    motion.current.action = u === null ? null : bodyAt(jump, now, u, seconds);
    if (now !== phase) setPhase(now);
  });

  const mood = phase === 'waiting' && answered ? 'answered' : phase === 'safe' && !jump?.delta ? 'idle' : MOOD[phase];
  return (
    <group ref={group} position={home}>
      <group ref={body}>
        <Figure team={team} mood={mood} motion={motion} dimmed={!team.connected} tag={false} scale={0.8 * size} />
      </group>
    </group>
  );
}

// Câmara fixa, de frente. Na pergunta apanha a falésia e a ponte toda; no salto
// aproxima-se da ponte e fica parada até ao fim.
const FLOOR_AT = 0.61; // altura do ecrã onde fica o chão (0 = topo)

// Fração do ecrã, a contar do topo, tapada pelo painel da pergunta: numa janela pequena
// uma pergunta de duas linhas ocupa muito mais. offsetHeight não conta a animação dele.
const barBottom = (height) => 0.025 + (document.querySelector('[data-question-bar]')?.offsetHeight || 0) / height;

function SaltoCamera({ ledge, stay, topAt, progress }) {
  const camera = useThree((state) => state.camera);
  useEffect(() => {
    camera.clearViewOffset();
  }, [camera]);
  useFrame(({ size }) => {
    const u = progress();
    const k = u === null || stay ? 0 : smooth((u - BEAT.windup) / 0.2);
    const left = MathUtils.lerp(-ledge - 0.55, -0.55, k);
    const right = BRIDGE + 0.55;
    // recua o que for preciso para nada do que está em cena ficar atrás do painel
    const top = MathUtils.lerp(topAt, SIGN.y + SIGN.height * 0.65, k);
    const room = Math.max(0.2, FLOOR_AT - barBottom(size.height) - 0.01);
    const height = Math.max(((right - left) * size.height) / size.width, top / room);
    const distance = height / 2 / Math.tan(MathUtils.degToRad(camera.fov / 2)) + DECK.depth / 2;
    const middle = (FLOOR_AT - 0.5) * height;
    camera.position.set((left + right) / 2, middle, distance);
    camera.rotation.set(0, 0, 0);
  });
  return null;
}

// O número certo: uma seta comprida até à ponta da ponte. Na pergunta passeia-se
// com um "?" (pode partir em qualquer sítio); no reveal vem com a ponta a contar.
const SIGN = { width: 4.4, height: 1.24, y: 3.34 };

function EdgeSign({ plan, data, isReveal, progress, reducedMotion }) {
  const line = useRef(null);
  const sign = useRef(null);
  const [text, setText] = useState('?');
  const done = isReveal && text === 'done';

  useFrame(({ clock }) => {
    const u = progress();
    const x = u === null ? BRIDGE * (reducedMotion ? 0.55 : 0.55 + 0.33 * Math.sin(clock.elapsedTime * 0.8)) : frontAt(u, plan.edgeX);
    line.current.position.x = x;
    // a placa fica dentro do ecrã mesmo com a ponta encostada a um extremo
    sign.current.position.x = MathUtils.clamp(x, SIGN.width / 2 - 0.3, BRIDGE + 0.3 - SIGN.width / 2);
    const next = u === null || u < BEAT.breakStart ? '?' : u >= BEAT.breakEnd ? 'done' : formatSalto(counterAt(Math.floor(u * 200) / 200, plan), '');
    if (next !== text) setText(next);
    const pop = u === null || reducedMotion ? 0 : Math.max(0, 1 - Math.abs((u - BEAT.breakEnd - 0.02) / 0.02));
    sign.current.scale.setScalar(1 + pop * 0.14);
  });

  const top = SIGN.y - SIGN.height / 2;
  return (
    <group>
      <group ref={line}>
        <mesh position={[0, (top - DECK.height) / 2, FACE_Z + 0.03]} renderOrder={4}>
          <planeGeometry args={[0.13, top + DECK.height]} />
          <meshBasicMaterial color={C.edge} toneMapped={false} transparent opacity={isReveal ? 1 : 0.75} depthWrite={false} />
        </mesh>
      </group>
      <group ref={sign} position={[0, SIGN.y, FACE_Z]}>
        <Plate
          position={[0, 0, 0]}
          width={SIGN.width}
          height={SIGN.height}
          bg={done ? C.edge : C.boardText}
          border={done ? C.boardText : C.board}
          order={8}
          lines={[
            { text: t('NÚMERO CERTO', 'RIGHT NUMBER'), size: 0.24, color: done ? C.boardText : C.edge, font: 'name' },
            { text: done ? formatSalto(data.answer, data.unit) : text, size: 0.62, color: done ? C.boardText : C.board },
          ]}
        />
      </group>
    </group>
  );
}

// Debaixo de cada equipa, na face da ponte: o número dela, o nome e, no fim, os pontos.
function Column({ team, jump, width, progress }) {
  const [phase, setPhase] = useState('waiting');
  const [over, setOver] = useState(false);
  useFrame(() => {
    const u = progress();
    const now = u === null ? 'waiting' : phaseOf(jump, u);
    if (now !== phase) setPhase(now);
    const told = u !== null && u >= BEAT.result;
    if (told !== over) setOver(told);
  });
  if (['waiting', 'windup', 'air'].includes(phase)) return null;
  const fell = phase === 'hang' || phase === 'fallen';
  const w = Math.min(width - 0.12, 1.76);
  const won = phase === 'winner';
  const badge = !over ? null : jump.over ? t('CAIU', 'FELL') : jump.delta ? `+${jump.delta}` : '0';
  return (
    <group position={[jump.x, 0, FACE_Z + 0.05]}>
      <Plate
        position={[0, -0.5, 0]}
        width={w}
        height={0.78}
        bg={fell ? C.over : won ? C.safe : C.board}
        border={won ? C.edge : null}
        lines={[{ text: formatSalto(jump.guess, ''), size: 0.86, color: fell || won ? '#ffffff' : C.boardText }]}
      />
      <NamePlate position={[0, -1.24, 0]} width={w} height={0.66} bg={teamHex(team)} name={team.name} />
      {badge && (
        <Plate
          position={[0, -1.94, 0]}
          width={w}
          height={0.7}
          lines={[{ text: badge, size: 0.95, color: jump.over ? C.fell : jump.delta ? C.board : C.none }]}
        />
      )}
    </group>
  );
}

export function SaltoStage({ round, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const isReveal = round.phase === Phase.REVEAL;
  const data = isReveal ? round.phaseData : null;
  const { min = 0, max = 100, unit = '' } = data || round.phaseData?.question || lastQuestion || {};
  const seconds = (data?.revealMs || 9000) / 1000;
  const plan = useMemo(() => planReveal(data), [data]);

  // falésia de partida: uma fila até 3 equipas, daí para cima duas em degraus
  const size = sizeFor(teams.length);
  const rows = teams.length > 3 ? 2 : 1;
  const columns = Math.ceil(teams.length / rows) || 1;
  const pitch = 1.75 * size;
  const ledge = columns * pitch + AWAY;
  const homes = teams.map((_, i) => {
    const back = rows > 1 && i < teams.length - columns;
    const inRow = back ? i : i - (teams.length - columns);
    return { back, at: [-AWAY - (rows > 1 && !back ? columns - 0.5 - inRow : (back ? columns : teams.length) - 0.5 - inRow) * pitch, back ? STEP_UP : 0, back ? -1.9 : 0.6] };
  });

  // u do reveal (null na pergunta). Movimento reduzido: vai direto ao fim.
  const progress = useCallback(() => (isReveal ? (reducedMotion ? 1 : revealProgress(round)) : null), [isReveal, reducedMotion, round]);
  const frontOf = useCallback(() => {
    const u = progress();
    return u === null ? BRIDGE : frontAt(u, plan.edgeX);
  }, [progress, plan]);

  const [beat, setBeat] = useState(0); // 1 = a ponte já parte · 2 = resultado
  useFrame(() => {
    const u = progress();
    const now = u === null ? 0 : u >= BEAT.result ? 2 : u >= BEAT.breakStart ? 1 : 0;
    if (now !== beat) setBeat(now);
  });

  const jumpers = Object.values(plan.jumps);
  const spots = jumpers.map((jump) => jump.x);
  const room = Math.min(3, ...spots.slice(1).map((x, i) => x - spots[i]));
  const winners = jumpers.filter((jump) => jump.rank === 1);
  const stay = isReveal && !jumpers.length;
  const end = isReveal && !stay ? { width: 1, height: 0.62 } : { width: 3.2, height: 1.1 };
  const endLabel = (value) => [{ text: formatSalto(value, isReveal && !stay ? '' : unit), size: 0.9, color: C.board }];

  return (
    <group>
      <Sky />
      <SaltoCamera ledge={ledge} stay={stay} topAt={Math.max(SIGN.y + SIGN.height / 2, rows > 1 ? STEP_UP + 2.55 * size + 0.45 : 0)} progress={progress} />
      <Canyon ledge={ledge} rows={rows} />
      <Bridge frontOf={frontOf} edgeX={plan.edgeX} progress={progress} seconds={seconds} />
      <Plate position={[end.width / 2 + 0.03, -0.78, FACE_Z + 0.04]} {...end} lines={endLabel(min)} />
      {beat < 1 && <Plate position={[BRIDGE - end.width / 2 - 0.03, -0.78, FACE_Z + 0.04]} {...end} lines={endLabel(max)} />}
      <EdgeSign plan={plan} data={data} isReveal={isReveal} progress={progress} reducedMotion={reducedMotion} />
      {teams.map((team, i) => {
        const jump = plan.jumps[team.teamId];
        const answered = !isReveal && answeredTeamIds.includes(team.teamId);
        const [x, y] = homes[i].at;
        return (
          <group key={team.teamId}>
            <Jumper team={team} home={homes[i].at} jump={jump} size={size} progress={progress} seconds={seconds} answered={answered} reducedMotion={reducedMotion} />
            {(!isReveal || !jump) && (
              <NamePlate
                position={homes[i].back ? [x, y + 2.55 * size, -1.9] : [x, y - 0.62, 1.45]}
                width={pitch - 0.1}
                height={0.8}
                bg={answered ? C.safe : teamHex(team)}
                border={answered ? C.board : null}
                prefix={answered ? '✓ ' : ''}
                name={team.name}
              />
            )}
            {jump && <Column team={team} jump={jump} width={room} progress={progress} />}
          </group>
        );
      })}
      {beat >= 2 && !reducedMotion && winners.map((jump) => (
        <group key={jump.teamId} position={[jump.x, 0, 0]} scale={0.5}>
          <Confetti count={Math.round(110 / winners.length)} />
        </group>
      ))}
    </group>
  );
}
