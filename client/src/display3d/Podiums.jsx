import { Component, Suspense, useCallback, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, RoundedBox } from '@react-three/drei';
import { Color, DoubleSide, MathUtils } from 'three';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import { phaseElapsedMs } from '../state/stageClock';
import { t } from '../i18n';
import { NameTag, smooth } from './rounds/shared';
import { MAX_RISE } from './formation';
import { valueAt } from './standings';
import { MovingCharacter, walkTo } from './locomotion';
import { makeMotion } from './players/cast';
import { turnTo } from './rounds/travel';
import { playerMood } from './players/moods';
import CATALOG from '../../../shared/players/catalog.json';
import { THEME } from './theme';
import { fitText, themeColor, useCanvasTexture } from './useCanvasTexture';

// Uma equipa em palco: a personagem e o seu pódio (nome + pontos, crachá de
// estado). O estado vem do realizador e o lugar de formation.js; aqui trata-se
// da viagem — andar até à marca, o móvel a subir ou a descer pelo chão.

const STATUS_COLOR = {
  answered: THEME.badge.answered,
  correct: '#22c55e',
  wrong: '#ef4444',
  buzzed: '#ffd23f',
  queued: THEME.badge.queued,
  focus: '#ffd23f',
};
const FADED = new Set(['missed', 'locked', 'out']);
const NO_BADGE = new Set(['idle', 'missed', 'focus']);
const SUNK = -1.75; // o móvel todo debaixo do chão
const SLIDE = 3.2; // m/s mínimos de um pódio a deslizar

// A personagem fica num degrau atrás do pódio, à altura certa para pousar as
// mãos no tampo seja qual for o tipo de corpo.
const FIGURE = { scale: 0.88, z: -0.66, hands: 1.175 };
const stepFor = (recipe) => FIGURE.hands - 0.955 * FIGURE.scale * CATALOG.shapes.body[recipe.body].scale[1];

// Modelo por carregar ou com erro: fica o disco com a inicial.
class CharacterBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    console.error('Personagem indisponível:', error);
  }

  render() {
    return this.state.failed ? this.props.fallback : this.props.children;
  }
}

const teamHex = (team) => themeColor(`--color-team-${Math.abs(team.colorId ?? 0) % 8}`);

function drawBadge(ctx, status, label, s) {
  ctx.fillStyle = STATUS_COLOR[status] || THEME.badge.other;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = s * 0.06;
  ctx.beginPath();
  ctx.arc(s / 2, s / 2, s * 0.44, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = s * 0.12;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (status === 'answered' || status === 'correct') {
    ctx.moveTo(s * 0.29, s * 0.52);
    ctx.lineTo(s * 0.44, s * 0.67);
    ctx.lineTo(s * 0.72, s * 0.35);
    ctx.stroke();
  } else if (status === 'wrong' || status === 'locked' || status === 'out') {
    ctx.moveTo(s * 0.33, s * 0.33);
    ctx.lineTo(s * 0.67, s * 0.67);
    ctx.moveTo(s * 0.67, s * 0.33);
    ctx.lineTo(s * 0.33, s * 0.67);
    ctx.stroke();
  } else {
    ctx.fillStyle = status === 'buzzed' ? THEME.badge.dark : '#ffffff';
    fitText(ctx, label || '!', { x: s / 2, y: s * 0.53, maxWidth: s * 0.7, size: s * 0.6 });
  }
}

function StatusBadge({ status, label }) {
  const draw = useCallback((ctx, w) => drawBadge(ctx, status, label, w), [status, label]);
  const texture = useCanvasTexture(128, 128, draw);
  return (
    <mesh position={[0.56, 1.14, 0.38]}>
      <planeGeometry args={[0.42, 0.42]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  );
}

// "+35" a subir do pódio no reveal
function DeltaFlyer({ delta }) {
  const group = useRef(null);
  const age = useRef(0);
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.lineWidth = 16;
      ctx.strokeStyle = THEME.badge.dark;
      ctx.fillStyle = delta > 0 ? '#5dff97' : '#ff6b6b';
      const text = `${delta > 0 ? '+' : '−'}${Math.abs(delta)}`;
      ctx.font = '110px "Titan One", system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineJoin = 'round';
      ctx.strokeText(text, w / 2, h / 2);
      ctx.fillText(text, w / 2, h / 2);
    },
    [delta]
  );
  const texture = useCanvasTexture(256, 128, draw);
  useFrame((_, dt) => {
    if (!group.current) return;
    age.current += Math.min(dt, 0.1);
    const rise = Math.min(1, age.current / 0.7);
    group.current.position.y = 2.6 + (1 - (1 - rise) ** 3) * 0.55;
    group.current.scale.setScalar(0.4 + rise * 0.6);
  });
  return (
    <Billboard ref={group} position={[0, 2.6, 0.3]}>
      <mesh>
        <planeGeometry args={[1.3, 0.65]} />
        <meshBasicMaterial map={texture} transparent depthTest={false} toneMapped={false} />
      </mesh>
    </Billboard>
  );
}

