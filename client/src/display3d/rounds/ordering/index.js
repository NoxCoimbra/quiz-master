import { Phase } from '../../../net/protocol';
import { OrderingHud } from './Hud';
import { OrderingStage } from './Stage';
import { orderingShot } from './layout';

function direct(round) {
  const shot = orderingShot(round);
  // luz neutra no reveal: verde ou vermelho já dizia se alguém acertou tudo
  return { shot, lighting: round.phase === Phase.REVEAL ? 'standings' : 'tense' };
}

export default { Stage: OrderingStage, Hud: OrderingHud, direct };
