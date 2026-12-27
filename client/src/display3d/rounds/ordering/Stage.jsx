import { useCallback, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, RepeatWrapping } from 'three';
import { ANSWER_LABELS } from '../../../config';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { Confetti } from '../../Confetti';
import { THEME } from '../../theme';
import { fitText, useCanvasTexture } from '../../useCanvasTexture';
import { Figure, NameTag, teamHex } from '../shared';
import { slotX, stageElapsedMs, useBeats } from '../motion';
import { BELT, CRATE, EXIT_MS, LANDINGS, RESULT_MS, arrivalX, beltX } from './layout';

// Ordena Lá Isso: a sala de triagem. Quatro caixas (A–D) dão voltas num tapete
// rolante; no reveal o separador engole-as e devolve-as uma a uma pela ordem
// certa. Cada equipa está à sua consola, com quatro lâmpadas: a ordem que
// submeteu, avaliada à medida que cada caixa pára no seu lugar.

const COLORS = THEME.rounds.ordering;
const answerHex = (i) => THEME.hud[`--color-answer-${i % 4}`];
const LOOP = BELT.end * 2;
const DRIFT = 0.55; // m/s
const BEATS = [...LANDINGS, RESULT_MS];
const CONSOLE = { width: 1.36, z: 0.8 };

function wrapLines(ctx, text, maxWidth) {
  const lines = [''];
  for (const word of String(text).split(' ')) {
    const joined = lines[lines.length - 1] ? `${lines[lines.length - 1]} ${word}` : word;
    if (ctx.measureText(joined).width <= maxWidth || !lines[lines.length - 1]) lines[lines.length - 1] = joined;
    else lines.push(word);
  }
  return lines;
}

// Caixa de uma opção: letra grande + o que lá vai dentro.
function Crate({ index, label, position, round, reducedMotion }) {
  const group = useRef(null);
  const now = useRef(null);
  const color = answerHex(index);
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 12;
      ctx.strokeRect(16, 16, w - 32, h - 32);
      ctx.fillStyle = THEME.answerText[index];
      fitText(ctx, ANSWER_LABELS[index], { x: w / 2, y: h * 0.27, maxWidth: w, size: 150 });
      let size = 74;
      let lines;
      do {
        size -= 4;
        ctx.font = `900 ${size}px "Nunito", system-ui, sans-serif`;
        lines = wrapLines(ctx, label, w - 70);
      } while (size > 34 && (lines.length * size > h * 0.44 || lines.some((line) => ctx.measureText(line).width > w - 70)));
      lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.7 + (i - (lines.length - 1) / 2) * size * 1.05, w - 60));
    },
    [color, index, label]
  );
  const texture = useCanvasTexture(640, 408, draw);

  useFrame(({ clock }, rawDelta) => {
    if (!group.current) return;
    const delta = Math.min(rawDelta, 0.1);
    const elapsed = stageElapsedMs(round);
    now.current ??= { x: beltX(index), landed: elapsed };
    let { x } = now.current;
    if (position === null) {
      // na pergunta: às voltas, sai por uma boca do túnel e volta pela outra
      if (reducedMotion) x = beltX(index);
      else x = MathUtils.euclideanModulo((index - 1.5) * (LOOP / 4) + (elapsed / 1000) * DRIFT + BELT.end, LOOP) - BELT.end;
    } else if (elapsed < EXIT_MS && !reducedMotion) x = Math.min(BELT.end, x + delta * 14);
    else x = reducedMotion && elapsed < LANDINGS[position] ? BELT.end : arrivalX(position, elapsed);
    now.current.x = x;

    const inside = Math.max(0, Math.abs(x) - 5.05) / (BELT.end - 5.05); // encolhe dentro do túnel
    const since = position === null ? -1 : (elapsed - LANDINGS[position]) / 1000;
    const hop = since > 0 && since < 0.45 && !reducedMotion ? Math.sin((since / 0.45) * Math.PI) * 0.22 : 0;
    const rumble = since < 0 && !reducedMotion ? Math.abs(Math.sin(clock.elapsedTime * 9 + index)) * 0.025 : 0;
    group.current.position.set(x, BELT.y + CRATE.height / 2 + hop + rumble, BELT.z);
    group.current.scale.setScalar(Math.max(0.001, 1 - Math.min(1, inside)));
  });

  return (
    <group ref={group}>
      <mesh>
        <boxGeometry args={[CRATE.width, CRATE.height, CRATE.depth]} />
        <meshStandardMaterial color={color} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, CRATE.depth / 2 + 0.01]}>
        <planeGeometry args={[CRATE.width - 0.04, CRATE.height - 0.04]} />
        <meshBasicMaterial map={texture} toneMapped={false} />
      </mesh>
    </group>
  );
}

