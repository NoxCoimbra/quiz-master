import { useCallback, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard } from '@react-three/drei';
import { MathUtils, Quaternion, Vector3 } from 'three';
import { Phase } from '../../../net/protocol';
import { THEME } from '../../theme';
import { useCanvasTexture } from '../../useCanvasTexture';
import { Beam, Burst, Plate, PopText, secondsSince } from '../effects';
import { makeMotion } from '../../players/cast';
import { Figure, clamp01, phaseElapsedMs, smooth, teamHex } from '../shared';
import { LivingRoom } from './Scenery';
import { seatXZ } from './layout';
import { BOMB_RADIUS, PASS, arc, flightU, holder, receiver, thrower } from './throw';

// A Bomba: as equipas em roda, cada uma no seu pufe; quem tem a bomba agarra-a com as
// duas mãos, a tremer. Acertou → balanço, atira-a em arco, e a próxima vítima apanha-a no
// ar e leva o coice. Rebentou → é nas mãos; o portador vai ao ar e aterra chamuscado.
// O rastilho tem SEMPRE o mesmo aspeto: ninguém pode adivinhar quanto falta.
// Quem faz o quê e quando está em throw.js; onde a bomba fica sai da pose de quem a
// segura (motion.grip), por isso nunca larga as mãos.

const C = THEME.rounds.bomb;
const POUF = 0.42; // altura do pufe
const SCALE = 0.78;
const CHEST = [0, POUF + 1.0 * SCALE, 0.62]; // mãos de quem ainda não tem modelo
const TOSS_OVER = 0.55; // s de voo quando a bomba muda de dono sem passe (saiu do jogo)
const TURN_MAX = 1.15; // rad: atira de lado, sem dar as costas à câmara
const BLAST_LIFT = { seconds: 0.95, height: 1.7 };
const SMOKE = [C.smoke, C.fire, C.smokeLight, C.spark, C.smoke];
const CALM_SMOKE = [C.smoke, C.smokeLight];
const UP = new Vector3(0, 1, 0);

const handsAt = (xz) => new Vector3(xz[0] + CHEST[0], CHEST[1], xz[1] + CHEST[2]);

// Onde está a bomba neste frame. Chama-se logo que a pose de uma das mãos envolvidas
// fica feita (onGrip), e no próprio frame da bomba para quem não tem modelo.
function placeBomb(live) {
  const { flight, spot, grips } = live;
  if (!flight) return;
  const grip = (id, xz) => grips[id] || handsAt(xz);
  let t = flight.seconds?.() ?? Infinity;
  if (live.calm && t < PASS.CATCH) t = 0; // movimento reduzido: muda de mãos sem voar
  const to = grip(flight.toId, flight.to);
  if (t >= PASS.CATCH || !flight.fromId) {
    spot.copy(to);
    live.turn = 0;
    // mudou de mãos sem passe: voa do sítio onde estava
    if (live.jump) {
      const u = clamp01((live.time - live.jump.since) / TOSS_OVER);
      if (u >= 1) live.jump = null;
      else arc(live.jump.from, to, u, spot);
    }
  } else if (t < PASS.RELEASE) {
    spot.copy(grip(flight.fromId, flight.from));
    live.turn = 0;
  } else {
    // o ponto de largada fica fixo; o de chegada segue as mãos que a esperam
    if (live.released?.flight !== flight) live.released = { flight, from: grip(flight.fromId, flight.from).clone() };
    live.jump = null;
    const u = flightU(t);
    arc(live.released.from, to, u, spot);
    live.turn = u;
  }
  live.seen = true;
  live.mesh?.position.copy(spot);
}

