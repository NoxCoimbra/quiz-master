import { Component, Suspense, lazy, useCallback, useState } from 'react';
import { useStore, useGame, useRound } from '../state/store';
import { useHello } from '../hooks/useHello';
import { useWakeLock } from '../hooks/useWakeLock';
import { useSoundCues } from '../sound/useSoundCues';
import { useHost } from '../sound/useHost';
import { SoundGate } from '../display/SoundGate';
import { SoundToggles } from '../display/SoundToggles';
import { ConnectionBanner } from '../ui/ConnectionBanner';
import { PauseOverlay } from '../display/scenes';
import { resolveScene, sceneKey } from '../display/resolveScene';
import { hasWebGL, readDisplayMode } from '../display/displayMode';

// three.js só é descarregado por quem abre a TV animada.
const AnimatedDisplay = lazy(() => import('../display3d/AnimatedDisplay'));

// Qualquer falha do modo animado (chunk, WebGL, render) devolve a TV ao clássico.
class AnimatedBoundary extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error) {
    this.props.onFail(error);
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

// A TV: um router de cenas puro sobre o estado do servidor.
function ClassicDisplay() {
  const game = useGame();
  const round = useRound();
  const gameResult = useStore((s) => s.gameResult);
  return (
    <div key={sceneKey({ game, round })} className="animate-scene-in">
      {resolveScene({ game, round, gameResult })}
    </div>
  );
}

export default function Display() {
  useHello('display');
  useWakeLock();
  useSoundCues();
  useHost();

  const game = useGame();
  // a falha de WebGL vale só para esta sessão: a escolha guardada mantém-se
  const [animated, setAnimated] = useState(() => readDisplayMode() === 'animated' && hasWebGL());
  const fallBack = useCallback((error) => {
    console.warn('[display] modo animado indisponível — a usar o clássico', error);
    setAnimated(false);
  }, []);

  return (
    <div className="min-h-dvh overflow-hidden">
      <SoundGate />
      <ConnectionBanner />
      <SoundToggles />
      {game?.paused && <PauseOverlay />}
      {animated ? (
        <AnimatedBoundary onFail={fallBack}>
          <Suspense fallback={null}>
            <AnimatedDisplay onFail={fallBack} />
          </Suspense>
        </AnimatedBoundary>
      ) : (
        <ClassicDisplay />
      )}
    </div>
  );
}
