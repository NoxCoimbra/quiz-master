import { Suspense, useEffect, useState } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import { PerformanceMonitor } from '@react-three/drei';
import { useGame, useRound, useStore, useTeams } from '../state/store';
import { CameraRig } from './CameraRig';
import { Confetti } from './Confetti';
import { Hud } from './Hud';
import { Podiums } from './Podiums';
import { Presenter } from './Presenter';
import { Studio } from './Studio';
import { podiumSlot } from './layout';
import { stageFor } from './rounds';
import { useReducedMotion } from './useReducedMotion';
import { useShowDirector } from './useShowDirector';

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

// A TV animada: o mesmo estado da store, desenhado num estúdio 3D + HUD em DOM.
export default function AnimatedDisplay({ onFail }) {
  const game = useGame();
  const round = useRound();
  const teams = useTeams();
  const gameResult = useStore((s) => s.gameResult);
  const roundName = useStore((s) => s.catalog.find((r) => r.type === s.round?.roundType)?.name);
  const reducedMotion = useReducedMotion();
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, 1.5));

  const show = useShowDirector({ game, round, gameResult });
  const focusIndex = teams.findIndex((team) => team.teamId === show.focusTeamId);
  const lookAt = focusIndex >= 0 ? podiumSlot(focusIndex, teams.length).position : show.gaze;
  // ronda com palco próprio: sai o apresentador e os pódios, entra o palco dela
  // (e fica no fim do jogo, se a ronda trouxer plano de vitória)
  const stage = stageFor(show.stageType);

  return (
    <>
      <div className="fixed inset-0" aria-hidden="true">
        <Canvas
          dpr={dpr}
          camera={{ fov: 32, near: 0.3, far: 90, position: [0, 3, 16] }}
          gl={{ antialias: true, powerPreference: 'high-performance' }}
          fallback={null}
        >
          <ContextGuard onLost={onFail} />
          <PerformanceMonitor onDecline={() => setDpr((value) => Math.max(0.75, value - 0.25))} />
          {stage?.camera !== false && (
            <CameraRig shot={show.shot} count={teams.length} focusIndex={focusIndex} reducedMotion={reducedMotion} />
          )}
          {stage?.studio !== false && (
            <Studio lighting={show.lighting} title={show.wallTitle ? roundName || 'QUIZ MASTER' : ''} reducedMotion={reducedMotion} dais={!stage} />
          )}
          {stage ? (
            <Suspense fallback={null}>
              <stage.Stage key={show.stageType} round={round} gameResult={gameResult} teams={teams} reducedMotion={reducedMotion} />
            </Suspense>
          ) : (
            <>
              <Podiums teams={teams} states={show.podiums} risers={show.risers} finale={show.scene === 'victory'} />
              <Presenter mood={show.mood} talking={show.talking} lookAt={lookAt} />
            </>
          )}
          {show.scene === 'victory' && !reducedMotion && <Confetti />}
        </Canvas>
      </div>
      <Hud scene={show.scene} game={game} round={round} gameResult={gameResult} />
    </>
  );
}
