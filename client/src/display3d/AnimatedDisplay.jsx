import { Suspense, memo, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { PerformanceMonitor, useProgress } from '@react-three/drei';
import { useGame, useRound, useStore, useTeams } from '../state/store';
import { pauseWithGame } from '../state/stageClock';
import { CameraRig } from './CameraRig';
import { Confetti } from './Confetti';
import { Hud } from './Hud';
import { Studio } from './Studio';
import { StudioShow } from './StudioShow';
import { stageFor } from './rounds';
import { THEME } from './theme';
import { useReducedMotion } from './useReducedMotion';
import { useShowDirector } from './useShowDirector';
import { useStageSwap } from './useStageSwap';
import './show.css';

const STUDIO = 'studio';

// Se a GPU perder o contexto a meio da festa, a TV passa ao modo clássico.
function ContextGuard({ onLost }) {
  const gl = useThree((state) => state.gl);
  useEffect(() => {
    const canvas = gl.domElement;
    const handle = () => onLost(new Error('contexto WebGL perdido'));
    canvas.addEventListener('webglcontextlost', handle);
    return () => canvas.removeEventListener('webglcontextlost', handle);
  }, [gl, onLost]);
  return null;
}

// Jogo em pausa: tudo o que está no canvas fica parado, e retoma do mesmo ponto.
function PauseClock() {
  const clock = useThree((state) => state.clock);
  useLayoutEffect(() => pauseWithGame(clock), [clock]);
  return null;
}

// Avisa quando o palco acabado de montar já foi desenhado alguns frames (e, ao
// abrir a TV, quando os modelos já chegaram).
function FrameGate({ take, onReady }) {
  const frames = useRef(0);
  useFrame(() => {
    if (useProgress.getState().active) return;
    frames.current += 1;
    if (frames.current === 4) onReady(take);
  });
  return null;
}

// O que está dentro do canvas. `frozen`: a cortina ainda vai a entrar e o palco
// que sai de cena fica como estava, sem ver o estado da fase seguinte.
const Scenery = memo(
  function Scenery({ shown, show, round, gameResult, teams, lockedIds, reducedMotion }) {
    const stage = shown === STUDIO ? null : stageFor(shown);
    return (
      <>
        {stage?.camera !== false && <CameraRig shot={show.shot} count={teams.length} reducedMotion={reducedMotion} />}
        {stage?.studio !== false && <Studio lighting={show.lighting} logo={show.wallTitle} reducedMotion={reducedMotion} />}
        {stage ? (
          <Suspense fallback={null}>
            <stage.Stage round={round} gameResult={gameResult} teams={teams} reducedMotion={reducedMotion} />
            {show.scene === 'victory' && !reducedMotion && <Confetti />}
          </Suspense>
        ) : (
          <StudioShow show={show} teams={teams} round={round} lockedIds={lockedIds} reducedMotion={reducedMotion} />
        )}
      </>
    );
  },
  (_, next) => next.frozen
);

// A TV animada: o mesmo estado da store, desenhado num estúdio 3D + HUD em DOM.
export default function AnimatedDisplay({ onFail }) {
  const game = useGame();
  const round = useRound();
  const teams = useTeams();
  const gameResult = useStore((s) => s.gameResult);
  const lockedIds = useStore((s) => s.answeredTeamIds);
  const reducedMotion = useReducedMotion();
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.5));

  const show = useShowDirector({ game, round, gameResult });
  // ronda com palco próprio: sai o estúdio com os pódios, entra o palco dela
  // (e fica no fim do jogo, se a ronda trouxer plano de vitória)
  const { shown, take, frozen, curtain, onReady } = useStageSwap(show.stageType || STUDIO);

  return (
    <div style={THEME.hud} data-scene={show.scene} data-stage={shown} data-curtain={curtain}>
      <div className="fixed inset-0" style={{ background: THEME.background }} aria-hidden="true">
        <Canvas
          dpr={dpr}
          camera={{ fov: 32, near: 0.3, far: 90, position: [0, 3, 16] }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          fallback={null}
        >
          <color attach="background" args={[THEME.background]} />
          <PauseClock />
          <ContextGuard onLost={onFail} />
          <PerformanceMonitor onDecline={() => setDpr((value) => Math.max(0.75, value - 0.25))} />
          <Scenery
            key={take}
            shown={shown}
            frozen={frozen}
            show={show}
            round={round}
            gameResult={gameResult}
            teams={teams}
            lockedIds={lockedIds}
            reducedMotion={reducedMotion}
          />
          <FrameGate key={`gate-${take}`} take={take} onReady={onReady} />
        </Canvas>
      </div>
      <div className="tv-curtain" data-state={curtain} aria-hidden="true" />
      <Hud show={show} game={game} round={round} gameResult={gameResult} />
    </div>
  );
}
