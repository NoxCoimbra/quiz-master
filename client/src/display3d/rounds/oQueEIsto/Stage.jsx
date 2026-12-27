import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { AdditiveBlending, ClampToEdgeWrapping, Color, DoubleSide, LinearFilter, MathUtils, SRGBColorSpace, TextureLoader } from 'three';
import { Phase } from '../../../net/protocol';
import { zoomProgress, zoomScale } from '../../../play/views/oQueEIsto';
import { Confetti } from '../../Confetti';
import { THEME } from '../../theme';
import { Figure, teamHex } from '../shared';

// O Que É Isto?: um ecrã gigante num cavalete ao centro do estúdio mostra a
// imagem, ampliada pela própria textura (repeat/offset) — o mesmo zoom
// exponencial da TV clássica. As equipas ficam em fila à frente, a olhar.

const COLORS = THEME.rounds.oQueEIsto;
const SCREEN = { width: 6.8, height: 3.9, y: 4.25, z: -1.6 };
const ROW = { z: 0.9, width: 10.4, scale: 0.7 };
const BORDER = 0.22;

const slotX = (index, count) => (index - (count - 1) / 2) * Math.min(1.3, ROW.width / Math.max(1, count));

// Carrega a imagem como textura (sRGB) e deita-a fora quando muda.
function useImageTexture(url) {
  const [loaded, setLoaded] = useState(null); // { url, texture }
  useEffect(() => {
    if (!url) return undefined;
    let alive = true;
    let texture = null;
    new TextureLoader().load(
      url,
      (result) => {
        result.colorSpace = SRGBColorSpace;
        result.wrapS = ClampToEdgeWrapping;
        result.wrapT = ClampToEdgeWrapping;
        result.generateMipmaps = false;
        result.minFilter = LinearFilter;
        result.magFilter = LinearFilter;
        if (!alive) return result.dispose();
        texture = result;
        setLoaded({ url, texture });
      },
      undefined,
      () => console.warn('O Que É Isto?: imagem indisponível', url)
    );
    return () => {
      alive = false;
      if (texture) texture.dispose();
    };
  }, [url]);
  return loaded && loaded.url === url ? loaded.texture : null;
}

function BigScreen({ round, url, zoom, frameColor }) {
  const texture = useImageTexture(url);
  const trim = useRef([]);
  const goal = useMemo(() => new Color(), []);
  const startZoom = zoom?.startZoom || 1;
  const focusX = zoom?.focus?.x ?? 0.5;
  const focusY = zoom?.focus?.y ?? 0.5;

  // a imagem mantém as proporções dentro do ecrã (faixas pretas no que sobra)
  const size = useMemo(() => {
    const aspect = texture ? texture.image.width / Math.max(1, texture.image.height) : SCREEN.width / SCREEN.height;
    const width = Math.min(SCREEN.width, SCREEN.height * aspect);
    return [width, width / aspect];
  }, [texture]);

  useFrame((_, rawDelta) => {
    if (texture) {
      const visible = 1 / zoomScale(startZoom, zoomProgress(round)); // fração da imagem à vista
      texture.repeat.set(visible, visible);
      // o ponto de foco fica no mesmo sítio do ecrã; a textura tem o Y invertido
      texture.offset.set(focusX * (1 - visible), (1 - focusY) * (1 - visible));
    }
    goal.set(frameColor);
    const k = 1 - Math.exp(-8 * Math.min(rawDelta, 0.1));
    trim.current.forEach((material) => material && material.color.lerp(goal, k));
  });

  const outerW = SCREEN.width + BORDER * 2;
  const outerH = SCREEN.height + BORDER * 2;
  const bars = [
    [0, (SCREEN.height + BORDER) / 2, outerW, BORDER],
    [0, -(SCREEN.height + BORDER) / 2, outerW, BORDER],
    [-(SCREEN.width + BORDER) / 2, 0, BORDER, SCREEN.height],
    [(SCREEN.width + BORDER) / 2, 0, BORDER, SCREEN.height],
  ];

  return (
    <group position={[0, SCREEN.y, SCREEN.z]}>
      {/* caixa do ecrã */}
      <mesh position={[0, 0, -0.14]}>
        <boxGeometry args={[outerW + 0.16, outerH + 0.16, 0.22]} />
        <meshStandardMaterial color={COLORS.frame} roughness={0.55} metalness={0.15} />
      </mesh>
      <mesh position={[0, 0, -0.02]}>
        <planeGeometry args={[SCREEN.width, SCREEN.height]} />
        <meshBasicMaterial color={COLORS.screen} toneMapped={false} />
      </mesh>
      {texture && (
        <mesh>
          <planeGeometry args={size} />
          <meshBasicMaterial map={texture} toneMapped={false} />
        </mesh>
      )}
      {/* moldura luminosa: muda de cor com quem carregou / com o resultado */}
      {bars.map(([x, y, w, h], i) => (
        <mesh key={i} position={[x, y, 0.02]}>
          <boxGeometry args={[w, h, 0.1]} />
          <meshBasicMaterial
            ref={(material) => {
              trim.current[i] = material;
            }}
            color={COLORS.trim}
            toneMapped={false}
          />
        </mesh>
      ))}
      {/* cavalete */}
      {[-2.4, 2.4].map((x) => (
        <mesh key={x} position={[x, -(outerH / 2 + (SCREEN.y - outerH / 2) / 2), -0.2]}>
          <boxGeometry args={[0.22, SCREEN.y - outerH / 2, 0.22]} />
          <meshStandardMaterial color={COLORS.easel} roughness={0.6} />
        </mesh>
      ))}
      <mesh position={[0, -SCREEN.y + 0.08, -0.2]}>
        <boxGeometry args={[6, 0.16, 0.9]} />
        <meshStandardMaterial color={COLORS.easel} roughness={0.6} />
      </mesh>
    </group>
  );
}