// Chapa com o número do lugar, à frente do tapete. Acende quando a caixa pára.
function SlotPlate({ slot, lit }) {
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = lit ? COLORS.trim : COLORS.plate;
      ctx.beginPath();
      ctx.arc(w / 2, h / 2, w / 2 - 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.lineWidth = 10;
      ctx.strokeStyle = COLORS.plateText;
      ctx.stroke();
      ctx.fillStyle = COLORS.plateText;
      fitText(ctx, String(slot + 1), { x: w / 2, y: h * 0.54, maxWidth: w - 20, size: 84 });
    },
    [slot, lit]
  );
  const texture = useCanvasTexture(128, 128, draw);
  return (
    <mesh position={[beltX(slot), BELT.y - 0.24, BELT.z + BELT.depth / 2 + 0.05]}>
      <planeGeometry args={[0.56, 0.56]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  );
}

function Belt({ running, reducedMotion }) {
  const lamps = useRef([]);
  const surface = useRef(null);
  const drawRibs = useCallback((ctx, w, h) => {
    ctx.fillStyle = COLORS.beltTop;
    ctx.fillRect(0, 0, w, h);
    ctx.fillStyle = COLORS.trim;
    ctx.fillRect(0, 0, 10, h);
  }, []);
  const ribs = useCanvasTexture(64, 16, drawRibs);
  useFrame(({ clock }, rawDelta) => {
    const { map } = surface.current;
    if (map.wrapS !== RepeatWrapping) {
      map.wrapS = RepeatWrapping;
      map.repeat.set(20, 1);
      map.needsUpdate = true;
    }
    if (running && !reducedMotion) map.offset.x -= Math.min(rawDelta, 0.1) * 0.9;
    lamps.current.forEach((lamp, i) => {
      if (lamp) lamp.color.set(running && !reducedMotion && Math.sin(clock.elapsedTime * 8 + i * Math.PI) > 0 ? COLORS.plate : COLORS.trim);
    });
  });
  return (
    <group position={[0, 0, BELT.z]}>
      <mesh position={[0, BELT.y - 0.07, 0]}>
        <boxGeometry args={[BELT.width, 0.14, BELT.depth]} />
        <meshBasicMaterial ref={surface} map={ribs} toneMapped={false} />
      </mesh>
      <mesh position={[0, BELT.y - 0.4, 0]}>
        <boxGeometry args={[BELT.width, 0.5, BELT.depth - 0.06]} />
        <meshStandardMaterial color={COLORS.beltSide} roughness={0.6} />
      </mesh>
      {[-4.1, 0, 4.1].map((x) => (
        <mesh key={x} position={[x, (BELT.y - 0.6) / 2, 0]}>
          <boxGeometry args={[0.3, BELT.y - 0.6, 0.7]} />
          <meshStandardMaterial color={COLORS.wood} roughness={0.6} />
        </mesh>
      ))}
      {/* bocas do separador, uma em cada ponta */}
      {[-1, 1].map((side, i) => (
        <group key={side} position={[side * 6.1, 0, 0]}>
          <mesh position={[0, 2.25, 0]}>
            <boxGeometry args={[1.5, 4.5, 1.7]} />
            <meshStandardMaterial color={COLORS.machine} roughness={0.5} />
          </mesh>
          <mesh position={[-side * 0.76, BELT.y + 0.85, 0]} rotation={[0, (-side * Math.PI) / 2, 0]}>
            <planeGeometry args={[1.3, 1.7]} />
            <meshBasicMaterial color={COLORS.mouth} toneMapped={false} />
          </mesh>
          {[0.28, -0.28].map((y) => (
            <mesh key={y} position={[0, 1.15 + y, 0.87]}>
              <boxGeometry args={[1.1, 0.14, 0.05]} />
              <meshStandardMaterial color={COLORS.trim} roughness={0.5} />
            </mesh>
          ))}
          <mesh position={[0, 3.45, 0.86]} rotation={[Math.PI / 2, 0, 0]}>
            <cylinderGeometry args={[0.42, 0.42, 0.1, 24]} />
            <meshBasicMaterial
              ref={(material) => {
                lamps.current[i] = material;
              }}
              color={COLORS.trim}
              toneMapped={false}
            />
          </mesh>
        </group>
      ))}
    </group>
  );
}

