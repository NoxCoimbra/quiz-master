import { Phase } from '../../net/protocol';
import { useStore } from '../../state/store';
import { TimerRing } from '../../ui/TimerRing';
import { SceneHeader, StageShell } from '../StageShell';
import { TeamStrip } from '../TeamStrip';
import { MentiraBoard } from './MentiraBoard';
import { t } from '../../i18n';

// TV clássica: pergunta em cima; em baixo, o convite a mentir ou o quadro das respostas.
export function MentiraColetivaScene({ round }) {
  const lastQuestion = useStore((s) => s.lastQuestion);
  const question = round.phaseData?.question || lastQuestion;
  const writing = round.phase === Phase.QUESTION;
  return (
    <StageShell
      header={
        <SceneHeader
          label={`${t('A Mentira Coletiva', 'Everybody Lies')} ${round.questionNumber}/${round.totalQuestions}`}
          right={round.deadline ? <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={92} /> : null}
        />
      }
      rail={<TeamStrip reveal={round.phaseData?.paid ? round.phaseData.perTeam : null} />}
    >
      <h1 className="max-w-5xl text-center font-display text-question text-white animate-slide-up">{question?.text}</h1>
      {writing ? (
        <div className="rounded-full border border-accent/40 bg-accent/10 px-6 py-2 font-display text-2xl text-accent animate-pop-in">
          {t('Escrevam uma mentira no telemóvel', 'Write a lie on your phone')}
        </div>
      ) : (
        <MentiraBoard round={round} />
      )}
    </StageShell>
  );
}
