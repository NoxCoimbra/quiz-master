import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Object3D } from 'three';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { Confetti } from '../../Confetti';
import { THEME } from '../../theme';
import { Figure, NameTag, clamp01, smooth } from '../shared';
import { DeltaTag, Mover, slotX, stageElapsedMs, useBeats } from '../motion';
import { Machine } from './Machine';
import { CLIP } from '../travel';
import { LADDER_Z, ROW_Z, TOWER, WHEEL } from './layout';

// Roleta da Sorte: uma roda gigante num móvel de madeira. A equipa sorteada sobe
// à torre e puxa a alavanca; depois desce, responde-se à pergunta, e o efeito
// acontece mesmo: moedas mudam de mãos, cai um presente, trocam-se lugares.

const COLORS = THEME.rounds.wheel;
const BASE_MS = 500; // moedas da roda para quem acertou
const EFFECT_MS = 1700; // o efeito da roleta
const FLIGHT_MS = 900;
const BEATS = [BASE_MS + FLIGHT_MS, EFFECT_MS, EFFECT_MS + FLIGHT_MS];
const PER_FLIGHT = 7;
const MAX_COINS = PER_FLIGHT * 18;

// Quem gira: espera agarrado à alavanca e puxa-a no instante em que a roda arranca.
const GRIP = { name: 'PullLever', time: CLIP.pull - 0.04, hold: true };
const HUB = [0, WHEEL.y, WHEEL.z];

