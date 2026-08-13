import { FourAnswerButtons } from './FourAnswerButtons';
import { OrderingControls } from './OrderingControls';
import { TrueFalseButtons } from './TrueFalseButtons';
import { BuzzControls } from './BuzzControls';
import { BombControls } from './BombControls';
import { ReflexoButton } from './ReflexoButton';
import { BatoteiroControls } from './BatoteiroControls';
import { InterpreteControls } from './InterpreteControls';
import { ConfiancaControls } from './ConfiancaControls';
import { CadeiaControls } from './CadeiaControls';

// Registo de controlos por ronda (fase QUESTION). Rondas novas acrescentam aqui.
export const ROUND_CONTROLS = {
  fastFinger: FourAnswerButtons,
  ordering: OrderingControls,
  memory: FourAnswerButtons,
  streak: TrueFalseButtons,
  pointThief: FourAnswerButtons,
  buzzQueue: BuzzControls,
  highStakes: FourAnswerButtons,
  bomb: BombControls,
  reflex: ReflexoButton,
  wheel: FourAnswerButtons,
  dart: FourAnswerButtons,
  batoteiro: BatoteiroControls,
  interprete: InterpreteControls,
  confianca: ConfiancaControls,
  cadeia: CadeiaControls,
  finalCountdown: FourAnswerButtons,
};

export function controlsFor(roundType) {
  return ROUND_CONTROLS[roundType] || FourAnswerButtons;
}