function Bomb({ flight, liveRef, reducedMotion }) {
  const body = useRef(null);
  const spark = useRef(null);
  const light = useRef(null);
  const { axis, spin } = useMemo(() => ({ axis: new Vector3(), spin: new Quaternion() }), []);

  useFrame(({ clock }) => {
    const live = liveRef.current;
    if (!live.mesh) return;
    const time = clock.elapsedTime;
    live.time = time;
    live.calm = reducedMotion;
    if (live.flight !== flight) {
      // mesma vítima ou passe em curso: nada a fazer; dono novo sem passe: voa até lá
      const passed = live.flight?.toId === flight?.toId || flight?.fromId;
      live.jump = flight && live.flight && !passed && live.seen && !reducedMotion ? { from: live.spot.clone(), since: time } : null;
      live.flight = flight;
      if (!flight) live.seen = false;
    }
    live.mesh.visible = !!flight;
    if (!flight) return;
    placeBomb(live);
    // no ar dá uma volta e meia para a frente; nas mãos abana só um pouco
    const { from, to } = flight;
    const yawOf = (id) => live.yaws[id] ?? 0;
    const thrown = live.turn > 0 || (flight.fromId && flight.seconds() < (reducedMotion ? PASS.CATCH : PASS.RELEASE));
    const yaw = thrown ? MathUtils.lerp(yawOf(flight.fromId), yawOf(flight.toId), live.turn) : yawOf(flight.toId);
    body.current.quaternion.setFromAxisAngle(UP, yaw + (reducedMotion || thrown ? 0 : Math.sin(time * 1.7) * 0.12));
    if (live.turn > 0) body.current.quaternion.premultiply(spin.setFromAxisAngle(axis.set(to[1] - from[1], 0, from[0] - to[0]).normalize(), live.turn * Math.PI * 2));
    const flicker = reducedMotion ? 1 : 0.8 + Math.abs(Math.sin(time * 23) * Math.sin(time * 9.7)) * 0.5;
    spark.current.scale.setScalar(flicker);
    spark.current.rotation.z = reducedMotion ? 0 : time * 6;
    light.current.intensity = 10 * flicker;
  });

  const drawSpark = useCallback((ctx, w, h) => {
    ctx.translate(w / 2, h / 2);
    for (const [color, outer, inner] of [[C.fire, 0.49, 0.2], [C.spark, 0.38, 0.15], ['#ffffff', 0.2, 0.1]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 18; i++) {
        const r = w * (i % 2 ? inner : outer * (i % 4 ? 1 : 0.78));
        ctx.lineTo(Math.cos((i / 18) * Math.PI * 2) * r, Math.sin((i / 18) * Math.PI * 2) * r);
      }
      ctx.fill();
    }
  }, []);
  const sparkTexture = useCanvasTexture(128, 128, drawSpark);

  return (
    <group
      ref={(mesh) => {
        liveRef.current.mesh = mesh;
      }}
      visible={false}
    >
      <group ref={body} scale={BOMB_RADIUS / 0.5}>
        <mesh>
          <sphereGeometry args={[0.5, 28, 20]} />
          <meshStandardMaterial color={C.bomb} roughness={0.28} metalness={0.35} />
        </mesh>
        {/* cinta à volta, para se ver a bomba a rodar */}
        <mesh rotation={[Math.PI / 2, 0.35, 0]}>
          <torusGeometry args={[0.485, 0.05, 8, 36]} />
          <meshStandardMaterial color={C.band} roughness={0.4} />
        </mesh>
        <mesh position={[0.17, 0.5, 0]} rotation={[0, 0, -0.33]}>
          <cylinderGeometry args={[0.13, 0.16, 0.18, 14]} />
          <meshStandardMaterial color={C.band} roughness={0.4} />
        </mesh>
        <mesh position={[0.36, 0.6, 0]} rotation={[0, 0, 0.3]}>
          <torusGeometry args={[0.15, 0.035, 6, 14, Math.PI * 0.9]} />
          <meshStandardMaterial color={C.fuse} roughness={1} />
        </mesh>
        <group position={[0.51, 0.62, 0.05]}>
          <Billboard>
            <mesh ref={spark}>
              <planeGeometry args={[0.62, 0.62]} />
              <meshBasicMaterial map={sparkTexture} transparent toneMapped={false} depthWrite={false} />
            </mesh>
          </Billboard>
          <pointLight ref={light} color={C.spark} intensity={10} distance={6} decay={1.8} />
        </group>
      </group>
    </group>
  );
}

