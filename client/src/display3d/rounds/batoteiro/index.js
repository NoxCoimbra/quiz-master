import { Phase } from '../../../net/protocol';
import { hasVisualMedia } from '../choiceHud';
import { BatoteiroHud } from './Hud';
import { BatoteiroStage } from './Stage';
import { rowWidth } from './layout';

// A fila tem sempre 8 lugares de largura no plano: a câmara não muda com as equipas.
const WIDTH = rowWidth(8);
const base = { width: WIDTH, depth: 0.9, elevation: 0.06 };
const QUESTION = { ...base, center: [0, 2.3, 0.2], height: 4.7, region: { x0: 0.02, x1: 0.98, y0: 0.22, y1: 0.77 } };
const MEDIA = { ...base, center: [0, 1.5, 0.2], height: 2.75, region: { x0: 0.02, x1: 0.98, y0: 0.68, y1: 0.985 } };
const VOTE = { ...base, center: [0, 2.35, 0.2], height: 5.3, region: { x0: 0.02, x1: 0.98, y0: 0.21, y1: 0.985 } };

function direct(round) {
  if (round.phase === Phase.VOTE) {
    const done = round.phaseData?.done;
    return { shot: VOTE, lighting: done ? 'dim' : 'countdown' };
  }
  return { shot: hasVisualMedia(round) ? MEDIA : QUESTION, lighting: 'tense' };
}

export default { Stage: BatoteiroStage, Hud: BatoteiroHud, direct };
