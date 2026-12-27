import { Phase } from '../../net/protocol';
import { TheFloorControls } from '../controls/TheFloorControls';

// O Território tem fases só suas (escolha do desafio, apostas, duelo) e um
// reveal que depende do papel de cada um: o ecrã é sempre o TheFloorControls.
// INTRO, 3-2-1 e classificação ficam com os ecrãs normais.
export function theFloorView({ round, you, teams, identity }) {
  if (![Phase.DUEL_PICK, Phase.DUEL, Phase.REVEAL].includes(round.phase)) return null;
  return <TheFloorControls round={round} you={you} teams={teams} myId={identity?.teamId} />;
}
