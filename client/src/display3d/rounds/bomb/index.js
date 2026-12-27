import { Phase } from '../../../net/protocol';
import { choiceRegion } from '../choiceHudQuiz';
import { BombHud } from './Hud';
import { BombStage } from './Stage';
import { shotIn } from './layout';

// No salto fica o enquadramento mais apertado: se a pergunta seguinte tiver
// opções longas, a câmara já está no sítio e nada passa por baixo delas.
function direct(round) {
  const question = round.phase === Phase.QUESTION ? round.phaseData?.question : null;
  if (round.phase === Phase.REVEAL) return { shot: shotIn({ x0: 0.02, x1: 0.98, y0: 0.2, y1: 0.94 }), lighting: 'wrong' };
  return { shot: shotIn(choiceRegion(question)), lighting: 'tense' };
}

// studio: false — a Bomba joga-se numa sala de estar dos anos 70, com luz própria
export default { Stage: BombStage, Hud: BombHud, direct, studio: false };
