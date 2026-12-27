import { Phase } from '../../../net/protocol';
import { ChaoCaiHud } from './Hud';
import { ChaoCaiStage } from './Stage';

// Plano fixo, de cima: vêem-se os dois lados do chão, a linha de partida e os
// alçapões a abrir. O terço de cima do ecrã fica para a pergunta (HUD).
const SHOT = {
  center: [0, 0.9, 0.9],
  width: 12.4,
  height: 5.6,
  depth: 2.2,
  elevation: 0.36,
  region: { x0: 0.03, x1: 0.97, y0: 0.25, y1: 0.99 },
};

function direct(round) {
  if (round.phase !== Phase.REVEAL) return { shot: SHOT, lighting: 'tense' };
  const won = round.phaseData?.waveOver && round.phaseData.waveWinnerIds?.length > 0;
  return { shot: SHOT, lighting: won ? 'celebrate' : 'wrong' };
}

export default { Stage: ChaoCaiStage, Hud: ChaoCaiHud, direct };
