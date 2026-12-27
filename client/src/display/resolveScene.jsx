import { Phase } from '../net/protocol';
import {
  LobbyScene,
  RoundIntroScene,
  CountdownScene,
  CategoryScene,
  ScoreboardScene,
  IntermissionScene,
  VictoryScene,
} from './scenes';
import { sceneFor } from './roundScenes';
import { t } from '../i18n';

// A TV: um router de cenas puro sobre o estado do servidor.
export function resolveScene({ game, round, gameResult }) {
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

// key = cena → remonta com animação de entrada em cada transição
export const sceneKey = ({ game, round }) => `${game?.phase}-${round?.roundType}-${round?.phase}`;
