import { useCallback, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { Confetti } from '../../Confetti';
import { makeMotion } from '../../players/cast';
import { THEME } from '../../theme';
import { Burst } from '../effects';
import { Figure, TagLayer, phaseElapsedMs } from '../shared';
import { planTravel, turnTo } from '../travel';
import { Building, PlankFloor, Sign } from './Scenery';
import {
  CHEER, DECK, FIGURE, FOAM, LAUNCH, RUMBLE, RUN, SIDE, SIGN, SPLASH_AFTER, START, TOLD, fallAt, fallPose, isBackRow, pitSlot, plankTimes, sideSlot, startSlot,
} from './layout';

// O Chão Cai. Pergunta: as equipas esperam na linha, aflitas; quem já respondeu está
// pronto a arrancar. Reveal: correm para o lado que escolheram, silêncio, o lado errado
// treme e desfaz-se tábua a tábua, e quem lá está vai parar à espuma do fundo — tal como
// quem não escolheu, porque a linha de espera também cai. Onda nova: o fundo devolve-os.
// Tempos e geometria em layout.js; tudo é função do estado + segundos de fase.

const COLORS = THEME.rounds.chaoCai;
const DUST = ['#d9c7a3', '#b99f78', '#efe3c8'];
const FOAM_BITS = ['#f2b134', '#e4572e', '#2a9d8f', '#f6ecd4'];
const HANG = 0.14; // s no ar antes de cair: tempo para perceber
const NONE = [];

// O que faz uma equipa no segundo `time` da fase. `from` = onde estava quando a fase
// começou (null se a TV acabou de ligar).
function perform(plan, time, from) {
  const { kind, home, order } = plan;
  const rest = (spot, extra) => ({ x: spot[0], y: spot[1], z: spot[2], turn: 0, speed: 0, lean: 0, action: null, ...extra });

  if (kind === 'pit') return rest(plan.pit, { mood: 'lose', look: [plan.pit[0] * 0.6, 4.6, 9] });

  if (kind === 'line') {
    const mood = plan.answered ? 'buzz' : 'nervous';
    if (from && from.y < DECK - 0.4) {
      // sai disparado do fundo pela linha de espera
      const s = time - plan.launchAt;
      if (s < 0) return rest([from.x, from.y, from.z], { mood: 'idle', look: [from.x, 6, from.z + 4] });
      const u = Math.min(1, s / LAUNCH.air);
      const x = from.x + (home[0] - from.x) * u;
      if (u < 1) return { ...rest([x, from.y + (DECK - from.y) * u + 6.2 * u * (1 - u), from.z + (home[2] - from.z) * u]), action: { name: 'JumpAir', time: s }, mood };
      return rest(home, { action: { name: 'Land', time: s - LAUNCH.air }, mood });
    }
    const spot = from ? [from.x, DECK, from.z] : home;
    return { ...planTravel([spot, home], { within: 1.2 }).at(time - 0.1 - order * 0.05, 0, 0), mood };
  }

  // reveal
  const start = from && from.y > DECK - 0.4 ? [from.x, DECK, from.z] : plan.line;
  const run = planTravel([start, home], { pace: 'run', within: RUN.arrive - plan.leaveAt });
  if (plan.fallAt === null || time < plan.fallAt) {
    const pose = run.at(time - plan.leaveAt, 0, 0);
    let mood = 'nervous';
    let look = null;
    if (plan.fallAt !== null && time > RUMBLE + 0.15) mood = 'cower';
    else if (time > CHEER + order * 0.08 && plan.fallAt === null) mood = plan.winner ? 'win' : 'correct';
    else if (time > TOLD) {
      mood = 'idle';
      look = plan.watch; // olha para o buraco
    } else if (!pose.moving && time > RUMBLE) look = [pose.x * 1.02, DECK, pose.z + 1.1]; // o chão está a mexer?
    return { ...pose, mood, look };
  }
  const s = time - plan.fallAt;
  if (s < HANG) return rest(home, { action: { name: 'Fall', time: s }, mood: 'nervous' });
  const { x, y, z, stage } = fallPose(home, plan.pit, s - HANG);
  if (stage !== 'floating') return rest([x, y, z], { action: { name: 'Fall', time: s }, mood: 'dizzy', hidden: stage === 'under', turn: stage === 'fall' ? s * 1.4 : 0 });
  return rest([x, y, z], { mood: s < 3.4 ? 'dizzy' : 'lose' });
}

function Runner({ team, plan, round, spotsRef, reducedMotion }) {
  const group = useRef(null);
  const body = useRef(null);
  const memory = useRef({ phaseId: null, from: null, last: null, turn: 0 });
  const motion = useRef(makeMotion());
  const [mood, setMood] = useState('idle');

  useFrame((_, rawDelta) => {
    if (!group.current) return;
    const delta = Math.max(1e-4, Math.min(rawDelta, 0.1));
    const now = memory.current;
    if (now.phaseId !== round.phaseId) Object.assign(now, { phaseId: round.phaseId, from: now.last });
    // movimento reduzido: cada momento aparece já na pose final
    const seconds = phaseElapsedMs(round) / 1000;
    const pose = reducedMotion ? { ...perform(plan, seconds < TOLD ? RUMBLE - 0.1 : 60, null), action: null, speed: 0, lean: 0 } : perform(plan, seconds, now.from);
    const { x, y, z } = pose;
    now.last = { x, y, z };
    const before = now.turn;
    now.turn = reducedMotion ? pose.turn : turnTo(before, pose.turn, 1 - Math.exp(-20 * delta));
    Object.assign(motion.current, { speed: pose.speed, action: pose.action, look: pose.look || null });
    motion.current.turning = pose.speed || pose.action ? 0 : Math.abs(now.turn - before) / delta;
    group.current.visible = !pose.hidden;
    group.current.position.set(x, y, z);
    body.current.rotation.set(pose.lean, now.turn, 0, 'YXZ');
    spotsRef.current[team.teamId] = { x, y, z, hidden: pose.hidden, down: y < DECK - 0.5, moving: !!pose.action };
    if (pose.mood !== mood) setMood(pose.mood);
  });

  return (
    <group ref={group} visible={false}>
      <group ref={body}>
        <Figure team={team} mood={mood} motion={motion} dimmed={!team.connected} scale={FIGURE} tag={false} />
      </group>
    </group>
  );
}

// Nomes por cima da cabeça; nos lados e no fundo, por baixo, para não taparem as placas
// nem as caras.
function RunnerTags({ teams, spotsRef, reducedMotion }) {
  // onde está cada uma: d(own) no fundo, s(ide) à frente num dos lados, u(p) no resto
  const [places, setPlaces] = useState('');
  useFrame(() => {
    const now = teams.map((team) => {
      const spot = spotsRef.current[team.teamId];
      return !spot ? 'u' : spot.down ? 'd' : spot.z < 1.2 && !isBackRow(spot.z) ? 's' : 'u';
    }).join('');
    if (now !== places) setPlaces(now);
  });
  // as etiquetas não tapam VERDADEIRO / FALSO
  const solids = useCallback((project) => [-1, 1].map((side) => {
    const at = project(side * SIDE.x, SIGN.y, SIGN.z);
    const [w, h] = [(SIGN.width / 2) * at.scale, (SIGN.width / 8) * at.scale];
    return { box: { x0: at.x - w, x1: at.x + w, y0: at.y - h, y1: at.y + h }, weight: 700 };
  }), []);
  const tags = useMemo(
    () =>
      teams.map((team, i) => {
        const pit = places[i] === 'd';
        const below = pit || places[i] === 's';
        return {
          id: team.teamId,
          team,
          dimmed: !team.connected,
          prefer: below ? 'below' : 'above',
          strict: pit,
          tall: pit ? 1.2 : 2.15,
          read: (out) => {
            const spot = spotsRef.current[team.teamId];
            if (!spot || spot.hidden || (spot.down && spot.moving)) return false;
            out.set(spot.x, spot.down ? FOAM - 0.1 : spot.y, spot.z + (spot.down ? 0.5 : 0));
            return true;
          },
        };
      }),
    [teams, places, spotsRef]
  );
  return <TagLayer tags={tags} solids={solids} reducedMotion={reducedMotion} />;
}

export function ChaoCaiStage({ round, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const data = round.phaseData;
  const isReveal = round.phase === Phase.REVEAL;
  const spots = useRef({});
  const seconds = useCallback(() => phaseElapsedMs(round) / 1000, [round]);

  // ordem por que responderam: quem se decidiu primeiro arranca primeiro. No reveal a
  // store já a esqueceu, por isso guarda-se aqui (TV recarregada: ordem da fila).
  const [decided, setDecided] = useState(NONE);
  if (!isReveal && answeredTeamIds !== decided) setDecided(answeredTeamIds);

  const [told, setTold] = useState({ phaseId: null, step: 0 });
  useFrame(() => {
    const now = !isReveal ? 0 : seconds() >= CHEER ? 2 : seconds() >= TOLD ? 1 : 0;
    if (told.phaseId !== round.phaseId || told.step !== now) setTold({ phaseId: round.phaseId, step: now });
  });
  const step = isReveal && told.phaseId === round.phaseId ? told.step : 0;

  const scene = useMemo(() => {
    const perTeam = Object.fromEntries((data?.perTeam || []).map((p) => [p.teamId, p]));
    const alive = data?.alive || [];
    const inWave = teams.filter((team) => (isReveal ? perTeam[team.teamId]?.inWave : alive.includes(team.teamId)));
    const sides = { true: [], false: [] };
    if (isReveal) inWave.forEach((team) => sides[perTeam[team.teamId].value]?.push(team.teamId));
    const winners = data?.waveOver ? data.waveWinnerIds || [] : [];
    const hurry = inWave.map((team) => team.teamId).sort((a, b) => (decided.indexOf(a) + 99) % 99 - (decided.indexOf(b) + 99) % 99);

    const plans = Object.fromEntries(
      teams.map((team, i) => {
        const id = team.teamId;
        const pit = pitSlot(i, teams.length);
        const order = inWave.indexOf(team);
        if (order < 0) return [id, { kind: 'pit', pit, order: 0 }];
        const line = startSlot(order, inWave.length);
        if (!isReveal) return [id, { kind: 'line', home: line, pit, order, launchAt: LAUNCH.wait + order * 0.05, answered: false }];
        const mine = perTeam[id];
        const side = sides[mine.value];
        return [id, {
          kind: 'run', order, line, pit,
          home: side ? sideSlot(mine.value ? -1 : 1, side.indexOf(id), side.length) : line,
          leaveAt: RUN.first + (RUN.spread * hurry.indexOf(id)) / Math.max(1, hurry.length - 1),
          fell: mine.fell, fallAt: null,
          winner: winners.includes(id),
          watch: [(data.correct ? 1 : -1) * SIDE.x, 0.6, SIDE.z],
        }];
      })
    );
    // as vítimas caem uma a uma, de fora para dentro
    const falling = Object.values(plans).filter((plan) => plan.fell).sort((a, b) => Math.abs(b.home[0]) - Math.abs(a.home[0]));
    falling.forEach((plan, i) => {
      plan.fallAt = fallAt(i, falling.length);
    });
    const victims = falling.map((plan) => ({ x: plan.home[0], z: plan.home[2], at: plan.fallAt }));
    const floor = (one) => plankTimes(one, victims);
    return {
      plans, falling,
      planks: { yes: floor({ ...SIDE, x: -SIDE.x }), no: floor(SIDE), start: floor(START) },
      splashes: falling.map((plan) => ({ x: plan.home[0], z: plan.home[2], at: plan.fallAt + HANG + SPLASH_AFTER })),
    };
  }, [teams, data, isReveal, decided]);

  // por onde sai quem volta do fundo numa onda nova
  const hatches = useMemo(
    () => (!isReveal && data?.questionInWave === 1 && data.wave > 1 ? Object.values(scene.plans).filter((plan) => plan.kind === 'line').map((plan) => ({ x: plan.home[0], at: plan.launchAt + LAUNCH.air * 0.3 })) : NONE),
    [scene, isReveal, data]
  );

  const correct = isReveal ? data.correct : null;
  const undecided = isReveal && (data.perTeam || []).some((p) => p.inWave && !p.answered);
  const celebrate = step === 2 && data.waveOver && data.waveWinnerIds?.length > 0 && !reducedMotion;
  const floors = { seconds, reducedMotion };

  return (
    <group>
      <Building seconds={seconds} splashes={scene.splashes} reducedMotion={reducedMotion} />
      <PlankFloor {...floors} planks={scene.planks.yes} color={COLORS.yes} falling={correct === false} />
      <PlankFloor {...floors} planks={scene.planks.no} color={COLORS.no} falling={correct === true} />
      <PlankFloor {...floors} planks={scene.planks.start} color="#3d7f8c" falling={undecided} hatches={hatches} />
      <Sign x={-SIDE.x} label={t('✓ VERDADEIRO', '✓ TRUE')} color={COLORS.yes} lit={step > 0 && correct === true} faded={step > 0 && correct === false} />
      <Sign x={SIDE.x} label={t('✗ FALSO', '✗ FALSE')} color={COLORS.no} lit={step > 0 && correct === false} faded={step > 0 && correct === true} />
      {teams.map((team) => {
        const plan = scene.plans[team.teamId];
        return (
          <Runner
            key={team.teamId}
            team={team}
            plan={plan.kind === 'line' && answeredTeamIds.includes(team.teamId) ? { ...plan, answered: true } : plan}
            round={round}
            spotsRef={spots}
            reducedMotion={reducedMotion}
          />
        );
      })}
      {!reducedMotion && scene.falling.map((plan) => <Puffs key={plan.home.join()} plan={plan} seconds={seconds} />)}
      <RunnerTags teams={teams} spotsRef={spots} reducedMotion={reducedMotion} />
      {celebrate && (
        <group position={[0, DECK, 0]}>
          <Confetti count={120} />
        </group>
      )}
    </group>
  );
}

// Pó onde o chão falhou e salpico de espuma onde bateu.
function Puffs({ plan, seconds }) {
  const since = useCallback((at) => {
    const s = seconds() - at;
    return s < 0 ? null : s;
  }, [seconds]);
  const dust = useCallback(() => since(plan.fallAt + 0.05), [since, plan]);
  const splash = useCallback(() => since(plan.fallAt + HANG + SPLASH_AFTER), [since, plan]);
  return (
    <group position={[plan.home[0], 0, plan.home[2]]}>
      <group position={[0, DECK + 0.05, 0.1]}>
        <Burst seconds={dust} colors={DUST} count={12} spread={0.95} rise={0.35} size={0.24} life={0.95} />
      </group>
      <group position={[0, FOAM, 0]}>
        <Burst seconds={splash} colors={FOAM_BITS} count={14} spread={0.9} rise={1.4} size={0.15} life={1.0} gravity={1.1} />
      </group>
    </group>
  );
}
