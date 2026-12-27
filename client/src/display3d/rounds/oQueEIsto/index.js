import { Phase } from '../../../net/protocol';
import { OQueEIstoHud } from './Hud';
import { OQueEIstoStage } from './Stage';

// Plano fixo e frontal: o ecrã gigante inteiro e a fila das equipas por baixo.
// Por cima ficam a pergunta e a faixa de estado; aos lados, as colunas do HUD.
const SHOT = {
  center: [0, 3.25, 0],
  width: 10.8,
  height: 6.9,
  depth: 1.8,
  elevation: 0.05,
  region: { x0: 0.15, x1: 0.85, y0: 0.255, y1: 0.995 },
};

function direct(round) {
  const data = round.phaseData || {};
  if (round.phase === Phase.REVEAL) return { shot: SHOT, lighting: data.winnerTeamId ? 'celebrate' : 'wrong' };
  return { shot: SHOT, lighting: data.activeTeamId ? 'countdown' : 'tense' };
}

export default { Stage: OQueEIstoStage, Hud: OQueEIstoHud, direct };
