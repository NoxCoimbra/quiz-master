import { useCallback, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Object3D } from 'three';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { Confetti } from '../../Confetti';
import { makeMotion } from '../../players/cast';
import { THEME } from '../../theme';
import { PopText } from '../effects';
import { Figure, TagLayer, clamp01, phaseElapsedMs } from '../shared';
import { planTravel, turnTo } from '../travel';
import { Bag, Cage, Mark, Table, Vault } from './Scenery';
import {
  ALARM_MS, BAG_AT, CAGE_FALL_MS, CAGE_MS, FIGURE, FLIGHT_MS, GAIN_MS, OUT, RUN_MS, SHOW_MS, TABLE, TOSS_MS, VERDICT_MS, bagSize, exitMarks, insideSlot, outsideSlot,
} from './layout';

// O Cofre. Cada equipa tem um lugar fixo dentro do cofre, com o saco ao lado (cresce a
// cada certa) e uma marca no chão que diz o estado dela. Errar: alarme, cai-lhe uma
// jaula em cima e o saco voa para a mesa. Decisões: a marca acende quando a equipa já
// decidiu (não diz o quê); na revelação mostram-se todas juntas e quem sai corre pela
// porta com o saco, para cá fora, onde recebe a sua parte da mesa.
// Tempos e geometria em layout.js; tudo é função do estado + milissegundos de fase.

const C = THEME.rounds.cofre;
const TALL = 1.95;
const LAND_MS = TOSS_MS + FLIGHT_MS;
const EMPTY = {};
const far = (from, to) => Math.hypot(from.x - to[0], from.z - to[2]) > 0.35;

// O que faz uma equipa aos `ms` da fase. `from` = onde estava quando a fase começou.
function perform(plan, ms, from) {
  const { kind, home, away, order } = plan;
  const rest = (spot, extra) => ({ x: spot[0], y: spot[1], z: spot[2], turn: 0, speed: 0, lean: 0, action: null, ...extra });
  const base = kind === 'outside' ? away : home;

  if (kind === 'leave') {
    const run = planTravel([home, away], { pace: 'run', within: RUN_MS / 1000 });
    const s = (ms - plan.exitAt) / 1000 - order * 0.05;
    if (s < 0) return rest(home, { mood: plan.gained && ms >= GAIN_MS ? 'correct' : 'answered' });
    const pose = run.at(s, 0, 0);
    return { ...pose, mood: pose.moving ? 'idle' : 'win' };
  }
  // assalto novo: toda a gente volta a entrar a correr
  if (from && far(from, base)) {
    const pose = planTravel([[from.x, 0, from.z], base], { pace: 'run', within: 1.5 }).at(ms / 1000 - 0.15 - order * 0.06, 0, 0);
    if (pose.moving || ms < 150) return { ...pose, mood: 'idle' };
  }
  switch (kind) {
    case 'outside':
      return rest(away, { mood: 'idle', look: [TABLE.x, 1.2, 0] });
    case 'caged':
      return rest(home, { mood: 'lose' });
    case 'gain':
      return rest(home, { mood: ms >= GAIN_MS ? 'correct' : 'answered' });
    case 'caught': {
      const mood = ms < VERDICT_MS ? 'nervous' : ms < ALARM_MS ? 'wrong' : ms < CAGE_MS + CAGE_FALL_MS + 900 ? 'cower' : 'lose';
      return rest(home, { mood });
    }
    default:
      return rest(home, { mood: plan.acted ? 'answered' : plan.tense ? 'nervous' : 'idle', look: plan.watch || null });
  }
}

function Runner({ team, plan, round, spotsRef, reducedMotion, dimmed, pop }) {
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
    const pose = reducedMotion ? { ...perform(plan, 60000, null), action: null, speed: 0, lean: 0 } : perform(plan, phaseElapsedMs(round), now.from);
    const { x, y, z } = pose;
    now.last = { x, y, z };
    const before = now.turn;
    now.turn = reducedMotion ? pose.turn : turnTo(before, pose.turn, 1 - Math.exp(-20 * delta));
    Object.assign(motion.current, { speed: pose.speed, action: pose.action, look: pose.look || null });
    motion.current.turning = pose.speed || pose.action ? 0 : Math.abs(now.turn - before) / delta;
    group.current.visible = true;
    group.current.position.set(x, y, z);
    body.current.rotation.set(pose.lean, now.turn, 0, 'YXZ');
    spotsRef.current[team.teamId] = { x, y, z, moving: !!pose.moving };
    if (pose.mood !== mood) setMood(pose.mood);
  });

  return (
    <group ref={group} visible={false}>
      <group ref={body}>
        <Figure team={team} mood={mood} motion={motion} dimmed={dimmed} scale={FIGURE} tag={false} />
      </group>
      {pop && <PopText key={pop.key} text={pop.text} color={pop.color} y={2.5} width={1.5} reducedMotion={reducedMotion} />}
    </group>
  );
}