// Consola: quatro lâmpadas com a ordem submetida + o que valeu.
function Console({ team, answered, value, correctOrder, landed, delta }) {
  const color = teamHex(team);
  // chave primitiva: só repinta quando muda alguma coisa que se veja
  const lampsKey = value && correctOrder ? value.map((v, i) => `${v}${i < landed ? (v === correctOrder[i] ? 'y' : 'n') : '-'}`).join() : '';
  const missed = !!correctOrder && !value;
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = COLORS.screen;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = color;
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, w - 14, h - 14);
      const lamps = lampsKey ? lampsKey.split(',') : [null, null, null, null];
      lamps.forEach((lamp, i) => {
        const x = w * (0.155 + i * 0.23);
        const y = h * 0.36;
        const verdict = lamp?.[1];
        const option = lamp ? Number(lamp[0]) : null;
        ctx.fillStyle = lamp ? answerHex(option) : answered ? COLORS.armed : COLORS.lampOff;
        ctx.globalAlpha = verdict === 'n' ? 0.4 : 1;
        ctx.beginPath();
        ctx.arc(x, y, 50, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.lineWidth = verdict && verdict !== '-' ? 13 : 5;
        ctx.strokeStyle = verdict === 'y' ? '#5fe08a' : verdict === 'n' ? COLORS.wrong : 'rgba(255,255,255,0.6)';
        ctx.stroke();
        ctx.fillStyle = verdict === 'n' ? 'rgba(255,255,255,0.7)' : lamp ? THEME.answerText[option] : answered ? COLORS.plateText : 'rgba(255,255,255,0.45)';
        fitText(ctx, lamp ? ANSWER_LABELS[option] : missed ? '–' : answered ? '✓' : String(i + 1), { x, y: y + 4, maxWidth: 80, size: 60 });
      });
      const text = delta !== null ? `+${delta}` : '';
      if (text) {
        ctx.fillStyle = delta > 0 ? COLORS.armed : 'rgba(255,255,255,0.6)';
        fitText(ctx, text, { x: w / 2, y: h * 0.81, maxWidth: w - 40, size: 72 });
      } else {
        ctx.fillStyle = color;
        ctx.fillRect(w * 0.12, h * 0.77, w * 0.76, 14);
      }
    },
    [color, answered, lampsKey, missed, delta]
  );
  const texture = useCanvasTexture(512, 240, draw);
  return (
    <group position={[0, 0, CONSOLE.z]}>
      <mesh position={[0, 0.36, -0.12]}>
        <boxGeometry args={[CONSOLE.width - 0.26, 0.72, 0.42]} />
        <meshStandardMaterial color={COLORS.wood} roughness={0.6} />
      </mesh>
      <group position={[0, 0.72, 0.1]} rotation={[-0.42, 0, 0]}>
        <mesh position={[0, 0, -0.05]}>
          <boxGeometry args={[CONSOLE.width + 0.08, 0.72, 0.08]} />
          <meshStandardMaterial color={color} roughness={0.5} />
        </mesh>
        <mesh>
          <planeGeometry args={[CONSOLE.width, 0.638]} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
      </group>
      {/* o nome fica no móvel: por cima da cabeça tapava as chapas do tapete */}
      <group position={[0, 0, 0.32]}>
        <NameTag team={team} y={0.2} width={1.36} dimmed={!team.connected} />
      </group>
    </group>
  );
}

// Pulinhos de quem acertou tudo.
function Sorter({ x, celebrating, reducedMotion, children }) {
  const group = useRef(null);
  useFrame(({ clock }) => {
    if (group.current) group.current.position.y = celebrating && !reducedMotion ? Math.abs(Math.sin(clock.elapsedTime * 6 + x)) * 0.18 : 0;
  });
  return <group ref={group}>{children}</group>;
}

export function OrderingStage({ round, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const data = round.phaseData || {};
  const isReveal = round.phase === Phase.REVEAL;
  const question = data.question || lastQuestion;
  const beats = useBeats(round, BEATS);
  const landed = isReveal ? Math.min(4, beats) : 0;
  const settled = isReveal && beats > LANDINGS.length;
  const perTeam = useMemo(() => Object.fromEntries((data.perTeam || []).map((p) => [p.teamId, p])), [data.perTeam]);

  return (
    <group>
      <Belt running={landed < 4} reducedMotion={reducedMotion} />
      {[0, 1, 2, 3].map((slot) => (
        <SlotPlate key={slot} slot={slot} lit={landed > slot} />
      ))}
      {(question?.options || []).map((option, i) => (
        <Crate
          key={`${question.id}-${i}`}
          index={i}
          label={option}
          position={isReveal ? data.correctOrder.indexOf(i) : null}
          round={round}
          reducedMotion={reducedMotion}
        />
      ))}
      {teams.map((team, index) => {
        const mine = perTeam[team.teamId];
        const answered = isReveal ? !!mine?.answered : answeredTeamIds.includes(team.teamId);
        const mood = !settled
          ? answered ? 'answered' : 'idle'
          : mine?.correct ? 'win' : mine?.correctPositions ? 'correct' : 'wrong';
        return (
          <group key={team.teamId} position={[slotX(index, teams.length), 0, 0]}>
            <Sorter x={index} celebrating={settled && !!mine?.correct} reducedMotion={reducedMotion}>
              <group position={[0, 0.16, 0]}>
                <Figure team={team} mood={mood} dimmed={!team.connected} scale={0.78} tag={false} />
              </group>
            </Sorter>
            <Console
              team={team}
              answered={answered}
              value={isReveal ? mine?.value || null : null}
              correctOrder={isReveal ? data.correctOrder : null}
              landed={landed}
              delta={settled ? mine?.delta ?? 0 : null}
            />
          </group>
        );
      })}
      {settled && !reducedMotion && (data.perTeam || []).some((p) => p.correct) && <Confetti count={100} />}
    </group>
  );
}
