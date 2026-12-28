import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Color, Object3D } from 'three';
import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { Confetti } from '../../Confetti';
import { THEME } from '../../theme';
import { Figure, NameTag, teamHex } from '../shared';
import { DeltaTag, Mover, slotX, stageElapsedMs, useBeats } from '../motion';
import { Machine } from './Machine';
import { CLIP } from '../travel';
import { CROWD_Z, LADDER_Z, ROW_Z, TOWER, WHEEL, frontOf, isTapRace, pillarHeight } from './layout';

// Roleta da Sorte: uma roda gigante num móvel de madeira. A equipa sorteada sobe
// à torre e puxa a alavanca; depois desce para o desafio que saiu: vem à boca de
// cena com o rival, sobe numa coluna de toques, faz o número dela. No fim os pontos
// acontecem mesmo: moedas mudam de mãos, trocam-se lugares.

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

// Coluna da corrida de toques: empurra a personagem para cima à medida que se carrega.
function Pillar({ height, color, reducedMotion, children }) {
  const rider = useRef(null);
  const column = useRef(null);
  const now = useRef(height); // uma TV que religa a meio não recomeça do chão
  useFrame((_, rawDelta) => {
    if (!rider.current) return;
    now.current += (height - now.current) * (reducedMotion ? 1 : 1 - Math.exp(-7 * Math.min(rawDelta, 0.1)));
    const h = Math.max(0.001, now.current);
    rider.current.position.y = h;
    column.current.visible = h > 0.02;
    column.current.scale.y = h;
    column.current.position.y = h / 2;
  });
  return (
    <group>
      <mesh ref={column}>
        <boxGeometry args={[1.05, 1, 0.8]} />
        <meshStandardMaterial color={color} roughness={0.55} />
      </mesh>
      <group ref={rider}>{children}</group>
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
// O resultado do desafio cai primeiro; apostas ganhas e trocas vêm depois.
const LATER = ['bet', 'swapRandom'];
function readLog(log, xOf) {
  const flights = [];
  const base = {};
  const total = {};
  const swap = {};
  const chest = (id) => [xOf(id), 1.2, ROW_Z];
  const add = (book, id, delta) => { book[id] = (book[id] || 0) + delta; };
  for (const { effect, teamId, delta, from, a, b } of log || []) {
    if (a) {
      Object.assign(swap, { [a]: b, [b]: a });
      continue;
    }
    const later = LATER.includes(effect);
    if (!later) add(base, teamId, delta);
    add(total, teamId, delta);
    if (delta <= 0) continue; // quem perde vê as moedas a voar para quem ganhou
    flights.push(from
      ? { from: chest(from), to: chest(teamId), at: BASE_MS, arc: 1.1 }
      : { from: [xOf(teamId) * 0.4, WHEEL.y - 1.4, WHEEL.z + 0.5], to: chest(teamId), at: later ? EFFECT_MS : BASE_MS, arc: 0.2 });
  }
  return { flights, base, total, swap };
}

// Humor dentro de um desafio, antes de se saber o resultado.
function challengeMood(data, id, front) {
  const kind = data.effect?.id;
  if (kind === 'taps') return 'buzz';
  if (!front[id]) return 'idle';
  if (kind === 'dare') return data.step === 'judge' ? 'nervous' : 'win';
  return kind === 'duel' || (kind === 'finger' && id === data.spinnerTeamId) ? 'buzz' : 'nervous';
}

export function WheelStage({ round, teams, reducedMotion }) {
  const answeredTeamIds = useStore((s) => s.answeredTeamIds);
  const liveTaps = useStore((s) => s.wheelTaps);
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
  const front = frontOf(round);
  const stars = Object.values(front);
  const race = isTapRace(round);
  const taps = liveTaps || data.taps || data.outcome?.taps || {};
  const topTaps = Math.max(0, ...Object.values(taps));

  // para a torre passa-se por trás da fila; numa troca, um vai por trás e o outro pela frente
  const viaOf = (id, index, swapWith, up) => {
    const home = slotX(index, teams.length);
    if (up) return [[home, 0, LADDER_Z], [TOWER.x, 0, LADDER_Z]];
    if (swapWith >= 0) {
      const lane = ROW_Z + (index < swapWith ? -0.8 : 0.8);
      const step = Math.sign(swapWith - index) * 0.5;
      return [[home + step, 0, lane], [slotX(swapWith, teams.length) - step, 0, lane]];
    }
    // a única outra deslocação de quem girou é descer da torre (no reveal só volta à fila)
    return id === data.spinnerTeamId && !isReveal ? [[TOWER.x, 0, LADDER_Z], [home, 0, LADDER_Z]] : null;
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
        const target = up ? [TOWER.x, TOWER.y, TOWER.z] : front[id] || [slotX(swapWith >= 0 ? swapWith : index, teams.length), 0, stars.length ? CROWD_Z : ROW_Z];
        const starring = !!front[id];
        let mood = 'idle';
        if (up) mood = data.landed ? 'correct' : 'nervous';
        // quem não jogou só festeja se ganhou alguma coisa
        else if (mine) mood = mine.correct || mine.delta > 0 ? 'correct' : mine.played ? 'wrong' : 'idle';
        else if (answeredTeamIds.includes(id)) mood = 'answered';
        else if (!inWheel) mood = challengeMood(data, id, front);
        const facing = starring && stars.length > 1 ? -Math.sign(target[0]) * 0.55 : 0;
        const rise = race ? pillarHeight(taps[id] || 0, topTaps) : 0;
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
            turn={up ? (mode === 'idle' ? -Math.PI / 2 : data.landed ? -0.25 : beats >= 1 ? -0.9 : -Math.PI / 2) : inWheel ? -Math.sign(target[0] || 1) * 0.55 : facing}
            action={up && !data.landed ? () => (data.spun ? { name: 'PullLever', time: CLIP.pull + stageElapsedMs(round) / 1000 } : GRIP) : null}
            look={inWheel && (!up || (data.spun && beats >= 1 && !data.landed)) ? HUB : !starring && stars.length ? [stars[0][0], 1.4, stars[0][2]] : null}
            // a plateia fica sem nomes: em cena só se lê quem joga
            label={(!stars.length || starring) && (
              <group position={[0, 0, 0.7]}>
                <NameTag team={team} y={0.2} width={1.36} dimmed={!team.connected} />
              </group>
            )}
            reducedMotion={reducedMotion}
          >
            {/* fora da corrida a coluna está recolhida: a personagem é sempre a mesma */}
            <Pillar height={rise} color={teamHex(team)} reducedMotion={reducedMotion}>
              <Figure team={team} mood={mood} dimmed={!team.connected} scale={0.74} tag={false} />
              {race && taps[id] > 0 && !(isReveal && beats >= 1) && <DeltaTag text={String(taps[id])} tone="gold" y={2.3} reducedMotion={reducedMotion} />}
              {delta !== 0 && (
                <DeltaTag key={delta} text={`${delta > 0 ? '+' : '−'}${Math.abs(delta)}`} tone={delta > 0 ? 'good' : 'bad'} y={2.3} reducedMotion={reducedMotion} />
              )}
            </Pillar>
            {(starring || (spinner && !race)) && <SpinnerRing color={data.effect ? COLORS[data.effect.color] || COLORS.amarelo : COLORS.trim} />}
          </Mover>
        );
      })}
      {isReveal && <Coins round={round} flights={act.flights} />}
      {inWheel && data.landed && !reducedMotion && <Confetti count={90} />}
    </group>
  );
}
