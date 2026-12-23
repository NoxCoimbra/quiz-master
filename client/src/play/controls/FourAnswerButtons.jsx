import { useState } from 'react';
import { sendAnswer } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { AnswerButton } from '../../ui/AnswerButton';
import { TimerRing } from '../../ui/TimerRing';
import { t } from '../../i18n';

// Os 4 botões coloridos clássicos. As opções vêm da pergunta (round.phaseData),
// mas a pergunta em si está na TV — aqui só os controlos.
export function FourAnswerButtons({ round }) {
  const options = round.phaseData?.question?.options || [];
  // roleta "Duas chances": o servidor perdoa a 1.ª errada — compara o seq do cue
  // com o capturado ao montar (o componente remonta a cada pergunta)
  const retryCue = useStore((s) => s.answerRetryCue);
  const [mountSeq] = useState(() => retryCue?.seq || 0);
  const hasRetry = !!retryCue && retryCue.seq !== mountSeq;

  return (
    <div className="flex flex-1 flex-col justify-center gap-4 p-6 animate-scene-in">
      <div className="flex items-center justify-between">
        <span className="text-sm font-bold uppercase tracking-widest text-white/50">
          {t('Pergunta', 'Question')} {round.questionNumber}/{round.totalQuestions}
        </span>
        {round.deadline && (
          <TimerRing deadline={round.deadline} totalMs={round.durationMs} size={56} />
        )}
      </div>
      {hasRetry && (
        <div className="rounded-2xl bg-danger/20 px-4 py-3 text-center font-display text-lg text-danger animate-shake">
          {t('Erraste — tens mais UMA tentativa! 🎯', 'Wrong — you get ONE more try! 🎯')}
        </div>
      )}
      <div className="flex flex-1 flex-col justify-center gap-3">
        {options.map((option, i) => (
          <AnswerButton
            key={i}
            index={i}
            label={option}
            onClick={() => {
              haptics.lockIn();
              sendAnswer(i);
            }}
          />
        ))}
      </div>
    </div>
  );
}
