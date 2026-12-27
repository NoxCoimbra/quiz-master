import { Component, Suspense, lazy, useCallback, useState } from 'react';
import { useStore, useGame, useRound, useTeams } from '../state/store';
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
import { pausedBy } from '../display3d/gameMode';
import { THEME } from '../display3d/theme';
import { t } from '../i18n';
import { LogoLockup } from '../ui/LogoLockup';
import { TeamAvatar } from '../ui/TeamAvatar';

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

// Enquanto o estúdio chega: já nas cores dele, nunca o ecrã do modo clássico.
function StudioSplash() {
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-stage-800">
      <div className="animate-pulse"><LogoLockup /></div>
    </div>
  );
}

// Pausa na TV animada: o estúdio espera, calmo, por trás do letreiro. Se o
// servidor disser quem parou o jogo, é a personagem dessa equipa que o segura.
function StudioPause({ game }) {
  const teams = useTeams();
  const by = pausedBy(game, teams);
  return (
    <div className="fixed inset-0 z-40 flex flex-col items-center justify-center bg-stage-950/60" data-pause>
      {by?.team && (
        <div className="-mb-4 origin-bottom scale-[1.7] pb-2 animate-pop-in">
          <TeamAvatar team={by.team} size="xl" />
        </div>
      )}
      <div className="max-w-[86vw] rounded-full border-[6px] border-white bg-accent-deep px-14 py-6 text-center font-display text-7xl text-white shadow-2xl animate-pop-in">
        {by ? t(`Pausa: ${by.name}`, `Paused: ${by.name}`) : t('Pausa', 'Paused')}
      </div>
    </div>
  );
}

// A TV clássica (?mode=classic, ou sem WebGL2): um router de cenas 2D puro.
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
  // animada por omissão; uma falha de WebGL vale só até ao próximo reload
  const [animated, setAnimated] = useState(() => readDisplayMode() === 'animated' && hasWebGL());
  const fallBack = useCallback((error) => {
    console.warn('[display] modo animado indisponível — a usar o clássico', error);
    setAnimated(false);
  }, []);

  return (
    <div className="min-h-dvh overflow-hidden" style={animated ? THEME.hud : undefined}>
      <SoundGate />
      <ConnectionBanner />
      <SoundToggles />
      {game?.paused && (animated ? <StudioPause game={game} /> : <PauseOverlay />)}
      {animated ? (
        <AnimatedBoundary onFail={fallBack}>
          <Suspense fallback={<StudioSplash />}>
            <AnimatedDisplay onFail={fallBack} />
          </Suspense>
        </AnimatedBoundary>
      ) : (
        <ClassicDisplay />
      )}
    </div>
  );
}
