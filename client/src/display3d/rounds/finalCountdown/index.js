import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { choiceRegion } from '../choiceHudQuiz';
import { FinalCountdownHud } from './Hud';
import { FinalCountdownStage } from './Stage';
import { VICTORY_SHOT, shotIn } from './layout';

// No REVEAL a pergunta continua no ecrã mas já não vem no phaseData: a zona
// livre tem de ser a da última pergunta (escrita na store com a própria fase).
function direct(round) {
  const question = round.phaseData?.question || useStore.getState().lastQuestion;
  return { shot: shotIn(choiceRegion(question)), lighting: round.phase === Phase.REVEAL ? 'dim' : 'countdown' };
}

// victoryShot: o jogo acaba aqui — o palco fica montado para coroar o vencedor
export default { Stage: FinalCountdownStage, Hud: FinalCountdownHud, direct, studio: false, victoryShot: VICTORY_SHOT };