// Estrela de banda desenhada por trás de quem rebentou.
function BoomStar({ seconds, reducedMotion }) {
  const group = useRef(null);
  const draw = useCallback((ctx, w, h) => {
    ctx.save();
    ctx.translate(w / 2, h / 2);
    [[C.fire, 0.5], [C.spark, 0.43]].forEach(([color, size]) => {
      ctx.fillStyle = color;
      ctx.beginPath();
      for (let i = 0; i < 28; i++) {
        const r = i % 2 ? size * 0.74 : size * (i % 4 ? 1 : 0.88);
        ctx.lineTo(Math.cos((i / 28) * Math.PI * 2) * r * w, Math.sin((i / 28) * Math.PI * 2) * r * h);
      }
      ctx.fill();
    });
    ctx.restore();
  }, []);
  const texture = useCanvasTexture(512, 512, draw);
  useFrame(() => {
    const time = seconds();
    group.current.visible = time !== null;
    if (time === null) return;
    // enche o ecrã no estoiro e encolhe logo a seguir, para não tapar os vizinhos
    const u = clamp01(time / 0.2);
    const scale = u < 1 ? 1.2 * Math.sin((u * Math.PI) / 1.7) : MathUtils.lerp(1, 0.56, smooth((time - 0.9) / 0.4));
    group.current.scale.setScalar(reducedMotion ? 0.56 : Math.max(0.01, scale));
  });
  return (
    <group ref={group} position={[0, 0.35, -1.4]} visible={false}>
      <Billboard>
        <mesh>
          <planeGeometry args={[3.7, 3.7]} />
          <meshBasicMaterial map={texture} transparent toneMapped={false} depthWrite={false} />
        </mesh>
      </Billboard>
    </group>
  );
}

