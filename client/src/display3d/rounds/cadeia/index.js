import { Phase } from '../../../net/protocol';
import { CadeiaHud } from './Hud';
import { CadeiaStage } from './Stage';

const base = { center: [0, 2.45, 0.4], width: 13.7, depth: 1, height: 5.1, elevation: 0.07 };
const TURN = { ...base, region: { x0: 0.01, x1: 0.99, y0: 0.2, y1: 0.745 } };
const REVEAL = { ...base, region: { x0: 0.01, x1: 0.99, y0: 0.235, y1: 0.745 } };

function direct(round) {
  if (round.phase !== Phase.REVEAL) return { shot: TURN, lighting: 'tense' };
  const reason = round.phaseData?.reason;
  return { shot: REVEAL, lighting: reason === 'declarada_cedo' ? 'wrong' : reason === 'declarada_certa' ? 'celebrate' : 'correct' };
}

export default { Stage: CadeiaStage, Hud: CadeiaHud, direct };