// O saco de uma equipa: anda com ela, cresce com o que leva e, se ela for apanhada,
// voa para a mesa. `bag`: { value, tossed } — tossed: já foi (ou vai agora) para a mesa.
function TeamBag({ teamId, bag, home, round, spotsRef, reducedMotion }) {
  const group = useRef(null);
  const size = useRef(bagSize(bag.value));
  useFrame((_, rawDelta) => {
    if (!group.current) return;
    const spot = spotsRef.current[teamId];
    const ms = reducedMotion ? 60000 : phaseElapsedMs(round);
    const flight = bag.toss ? (ms - TOSS_MS) / FLIGHT_MS : -1;
    group.current.visible = !!spot && !bag.gone && flight < 1;
    if (!group.current.visible) return;
    const k = reducedMotion ? 1 : 1 - Math.exp(-9 * Math.min(rawDelta, 0.1));
    size.current += (bagSize(bag.value) - size.current) * k;
    group.current.scale.setScalar(size.current);
    if (flight > 0) {
      const u = clamp01(flight);
      const from = [home[0] + BAG_AT[0], 0, home[2] + BAG_AT[2]];
      group.current.position.set(
        from[0] + (TABLE.x - from[0]) * u,
        TABLE.height * u + 2.3 * 4 * u * (1 - u),
        from[2] + (TABLE.z - from[2]) * u
      );
      group.current.rotation.z = u * 5;
      return;
    }
    group.current.rotation.z = 0;
    // a correr, o saco vai colado a quem o leva
    group.current.position.set(spot.x + BAG_AT[0] * (spot.moving ? 0.7 : 1), spot.moving ? 0.55 : 0, spot.z + BAG_AT[2]);
  });
  return (
    <group ref={group} visible={false}>
      <Bag />
    </group>
  );
}

// A parte da mesa de quem sai: moedas a voar da mesa para cada um.
function Payout({ targets, round, at, reducedMotion }) {
  const mesh = useRef(null);
  const dummy = useMemo(() => new Object3D(), []);
  const each = 5;
  useFrame(() => {
    if (!mesh.current) return;
    const ms = phaseElapsedMs(round) - at;
    mesh.current.visible = !reducedMotion && ms >= 0 && ms < FLIGHT_MS + each * 70;
    if (!mesh.current.visible) return;
    targets.forEach((to, n) => {
      for (let j = 0; j < each; j++) {
        const u = clamp01((ms - j * 70) / FLIGHT_MS);
        dummy.position.set(TABLE.x + (to[0] - TABLE.x) * u, TABLE.height + 0.2 + (1.1 - TABLE.height) * u + 2.2 * 4 * u * (1 - u), TABLE.z + (to[2] - TABLE.z) * u);
        dummy.rotation.set(u * 9, 0, u * 7);
        dummy.scale.setScalar(u <= 0 || u >= 1 ? 0.0001 : 1);
        dummy.updateMatrix();
        mesh.current.setMatrixAt(n * each + j, dummy.matrix);
      }
    });
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, Math.max(1, targets.length * each)]} frustumCulled={false} visible={false}>
      <cylinderGeometry args={[0.15, 0.15, 0.05, 14]} />
      <meshBasicMaterial color={C.coin} toneMapped={false} />
    </instancedMesh>
  );
}

const PLATE = {
  bag: (value) => ({ text: String(value), bg: C.paper, fg: C.ink, border: C.trim }),
  banked: (value) => ({ text: `+${value}`, bg: C.banked, fg: '#ffffff', border: '#ffffff' }),
  leaves: () => ({ text: t('SAI', 'OUT'), bg: C.banked, fg: '#ffffff', border: '#ffffff' }),
  stays: () => ({ text: t('FICA', 'STAYS'), bg: C.stay, fg: C.ink, border: '#ffffff' }),
  decided: (value) => ({ text: `✓ ${value}`, bg: C.decided, fg: C.ink, border: '#ffffff' }),
  caught: () => ({ text: t('apanhada', 'caught'), bg: C.caught, fg: '#ffffff', border: '#ffffff' }),
};