// role: 'holder' (tem-na nas mãos) | 'thrower' | 'receiver' | null
function Seat({ team, xz, mood, role, other, passed, heldFor, liveRef, sooty, blast, penalty, startled, reducedMotion }) {
  const id = team.teamId;
  const mover = useRef(null);
  const facing = useRef(null);
  const motion = useRef(null);
  motion.current ??= makeMotion();
  const color = teamHex(team);

  useFrame(({ clock }, rawDelta) => {
    if (!mover.current) return;
    const live = liveRef.current;
    const channel = motion.current;
    let y = POUF;
    let spin = 0;
    let action = null;
    let act = null;
    const time = blast?.() ?? null;
    if (role === 'holder') act = holder(reducedMotion ? 0 : clock.elapsedTime, reducedMotion ? 0 : heldFor());
    else if (role === 'thrower') act = thrower(passed());
    else if (role === 'receiver') act = receiver(passed());
    // veio a voar sem passe (o dono saiu do jogo): espera-a de mãos abertas
    if (role === 'holder' && live.jump) act.gap = 0.1 * (1 - smooth(((live.time - live.jump.since) / TOSS_OVER - 0.75) / 0.25));
    // movimento reduzido: a bomba troca de mãos de uma vez, sem coreografia
    if (act && role !== 'holder' && reducedMotion) act = (passed() >= PASS.CATCH) === (role === 'receiver') ? holder(0, 0) : null;
    if (!reducedMotion) {
      if (sooty && time !== null && time < BLAST_LIFT.seconds) {
        const u = time / BLAST_LIFT.seconds;
        y += 4 * u * (1 - u) * BLAST_LIFT.height;
        spin = smooth(u) * Math.PI * 2;
        action = { name: 'Fall', time };
      } else if (sooty && time !== null) {
        // aterra sentado, abana a cabeça e levanta-se
        action = { name: 'GetUp', time: time - BLAST_LIFT.seconds };
      } else if (startled && time !== null) action = { name: 'Startle', time };
      else if (act?.clip) action = act.clip;
    }
    channel.action = action;
    channel.carry = act && act.weight > 0 ? { at: act.at, gap: act.gap, weight: act.weight, radius: BOMB_RADIUS } : null;
    channel.onGrip = (grip) => {
      live.grips[id] = grip;
      placeBomb(live);
    };
    if (!channel.carry) delete live.grips[id];

    // quem a segura mostra a cara de aflito à câmara e deita-lhe um olho de vez em quando
    const has = role === 'holder' || (role === 'receiver' && passed() > PASS.CATCH + 0.45);
    const brave = has && Math.sin(clock.elapsedTime * 1.1 + xz[0]) < 0.45;
    channel.look = sooty || brave ? null : has ? [xz[0], live.spot.y + 0.45, xz[1] + 1.1] : role === 'thrower' && passed() < PASS.RELEASE && other ? [other[0], 1.9, other[1]] : live.spot.toArray();
    mover.current.position.y = y;
    mover.current.rotation.y = spin;

    // vira-se um pouco para a roda; no passe, para o outro (sem dar as costas à câmara)
    const home = -xz[0] * 0.09;
    const aim = other ? MathUtils.clamp(Math.atan2(other[0] - xz[0], other[1] - xz[1]), -TURN_MAX, TURN_MAX) : home;
    const goal = reducedMotion ? home : MathUtils.lerp(home, aim, act?.turn ?? 0);
    const before = facing.current.rotation.y;
    // com guião a rotação já vem suavizada; sem ele, volta ao sítio devagar
    facing.current.rotation.y = act?.turn || reducedMotion ? goal : MathUtils.lerp(before, goal, 1 - Math.exp(-6 * Math.min(rawDelta, 0.1)));
    facing.current.rotation.x = reducedMotion ? 0 : act?.lean ?? 0;
    live.yaws[id] = facing.current.rotation.y;
    channel.turning = action || rawDelta <= 0 ? 0 : Math.abs(facing.current.rotation.y - before) / rawDelta;
  });

  return (
    <group position={[xz[0], 0, xz[1]]}>
      <mesh position={[0, POUF / 2, 0]}>
        <cylinderGeometry args={[0.68, 0.74, POUF, 24]} />
        <meshStandardMaterial color={color} roughness={0.85} />
      </mesh>
      <mesh position={[0, POUF - 0.02, 0]} rotation={[Math.PI / 2, 0, 0]}>
        <torusGeometry args={[0.66, 0.05, 8, 28]} />
        <meshStandardMaterial color={role === 'holder' ? C.spark : C.piping} emissive={role === 'holder' ? C.spark : '#000000'} emissiveIntensity={0.8} roughness={0.6} />
      </mesh>
      <group ref={mover} position={[0, POUF, 0]}>
        <group ref={facing} rotation={[0, -xz[0] * 0.09, 0, 'YXZ']}>
          <Figure team={team} mood={mood} motion={motion} dimmed={!team.connected || sooty} tag={false} scale={SCALE} />
        </group>
      </group>
      <group position={[0, 0.2, 0.86]} rotation={[-0.35, 0, 0]}>
        <Plate name={team.name || '?'} color={color} dimmed={!team.connected} width={1.55} height={0.42} />
      </group>
      {role === 'holder' && <Beam color={C.spark} radius={1.05} opacity={0.16} floor={POUF + 0.02} />}
      {/* rebenta nas mãos */}
      {sooty && (
        <group position={CHEST}>
          <Burst seconds={blast} colors={reducedMotion ? CALM_SMOKE : SMOKE} count={26} spread={2.1} rise={1.4} size={0.52} life={2.4} />
          <BoomStar seconds={blast} reducedMotion={reducedMotion} />
        </group>
      )}
      {sooty && penalty}
    </group>
  );
}

