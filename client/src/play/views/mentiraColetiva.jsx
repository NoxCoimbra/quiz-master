import { Phase } from '../../net/protocol';
import { MentiraBallot, MentiraResult } from '../controls/MentiraControls';
import { LockedInScreen, WaitingScreen } from '../screens';
import { t } from '../../i18n';

// Ecrãs próprios d'A Mentira Coletiva. O resultado só aparece depois de a TV o contar.
export function mentiraColetivaView({ round, you, identity }) {
  const data = round.phaseData || {};
  if (round.phase === Phase.VOTE) {
    if (you?.answered) return <LockedInScreen deadline={round.deadline} totalMs={round.durationMs} />;
    return <MentiraBallot round={round} you={you} />;
  }
  if (round.phase === Phase.REVEAL) {
    if (!data.paid) return <WaitingScreen title={t('Olha para a TV', 'Look at the TV')} subtitle={t('Quem enganou quem?', 'Who fooled whom?')} mood="wait" />;
    return <MentiraResult mine={data.perTeam?.find((p) => p.teamId === identity?.teamId)} />;
  }
  return null;
}
