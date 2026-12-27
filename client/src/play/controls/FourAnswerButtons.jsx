import { useState } from 'react';
import { sendAnswer } from '../../net/socket';
import { haptics } from '../../lib/haptics';
import { useStore } from '../../state/store';
import { AnswerButton } from '../../ui/AnswerButton';
import { ControlHeader } from '../parts';
import { t } from '../../i18n';

// Os 4 botões coloridos clássicos. As opções vêm da pergunta (round.phaseData),
// mas a pergunta em si está na TV — aqui só os controlos.
export function FourAnswerButtons({ round, compact = false }) {
  const options = round.phaseData?.question?.options || [];
  // roleta "Duas chances": o servidor perdoa a 1.ª errada — compara o seq do cue
  // com o capturado ao montar (o componente remonta a cada pergunta)
  const retryCue = useStore((s) => s.answerRetryCue);
  const size = compact || options.length > 4 ? 'md' : 'lg';
  const [mountSeq] = useState(() => retryCue?.seq || 0);
  const seq = retryCue?.seq || 0;
  const [picked, setPicked] = useState(null); // realce imediato, até o servidor confirmar
  const hasRetry = !!retryCue && retryCue.seq !== mountSeq;

  return (
    <div className="flex flex-1 flex-col justify-center gap-[clamp(0.5rem,2dvh,1rem)] px-5 py-[clamp(0.6rem,2.4dvh,1.25rem)] short:gap-2">
      <ControlHeader title={`${t('Pergunta', 'Question')} ${round.questionNumber}${round.totalQuestions ? `/${round.totalQuestions}` : ''}`} hint={t('Lê na TV, responde aqui', 'Read it on the TV, answer here')} round={round} />
      {hasRetry && (
        <div className="rounded-2xl border-2 border-danger bg-danger px-4 py-3 text-center font-display text-lg text-white animate-shake">
          {t('Erraste — tens mais UMA tentativa! 🎯', 'Wrong — you get ONE more try! 🎯')}
        </div>
      )}
      <div className="stagger flex flex-1 flex-col justify-center gap-[clamp(0.6rem,2dvh,1.1rem)] short:grid short:grid-cols-2 short:content-center">
        {options.map((option, i) => (
          <AnswerButton
            key={i}
            index={i}
            label={option}
            size={size}
            state={picked?.index === i && picked.seq === seq ? 'selected' : 'idle'}
            onClick={() => {
              haptics.lockIn();
              setPicked({ index: i, seq });
              sendAnswer(i);
            }}
          />
        ))}
      </div>
    </div>
  );
}
