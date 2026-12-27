import { useStore, useGame, useRound } from '../state/store';
import { Phase } from '../net/protocol';
import { useHello } from '../hooks/useHello';
import { useWakeLock } from '../hooks/useWakeLock';
import { useSoundCues } from '../sound/useSoundCues';
import { useHost } from '../sound/useHost';
import { SoundGate } from '../display/SoundGate';
import { SoundToggles } from '../display/SoundToggles';
import { ConnectionBanner } from '../ui/ConnectionBanner';
import {
  LobbyScene,
  RoundIntroScene,
  CountdownScene,
  CategoryScene,
  ScoreboardScene,
  IntermissionScene,
  VictoryScene,
  PauseOverlay,
} from '../display/scenes';
import { sceneFor } from '../display/roundScenes';
import { t } from '../i18n';

// A TV: um router de cenas puro sobre o estado do servidor.
function resolveScene({ game, round, gameResult }) {
  if (gameResult) return <VictoryScene gameResult={gameResult} />;
  if (!game || game.phase === 'lobby') return <LobbyScene />;
  if (game.phase === 'intermission') return <IntermissionScene />;
  if (game.phase === 'ended') return <VictoryScene gameResult={gameResult} />;
  if (!round) return <LobbyScene />;

  switch (round.phase) {
    case Phase.INTRO:
      return <RoundIntroScene round={round} />;
    case Phase.COUNTDOWN:
      return <CountdownScene round={round} />;
    case Phase.CATEGORY_PICK:
      return <CategoryScene round={round} />;
    case Phase.SCOREBOARD:
      return <ScoreboardScene title={t('Fim da ronda!', 'End of round!')} round={round} />;
    default: {
      // QUESTION / REVEAL / fases específicas → cena da ronda
      const Scene = sceneFor(round.roundType);
      return <Scene round={round} />;
    }
  }
}

export default function Display() {
  useHello('display');
  useWakeLock();
  useSoundCues();
  useHost();

  const game = useGame();
  const round = useRound();
  const gameResult = useStore((s) => s.gameResult);

  return (
    <div className="min-h-dvh overflow-hidden">
      <SoundGate />
      <ConnectionBanner />
      <SoundToggles />
      {game?.paused && <PauseOverlay />}
      {/* key = cena → remonta com animação de entrada em cada transição */}
      <div key={`${game?.phase}-${round?.roundType}-${round?.phase}`} className="animate-scene-in">
        {resolveScene({ game, round, gameResult })}
      </div>
    </div>
  );
}
