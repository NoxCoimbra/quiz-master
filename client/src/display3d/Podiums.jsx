import { Component, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Billboard, RoundedBox } from '@react-three/drei';
import { Color, MathUtils } from 'three';
import { useAnimatedNumber } from '../hooks/useAnimatedNumber';
import { t } from '../i18n';
import { podiumSlot } from './layout';
import { PlayerCharacter } from './players/PlayerCharacter';
import { playerMood } from './players/moods';
import CATALOG from '../../../shared/players/catalog.json';
import { THEME } from './theme';
import { fitText, themeColor, useCanvasTexture } from './useCanvasTexture';

// Um pódio por equipa: painel com nome + pontos, "concorrente" (avatar ou
// inicial na cor da equipa) e crachá de estado. O estado vem do realizador.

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
const MAX_RISE = 1.7;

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
    group.current.position.y = 2.35 + (1 - (1 - rise) ** 3) * 0.55;
    group.current.scale.setScalar(0.4 + rise * 0.6);
  });
  return (
    <Billboard ref={group} position={[0, 2.35, 0.3]}>
      <mesh>
        <planeGeometry args={[1.3, 0.65]} />
        <meshBasicMaterial map={texture} transparent depthTest={false} toneMapped={false} />
      </mesh>
    </Billboard>
  );
}

function useImage(url) {
  const [loaded, setLoaded] = useState(null);
  useEffect(() => {
    if (!url) return undefined;
    const image = new Image();
    image.onload = () => setLoaded({ url, image });
    image.src = url;
    return () => {
      image.onload = null;
    };
  }, [url]);
  return loaded?.url === url ? loaded.image : null;
}

function Contestant({ team, color, off, pin = false }) {
  const image = useImage(team.avatarUrl);
  const initial = team.name?.charAt(0).toUpperCase() || '?';
  const draw = useCallback(
    (ctx, w) => {
      ctx.beginPath();
      ctx.arc(w / 2, w / 2, w * 0.48, 0, Math.PI * 2);
      ctx.clip();
      ctx.filter = off ? 'grayscale(1) brightness(0.55)' : 'none';
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, w, w);
      if (image) {
        const side = Math.min(image.width, image.height);
        ctx.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, w, w);
      } else {
        ctx.fillStyle = '#ffffff';
        fitText(ctx, initial, { x: w / 2, y: w * 0.54, maxWidth: w * 0.8, size: w * 0.6 });
      }
      ctx.lineWidth = w * 0.07;
      ctx.strokeStyle = image ? color : 'rgba(255,255,255,0.85)';
      ctx.beginPath();
      ctx.arc(w / 2, w / 2, w * 0.45, 0, Math.PI * 2);
      ctx.stroke();
    },
    [image, initial, color, off]
  );
  const texture = useCanvasTexture(256, 256, draw);
  return (
    <group>
      {!pin && (
        <mesh position={[0, -0.6, -0.12]} scale={[1, 0.95, 0.7]}>
          <capsuleGeometry args={[0.3, 0.35, 6, 16]} />
          <meshStandardMaterial color={off ? THEME.podium.offFigure : color} roughness={0.65} />
        </mesh>
      )}
      <mesh position={[0, 0, 0.14]}>
        <circleGeometry args={[0.44, 40]} />
        <meshBasicMaterial map={texture} transparent toneMapped={false} />
      </mesh>
    </group>
  );
}

function FrontPanel({ team, color, off, faded }) {
  const score = useAnimatedNumber(team.score);
  const draw = useCallback(
    (ctx, w, h) => {
      ctx.fillStyle = THEME.podium.screen;
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = off ? THEME.podium.offBand : color;
      ctx.fillRect(0, 0, w, h * 0.36);
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = 'rgba(0,0,0,0.6)';
      ctx.shadowBlur = 8;
      fitText(ctx, team.name || '?', { x: w / 2, y: h * 0.19, maxWidth: w - 28, size: 84, font: '"Nunito"', weight: '900' });
      ctx.shadowBlur = 0;
      ctx.fillStyle = off ? THEME.podium.offText : THEME.podium.score;
      fitText(ctx, off ? t('DESLIGADO', 'OFFLINE') : String(score), { x: w / 2, y: h * 0.69, maxWidth: w - 40, size: off ? 72 : 170 });
    },
    [team.name, color, off, score]
  );
  const texture = useCanvasTexture(512, 384, draw);
  return (
    <mesh position={[0, 0.56, 0.335]}>
      <planeGeometry args={[1.14, 0.855]} />
      <meshBasicMaterial map={texture} toneMapped={false} color={faded ? '#777777' : '#ffffff'} />
    </mesh>
  );
}

