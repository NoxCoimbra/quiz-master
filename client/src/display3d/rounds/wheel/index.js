import { Phase } from '../../../net/protocol';
import { WheelHud } from './Hud';
import { WheelStage } from './Stage';
import { wheelShot } from './layout';

function direct(round) {
  const shot = wheelShot(round);
  const data = round.phaseData || {};
  if (round.phase === Phase.WHEEL) return { shot, lighting: data.landed ? 'celebrate' : data.spun ? 'countdown' : 'intro' };
  if (data.effect?.id === 'dare' && round.phase === Phase.CHALLENGE) return { shot, lighting: 'celebrate' };
  if (data.step === 'taps') return { shot, lighting: 'countdown' };
  if (round.phase !== Phase.REVEAL) return { shot, lighting: 'tense' };
  return { shot, lighting: data.perTeam?.some((p) => p.correct) ? 'correct' : 'wrong' };
}

export default { Stage: WheelStage, Hud: WheelHud, direct };
