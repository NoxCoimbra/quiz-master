import { Phase } from '../../../net/protocol';
import { useStore } from '../../../state/store';
import { MediaFrame } from '../../../ui/MediaFrame';
import { t } from '../../../i18n';
import { QuestionBar } from '../hud';
import { ChoiceAnswers } from '../choiceHudQuiz';
import { useFallen } from './useFinale';

// A Contagem Final: pergunta em cima, opções em baixo; pontos, bloqueios e
// quedas lêem-se nas colunas.
export function FinalCountdownHud({ round }) {
  const teams = useStore((s) => s.teams);
  const lastQuestion = useStore((s) => s.lastQuestion);
  const fallen = useFallen(round);
  const isReveal = round.phase === Phase.REVEAL;
  const question = round.phaseData?.question || lastQuestion;
  const standing = teams.filter((team) => !fallen.has(team.teamId)).length;
  const audio = question?.media?.type === 'audio' ? question.media : null;

  return (
    <div className="flex h-full flex-col gap-[1.5vh] px-[2vw] py-[2.5vh]">
      <QuestionBar
        kicker={t(`A Contagem Final · ${standing} em jogo${isReveal ? ' · contagem parada' : ''}`, `The Final Countdown · ${standing} still in${isReveal ? ' · countdown paused' : ''}`)}
        text={question?.text}
        round={round}
        showTimer={!isReveal}
        right={audio && <MediaFrame key={question.id} media={audio} />}
      />
      <ChoiceAnswers key={question?.id} question={question} correct={isReveal ? round.phaseData.correct : null} />
    </div>
  );
}
