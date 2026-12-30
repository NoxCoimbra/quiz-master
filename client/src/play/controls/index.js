import { FourAnswerButtons } from './FourAnswerButtons';
import { OrderingControls } from './OrderingControls';
import { BuzzControls } from './BuzzControls';
import { BombControls } from './BombControls';
import { ReflexoButton } from './ReflexoButton';
import { BatoteiroControls } from './BatoteiroControls';
import { MentiraWrite } from './MentiraControls';
import { InterpreteControls } from './InterpreteControls';
import { CadeiaControls } from './CadeiaControls';
import { ChaoCaiControls } from './ChaoCaiControls';
import { CofreControls } from './CofreControls';
import { OQueEIstoControls } from './OQueEIstoControls';
import { SaltoControls } from './SaltoControls';
import { TheFloorControls } from './TheFloorControls';
import { chaoCaiView } from '../views/chaoCai';
import { cofreView } from '../views/cofre';
import { mentiraColetivaView } from '../views/mentiraColetiva';
import { oQueEIstoView } from '../views/oQueEIsto';
import { saltoView } from '../views/salto';
import { theFloorView } from '../views/theFloor';
import { wheelView } from '../views/wheel';

// Registo de controlos por ronda (fase QUESTION). Rondas novas acrescentam aqui.
export const ROUND_CONTROLS = {
  fastFinger: FourAnswerButtons,
  ordering: OrderingControls,
  pointThief: BuzzControls,
  highStakes: FourAnswerButtons,
  bomb: BombControls,
  reflex: ReflexoButton,
  wheel: FourAnswerButtons,
  dart: FourAnswerButtons,
  batoteiro: BatoteiroControls,
  mentiraColetiva: MentiraWrite,
  interprete: InterpreteControls,
  cadeia: CadeiaControls,
  chaoCai: ChaoCaiControls,
  cofre: CofreControls,
  oQueEIsto: OQueEIstoControls,
  salto: SaltoControls,
  theFloor: TheFloorControls,
  finalCountdown: FourAnswerButtons,
};

export function controlsFor(roundType) {
  return ROUND_CONTROLS[roundType] || FourAnswerButtons;
}

// Rondas com fases ou ecrãs próprios no telemóvel. Cada vista recebe
// { round, you, myTeam, teams, identity } e devolve um elemento — ou null para
// deixar o Play.jsx mostrar o ecrã normal dessa fase.
export const ROUND_VIEWS = {
  chaoCai: chaoCaiView,
  cofre: cofreView,
  mentiraColetiva: mentiraColetivaView,
  oQueEIsto: oQueEIstoView,
  salto: saltoView,
  theFloor: theFloorView,
  wheel: wheelView,
};

// Rondas cujo controlo da fase QUESTION gere sozinho o "já respondi".
export const SELF_MANAGED = ['bomb', 'pointThief', 'reflex', 'oQueEIsto', 'theFloor'];
