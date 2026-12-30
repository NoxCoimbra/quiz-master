import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { choiceRegion } from '../choiceHudQuiz';
import { CofreHud } from './Hud';
import { CofreStage } from './Stage';
import { SHOT } from './layout';

// Pergunta e reveal: o cofre cabe entre a barra da pergunta e as opções. Nas decisões
// não há opções: o palco fica com o ecrã quase todo.
const DECISION = { ...SHOT, region: { x0: 0.02, x1: 0.98, y0: 0.2, y1: 0.9 } };

function direct(round) {
  const data = round.phaseData || {};
  if (round.phase === Phase.DECISION) {
    if (!data.done) return { shot: DECISION, lighting: 'countdown' };
    return { shot: DECISION, lighting: data.done.leavers.length ? 'celebrate' : 'tense' };
  }
  const question = data.question || useStore.getState().lastQuestion;
  const shot = { ...SHOT, region: choiceRegion(question) };
  if (round.phase !== Phase.REVEAL) return { shot, lighting: 'tense' };
  const perTeam = data.perTeam || [];
  return { shot, lighting: perTeam.some((p) => p.caught) ? 'wrong' : 'correct' };
}

export default { Stage: CofreStage, Hud: CofreHud, direct };
