import { Phase } from '../../../net/protocol';
import { DartHud } from './Hud';
import { DartStage } from './Stage';
import { dartShot } from './layout';

function direct(round) {
  const shot = dartShot(round);
  if (round.phase === Phase.DART) return { shot, lighting: 'countdown' };
  if (round.phase !== Phase.REVEAL) return { shot, lighting: 'tense' };
  const hit = round.phaseData?.dartResult?.targetTeamId;
  return { shot, lighting: hit ? 'wrong' : 'dim' };
}

export default { Stage: DartStage, Hud: DartHud, direct };
