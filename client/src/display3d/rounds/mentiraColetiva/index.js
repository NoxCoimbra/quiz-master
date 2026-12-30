import { Phase } from '../../../net/protocol';
import { MentiraHud } from './Hud';
import { MentiraStage } from './Stage';
import { rowWidth } from './layout';

// Largura fixa (8 lugares): a câmara não muda com o número de equipas.
const base = { width: rowWidth(8), depth: 0.9, elevation: 0.05 };
const WRITE = { ...base, center: [0, 1.6, 0], height: 3.6, region: { x0: 0.02, x1: 0.98, y0: 0.32, y1: 0.98 } };
const BOARD = { ...base, center: [0, 1.5, 0], height: 3.0, region: { x0: 0.02, x1: 0.98, y0: 0.64, y1: 0.99 } };

function direct(round) {
  if (round.phase === Phase.QUESTION) return { shot: WRITE, lighting: 'tense' };
  return { shot: BOARD, lighting: round.phaseData?.paid ? 'correct' : 'dim' };
}

export default { Stage: MentiraStage, Hud: MentiraHud, direct };