// Nome de cada equipa com o que leva no saco (ou o que já guardou) por cima.
function Tags({ cast, spotsRef, reducedMotion }) {
  const tags = useMemo(
    () =>
      cast.map((plan) => ({
        id: plan.id,
        team: plan.team,
        dimmed: !plan.team.connected,
        value: plan.plate,
        prefer: 'above',
        strict: true,
        tall: TALL,
        read: (out) => {
          const spot = spotsRef.current[plan.id];
          if (!spot) return false;
          out.set(spot.x, spot.y, spot.z);
          return true;
        },
      })),
    [cast, spotsRef]
  );
  // as etiquetas não tapam a placa da MESA
  const solids = useCallback((project) => {
    const at = project(TABLE.x, TABLE.height / 2 - 0.04, TABLE.z + TABLE.depth / 2);
    const [w, h] = [0.8 * at.scale, 0.38 * at.scale];
    return [{ box: { x0: at.x - w, x1: at.x + w, y0: at.y - h, y1: at.y + h }, weight: 6000 }];
  }, []);
  return <TagLayer tags={tags} solids={solids} reducedMotion={reducedMotion} />;
}

export function CofreStage({ round, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const data = round.phaseData || EMPTY;
  const isReveal = round.phase === Phase.REVEAL;
  const done = round.phase === Phase.DECISION ? data.done || null : null;
  const deciding = round.phase === Phase.DECISION && !done;
  const final = isReveal && !!data.final;
  const marks = useMemo(() => exitMarks(final), [final]);
  const spots = useRef({});

  // em que ponto do guião vamos: só re-renderiza quando se passa um marco
  const beats = useMemo(
    () => (isReveal ? [VERDICT_MS, GAIN_MS, ALARM_MS, CAGE_MS, LAND_MS, marks.exit, marks.share, marks.bank] : done ? [SHOW_MS, marks.exit, marks.share, marks.bank] : []),
    [isReveal, done, marks]
  );
  const [tick, setTick] = useState({ phaseId: null, ms: 0 });
  useFrame(() => {
    const ms = reducedMotion ? 60000 : phaseElapsedMs(round);
    const passed = beats.filter((beat) => ms >= beat).at(-1) ?? 0;
    if (tick.phaseId !== round.phaseId || tick.ms !== passed) setTick({ phaseId: round.phaseId, ms: passed });
  });
  const reached = tick.phaseId === round.phaseId ? tick.ms : 0;
  const after = useCallback((ms) => reached >= ms, [reached]);

  const scene = useMemo(() => {
    const perTeam = Object.fromEntries((data.perTeam || []).map((p) => [p.teamId, p]));
    const leavers = Object.fromEntries(((isReveal ? data.leavers : done?.leavers) || []).map((l) => [l.teamId, l]));
    const inside = data.inside || [];
    const out = data.out || {};
    return teams.map((team, i) => {
      const id = team.teamId;
      const mine = perTeam[id];
      const plan = { id, team, order: i, home: insideSlot(i, teams.length), away: outsideSlot(i, teams.length), mine, leaver: leavers[id] || null, was: out[id] || null };
      if (plan.leaver) return { ...plan, kind: 'leave', exitAt: marks.exit, gained: mine?.gained || 0 };
      if (isReveal && mine?.caught) return { ...plan, kind: 'caught' };
      if (isReveal && mine?.inHeist && mine.correct) return { ...plan, kind: 'gain', gained: mine.gained };
      if (out[id]?.how === 'caught') return { ...plan, kind: 'caged' };
      if (inside.includes(id)) return { ...plan, kind: 'inside' };
      return { ...plan, kind: 'outside' }; // já saiu (ou entrou no jogo a meio do assalto)
    });
  }, [teams, data, isReveal, done, marks]);

  // o que cada equipa mostra agora: saco, placa, cor da marca, texto que salta
  const cast = useMemo(() => scene.map((plan) => {
    const { id, kind, mine, leaver, was } = plan;
    const acted = answeredTeamIds.includes(id);
    let bag = { value: data.bags?.[id] ?? 0 };
    let plate = PLATE.bag(bag.value);
    let mark = acted ? C.decided : C.waiting;
    let pop = null;
    let caged = false;
    switch (kind) {
      case 'leave': {
        const before = isReveal && !after(GAIN_MS) ? leaver.bag - plan.gained : leaver.bag;
        bag = { value: before };
        // nas decisões a placa diz SAI até a equipa arrancar; depois, o saco e, por fim, o que guardou
        plate = after(marks.bank) ? PLATE.banked(leaver.total) : done && after(SHOW_MS) && !after(marks.exit) ? PLATE.leaves() : PLATE.bag(before);
        if (isReveal) mark = after(VERDICT_MS) ? C.right : C.waiting;
        else mark = after(SHOW_MS) ? C.right : C.decided;
        if (isReveal && after(GAIN_MS) && plan.gained) pop = { key: `${round.phaseId}-gain`, text: `+${plan.gained}`, color: C.banked };
        break;
      }
      case 'gain':
        bag = { value: after(GAIN_MS) ? mine.bag : mine.bag - mine.gained };
        plate = PLATE.bag(bag.value);
        mark = after(VERDICT_MS) ? C.right : C.waiting;
        if (after(GAIN_MS)) pop = { key: `${round.phaseId}-gain`, text: `+${mine.gained}`, color: C.banked };
        break;
      case 'caught':
        bag = { value: mine.dropped, toss: mine.dropped > 0, gone: mine.dropped <= 0 && after(TOSS_MS) };
        plate = after(ALARM_MS) ? PLATE.caught() : PLATE.bag(mine.dropped);
        mark = after(VERDICT_MS) ? C.wrong : C.waiting;
        caged = true;
        break;
      case 'caged':
        bag = { value: 0, gone: true };
        plate = PLATE.caught();
        mark = C.alarmOff;
        caged = true;
        break;
      case 'outside':
        bag = { value: was?.amount || 0, gone: !was };
        plate = was ? PLATE.banked(was.amount) : null;
        mark = null;
        break;
      default:
        // já decidiu: vê-se que sim, não se vê o quê
        if (deciding && acted) plate = PLATE.decided(bag.value);
        if (done) mark = after(SHOW_MS) ? C.stay : C.decided;
        if (done && after(SHOW_MS)) plate = PLATE.stays();
    }
    const tense = kind === 'inside' && (deciding || !!done || round.phase === Phase.QUESTION);
    return { ...plan, bag, plate, mark, pop, caged, acted: acted && !done, tense, watch: done && after(marks.exit) ? [OUT.x0, 1, 0.5] : null };
  }), [scene, answeredTeamIds, data, isReveal, done, deciding, marks, after, round.phaseId, round.phase]);

  const dropped = (data.perTeam || []).reduce((sum, p) => sum + (p.dropped || 0), 0);
  let table = data.table ?? 0;
  if (isReveal) table = !after(LAND_MS) ? data.tableBefore ?? table : final && after(marks.share) ? table : (data.tableBefore ?? 0) + dropped;
  else if (done) table = after(marks.share) ? done.tableAfter : done.tableBefore;

  const anyCaught = isReveal && (data.perTeam || []).some((p) => p.caught);
  const alarm = useCallback(() => {
    if (!anyCaught) return null;
    const ms = phaseElapsedMs(round) - ALARM_MS;
    return ms < 0 ? null : ms / 1000;
  }, [anyCaught, round]);

  const payTo = useMemo(() => scene.filter((plan) => plan.kind === 'leave' && plan.leaver.share > 0).map((plan) => plan.away), [scene]);
  const celebrate = !reducedMotion && cast.some((plan) => plan.kind === 'leave') && after(marks.bank);

  return (
    <group>
      <Vault last={!!data.last && round.phase === Phase.QUESTION} alarm={alarm} reducedMotion={reducedMotion} />
      <Table value={table} />
      {cast.map((plan) => (
        <group key={plan.id}>
          {plan.mark && <Mark at={plan.home} color={plan.mark} />}
          <Runner
            team={plan.team}
            plan={plan}
            round={round}
            spotsRef={spots}
            reducedMotion={reducedMotion}
            dimmed={!plan.team.connected || plan.kind === 'caged' || (plan.kind === 'caught' && after(CAGE_MS))}
            pop={plan.pop}
          />
          <TeamBag teamId={plan.id} bag={plan.bag} home={plan.home} round={round} spotsRef={spots} reducedMotion={reducedMotion} />
          {plan.caged && (
            <group position={plan.home}>
              <Cage since={() => (plan.kind === 'caged' ? Infinity : phaseElapsedMs(round) >= CAGE_MS ? phaseElapsedMs(round) - CAGE_MS : null)} reducedMotion={reducedMotion} />
            </group>
          )}
        </group>
      ))}
      {payTo.length > 0 && <Payout targets={payTo} round={round} at={marks.share} reducedMotion={reducedMotion} />}
      <Tags cast={cast} spotsRef={spots} reducedMotion={reducedMotion} />
      {celebrate && (
        <group position={[(OUT.x0 + OUT.x1) / 2, 0, 0.4]} scale={0.45}>
          <Confetti count={70} />
        </group>
      )}
    </group>
  );
}