function Podium({ team, index, count, state, rise, riseDelay, finale }) {
  const root = useRef(null);
  const lift = useRef(null);
  const column = useRef(null);
  const contestant = useRef(null);
  const strip = useRef(null);
  const waited = useRef(0);
  const color = teamHex(team);
  const slot = podiumSlot(index, count);
  const off = !team.connected;
  const faded = FADED.has(state.status);
  const glow = useMemo(() => new Color(STATUS_COLOR[state.status] || color), [state.status, color]);
  const active = !!STATUS_COLOR[state.status];

  // suspense: os pódios sobem ao ritmo das barras da classificação
  useEffect(() => {
    waited.current = 0;
  }, [riseDelay]);

  useFrame(({ clock }, rawDelta) => {
    if (!root.current) return;
    const delta = Math.min(rawDelta, 0.1);
    const time = clock.elapsedTime;
    const k = 1 - Math.exp(-5 * delta);
    waited.current += delta;

    root.current.position.x = MathUtils.lerp(root.current.position.x, slot.position[0], k);
    root.current.position.z = MathUtils.lerp(root.current.position.z, slot.position[2], k);
    root.current.rotation.y = MathUtils.lerp(root.current.rotation.y, slot.rotationY, k);
    const grow = MathUtils.lerp(root.current.scale.x, 1, k);
    root.current.scale.setScalar(grow);

    const height = waited.current >= riseDelay ? rise : 0;
    lift.current.position.y = MathUtils.lerp(lift.current.position.y, height, k * 0.6);
    column.current.scale.y = Math.max(0.001, lift.current.position.y);
    column.current.position.y = lift.current.position.y / 2;

    // corpo do concorrente reage ao estado
    const { status } = state;
    let y = 1.62 + Math.sin(time * 1.7 + index) * 0.015;
    let tilt = 0;
    if (status === 'correct') y += Math.abs(Math.sin(time * 6 + index)) * 0.2;
    else if (status === 'buzzed' || status === 'focus') y += 0.08 + Math.sin(time * 5) * 0.03;
    else if (status === 'wrong') {
      y -= 0.12;
      tilt = 0.28;
    } else if (faded) y -= 0.12;
    if (contestant.current) {
      contestant.current.position.y = MathUtils.lerp(contestant.current.position.y, y, k * 1.6);
      contestant.current.rotation.z = MathUtils.lerp(contestant.current.rotation.z, tilt, k);
    }

    strip.current.color.lerp(glow, k);
    strip.current.opacity = active ? 0.8 + Math.sin(time * 6) * 0.2 : off || faded ? 0.25 : 0.85;
  });

  const standIn = (
    <group ref={contestant} position={[0, 1.62, -0.05]}>
      <Contestant team={team} color={color} off={off || faded} />
    </group>
  );

  return (
    <group ref={root} position={slot.position} scale={0.01}>
      <mesh ref={column} position-z={-0.32} scale={[1, 0.001, 1]}>
        <boxGeometry args={[1.12, 1, 1.2]} />
        <meshStandardMaterial color={off ? THEME.podium.offBody : color} roughness={0.45} metalness={0.15} />
      </mesh>
      <group ref={lift}>
        {team.character ? (
          <CharacterBoundary fallback={standIn}>
            <Suspense fallback={standIn}>
              <group position={[0, stepFor(team.character), FIGURE.z]} scale={FIGURE.scale}>
                <PlayerCharacter recipe={team.character} mood={playerMood(state.status, finale)} dimmed={off || state.status === 'out'} />
              </group>
              <mesh position={[0, stepFor(team.character) / 2, FIGURE.z]}>
                <boxGeometry args={[1.0, stepFor(team.character), 0.56]} />
                <meshStandardMaterial color={off ? THEME.podium.offBody : color} roughness={0.45} />
              </mesh>
              {team.avatarUrl && (
                <group position={[-0.55, 1.16, 0.24]} scale={0.5}>
                  <Contestant team={team} color={color} off={off} pin />
                </group>
              )}
            </Suspense>
          </CharacterBoundary>
        ) : (
          standIn
        )}
        {!NO_BADGE.has(state.status) && <StatusBadge status={state.status} label={state.label} />}
        <RoundedBox args={[1.3, 1.1, 0.62]} radius={0.07} smoothness={3} position={[0, 0.55, 0]}>
          <meshStandardMaterial color={THEME.podium.body} roughness={0.55} metalness={0.05} />
        </RoundedBox>
        <FrontPanel team={team} color={color} off={off} faded={faded} />
        <mesh position={[0, 0.045, 0.02]}>
          <boxGeometry args={[1.36, 0.07, 0.68]} />
          <meshBasicMaterial ref={strip} transparent toneMapped={false} />
        </mesh>
        {!!state.delta && <DeltaFlyer delta={state.delta} />}
      </group>
    </group>
  );
}

export function Podiums({ teams, states, risers, finale }) {
  const top = Math.max(1, ...teams.map((team) => team.score));
  const ranking = [...teams].sort((a, b) => b.score - a.score).map((team) => team.teamId);
  return (
    <group>
      {teams.map((team, i) => {
        const rank = ranking.indexOf(team.teamId);
        return (
          <Podium
            key={team.teamId}
            team={team}
            index={i}
            count={teams.length}
            state={states[team.teamId] || { status: 'idle' }}
            finale={finale && (teams.some(({ teamId }) => states[teamId]?.status === 'focus') ? 'winner' : 'draw')}
            rise={risers ? Math.max(0, team.score / top) * MAX_RISE : 0}
            // mesma cadência de LeaderboardBars (staggered)
            riseDelay={risers ? ((teams.length - 1 - rank) * 700 + (rank === 0 ? 600 : 0)) / 1000 : 0}
          />
        );
      })}
    </group>
  );
}
