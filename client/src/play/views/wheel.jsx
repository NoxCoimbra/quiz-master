import { Phase } from '../../net/protocol';
import { SpectatorScreen } from '../screens';
import { BlindAnswers, ChallengeResult, WheelChallengeControls, WheelQuestionLocked } from '../controls/WheelChallengeControls';
import { t } from '../../i18n';

// Roleta da Sorte: os passos dos desafios, as perguntas em que só alguns respondem
// e um fim que fala do desafio. Girar e responder são os ecrãs normais.
export function wheelView({ round, you, teams, identity }) {
  const data = round.phaseData || {};
  const myId = identity?.teamId;
  const teamOf = (id) => teams.find((team) => team.teamId === id);
  const nameOf = (id) => teamOf(id)?.name || '?';

  if (round.phase === Phase.CHALLENGE) {
    return <WheelChallengeControls key={round.phaseId} round={round} you={you} teams={teams} myId={myId} />;
  }

  if (round.phase === Phase.QUESTION) {
    if (data.playerIds && !data.playerIds.includes(myId)) {
      const playing = data.playerIds.map(nameOf).join(t(' contra ', ' vs '));
      return <SpectatorScreen team={teamOf(data.playerIds.at(-1))} title={playing} subtitle={t('Nada de soprar respostas!', 'No whispering answers!')} />;
    }
    if (you?.answered) return <WheelQuestionLocked round={round} />;
    return data.peek ? <BlindAnswers key={round.questionNumber} round={round} /> : null;
  }

  if (round.phase === Phase.REVEAL) {
    const mine = data.perTeam?.find((p) => p.teamId === myId);
    if (data.questionId && mine?.played) return null; // "Certa!" / "Errada"
    return <ChallengeResult data={data} mine={mine} myId={myId} />;
  }
  return null;
}