// Uma equipa na fila. Quem carregou dá um passo em frente, com halo e foco.
function Watcher({ team, x, mood, dimmed, active, reducedMotion }) {
  const group = useRef(null);
  const halo = useRef(null);
  const color = teamHex(team);

  useFrame(({ clock }, rawDelta) => {
    if (!group.current) return;
    const k = reducedMotion ? 1 : 1 - Math.exp(-6 * Math.min(rawDelta, 0.1));
    group.current.position.x = MathUtils.lerp(group.current.position.x, x, k);
    group.current.position.z = MathUtils.lerp(group.current.position.z, ROW.z + (active ? 0.7 : 0), k);
    if (halo.current) halo.current.scale.setScalar(reducedMotion ? 1 : 1 + Math.sin(clock.elapsedTime * 6) * 0.08);
  });

  return (
    <group ref={group} position={[x, 0, ROW.z]}>
      <Figure team={team} mood={mood} dimmed={dimmed} scale={ROW.scale} />
      {active && (
        <>
          <mesh ref={halo} position={[0, 0.03, 0]} rotation={[-Math.PI / 2, 0, 0]}>
            <ringGeometry args={[0.52, 0.72, 40]} />
            <meshBasicMaterial color={color} toneMapped={false} />
          </mesh>
          <mesh position={[0, 3.2, 0]}>
            <coneGeometry args={[0.85, 6.4, 24, 1, true]} />
            <meshBasicMaterial color={COLORS.halo} transparent opacity={0.13} blending={AdditiveBlending} depthWrite={false} side={DoubleSide} toneMapped={false} />
          </mesh>
        </>
      )}
    </group>
  );
}

export function OQueEIstoStage({ round, teams, reducedMotion }) {
  const data = round.phaseData || {};
  const isReveal = round.phase === Phase.REVEAL;
  const perTeam = Object.fromEntries((data.perTeam || []).map((p) => [p.teamId, p]));
  const lockedOut = data.lockedOut || [];
  const activeTeam = !isReveal && data.activeTeamId ? teams.find((team) => team.teamId === data.activeTeamId) : null;

  const frameColor = isReveal
    ? data.winnerTeamId ? COLORS.frameWin : COLORS.frameMiss
    : activeTeam ? teamHex(activeTeam) : COLORS.trim;

  return (
    <group>
      <BigScreen round={round} url={data.question?.media?.url} zoom={data.zoom} frameColor={frameColor} />
      {teams.map((team, index) => {
        const id = team.teamId;
        const missed = isReveal ? perTeam[id]?.answered && !perTeam[id].correct : lockedOut.includes(id);
        const active = !isReveal && data.activeTeamId === id;
        const mood = missed ? 'wrong' : active ? 'buzz' : isReveal && data.winnerTeamId === id ? 'win' : 'idle';
        return (
          <Watcher
            key={id}
            team={team}
            x={slotX(index, teams.length)}
            mood={mood}
            dimmed={missed || !team.connected}
            active={active || (isReveal && data.winnerTeamId === id)}
            reducedMotion={reducedMotion}
          />
        );
      })}
      {isReveal && data.winnerTeamId && !reducedMotion && <Confetti count={120} />}
    </group>
  );
}
