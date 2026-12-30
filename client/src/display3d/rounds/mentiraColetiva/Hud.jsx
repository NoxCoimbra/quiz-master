import { Phase } from '../../../net/protocol';
import { MentiraBoard } from '../../../display/rounds/MentiraBoard';
import { useStore } from '../../../state/store';
import { t } from '../../../i18n';
import { Banner, QuestionBar } from '../hud';

const KICKERS = {
  [Phase.QUESTION]: () => t('Escrevam uma mentira', 'Write a lie'),
  [Phase.VOTE]: () => t('Qual é a verdade?', 'Which one is true?'),
  [Phase.REVEAL]: () => t('Quem enganou quem?', 'Who fooled whom?'),
};

export function MentiraHud({ round }) {
  const lastQuestion = useStore((s) => s.lastQuestion);
  const answered = useStore((s) => s.answeredTeamIds.length);
  const question = round.phaseData?.question || lastQuestion;
  const writing = round.phase === Phase.QUESTION;
  return (
    <div key={round.questionNumber} className="flex h-full flex-col gap-[2vh] px-[3vw] py-[2.5vh]">
      <QuestionBar
        kicker={`${KICKERS[round.phase]?.() || ''} · ${round.questionNumber}/${round.totalQuestions}`}
        text={question?.text}
        round={round}
      />
      {writing ? (
        <Banner>
          {answered === 0
            ? t('Inventem uma resposta no telemóvel', 'Make up an answer on your phone')
            : t(`${answered} ${answered === 1 ? 'mentira pronta' : 'mentiras prontas'}`, `${answered} ${answered === 1 ? 'lie' : 'lies'} ready`)}
        </Banner>
      ) : (
        <MentiraBoard round={round} />
      )}
    </div>
  );
}
