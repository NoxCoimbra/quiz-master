import { useCallback, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { MathUtils, RepeatWrapping } from 'three';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { THEME } from '../../theme';
import { useCanvasTexture } from '../../useCanvasTexture';
import { Beam, Burst, Plate, PopText } from '../effects';
import { makeMotion } from '../../players/cast';
import { Figure, teamHex } from '../shared';
import { Pit } from './Scenery';
import { LOWEST, columnHeight, columnX } from './layout';
import { useAnswerCues, useFallen } from './useFinale';

// A Contagem Final: cada equipa em cima de uma coluna da altura dos seus
// pontos, a afundar-se num poço incandescente. Quem responde fica trancado (a
// coluna para). Zero = a coluna desaparece e fica só a chapa a boiar. O último
// de pé é coroado aqui mesmo: o palco sobrevive ao fim do jogo.

const C = THEME.rounds.finalCountdown;
const LENGTH = 5;
const RADIUS = 0.64;
const GRAVITY = 9;
const FLOAT_Y = 0.42; // altura a que boia a chapa de quem caiu
const CROWNED = 2.4;
const DANGER = 40; // pontos a partir dos quais a coluna treme

function Column({ team, x, score, status, mood, cue, locked, spotlight, calm, over, reducedMotion }) {
  const column = useRef(null);
  const rider = useRef(null);
  const plate = useRef(null);
  const clamp = useRef(null);
  const motion = useRef(null);
  const puppet = useRef(makeMotion());
  const color = teamHex(team);
  const dead = status === 'dead';

  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = C.groove;
      ctx.fillRect(0, 0, w, h * 0.16);
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.fillRect(0, h * 0.16, w, h * 0.12);
    },
    [color]
  );
  const stripes = useCanvasTexture(8, 64, draw);

  const height = status === 'winner' ? CROWNED : columnHeight(score);
  useFrame(({ clock }, rawDelta) => {
    const delta = Math.min(rawDelta, 0.1);
    // 1.º frame (ou TV recarregada): quem já caiu aparece logo afundado
    motion.current ??= { top: dead ? -4 : height, fall: 0, sunk: null, float: FLOAT_Y, plate: dead ? FLOAT_Y : height };
    const now = motion.current;
    const time = clock.elapsedTime;
    if (dead) {
      if (now.top > -3.9 && now.sunk === null) now.sunk = 0;
      if (now.sunk !== null) now.sunk += delta;
      now.fall += GRAVITY * delta;
      now.top = reducedMotion ? -4 : Math.max(-4, now.top - now.fall * delta);
    } else {
      now.top = MathUtils.lerp(now.top, height, reducedMotion ? 1 : 1 - Math.exp(-2.2 * delta));
      now.fall = 0;
    }
    const shiver = !dead && !locked && !calm && score <= DANGER && !reducedMotion ? Math.sin(time * 38) * 0.025 : 0;
    column.current.position.set(shiver, now.top - LENGTH / 2, 0);
    column.current.visible = now.top > -0.2;
    rider.current.visible = now.top > -2.4;
    // na queda o chão foge primeiro: a personagem vai um pouco atrás
    rider.current.position.set(shiver, now.top + (dead ? Math.min(0.5, now.fall * 0.12) : 0), 0);
    puppet.current.action = dead && now.sunk !== null ? { name: 'Fall', time: now.sunk } : null;
    const bob = dead && !reducedMotion ? Math.sin(time * 1.6 + x) * 0.05 : 0;
    // no fim as chapas de quem caiu afundam-se: os lugares leem-se na lista do HUD
    now.float = MathUtils.lerp(now.float, over ? -1.4 : FLOAT_Y, reducedMotion ? 1 : 1 - Math.exp(-1.6 * delta));
    now.plate = dead ? Math.max(now.float, now.top) : now.top;
    plate.current.position.set(shiver, now.plate - (dead ? 0 : 0.46) + bob, RADIUS + 0.05);
    plate.current.rotation.z = bob * 1.2;
    if (clamp.current) clamp.current.position.y = Math.max(0.12, now.top - LOWEST);
  });

  const sinking = useCallback(() => (motion.current?.sunk ? motion.current.sunk - 0.15 : null), []);
  const splash = useCallback(() => {
    const seconds = sinking();
    return seconds === null || seconds < 0 ? null : seconds;
  }, [sinking]);

  return (
    <group position={[x, 0, 0]}>
      <group ref={column}>
        <mesh>
          <cylinderGeometry args={[RADIUS, RADIUS, LENGTH, 28, 1, true]} />
          <meshStandardMaterial map={stripes} map-wrapT={RepeatWrapping} map-repeat={[1, 14]} roughness={0.5} />
        </mesh>
        <mesh position={[0, LENGTH / 2 - 0.05, 0]}>
          <cylinderGeometry args={[RADIUS + 0.06, RADIUS + 0.06, 0.1, 28]} />
          <meshStandardMaterial color={locked ? C.clamp : C.cap} roughness={0.5} />
        </mesh>
      </group>
      <group ref={rider}>
        <Figure team={team} mood={mood} motion={puppet} dimmed={!team.connected} tag={false} scale={0.76} />
        {spotlight && !dead && <Beam color={C.beam} radius={0.95} height={6} opacity={status === 'winner' ? 0.34 : 0.2} floor={0.02} />}
        {cue && <PopText key={cue.seq} text={`${cue.delta > 0 ? '+' : '−'}${Math.abs(cue.delta)}`} color={C[cue.kind]} y={2.3} width={1.35} reducedMotion={reducedMotion} />}
      </group>
      {locked && !dead && (
        <mesh ref={clamp} rotation={[Math.PI / 2, 0, 0]}>
          <torusGeometry args={[RADIUS + 0.06, 0.06, 8, 32]} />
          <meshStandardMaterial color={C.clamp} metalness={0.4} roughness={0.3} />
        </mesh>
      )}
      <group ref={plate}>
        <Plate
          name={team.name || '?'}
          color={color}
          big={dead ? t('FORA', 'OUT') : String(Math.round(score))}
          note={locked && !dead ? t('TRANCADA', 'LOCKED') : null}
          dimmed={dead || !team.connected}
          width={1.5}
          height={0.84}
        />
      </group>
      <Burst seconds={splash} colors={[C.surface, C.surfaceHot, C.surfaceDark]} count={16} spread={1.0} rise={1.3} size={0.24} life={1.3} gravity={reducedMotion ? 0 : 1.1} />
    </group>
  );
}