// Moedas em arco de um sítio para outro; pura função do tempo do reveal.
function Coins({ round, flights }) {
  const mesh = useRef(null);
  const dummy = useMemo(() => new Object3D(), []);
  useEffect(() => {
    const color = new Color(COLORS.coin);
    for (let i = 0; i < MAX_COINS; i++) mesh.current.setColorAt(i, color);
    mesh.current.instanceColor.needsUpdate = true;
  }, []);
  useFrame(() => {
    const elapsed = stageElapsedMs(round);
    for (let i = 0; i < MAX_COINS; i++) {
      const flight = flights[Math.floor(i / PER_FLIGHT)];
      const u = flight ? (elapsed - flight.at - (i % PER_FLIGHT) * 90) / FLIGHT_MS : -1;
      if (u <= 0 || u >= 1) dummy.scale.setScalar(0);
      else {
        const [ax, ay, az] = flight.from;
        const [bx, by, bz] = flight.to;
        dummy.scale.setScalar(1);
        dummy.position.set(ax + (bx - ax) * u, ay + (by - ay) * u + Math.sin(u * Math.PI) * flight.arc, az + (bz - az) * u + 0.3);
        dummy.rotation.set(Math.PI / 2, 0, u * 14 + i);
      }
      dummy.updateMatrix();
      mesh.current.setMatrixAt(i, dummy.matrix);
    }
    mesh.current.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={mesh} args={[undefined, undefined, MAX_COINS]} frustumCulled={false}>
      <cylinderGeometry args={[0.17, 0.17, 0.05, 18]} />
      <meshStandardMaterial roughness={0.35} metalness={0.25} emissive={COLORS.coin} emissiveIntensity={0.35} />
    </instancedMesh>
  );
}

// Oferta ao último: o embrulho cai do céu e ressalta à frente da equipa.
function Gift({ x, round, reducedMotion }) {
  const group = useRef(null);
  useFrame(() => {
    const u = reducedMotion ? 1 : clamp01((stageElapsedMs(round) - EFFECT_MS) / 1100);
    if (!group.current) return;
    group.current.visible = u > 0;
    const bounce = u < 0.6 ? 6 * (1 - (u / 0.6) ** 2) : Math.sin(((u - 0.6) / 0.4) * Math.PI) * 0.35;
    group.current.position.set(x, 0.3 + bounce, ROW_Z + 0.35);
    group.current.rotation.y = 0.5 + (1 - smooth(u)) * 3;
  });
  return (
    <group ref={group} visible={false}>
      <mesh>
        <boxGeometry args={[0.6, 0.6, 0.6]} />
        <meshStandardMaterial color={COLORS.gift} roughness={0.5} />
      </mesh>
      {[[0.62, 0.62, 0.14], [0.14, 0.62, 0.62]].map((size) => (
        <mesh key={size.join()}>
          <boxGeometry args={size} />
          <meshStandardMaterial color={COLORS.ribbon} roughness={0.5} />
        </mesh>
      ))}
    </group>
  );
}

// Anel no chão a marcar quem girou.
function SpinnerRing({ color }) {
  return (
    <mesh position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
      <ringGeometry args={[0.5, 0.68, 40]} />
      <meshBasicMaterial color={color} toneMapped={false} />
    </mesh>
  );
}

// Traduz o effectLog do servidor em voos de moedas, trocas e somas por equipa.
function readLog(log, xOf) {
  const flights = [];
  const base = {};
  const total = {};
  const swap = {};
  let giftTo = null;
  const chest = (id) => [xOf(id), 1.2, ROW_Z];
  const fly = (from, to, at, arc = 1.1) => flights.push({ from, to, at, arc });
  const add = (book, id, delta) => { book[id] = (book[id] || 0) + delta; };
  for (const entry of log || []) {
    if (entry.effect === 'base') {
      add(base, entry.teamId, entry.delta);
      add(total, entry.teamId, entry.delta);
      if (entry.delta > 0) fly([xOf(entry.teamId) * 0.4, WHEEL.y - 1.4, WHEEL.z + 0.5], chest(entry.teamId), BASE_MS, 0.2);
      else fly(chest(entry.teamId), [xOf(entry.teamId), -0.4, ROW_Z + 0.8], BASE_MS, 0.7);
    } else if (entry.effect === 'giftToLast') {
      giftTo = entry.teamId;
      add(total, entry.teamId, entry.amount);
    } else if (entry.effect === 'stealFromLeader') {
      if (entry.amount > 0) fly(chest(entry.from), chest(entry.to), EFFECT_MS);
      add(total, entry.from, -entry.amount);
      add(total, entry.to, entry.amount);
    } else if (entry.effect === 'swapRandom' && entry.b) {
      Object.assign(swap, { [entry.a]: entry.b, [entry.b]: entry.a });
    } else {
      for (const payer of entry.payers || []) {
        fly(chest(payer.teamId), chest(entry.teamId), EFFECT_MS);
        add(total, payer.teamId, -payer.amount);
      }
      if (!entry.payers) fly([xOf(entry.teamId) * 0.4, WHEEL.y - 1.4, WHEEL.z + 0.5], chest(entry.teamId), EFFECT_MS, 0.2);
      add(total, entry.teamId, entry.delta);
    }
  }
  return { flights, base, total, swap, giftTo };
}

export function WheelStage({ round, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const data = round.phaseData || {};
  const inWheel = round.phase === Phase.WHEEL;
  const isReveal = round.phase === Phase.REVEAL;
  const beats = useBeats(round, BEATS);
  const mode = !inWheel || data.landed ? 'landed' : data.spun ? 'spinning' : 'idle';
  const effectId = data.resultEffectId || data.effect?.id;

  const act = useMemo(
    () => readLog(isReveal ? data.effectLog : [], (id) => slotX(Math.max(0, teams.findIndex((team) => team.teamId === id)), teams.length)),
    [isReveal, data.effectLog, teams]
  );
  const perTeam = Object.fromEntries((data.perTeam || []).map((p) => [p.teamId, p]));
  const swapped = isReveal && beats >= 2;
  // o presente cai ao lado da equipa (para dentro), sem lhe tapar o nome
  const giftIndex = teams.findIndex((team) => team.teamId === act.giftTo);
  const giftX = slotX(giftIndex, teams.length) + (giftIndex === teams.length - 1 ? -0.8 : 0.8);

  // para a torre passa-se por trás da fila; numa troca, um vai por trás e o outro pela frente
  const viaOf = (id, index, swapWith, up) => {
    const home = slotX(index, teams.length);
    if (up) return [[home, 0, LADDER_Z], [TOWER.x, 0, LADDER_Z]];
    if (swapWith >= 0) {
      const lane = ROW_Z + (index < swapWith ? -0.8 : 0.8);
      const step = Math.sign(swapWith - index) * 0.5;
      return [[home + step, 0, lane], [slotX(swapWith, teams.length) - step, 0, lane]];
    }
    return id === data.spinnerTeamId ? [[TOWER.x, 0, LADDER_Z], [home, 0, LADDER_Z]] : null;
  };

  return (
    <group>
      <Machine round={round} effects={data.effects || []} effectId={effectId} mode={mode} active={inWheel} reducedMotion={reducedMotion} />
      {teams.map((team, index) => {
        const id = team.teamId;
        const spinner = data.spinnerTeamId === id;
        const mine = isReveal ? perTeam[id] : null;
        const swapWith = swapped && act.swap[id] ? teams.findIndex((other) => other.teamId === act.swap[id]) : -1;
        const up = inWheel && spinner;
        const target = up ? [TOWER.x, TOWER.y, TOWER.z] : [slotX(swapWith >= 0 ? swapWith : index, teams.length), 0, ROW_Z];
        let mood = 'idle';
        if (up) mood = data.landed ? 'correct' : 'nervous';
        else if (mine) mood = mine.correct ? 'correct' : 'wrong';
        else if (answeredTeamIds.includes(id)) mood = 'answered';
        const book = beats >= 3 ? act.total : act.base;
        const delta = isReveal && beats >= 1 ? book[id] || 0 : 0;
        return (
          <Mover
            key={id}
            target={target}
            via={viaOf(id, index, swapWith, up)}
            within={spinner ? 1.5 : undefined}
            // a TV pode abrir já nesta fase: vê-se à mesma a subida desde a fila
            clock={up && mode === 'idle' ? () => stageElapsedMs(round) / 1000 : null}
            from={up && mode === 'idle' ? [slotX(index, teams.length), 0, ROW_Z] : null}
            // na torre vira-se para a alavanca, depois para a roda; a fila fica de lado, a olhar para ela
            turn={up ? (mode === 'idle' ? -Math.PI / 2 : data.landed ? -0.25 : beats >= 1 ? -0.9 : -Math.PI / 2) : inWheel ? -Math.sign(target[0] || 1) * 0.55 : 0}
            action={up && !data.landed ? () => (data.spun ? { name: 'PullLever', time: CLIP.pull + stageElapsedMs(round) / 1000 } : GRIP) : null}
            look={inWheel && (!up || (data.spun && beats >= 1 && !data.landed)) ? HUB : null}
            label={
              <group position={[0, 0, 0.7]}>
                <NameTag team={team} y={0.2} width={1.36} dimmed={!team.connected} />
              </group>
            }
            reducedMotion={reducedMotion}
          >
            <Figure team={team} mood={mood} dimmed={!team.connected} scale={0.74} tag={false} />
            {spinner && <SpinnerRing color={data.effect ? COLORS[data.effect.color] || COLORS.amarelo : COLORS.trim} />}
            {delta !== 0 && (
              <DeltaTag key={delta} text={`${delta > 0 ? '+' : '−'}${Math.abs(delta)}`} tone={delta > 0 ? 'good' : 'bad'} y={2.3} reducedMotion={reducedMotion} />
            )}
          </Mover>
        );
      })}
      {isReveal && <Coins round={round} flights={act.flights} />}
      {isReveal && act.giftTo && (
        <Gift x={giftX} round={round} reducedMotion={reducedMotion} />
      )}
      {inWheel && data.landed && !reducedMotion && <Confetti count={90} />}
    </group>
  );
}
