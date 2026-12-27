import { Phase } from '../../net/protocol';
import { SaltoReveal } from '../controls/SaltoControls';

// Ecrãs próprios: o reveal fala de saltos e quedas, não de "certa/errada", e
// espera pela animação da TV antes de contar o resultado.
export function saltoView({ round, identity }) {
  if (round.phase !== Phase.REVEAL) return null;
  const mine = round.phaseData?.perTeam?.find((p) => p.teamId === identity?.teamId);
  return <SaltoReveal key={round.phaseId} round={round} mine={mine} />;
}
