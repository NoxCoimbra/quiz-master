import { Phase } from '../../../net/protocol';
import { ChaoCaiHud } from './Hud';
import { ChaoCaiStage } from './Stage';
import { SHOT } from './layout';

function direct(round) {
  if (round.phase !== Phase.REVEAL) return { shot: SHOT, lighting: 'tense' };
  const won = round.phaseData?.waveOver && round.phaseData.waveWinnerIds?.length > 0;
  return { shot: SHOT, lighting: won ? 'celebrate' : 'wrong' };
}

export default { Stage: ChaoCaiStage, Hud: ChaoCaiHud, direct };
