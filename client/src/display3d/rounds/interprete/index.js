import { Phase } from '../../../net/protocol';
import { InterpreteHud } from './Hud';
import { InterpreteStage } from './Stage';

// O mesmo plano na pergunta e no reveal: a câmara não foge quando a carta vira.
const SHOT = { center: [0.45, 2.52, 0], width: 12.4, depth: 0.8, height: 5.15, elevation: 0.07, region: { x0: 0.02, x1: 0.98, y0: 0.27, y1: 0.785 } };

function direct(round) {
  if (round.phase !== Phase.REVEAL) return { shot: SHOT, lighting: 'tense' };
  return { shot: SHOT, lighting: round.phaseData?.nCorrect > 0 ? 'correct' : 'wrong' };
}

export default { Stage: InterpreteStage, Hud: InterpreteHud, direct };