export function FinalCountdownStage({ round, gameResult, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const cues = useAnswerCues();
  const fallen = useFallen(round);
  const data = round?.phaseData || {};
  // fim: SCOREBOARD da finale e, logo a seguir, o resultado do jogo
  const winnerId = gameResult?.winner?.teamId ?? data.winner?.teamId ?? null;
  const over = !!gameResult || !!data.isFinale;
  const isReveal = round?.phase === Phase.REVEAL;
  const perTeam = Object.fromEntries((isReveal ? data.perTeam || [] : []).map((p) => [p.teamId, p]));
  const isDead = (id) => (over ? id !== winnerId : fallen.has(id));
  const standing = teams.filter((team) => !isDead(team.teamId)).length;
  const winnerIndex = teams.findIndex((team) => team.teamId === winnerId);

  return (
    <>
      <color attach="background" args={[C.background]} />
      <Pit running={round?.phase === Phase.QUESTION} reducedMotion={reducedMotion} />
      {/* no fim as colunas mudam-se para o vencedor ficar ao centro do mostrador */}
      <group position={[over && winnerIndex >= 0 ? -columnX(winnerIndex, teams.length) : 0, 0, 0]}>
      {teams.map((team, i) => {
        const id = team.teamId;
        const dead = isDead(id);
        const cue = !over && !dead && cues[id]?.phaseId === round?.phaseId ? cues[id] : null;
        const locked = !over && (isReveal ? !!perTeam[id]?.answered : answeredTeamIds.includes(id));
        let mood = 'idle';
        if (dead) mood = 'wrong';
        else if (over) mood = winnerId ? 'dance' : 'clap';
        else if (isReveal) mood = perTeam[id]?.answered ? (perTeam[id].correct ? 'correct' : 'wrong') : 'idle';
        else if (cue) mood = cue.kind;
        else if (locked) mood = 'answered';
        else if (team.score <= DANGER) mood = 'nervous';
        return (
          <Column
            key={id}
            team={team}
            x={columnX(i, teams.length)}
            score={team.score}
            status={dead ? 'dead' : over ? 'winner' : 'alive'}
            mood={mood}
            cue={cue}
            locked={locked}
            spotlight={over || standing <= 3}
            calm={isReveal || over}
            over={over}
            reducedMotion={reducedMotion}
          />
        );
      })}
      </group>
    </>
  );
}