// Equipa sem personagem (ou modelo por carregar): boneco liso com a inicial.
function StandInFigure({ team, color, off }) {
  const initial = team.name?.charAt(0).toUpperCase() || '?';
  const draw = useCallback(
    (ctx, w) => {
      ctx.fillStyle = off ? THEME.podium.offFigure : color;
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = w * 0.07;
      ctx.beginPath();
      ctx.arc(w / 2, w / 2, w * 0.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      fitText(ctx, initial, { x: w / 2, y: w * 0.54, maxWidth: w * 0.8, size: w * 0.6 });
    },
    [initial, color, off]
  );
  const texture = useCanvasTexture(256, 256, draw);
  return (
    <group>
      <mesh position={[0, -0.6, -0.12]} scale={[1, 0.95, 0.7]}>
        <capsuleGeometry args={[0.3, 0.35, 6, 16]} />
        <meshStandardMaterial color={off ? THEME.podium.offFigure : color} roughness={0.65} />
      </mesh>
      <mesh position={[0, 0, 0.14]}>
        <circleGeometry args={[0.44, 40]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

// Nome comprido parte-se em duas linhas: lê-se melhor do que numa só, encolhido.
function nameLines(name) {
  const text = (name || '?').trim();
  const words = text.split(/\s+/);
  if (text.length <= 10 || words.length < 2) return [text];
  let best = null;
  for (let i = 1; i < words.length; i++) {
    const lines = [words.slice(0, i).join(' '), words.slice(i).join(' ')];
    const widest = Math.max(...lines.map((line) => line.length));
    if (!best || widest < best.widest) best = { lines, widest };
  }
  return best.lines;
}

// Nas cenas de pontos o número acompanha a altura do pódio, pelo mesmo traço.
const COUNT_EVERY = 0.07; // s entre mudanças: cada uma repinta o painel
function useTrackedNumber(track, clockRound) {
  const [shown, setShown] = useState(null);
  const at = useRef(0);
  useFrame(({ clock }) => {
    if (!track) return;
    const ms = phaseElapsedMs(clockRound);
    const next = Math.round(valueAt(track.values, ms, track.soft));
    const settled = ms >= track.values[track.values.length - 1][0];
    if (next === shown || (!settled && clock.elapsedTime - at.current < COUNT_EVERY)) return;
    at.current = clock.elapsedTime;
    setShown(next);
  });
  return track ? shown ?? Math.round(track.values[0][1]) : null;
}

const signed = (n) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
const GAIN_COLOR = { up: '#5dff97', down: '#ff6b6b' };

function FrontPanel({ team, score: target, track, clockRound, color, off, faded }) {
  const animated = useAnimatedNumber(target);
  const tracked = useTrackedNumber(track, clockRound);
  const score = tracked ?? animated;
  const text = tracked !== null && track.signed ? signed(score) : String(score);
  const ink = tracked !== null && track.signed && score !== 0 ? GAIN_COLOR[score > 0 ? 'up' : 'down'] : THEME.podium.score;
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = THEME.podium.screen;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = off ? THEME.podium.offBand : color;
      ctx.fillRect(0, 0, w, h * 0.42);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 8;
      const lines = nameLines(team.name);
      lines.forEach((line, i) => {
        const y = lines.length === 1 ? h * 0.22 : h * (0.12 + i * 0.185);
        fitText(ctx, line, { x: w / 2, y, maxWidth: w - 24, size: lines.length === 1 ? 92 : 74, font: '"Nunito"', weight: '900' });
      });
      ctx.shadowBlur = 0;
      // caiu a meio: os pontos dela continuam a contar
      const away = off && !track;
      ctx.fillStyle = off ? THEME.podium.offText : ink;
      fitText(ctx, away ? t('DESLIGADO', 'OFFLINE') : text, { x: w / 2, y: h * 0.72, maxWidth: w - 40, size: away ? 72 : 170 });
    },
    [team.name, color, off, text, ink, track]
  );
  const texture = useCanvasTexture(512, 384, draw);
  return (
    <mesh position={[0, 0.56, 0.335]}>
      <planeGeometry args={[1.14, 0.855]} />
      <meshBasicMaterial map={texture} toneMapped={false} color={faded ? '#777777' : '#ffffff'} />
    </mesh>
  );
}

// Lugar na classificação: medalha que salta para o canto do pódio.
function RankMedal({ rank, reducedMotion }) {
  const mesh = useRef(null);
  const age = useRef(0);
  const draw = useCallback(
    (ctx, w) => {
      ctx.fillStyle = THEME.medal[Math.min(rank, THEME.medal.length) - 1];
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = w * 0.07;
      ctx.beginPath();
      ctx.arc(w / 2, w / 2, w * 0.44, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = rank > 3 ? '#ffffff' : THEME.badge.dark;
      fitText(ctx, t(`${rank}º`, String(rank)), { x: w / 2, y: w * 0.54, maxWidth: w * 0.72, size: w * 0.52 });
    },
    [rank]
  );
  const texture = useCanvasTexture(192, 192, draw);
  useFrame((_, delta) => {
    age.current += Math.min(delta, 0.1);
    const u = reducedMotion ? 1 : smooth(age.current / 0.35);
    mesh.current.scale.setScalar(Math.max(0.01, u * (1 + 0.9 * Math.sin(u * Math.PI))));
  });
  return (
    <mesh ref={mesh} position={[0.5, 1.27, 0.39]}>
      <planeGeometry args={[0.66, 0.66]} />
      <meshBasicMaterial map={texture} transparent toneMapped={false} />
    </mesh>
  );
}

function Crown() {
  const group = useRef(null);
  useFrame(({ clock }) => {
    group.current.rotation.y = clock.elapsedTime * 0.9;
    group.current.position.y = 2.98 + Math.sin(clock.elapsedTime * 2.2) * 0.06;
  });
  return (
    <group ref={group} position={[0, 3.1, FIGURE.z]}>
      <mesh>
        <cylinderGeometry args={[0.36, 0.31, 0.2, 20, 1, true]} />
        <meshStandardMaterial color={THEME.crown} metalness={0.35} roughness={0.3} emissive={THEME.crown} emissiveIntensity={0.35} side={DoubleSide} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => (
        <mesh key={i} position={[Math.sin((i / 5) * Math.PI * 2) * 0.35, 0.22, Math.cos((i / 5) * Math.PI * 2) * 0.35]}>
          <coneGeometry args={[0.11, 0.28, 8]} />
          <meshStandardMaterial color={THEME.crown} metalness={0.35} roughness={0.3} emissive={THEME.crown} emissiveIntensity={0.35} />
        </mesh>
      ))}
    </group>
  );
}

function TeamActor({ team, index, slot, state, finale, entrance, score, track, clockRound, quiet, rise: restRise, rank, crown, reducedMotion }) {
  const root = useRef(null);
  const furniture = useRef(null);
  const lift = useRef(null);
  const column = useRef(null);
  const actor = useRef(null);
  const contestant = useRef(null);
  const strip = useRef(null);
  const live = useRef(null);
  const motion = useRef(makeMotion());
  const [onFoot, setOnFoot] = useState(!!slot.bare || entrance);
  const color = teamHex(team);
  const off = !team.connected;
  const faded = FADED.has(state.status);
  const glow = useMemo(() => new Color(STATUS_COLOR[state.status] || color), [state.status, color]);
  const active = !!STATUS_COLOR[state.status];
  const step = team.character ? stepFor(team.character) : 0;
  const goalScale = slot.bare ? slot.scale : FIGURE.scale;

  useFrame(({ clock }, rawDelta) => {
    if (!root.current) return;
    const delta = Math.min(rawDelta, 0.2);
    const time = clock.elapsedTime;
    const ease = (speed) => (reducedMotion ? 1 : 1 - Math.exp(-speed * delta));
    const [x, y, z] = slot.position;
    const rise = track ? valueAt(track.rises, phaseElapsedMs(clockRound), track.soft) * MAX_RISE : restRise;
    if (!live.current) {
      // no lobby entra-se a pé, vindo de fora do plano; nas outras cenas já se lá está
      const walkIn = entrance && !reducedMotion;
      const side = x < 0 ? -1 : 1;
      live.current = {
        x: walkIn ? side * (9.5 + index * 0.7) : x, y: walkIn ? 0 : y, z: walkIn ? 3.4 : z,
        turn: slot.rotationY, size: slot.size || 1,
        deck: slot.bare || walkIn ? SUNK : 0, scale: goalScale, rise: walkIn ? 0 : rise, bare: slot.bare || walkIn ? 1 : 0, over: 0, key: null, from: null, trip: null, spent: 0, face: slot.rotationY,
      };
    }
    const now = live.current;
    const key = `${x},${y},${z}`;
    if (now.key !== key) {
      const from = { x: now.x, y: now.y, z: now.z };
      // a pé se já está fora do pódio ou vai sair dele; senão desliza com o móvel
      const feet = !reducedMotion && (now.bare > 0.5 || slot.bare);
      Object.assign(now, { key, from, spent: 0, face: now.turn, trip: feet ? walkTo([from.x, from.y, from.z], slot.position) : null });
    }
    now.spent += delta;
    const pose = now.trip?.at(now.spent - (now.bare < 0.5 && slot.bare ? 0.2 : 0), now.face, slot.rotationY);

    const dx = x - now.x;
    const dz = z - now.z;
    const left = Math.hypot(dx, dz);
    const stride = reducedMotion ? left : Math.min(left, Math.max(SLIDE, left * 2.6) * delta);
    if (pose) Object.assign(now, { x: pose.x, z: pose.z });
    else if (left > 0.001) {
      now.x += (dx / left) * stride;
      now.z += (dz / left) * stride;
    }
    const walking = left > 0.08 && !reducedMotion;
    const total = Math.hypot(x - now.from.x, z - now.from.z);
    const along = total > 0.01 ? 1 - Math.min(1, left / total) : 1;
    now.y = total > 0.01 ? now.from.y + (y - now.from.y) * along : now.y + (y - now.y) * ease(4);
    if (pose) now.y = pose.y;
    // a trocar de lugar na classificação: quem sobe passa pela frente
    const overtaking = !slot.bare && !pose && walking && total > 1 && x < now.from.x ? Math.sin(along * Math.PI) * 1.5 : 0;

    now.over += (overtaking - now.over) * ease(12);

    now.size += ((slot.size || 1) - now.size) * ease(5);
    now.turn += (slot.rotationY - now.turn) * ease(5);
    now.scale += (goalScale - now.scale) * ease(5);
    // o móvel só sobe quando o dono chega
    const standing = slot.bare || (now.bare > 0.5 && left > 0.5) ? 1 : 0;
    now.bare += (standing - now.bare) * ease(6);
    if (Math.abs(standing - now.bare) < 0.004) now.bare = standing;
    now.deck = SUNK * now.bare;
    now.rise += ((standing ? 0 : rise) - now.rise) * ease(track ? 14 : 3.2);

    root.current.position.set(now.x, now.y, now.z + now.over);
    root.current.scale.setScalar(now.size);
    root.current.rotation.y = now.turn * (1 - now.bare);
    furniture.current.position.y = now.deck;
    furniture.current.visible = now.bare < 0.97;
    lift.current.position.y = now.rise;
    column.current.scale.y = Math.max(0.001, now.rise);
    column.current.position.y = now.rise / 2;

    // em cima do pódio que desliza não se anda: vai-se à boleia
    const feet = now.bare > 0.5;
    if (feet !== onFoot) setOnFoot(feet);
    Object.assign(motion.current, { speed: feet && pose ? pose.speed : 0, action: (feet && pose?.action) || null });
    actor.current.position.set(0, MathUtils.lerp(step, 0, now.bare), MathUtils.lerp(FIGURE.z, 0, now.bare));
    actor.current.scale.setScalar(now.scale);
    const heading = feet && pose?.moving ? pose.turn : now.turn * now.bare;
    actor.current.rotation.set(feet && pose ? pose.lean : 0, turnTo(actor.current.rotation.y, heading, ease(feet && pose?.moving ? 22 : 9)), 0, 'YXZ');

    // equipas sem personagem: o disco reage ao estado
    if (contestant.current) {
      const { status } = state;
      let height = 1.62 + Math.sin(time * 1.7 + index) * 0.015;
      if (status === 'correct') height += Math.abs(Math.sin(time * 6 + index)) * 0.2;
      else if (status === 'wrong' || faded) height -= 0.12;
      contestant.current.position.y = MathUtils.lerp(contestant.current.position.y, height, ease(8));
      contestant.current.rotation.z = MathUtils.lerp(contestant.current.rotation.z, status === 'wrong' ? 0.28 : 0, ease(5));
    }

    strip.current.color.lerp(glow, ease(5));
    strip.current.opacity = active ? 0.8 + Math.sin(time * 6) * 0.2 : off || faded ? 0.25 : 0.85;
  });

  const standIn = (
    <group ref={contestant} position={[0, 1.62, -0.05 - FIGURE.z]}>
      <StandInFigure team={team} color={color} off={off || faded} />
    </group>
  );

  return (
    <group ref={root} position={slot.position}>
      <group ref={lift}>
        <group ref={actor}>
          {team.character ? (
            <CharacterBoundary fallback={standIn}>
              <Suspense fallback={standIn}>
                <MovingCharacter onFoot={onFoot} motion={motion} recipe={team.character} mood={slot.mood || playerMood(state.status, finale)} dimmed={off || state.status === 'out'} />
              </Suspense>
            </CharacterBoundary>
          ) : (
            standIn
          )}
          {slot.bare && <NameTag team={team} y={3.02} width={1.6} dimmed={off} />}
        </group>
        {crown && <Crown />}
        {!!state.delta && !quiet && <DeltaFlyer delta={state.delta} />}
      </group>
      <group ref={furniture}>
        <mesh ref={column} position-z={-0.32} scale={[1, 0.001, 1]}>
          <boxGeometry args={[1.12, 1, 1.2]} />
          <meshStandardMaterial color={off ? THEME.podium.offBody : color} roughness={0.45} metalness={0.15} />
        </mesh>
        <Riser of={lift}>
          {step > 0 && (
            <mesh position={[0, step / 2, FIGURE.z]}>
              <boxGeometry args={[1.0, step, 0.56]} />
              <meshStandardMaterial color={off ? THEME.podium.offBody : color} roughness={0.45} />
            </mesh>
          )}
          {rank ? <RankMedal key={rank} rank={rank} reducedMotion={reducedMotion} /> : !NO_BADGE.has(state.status) && <StatusBadge status={state.status} label={state.label} />}
          <RoundedBox args={[1.3, 1.1, 0.62]} radius={0.07} smoothness={3} position={[0, 0.55, 0]}>
            <meshStandardMaterial color={THEME.podium.body} roughness={0.55} metalness={0.05} />
          </RoundedBox>
          <FrontPanel team={team} score={score} track={track} clockRound={clockRound} color={color} off={off} faded={faded} />
          <mesh position={[0, 0.045, 0.02]}>
            <boxGeometry args={[1.36, 0.07, 0.68]} />
            <meshBasicMaterial ref={strip} color={color} transparent toneMapped={false} />
          </mesh>
        </Riser>
      </group>
    </group>
  );
}

// O tampo do pódio sobe com a personagem (que não está dentro do móvel: quando
// este desce pelo chão, ela fica).
function Riser({ of, children }) {
  const group = useRef(null);
  useFrame(() => {
    if (of.current) group.current.position.y = of.current.position.y;
  });
  return <group ref={group}>{children}</group>;
}

// `show` traz do realizador: slots, states, standings (standingsFor) e finale ('winner' | 'draw' | undefined). `quiet` = os pontos
// da pergunta já se leem noutro lado (nos cofres das Apostas).
export function Podiums({ teams, slots, states, standings, clockRound, finale, entrance, quiet, reducedMotion }) {
  return teams.map((team, i) => {
    const id = team.teamId;
    if (!slots[id]) return null;
    return (
      <TeamActor
        key={id}
        team={team}
        index={i}
        slot={slots[id]}
        state={states[id] || { status: 'idle' }}
        finale={finale}
        entrance={entrance}
        score={standings?.scores?.[id] ?? team.score}
        track={standings?.tracks?.[id] ?? null}
        clockRound={clockRound}
        quiet={quiet}
        rise={(standings?.rises?.[id] ?? slots[id].rise ?? 0) * MAX_RISE}
        rank={standings?.ranks[id] ?? null}
        crown={!!standings?.leaderIds.includes(id)}
        reducedMotion={reducedMotion}
      />
    );
  });
}
