import { useState } from 'react';
import { sendPause } from '../net/socket';
import { useGame, useIsHost, useRound, useShow } from '../state/store';

// Igual a pauseCooldownMs em server/src/config/showConfig.js: o servidor recusa
// antes disto, por isso a tecla fica apagada em vez de não fazer nada.
const COOLDOWN_MS = 3000;

// Quando o jogo anda sozinho qualquer equipa pausa e retoma; com anfitrião, só ele.
export function usePause() {
  const game = useGame();
  const show = useShow();
  const round = useRound();
  const isHost = useIsHost();
  const [cooling, setCooling] = useState(false);
  const paused = !!game?.paused;

  return {
    paused,
    pausedBy: game?.pausedBy?.name || null,
    cooling,
    allowed: game?.playMode === 'hosted' ? isHost && !!round : !!show?.running,
    toggle: () => {
      sendPause(!paused);
      setCooling(true);
      setTimeout(() => setCooling(false), COOLDOWN_MS);
    },
  };
}