export function BombStage({ round, teams, reducedMotion }) {
  const data = round.phaseData || {};
  const explosion = round.phase === Phase.REVEAL ? data.explosion : null;
  const passing = round.phase === Phase.PASS_PICK;
  const explodedAt = explosion ? data.explodedAt || round.serverTime : null;
  const blast = useCallback(() => secondsSince(explodedAt), [explodedAt]);

  // momentos do passe e da explosão que mudam a expressão
  const passed = useCallback(() => phaseElapsedMs(round) / 1000, [round]);
  const [beat, setBeat] = useState(0);
  useFrame(() => {
    const now = passing ? (passed() >= PASS.CATCH ? 2 : passed() >= PASS.RELEASE ? 1 : 0) : explosion && blast() > 1.3 ? 1 : 0;
    if (now !== beat) setBeat(now);
  });

  // partilhado a cada frame entre a bomba e os corpos, sem passar pelo React
  const live = useRef(null);
  live.current ??= { mesh: null, flight: null, grips: {}, yaws: {}, spot: new Vector3(0, 2, 0), turn: 0, time: 0, calm: false, jump: null, released: null, seen: false, held: { id: null, level: 0 } };

  const seats = Object.fromEntries(teams.map((team, i) => [team.teamId, seatXZ(i, teams.length)]));
  const holderId = explosion ? null : data.holderTeamId;
  const fromId = passing && seats[data.fromId] && data.fromId !== holderId ? data.fromId : null;
  const flight = useMemo(() => {
    if (!seats[holderId]) return null;
    return { toId: holderId, to: seats[holderId], fromId, from: seats[fromId] || seats[holderId], seconds: fromId ? passed : null };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- os lugares só mudam com o nº de equipas
  }, [passed, holderId, fromId, teams.length]);

  // nervos de quem segura: sobem com o tempo da pergunta e não descem quando erra
  const heldFor = useCallback(() => {
    const { held } = live.current;
    if (held.id !== holderId) Object.assign(held, { id: holderId, level: 0 });
    const now = round.phase === Phase.QUESTION ? smooth(phaseElapsedMs(round) / 9000) : 0;
    held.level = Math.max(held.level, now);
    return held.level;
  }, [round, holderId]);

  const roleOf = (id) => {
    if (explosion) return null;
    if (id === holderId) return fromId ? 'receiver' : 'holder';
    return id === fromId ? 'thrower' : null;
  };
  const moodOf = (id) => {
    if (explosion) return id === explosion.holderId ? (beat ? 'dizzy' : 'wrong') : beat ? 'correct' : 'idle';
    if (fromId && id === fromId) return beat ? 'correct' : 'nervous';
    if (id === holderId) return fromId && beat < 2 ? 'buzz' : 'nervous';
    return 'idle';
  };

  return (
    <>
      <color attach="background" args={[C.background]} />
      <LivingRoom tension={explosion ? 0 : 1} reducedMotion={reducedMotion} />
      {teams.map((team) => {
        const id = team.teamId;
        const sooty = explosion?.holderId === id;
        return (
          <Seat
            key={id}
            team={team}
            xz={seats[id]}
            mood={moodOf(id)}
            role={roleOf(id)}
            other={fromId ? (id === fromId ? seats[holderId] : id === holderId ? seats[fromId] : null) : null}
            passed={passed}
            heldFor={heldFor}
            liveRef={live}
            sooty={sooty}
            blast={explosion ? blast : null}
            startled={!!explosion && !sooty}
            penalty={sooty && beat === 1 ? <PopText text={`−${explosion.penalty}`} color={C.fire} y={2.75} width={1.7} reducedMotion={reducedMotion} /> : null}
            reducedMotion={reducedMotion}
          />
        );
      })}
      <Bomb flight={flight} liveRef={live} reducedMotion={reducedMotion} />
    </>
  );
}
